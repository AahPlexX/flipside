import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  engineStore,
  getEditedBuffer,
  loadFile,
  setSelection,
  setView,
} from '../engine';
import { MIN_VIEW_SPAN_SEC } from '../timeline';

function fakeBuffer(overrides: Partial<AudioBuffer> = {}): AudioBuffer {
  return {
    duration: 10,
    sampleRate: 44100,
    numberOfChannels: 2,
    length: 441000,
    ...overrides,
  } as AudioBuffer;
}

const decodedBuffer = fakeBuffer();

/**
 * Resolvers for decodes the test wants to complete by hand, keyed by the
 * file's byte content. A decode whose content starts with `defer` waits
 * here until the test resolves it; content starting with `bad` rejects.
 */
const decodeResolvers = new Map<string, (buffer: AudioBuffer) => void>();

vi.mock('../context', () => ({
  ensureAudioContext: () => ({
    decodeAudioData: (data: ArrayBuffer) => {
      const text = new TextDecoder().decode(data);
      if (text.startsWith('bad')) {
        return Promise.reject(new Error('not audio data'));
      }
      if (text.startsWith('defer')) {
        return new Promise<AudioBuffer>((resolve) => {
          decodeResolvers.set(text, resolve);
        });
      }
      return Promise.resolve(decodedBuffer);
    },
  }),
}));

beforeEach(() => {
  decodeResolvers.clear();
  engineStore.set('file', null);
  engineStore.set('selection', null);
  engineStore.set('view', null);
  engineStore.set('load', { phase: 'idle' });
  engineStore.set('transport', { status: 'stopped', positionSec: 0, loop: null });
});

describe('before a file is loaded', () => {
  it('ignores setSelection and setView', () => {
    setSelection({ startSec: 1, endSec: 2 });
    setView({ startSec: 1, endSec: 3 });
    expect(engineStore.getSnapshot('selection')).toBeNull();
    expect(engineStore.getSnapshot('view')).toBeNull();
  });
});

describe('loadFile', () => {
  it('loads a file and resets the session, with load idle last', async () => {
    engineStore.set('selection', { startSec: 1, endSec: 2 });
    await loadFile(new File(['audio-bytes'], 'My Song.mp3'));
    expect(engineStore.getSnapshot('file')).toEqual({
      fileName: 'My Song.mp3',
      baseName: 'My Song',
      durationSec: 10,
      decodedSampleRate: 44100,
      sourceSampleRate: null,
      channels: 2,
    });
    expect(engineStore.getSnapshot('selection')).toBeNull();
    expect(engineStore.getSnapshot('view')).toEqual({ startSec: 0, endSec: 10 });
    expect(engineStore.getSnapshot('transport')).toEqual({
      status: 'stopped',
      positionSec: 0,
      loop: null,
    });
    expect(engineStore.getSnapshot('load')).toEqual({ phase: 'idle' });
    expect(getEditedBuffer()).toBe(decodedBuffer);
  });

  it('keeps the previous file and session when decoding fails', async () => {
    await loadFile(new File(['audio-bytes'], 'Good.mp3'));
    setSelection({ startSec: 2, endSec: 4 });
    setView({ startSec: 2, endSec: 4 });

    // A real failing load: the decoder rejects this file's bytes.
    await loadFile(new File(['bad-bytes'], 'Bad.mp3'));

    expect(engineStore.getSnapshot('load')).toEqual({
      phase: 'error',
      error: {
        code: 'decode-failed',
        message: 'Could not decode that file: not audio data',
      },
    });
    // File, selection, view, and buffer all survive the failed load.
    expect(engineStore.getSnapshot('file')?.fileName).toBe('Good.mp3');
    expect(engineStore.getSnapshot('selection')).toEqual({
      startSec: 2,
      endSec: 4,
    });
    expect(engineStore.getSnapshot('view')).toEqual({
      startSec: 2,
      endSec: 4,
    });
    expect(getEditedBuffer()).toBe(decodedBuffer);
  });

  it('reports a decode failure as an error state, keeping the old file', async () => {
    await loadFile(new File(['audio-bytes'], 'Good.mp3'));
    // Simulate a decode failure by loading an empty file.
    await loadFile(new File([], 'Empty.mp3'));
    expect(engineStore.getSnapshot('file')?.fileName).toBe('Good.mp3');
    expect(engineStore.getSnapshot('load')).toEqual({
      phase: 'error',
      error: {
        code: 'decode-failed',
        message: 'Could not decode that file: it is empty.',
      },
    });
  });

  it('discards a superseded load', async () => {
    const firstBuffer = fakeBuffer();
    const secondBuffer = fakeBuffer();
    const first = loadFile(new File(['defer-first'], 'First.mp3'));
    const second = loadFile(new File(['defer-second'], 'Second.mp3'));
    await vi.waitFor(() => expect(decodeResolvers.size).toBe(2));

    // Resolve the SECOND load first, then the stale first one. Without
    // the generation-token guard, the first load's late result would land
    // on top and this test would see First.mp3 / firstBuffer instead.
    decodeResolvers.get('defer-second')?.(secondBuffer);
    await second;
    expect(engineStore.getSnapshot('file')?.fileName).toBe('Second.mp3');

    decodeResolvers.get('defer-first')?.(firstBuffer);
    await first;
    expect(engineStore.getSnapshot('file')?.fileName).toBe('Second.mp3');
    expect(getEditedBuffer()).toBe(secondBuffer);
  });

  it('clears the selection and resets the view on a new file', async () => {
    await loadFile(new File(['audio-bytes'], 'First.mp3'));
    setSelection({ startSec: 2, endSec: 4 });
    setView({ startSec: 2, endSec: 4 });
    await loadFile(new File(['audio-bytes'], 'Second.mp3'));
    expect(engineStore.getSnapshot('selection')).toBeNull();
    expect(engineStore.getSnapshot('view')).toEqual({ startSec: 0, endSec: 10 });
  });
});

describe('setSelection', () => {
  beforeEach(async () => {
    await loadFile(new File(['audio-bytes'], 'Test.mp3'));
  });

  it('orders and stores a selection', () => {
    setSelection({ startSec: 6, endSec: 2 });
    expect(engineStore.getSnapshot('selection')).toEqual({
      startSec: 2,
      endSec: 6,
    });
  });

  it('clamps a selection to the file', () => {
    setSelection({ startSec: -5, endSec: 50 });
    expect(engineStore.getSnapshot('selection')).toEqual({
      startSec: 0,
      endSec: 10,
    });
  });

  it('clears the selection on null and on an empty range', () => {
    setSelection({ startSec: 2, endSec: 5 });
    setSelection(null);
    expect(engineStore.getSnapshot('selection')).toBeNull();
    setSelection({ startSec: 4, endSec: 4 });
    expect(engineStore.getSnapshot('selection')).toBeNull();
  });

  it('does nothing for a range past the end of the file', () => {
    setSelection({ startSec: 12, endSec: 15 });
    expect(engineStore.getSnapshot('selection')).toBeNull();
  });
});

describe('setView', () => {
  beforeEach(async () => {
    await loadFile(new File(['audio-bytes'], 'Test.mp3'));
  });

  it('stores a view inside the file', () => {
    setView({ startSec: 2, endSec: 4 });
    expect(engineStore.getSnapshot('view')).toEqual({ startSec: 2, endSec: 4 });
  });

  it('keeps the view inside the file', () => {
    setView({ startSec: 9, endSec: 12 });
    expect(engineStore.getSnapshot('view')).toEqual({ startSec: 7, endSec: 10 });
  });

  it('keeps the view no narrower than the minimum span', () => {
    setView({ startSec: 2, endSec: 2.001 });
    const view = engineStore.getSnapshot('view');
    expect((view?.endSec ?? 0) - (view?.startSec ?? 0)).toBeCloseTo(MIN_VIEW_SPAN_SEC);
  });
});
