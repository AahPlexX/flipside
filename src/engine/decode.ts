/**
 * File intake: reads a user-supplied file and decodes it to an AudioBuffer.
 *
 * `decodeAudioFile` NEVER throws — every failure is reported as a
 * `DecodeResult` with a user-readable message, because the load UI has
 * nothing useful to do with a raw exception.
 */

import type { FileInfo, LoadError } from './types';

/**
 * Anything that can decode compressed audio to an AudioBuffer. An
 * `AudioContext` satisfies this structurally; tests substitute a fake.
 *
 * Both calling conventions are supported: modern browsers return a promise,
 * while legacy WebKit (`webkitAudioContext`, which `context.ts` falls back
 * to) only invokes the callbacks and returns nothing.
 */
export type AudioDecoder = {
  decodeAudioData: (
    data: ArrayBuffer,
    onSuccess?: (buffer: AudioBuffer) => void,
    onError?: (error: DOMException) => void,
  ) => Promise<AudioBuffer>;
};

export type DecodeResult =
  | { ok: true; buffer: AudioBuffer; info: FileInfo }
  | { ok: false; error: LoadError };

function failure(message: string): DecodeResult {
  return { ok: false, error: { code: 'decode-failed', message } };
}

function describeError(err: unknown): string {
  return err instanceof Error ? err.message : 'unknown error';
}

/**
 * Runs the decoder through both conventions at once. Whichever settles
 * first wins; the second settlement of a promise is a no-op, so a browser
 * that both calls back and returns a promise is harmless.
 */
function runDecoder(
  decoder: AudioDecoder,
  data: ArrayBuffer,
): Promise<AudioBuffer> {
  return new Promise<AudioBuffer>((resolve, reject) => {
    const pending: unknown = decoder.decodeAudioData(data, resolve, reject);
    if (pending instanceof Promise) {
      pending.then(resolve, reject);
    }
  });
}

/**
 * Strips the final extension from a file name. A leading dot (`.hidden`) and
 * a trailing dot (`trailing.`) are part of the name, not an extension.
 */
export function stripExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  if (dot > 0 && dot < fileName.length - 1) {
    return fileName.slice(0, dot);
  }
  return fileName;
}

/** One-line human summary of a decoded file, for the load panel. */
export function formatFileInfo(info: FileInfo): string {
  return `${info.fileName} · ${info.durationSec.toFixed(2)}s · ${info.decodedSampleRate} Hz · ${info.channels} ch`;
}

export async function decodeAudioFile(
  file: File,
  decoder: AudioDecoder,
): Promise<DecodeResult> {
  if (file.size === 0) {
    return failure('Could not decode that file: it is empty.');
  }

  let data: ArrayBuffer;
  try {
    data = await file.arrayBuffer();
  } catch (err) {
    return failure(`Could not decode that file: ${describeError(err)}`);
  }

  let buffer: AudioBuffer;
  try {
    buffer = await runDecoder(decoder, data);
  } catch (err) {
    return failure(`Could not decode that file: ${describeError(err)}`);
  }

  if (!buffer || buffer.length === 0 || buffer.numberOfChannels === 0) {
    return failure('Could not decode that file: it contains no audio.');
  }

  const fileName = file.name || 'untitled';
  const info: FileInfo = {
    fileName,
    baseName: stripExtension(fileName),
    durationSec: buffer.duration,
    decodedSampleRate: buffer.sampleRate,
    sourceSampleRate: null,
    channels: buffer.numberOfChannels,
  };

  return { ok: true, buffer, info };
}
