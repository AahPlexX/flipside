import { describe, expect, it, vi } from 'vitest';

import {
  decodeAudioFile,
  formatFileInfo,
  stripExtension,
  type AudioDecoder,
} from '../decode';

function fakeBuffer(overrides: Partial<AudioBuffer> = {}): AudioBuffer {
  return {
    duration: 2,
    sampleRate: 44100,
    numberOfChannels: 2,
    length: 88200,
    ...overrides,
  } as AudioBuffer;
}

function decoderResolving(buffer: AudioBuffer): AudioDecoder {
  return { decodeAudioData: vi.fn(async () => buffer) };
}

describe('decodeAudioFile', () => {
  it('decodes a file and reports its info', async () => {
    const buffer = fakeBuffer();
    const decoder = decoderResolving(buffer);

    const result = await decodeAudioFile(
      new File(['audio-bytes'], 'My Song.mp3'),
      decoder,
    );

    if (!result.ok) throw new Error('expected decode to succeed');
    expect(result.buffer).toBe(buffer);
    expect(result.info).toEqual({
      fileName: 'My Song.mp3',
      baseName: 'My Song',
      durationSec: 2,
      decodedSampleRate: 44100,
      sourceSampleRate: null,
      channels: 2,
    });
    expect(formatFileInfo(result.info)).toBe(
      'My Song.mp3 · 2.00s · 44100 Hz · 2 ch',
    );
  });

  it('falls back to "untitled" for a file with no name', async () => {
    const result = await decodeAudioFile(
      new File(['audio-bytes'], ''),
      decoderResolving(fakeBuffer()),
    );

    if (!result.ok) throw new Error('expected decode to succeed');
    expect(result.info.fileName).toBe('untitled');
    expect(result.info.baseName).toBe('untitled');
  });

  it('rejects an empty file without calling the decoder', async () => {
    const decoder = decoderResolving(fakeBuffer());

    const result = await decodeAudioFile(new File([], 'empty.mp3'), decoder);

    expect(result).toEqual({
      ok: false,
      error: {
        code: 'decode-failed',
        message: 'Could not decode that file: it is empty.',
      },
    });
    expect(decoder.decodeAudioData).not.toHaveBeenCalled();
  });

  it('reports a read failure with the underlying message', async () => {
    const unreadable = {
      name: 'broken.mp3',
      size: 10,
      arrayBuffer: () => Promise.reject(new Error('read error')),
    } as unknown as File;

    const result = await decodeAudioFile(
      unreadable,
      decoderResolving(fakeBuffer()),
    );

    expect(result).toEqual({
      ok: false,
      error: {
        code: 'decode-failed',
        message: 'Could not decode that file: read error',
      },
    });
  });

  it('reports a decoder rejection with the underlying message', async () => {
    const decoder: AudioDecoder = {
      decodeAudioData: vi.fn(async () => {
        throw new Error('EncodingError: unable to decode audio data');
      }),
    };

    const result = await decodeAudioFile(
      new File(['audio-bytes'], 'bad.mp3'),
      decoder,
    );

    expect(result).toEqual({
      ok: false,
      error: {
        code: 'decode-failed',
        message:
          'Could not decode that file: EncodingError: unable to decode audio data',
      },
    });
  });

  it('reports a non-Error rejection as an unknown error', async () => {
    const decoder: AudioDecoder = {
      decodeAudioData: vi.fn(() => Promise.reject('nope')),
    };

    const result = await decodeAudioFile(
      new File(['audio-bytes'], 'bad.mp3'),
      decoder,
    );

    expect(result).toEqual({
      ok: false,
      error: {
        code: 'decode-failed',
        message: 'Could not decode that file: unknown error',
      },
    });
  });

  it('rejects a decoded buffer with no samples', async () => {
    const result = await decodeAudioFile(
      new File(['audio-bytes'], 'silent.mp3'),
      decoderResolving(fakeBuffer({ length: 0, duration: 0 })),
    );

    expect(result).toEqual({
      ok: false,
      error: {
        code: 'decode-failed',
        message: 'Could not decode that file: it contains no audio.',
      },
    });
  });

  it('rejects a decoded buffer with no channels', async () => {
    const result = await decodeAudioFile(
      new File(['audio-bytes'], 'silent.mp3'),
      decoderResolving(fakeBuffer({ numberOfChannels: 0 })),
    );

    expect(result).toEqual({
      ok: false,
      error: {
        code: 'decode-failed',
        message: 'Could not decode that file: it contains no audio.',
      },
    });
  });

  it('supports a callback-only decoder that returns no promise', async () => {
    const buffer = fakeBuffer();
    const decoder = {
      decodeAudioData: vi.fn(
        (_data: ArrayBuffer, onSuccess?: (decoded: AudioBuffer) => void) => {
          onSuccess?.(buffer);
          return undefined;
        },
      ),
    } as unknown as AudioDecoder;

    const result = await decodeAudioFile(
      new File(['audio-bytes'], 'Legacy.mp3'),
      decoder,
    );

    if (!result.ok) throw new Error('expected decode to succeed');
    expect(result.buffer).toBe(buffer);
    expect(result.info.baseName).toBe('Legacy');
  });

  it('reports a callback-only decoder error without throwing', async () => {
    const decoder = {
      decodeAudioData: vi.fn(
        (
          _data: ArrayBuffer,
          _onSuccess?: (decoded: AudioBuffer) => void,
          onError?: (error: DOMException | null) => void,
        ) => {
          onError?.(null);
          return undefined;
        },
      ),
    } as unknown as AudioDecoder;

    const result = await decodeAudioFile(
      new File(['audio-bytes'], 'Legacy.mp3'),
      decoder,
    );

    expect(result).toEqual({
      ok: false,
      error: {
        code: 'decode-failed',
        message: 'Could not decode that file: unknown error',
      },
    });
  });
});

describe('stripExtension', () => {
  it('strips only the final extension', () => {
    expect(stripExtension('my.song.mp3')).toBe('my.song');
  });

  it('leaves a name with no extension unchanged', () => {
    expect(stripExtension('noext')).toBe('noext');
  });

  it('treats a leading dot as part of the name', () => {
    expect(stripExtension('.hidden')).toBe('.hidden');
  });

  it('treats a trailing dot as part of the name', () => {
    expect(stripExtension('trailing.')).toBe('trailing.');
  });
});
