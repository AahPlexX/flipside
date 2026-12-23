import { beforeEach, describe, expect, it, vi } from 'vitest';

import { engineStore, loadFile, setSelection } from '../engine';
import {
  getPlayheadSec,
  pause,
  play,
  seek,
  setLoop,
  stop,
  togglePlay,
} from '../transport';

type FakeSource = {
  buffer: unknown;
  loop: boolean;
  loopStart: number;
  loopEnd: number;
  onended: (() => void) | null;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
};

type FakeAudioContext = {
  currentTime: number;
  state: string;
  sampleRate: number;
  resume: ReturnType<typeof vi.fn>;
  /** When set, the mocked context resume waits for this promise. */
  resumeGate: Promise<void> | null;
  createBufferSource: () => FakeSource;
  decodeAudioData: (data: ArrayBuffer) => Promise<AudioBuffer>;
  destination: Record<string, unknown>;
};

const context: FakeAudioContext & { sources: FakeSource[] } = {
  currentTime: 0,
  state: 'suspended',
  sampleRate: 44100,
  resume: vi.fn(async () => undefined),
  resumeGate: null,
  sources: [] as FakeSource[],
  createBufferSource() {
    const source: FakeSource = {
      buffer: null,
      loop: false,
      loopStart: 0,
      loopEnd: 0,
      onended: null,
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
    this.sources.push(source);
    return source;
  },
  destination: {},
  async decodeAudioData() {
    return fakeBuffer();
  },
};

vi.mock('../context', () => ({
  ensureAudioContext: () => context,
  resumeAudioContext: async () => {
    if (context.resumeGate) {
      await context.resumeGate;
    }
    context.state = 'running';
    return true;
  },
}));

function fakeBuffer(overrides: Partial<AudioBuffer> = {}): AudioBuffer {
  return {
    duration: 10,
    sampleRate: 44100,
    numberOfChannels: 2,
    length: 441000,
    ...overrides,
  } as AudioBuffer;
}

async function loadTestFile() {
  await loadFile(new File(['audio-bytes'], 'Test.mp3'));
  expect(engineStore.getSnapshot('file')).not.toBeNull();
}

beforeEach(async () => {
  context.currentTime = 0;
  context.state = 'suspended';
  context.resumeGate = null;
  context.sources = [];
  await loadTestFile();
});

describe('play, pause, stop', () => {
  it('starts playback from the anchor and moves the playhead on the clock', async () => {
    await play();
    expect(engineStore.getSnapshot('transport').status).toBe('playing');
    expect(context.sources).toHaveLength(1);
    context.currentTime += 2.5;
    expect(getPlayheadSec()).toBeCloseTo(2.5);
    // The live playhead is computed, never written to the store.
    expect(engineStore.getSnapshot('transport').positionSec).toBe(0);
  });

  it('does not start a second source when already playing', async () => {
    await play();
    await play();
    expect(context.sources).toHaveLength(1);
  });

  it('pauses and keeps the current position as the new anchor', async () => {
    await play();
    context.currentTime += 3;
    pause();
    const transport = engineStore.getSnapshot('transport');
    expect(transport.status).toBe('paused');
    expect(transport.positionSec).toBeCloseTo(3);
    expect(context.sources[0].stop).toHaveBeenCalled();
  });

  it('does nothing when pausing while not playing', () => {
    pause();
    expect(engineStore.getSnapshot('transport').status).toBe('stopped');
  });

  it('resumes from the paused anchor', async () => {
    await play();
    context.currentTime += 3;
    pause();
    await play();
    expect(engineStore.getSnapshot('transport').positionSec).toBeCloseTo(3);
    expect(context.sources).toHaveLength(2);
  });

  it('stops and returns to the start, silencing the source', async () => {
    await play();
    context.currentTime += 4;
    stop();
    const transport = engineStore.getSnapshot('transport');
    expect(transport.status).toBe('stopped');
    expect(transport.positionSec).toBe(0);
    expect(context.sources[0].stop).toHaveBeenCalled();
  });

  it('togglePlay pauses when playing and plays when stopped', async () => {
    await togglePlay();
    expect(engineStore.getSnapshot('transport').status).toBe('playing');
    await togglePlay();
    expect(engineStore.getSnapshot('transport').status).toBe('paused');
  });

  it('returns to the start when the anchor is at the end of the file', async () => {
    seek(10);
    await play();
    expect(engineStore.getSnapshot('transport').positionSec).toBe(0);
  });

  it('returns to stopped at 0 when the buffer ends on its own', async () => {
    await play();
    context.sources[0].onended?.();
    const transport = engineStore.getSnapshot('transport');
    expect(transport.status).toBe('stopped');
    expect(transport.positionSec).toBe(0);
  });
});

describe('seek', () => {
  it('moves the anchor while idle', () => {
    seek(4);
    expect(engineStore.getSnapshot('transport').positionSec).toBe(4);
    expect(engineStore.getSnapshot('transport').status).toBe('stopped');
  });

  it('clamps the anchor to the file', () => {
    seek(-5);
    expect(engineStore.getSnapshot('transport').positionSec).toBe(0);
    seek(99);
    expect(engineStore.getSnapshot('transport').positionSec).toBe(10);
  });

  it('keeps playing from the new position when seeking while playing', async () => {
    await play();
    context.currentTime += 1;
    seek(6);
    expect(engineStore.getSnapshot('transport').status).toBe('playing');
    expect(engineStore.getSnapshot('transport').positionSec).toBe(6);
    expect(context.sources).toHaveLength(2);
    expect(context.sources[1].start).toHaveBeenCalledWith(0, 6);
  });

  it('keeps the paused status when seeking while paused', async () => {
    await play();
    pause();
    seek(2);
    expect(engineStore.getSnapshot('transport').status).toBe('paused');
    expect(engineStore.getSnapshot('transport').positionSec).toBe(2);
  });

  it('pauses at the end when seeking to the end during playback', async () => {
    await play();
    context.currentTime += 1;
    seek(10);
    const transport = engineStore.getSnapshot('transport');
    expect(transport.status).toBe('paused');
    expect(transport.positionSec).toBe(10);
    // No new source was started at the end (it would finish instantly and
    // its natural end would reset the position to 0).
    expect(context.sources).toHaveLength(1);
    expect(context.sources[0].stop).toHaveBeenCalled();
    expect(getPlayheadSec()).toBe(10);
  });

  it('pauses at the end when seeking past the end during playback', async () => {
    await play();
    seek(99);
    const transport = engineStore.getSnapshot('transport');
    expect(transport.status).toBe('paused');
    expect(transport.positionSec).toBe(10);
  });
});

describe('play-selection', () => {
  it('schedules a stop at the selection end and pauses there', async () => {
    setSelection({ startSec: 2, endSec: 4 });
    await play();
    const source = context.sources[0];
    // Playback started at 0 on a context clock at 0, so the selection end
    // is scheduled 4 s out.
    expect(source.stop).toHaveBeenCalledWith(4);
    source.onended?.();
    const transport = engineStore.getSnapshot('transport');
    expect(transport.status).toBe('paused');
    expect(transport.positionSec).toBe(4);
  });

  it('does not schedule a selection stop when a loop is armed', async () => {
    setSelection({ startSec: 2, endSec: 4 });
    setLoop({ startSec: 2, endSec: 4 });
    await play();
    const source = context.sources[0];
    expect(source.loop).toBe(true);
    expect(source.stop).not.toHaveBeenCalled();
  });

  it('does not stop at the selection end when playback starts after it', async () => {
    setSelection({ startSec: 2, endSec: 4 });
    seek(5);
    await play();
    const source = context.sources[0];
    expect(source.stop).not.toHaveBeenCalled();
    context.currentTime += 2;
    expect(getPlayheadSec()).toBeCloseTo(7);
    source.onended?.();
    expect(engineStore.getSnapshot('transport').status).toBe('stopped');
    expect(engineStore.getSnapshot('transport').positionSec).toBe(0);
  });
});

describe('stop versus a pending play', () => {
  it('stop() while play() waits for the context prevents playback', async () => {
    const gate: { release: () => void } = { release: () => undefined };
    context.resumeGate = new Promise<void>((resolve) => {
      gate.release = resolve;
    });
    const pending = play();
    stop();
    gate.release();
    await pending;
    expect(engineStore.getSnapshot('transport').status).toBe('stopped');
    expect(engineStore.getSnapshot('transport').positionSec).toBe(0);
    expect(context.sources).toHaveLength(0);
  });
});

describe('loop', () => {
  it('sets a loop region, ordered and clamped to the file', () => {
    setLoop({ startSec: 7, endSec: 3 });
    expect(engineStore.getSnapshot('transport').loop).toEqual({
      startSec: 3,
      endSec: 7,
    });
  });

  it('clears the loop on null and on a range too short to loop', () => {
    setLoop({ startSec: 2, endSec: 5 });
    setLoop(null);
    expect(engineStore.getSnapshot('transport').loop).toBeNull();
    setLoop({ startSec: 2, endSec: 2.005 });
    expect(engineStore.getSnapshot('transport').loop).toBeNull();
  });

  it('arms the source loop when starting before the loop end', async () => {
    setLoop({ startSec: 2, endSec: 4 });
    await play();
    const source = context.sources[0];
    expect(source.loop).toBe(true);
    expect(source.loopStart).toBe(2);
    expect(source.loopEnd).toBe(4);
  });

  it('wraps the computed playhead inside the loop', async () => {
    setLoop({ startSec: 2, endSec: 4 });
    seek(1);
    await play();
    context.currentTime += 3.5;
    expect(getPlayheadSec()).toBeCloseTo(2.5);
  });

  it('does not arm the loop when playback starts after the loop end', async () => {
    setLoop({ startSec: 2, endSec: 4 });
    seek(5);
    await play();
    expect(context.sources[0].loop).toBe(false);
    context.currentTime += 2;
    expect(getPlayheadSec()).toBeCloseTo(7);
  });

  it('applies a new loop while playing, from the current position', async () => {
    await play();
    context.currentTime += 1;
    setLoop({ startSec: 0, endSec: 5 });
    expect(engineStore.getSnapshot('transport').positionSec).toBeCloseTo(1);
    expect(engineStore.getSnapshot('transport').loop).toEqual({
      startSec: 0,
      endSec: 5,
    });
    expect(context.sources).toHaveLength(2);
  });
});

describe('loading a new file', () => {
  it('silences the audio that was playing from the old file', async () => {
    await play();
    const oldSource = context.sources[0];
    await loadTestFile();
    expect(oldSource.stop).toHaveBeenCalled();
    expect(engineStore.getSnapshot('transport').status).toBe('stopped');
    expect(engineStore.getSnapshot('transport').positionSec).toBe(0);
  });
});
