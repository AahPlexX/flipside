import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  engineStore,
  getEditedBuffer,
  getOriginalBuffer,
  loadFile,
} from '../engine';

const mocks = vi.hoisted(() => ({
  decodeAudioData: vi.fn(),
}));

vi.mock('../context', () => ({
  ensureAudioContext: () => ({ decodeAudioData: mocks.decodeAudioData }),
}));

function fakeBuffer(overrides: Partial<AudioBuffer> = {}): AudioBuffer {
  return {
    duration: 2,
    sampleRate: 44100,
    numberOfChannels: 2,
    length: 88200,
    ...overrides,
  } as AudioBuffer;
}

beforeEach(() => {
  mocks.decodeAudioData.mockReset();
});

describe('loadFile', () => {
  it('stores the decoded file and resets the session on success', async () => {
    const buffer = fakeBuffer();
    mocks.decodeAudioData.mockResolvedValue(buffer);

    await loadFile(new File(['audio-bytes'], 'First.mp3'));

    expect(engineStore.getSnapshot('file')?.baseName).toBe('First');
    expect(engineStore.getSnapshot('file')?.fileName).toBe('First.mp3');
    expect(engineStore.getSnapshot('load')).toEqual({ phase: 'idle' });
    expect(getOriginalBuffer()).toBe(buffer);
    expect(getEditedBuffer()).toBe(buffer);
    expect(engineStore.getSnapshot('view')).toEqual({
      startSec: 0,
      endSec: 2,
    });
    expect(engineStore.getSnapshot('selection')).toBeNull();
    expect(engineStore.getSnapshot('transport')).toEqual({
      status: 'stopped',
      positionSec: 0,
      loop: null,
    });
  });

  it('keeps the previous file when a load fails', async () => {
    mocks.decodeAudioData.mockResolvedValue(fakeBuffer());
    await loadFile(new File(['audio-bytes'], 'Keep.mp3'));

    mocks.decodeAudioData.mockRejectedValue(
      new Error('Unable to decode audio data'),
    );
    await loadFile(new File(['bad-bytes'], 'Bad.mp3'));

    expect(engineStore.getSnapshot('file')?.baseName).toBe('Keep');
    expect(engineStore.getSnapshot('load')).toEqual({
      phase: 'error',
      error: {
        code: 'decode-failed',
        message: 'Could not decode that file: Unable to decode audio data',
      },
    });
  });

  it('discards a superseded load that finishes late', async () => {
    let resolveFirst: (buffer: AudioBuffer) => void = () => {};
    const firstDecode = new Promise<AudioBuffer>((resolve) => {
      resolveFirst = resolve;
    });
    mocks.decodeAudioData
      .mockImplementationOnce(() => firstDecode)
      .mockResolvedValueOnce(fakeBuffer({ duration: 3 }));

    const first = loadFile(new File(['a'], 'First.mp3'));
    const second = loadFile(new File(['b'], 'Second.mp3'));
    await second;

    expect(engineStore.getSnapshot('file')?.baseName).toBe('Second');

    resolveFirst(fakeBuffer({ duration: 9 }));
    await first;

    expect(engineStore.getSnapshot('file')?.baseName).toBe('Second');
    expect(engineStore.getSnapshot('load')).toEqual({ phase: 'idle' });
    expect(getOriginalBuffer()?.duration).toBe(3);
  });
});
