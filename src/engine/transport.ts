/**
 * Transport: play, pause, stop, seek, and loop on ONE clock — the
 * AudioContext's `currentTime`. Nothing here uses timers or wall-clock time.
 *
 * The store holds only the ANCHOR (`transport.positionSec`): where the
 * playhead was at the last play, pause, seek, or stop. While audio plays,
 * the live position is anchor + time elapsed on the audio clock, computed
 * on demand by `getPlayheadSec()` and never written to the store.
 *
 * Every start creates a fresh AudioBufferSourceNode (they are single-use).
 * The source connects straight to the destination for now; the A/B deck
 * and the effect chain will sit between the two.
 */

import { ensureAudioContext, resumeAudioContext } from './context';
import { engineStore, getEditedBuffer } from './engine';
import { clamp, computePlayheadSec, loopFromRange } from './timeline';
import type { TimeRange } from './types';

/** The source that is audible right now, or `null` when nothing plays. */
let activeSource: AudioBufferSourceNode | null = null;

/** Audio-clock time at which `activeSource` started from the anchor. */
let startedAtContextSec = 0;

/**
 * Bumped by every `stop()`. A `play()` that is still waiting for the audio
 * context to resume when a stop lands must not start playback afterwards.
 */
let stopGeneration = 0;

/** Silences and forgets the active source. Safe to call when idle. */
function releaseSource(): void {
  if (!activeSource) {
    return;
  }
  activeSource.onended = null; // A manual stop is not a natural end.
  activeSource.stop();
  activeSource.disconnect();
  activeSource = null;
}

/** The buffer played to its end on its own: stop and return to the start. */
function handleNaturalEnd(): void {
  activeSource?.disconnect();
  activeSource = null;
  engineStore.set('transport', {
    ...engineStore.getSnapshot('transport'),
    status: 'stopped',
    positionSec: 0,
  });
}

/** Playback reached the end of the selection: pause there. */
function handleSelectionEnd(endSec: number): void {
  activeSource?.disconnect();
  activeSource = null;
  engineStore.set('transport', {
    ...engineStore.getSnapshot('transport'),
    status: 'paused',
    positionSec: endSec,
  });
}

function startSource(
  buffer: AudioBuffer,
  offsetSec: number,
  loop: TimeRange | null,
): void {
  const context = ensureAudioContext();
  const source = context.createBufferSource();
  source.buffer = buffer;

  /* Arm the loop only when playback starts before the loop end. A looping
   * source started past its loop end would run off the buffer into silence
   * and never finish. `computePlayheadSec` applies the same rule. */
  if (loop && offsetSec < loop.endSec) {
    source.loop = true;
    source.loopStart = loop.startSec;
    source.loopEnd = loop.endSec;
  }

  /* Play-selection: with no loop armed, playback halts at the selection
   * end and pauses there (the prototype's behaviour). The halt is a stop
   * scheduled on the audio clock, so no timers are involved. An armed
   * loop takes precedence — looping the selection is the loop's own job. */
  const selection = engineStore.getSnapshot('selection');
  const selectionEndSec =
    !loop && selection && offsetSec < selection.endSec
      ? selection.endSec
      : null;

  source.connect(context.destination);
  source.onended = () => {
    if (activeSource !== source) {
      return; // A released or replaced source is not an end of playback.
    }
    if (selectionEndSec !== null) {
      handleSelectionEnd(selectionEndSec);
    } else {
      handleNaturalEnd();
    }
  };
  source.start(0, offsetSec);
  if (selectionEndSec !== null) {
    source.stop(context.currentTime + (selectionEndSec - offsetSec));
  }

  activeSource = source;
  startedAtContextSec = context.currentTime;
}

/** The live playhead position in seconds (see the header). */
export function getPlayheadSec(): number {
  const transport = engineStore.getSnapshot('transport');
  const buffer = getEditedBuffer();
  if (transport.status !== 'playing' || !buffer) {
    return transport.positionSec;
  }
  return computePlayheadSec({
    anchorSec: transport.positionSec,
    elapsedSec: ensureAudioContext().currentTime - startedAtContextSec,
    durationSec: buffer.duration,
    loop: transport.loop,
  });
}

/**
 * Starts playback from the anchor (or from the start when the anchor is at
 * the end of the file). Does nothing when no file is loaded, when already
 * playing, or when the browser refuses to start audio.
 */
export async function play(): Promise<void> {
  if (!getEditedBuffer()) {
    return;
  }
  const generationAtCall = stopGeneration;
  if (!(await resumeAudioContext())) {
    return;
  }
  if (generationAtCall !== stopGeneration) {
    return; // A stop landed while the context was resuming: it wins.
  }

  /* Read state AFTER the await: a load or another play may have happened. */
  const buffer = getEditedBuffer();
  const transport = engineStore.getSnapshot('transport');
  if (!buffer || transport.status === 'playing') {
    return;
  }

  const startSec =
    transport.positionSec >= buffer.duration ? 0 : transport.positionSec;
  startSource(buffer, startSec, transport.loop);
  engineStore.set('transport', {
    ...transport,
    status: 'playing',
    positionSec: startSec,
  });
}

/** Pauses and keeps the current position as the new anchor. */
export function pause(): void {
  const transport = engineStore.getSnapshot('transport');
  if (transport.status !== 'playing') {
    return;
  }
  const positionSec = getPlayheadSec();
  releaseSource();
  engineStore.set('transport', { ...transport, status: 'paused', positionSec });
}

/** Stops and returns the anchor to the start of the file. */
export function stop(): void {
  stopGeneration += 1; // Cancels any play() still waiting to start.
  releaseSource();
  engineStore.set('transport', {
    ...engineStore.getSnapshot('transport'),
    status: 'stopped',
    positionSec: 0,
  });
}

export function togglePlay(): Promise<void> {
  if (engineStore.getSnapshot('transport').status === 'playing') {
    pause();
    return Promise.resolve();
  }
  return play();
}

/**
 * Moves the anchor. Seeking while playing keeps playing from the new
 * position, and seeking while idle stays idle — with one exception: a
 * seek to the very end of the file during playback pauses there. A source
 * started at the end would finish instantly, and its natural end would
 * reset the position to 0 instead of landing where the user put it.
 */
export function seek(targetSec: number): void {
  const buffer = getEditedBuffer();
  if (!buffer) {
    return;
  }
  const positionSec = clamp(targetSec, 0, buffer.duration);
  const transport = engineStore.getSnapshot('transport');

  if (transport.status === 'playing' && positionSec >= buffer.duration) {
    releaseSource();
    engineStore.set('transport', {
      ...transport,
      status: 'paused',
      positionSec,
    });
    return;
  }

  if (transport.status === 'playing') {
    releaseSource();
    startSource(buffer, positionSec, transport.loop);
  }
  engineStore.set('transport', { ...transport, positionSec });
}

/**
 * Sets or clears the loop region. A range too short to loop clears it.
 * While playing, playback continues from the current position under the
 * new loop setting.
 */
export function setLoop(range: TimeRange | null): void {
  const buffer = getEditedBuffer();
  if (!buffer) {
    return;
  }
  const loop = range ? loopFromRange(range, buffer.duration) : null;
  const transport = engineStore.getSnapshot('transport');

  if (transport.status === 'playing') {
    const positionSec = getPlayheadSec();
    releaseSource();
    startSource(buffer, positionSec, loop);
    engineStore.set('transport', { ...transport, positionSec, loop });
    return;
  }
  engineStore.set('transport', { ...transport, loop });
}

/* A new file replaces the session: silence whatever was still playing.
 * `loadFile` sets `file` first and resets the `transport` key right after. */
engineStore.subscribe('file', releaseSource);
