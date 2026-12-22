/**
 * Engine state: the keyed store (ADR D3) plus the AudioBuffers, which are
 * too large and too reference-sensitive to live in the snapshot and are
 * kept as module state instead.
 *
 * This module owns file loading and the selection/view actions. Playback
 * lives in `transport.ts`; the A/B deck, the chain graph, edits, and
 * export attach in later rounds.
 */

import { ensureAudioContext } from './context';
import { decodeAudioFile } from './decode';
import { createKeyedStore, type KeyedStore } from './store';
import { fitView, fullView, selectionBetween } from './timeline';
import type { ChainSpec, EngineSnapshot, Selection, ViewRange } from './types';

/** Default chain = the prototype's reset preset (FX table defaults). */
export function createDefaultChain(): ChainSpec {
  return {
    trim: { enabled: true, gainDb: 0 },
    highPass: { enabled: true, freqHz: 80 },
    eq: { enabled: true, lowDb: 0, midDb: 0, midFreqHz: 1200, highDb: 0 },
    compressor: {
      enabled: true,
      thresholdDb: -18,
      ratio: 3,
      attackMs: 10,
      releaseMs: 180,
    },
    saturation: { enabled: false, drivePercent: 25 },
    delay: { enabled: false, timeSec: 0.23, feedback: 0.3, mixPercent: 20 },
    reverb: { enabled: false, mixPercent: 25, decaySec: 2.2 },
    width: { enabled: true, width: 1 },
    drive: { enabled: true, gainDb: 0 },
    limiter: { enabled: true, ceilingDb: -1 },
  };
}

export function createInitialSnapshot(): EngineSnapshot {
  return {
    load: { phase: 'idle' },
    file: null,
    chain: createDefaultChain(),
    selection: null,
    view: null,
    transport: { status: 'stopped', positionSec: 0, loop: null },
    ab: { mode: 'edited', holdActive: false, loudnessMatch: false },
    abx: { active: false, xSource: null, guess: null, revealed: false },
  };
}

export const engineStore: KeyedStore<EngineSnapshot> = createKeyedStore(
  createInitialSnapshot(),
);

/* Buffers live outside the snapshot (see header). The edited buffer starts
 * as the same object as the original; edits replace it, never mutate it. */
let originalBuffer: AudioBuffer | null = null;
let editedBuffer: AudioBuffer | null = null;

export function getOriginalBuffer(): AudioBuffer | null {
  return originalBuffer;
}

export function getEditedBuffer(): AudioBuffer | null {
  return editedBuffer;
}

/**
 * Sets the selection, ordered and clamped to the file. An empty range
 * clears the selection. Ignored when no file is loaded.
 */
export function setSelection(selection: Selection | null): void {
  const file = engineStore.getSnapshot('file');
  if (!file) {
    return;
  }
  engineStore.set(
    'selection',
    selection
      ? selectionBetween(selection.startSec, selection.endSec, file.durationSec)
      : null,
  );
}

/**
 * Sets the visible waveform range, kept inside the file and no narrower
 * than the minimum zoom span. Ignored when no file is loaded.
 */
export function setView(view: ViewRange): void {
  const file = engineStore.getSnapshot('file');
  if (!file) {
    return;
  }
  engineStore.set(
    'view',
    fitView(view.startSec, view.endSec - view.startSec, file.durationSec),
  );
}

/* Generation token for loadFile: each call installs a fresh Symbol, and a
 * load whose token is no longer current when its decode finishes was
 * superseded by a newer load and is discarded. */
let currentLoadToken: symbol | null = null;

/**
 * Loads and decodes a file, replacing the current session on success.
 *
 * On success every session key is set synchronously (no awaits between
 * sets, so subscribers never observe a half-reset session) and `load` is
 * set back to `{ phase: 'idle' }` LAST. `file` is set FIRST: `transport.ts`
 * listens for it to silence any audio still playing from the old file.
 * On failure only `load` changes — the previous file, chain, and buffers
 * stay exactly as they were.
 */
export async function loadFile(file: File): Promise<void> {
  const token = Symbol('load');
  currentLoadToken = token;

  engineStore.set('load', { phase: 'loading' });

  let decoder: AudioContext;
  try {
    decoder = ensureAudioContext();
  } catch (err) {
    if (currentLoadToken !== token) return;
    engineStore.set('load', {
      phase: 'error',
      error: {
        code: 'context-unavailable',
        message:
          err instanceof Error
            ? err.message
            : 'Web Audio is not available in this browser.',
      },
    });
    return;
  }

  const result = await decodeAudioFile(file, decoder);

  if (currentLoadToken !== token) {
    return; // A newer load superseded this one; discard the result.
  }

  if (!result.ok) {
    engineStore.set('load', { phase: 'error', error: result.error });
    return;
  }

  originalBuffer = result.buffer;
  editedBuffer = result.buffer;

  const fresh = createInitialSnapshot();
  engineStore.set('file', result.info);
  engineStore.set('chain', fresh.chain);
  engineStore.set('selection', fresh.selection);
  engineStore.set('view', fullView(result.info.durationSec));
  engineStore.set('transport', fresh.transport);
  engineStore.set('ab', fresh.ab);
  engineStore.set('abx', fresh.abx);
  engineStore.set('load', { phase: 'idle' });
}
