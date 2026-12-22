import { useCallback, useEffect, useRef, useState } from 'react';
import { FileAudio, Upload } from 'lucide-react';

import { formatFileInfo } from '../../engine/decode';
import { engineStore, loadFile } from '../../engine/engine';
import { useKeyedStore } from '../../hooks/useKeyedStore';

/** Decoded audio above this size gets a memory warning. */
const LARGE_DECODED_BYTES = 512 * 1024 * 1024;

/** Decoded audio is 32-bit float: 4 bytes per sample per channel. */
const BYTES_PER_SAMPLE = 4;

/**
 * File intake: picker button + drag-and-drop zone, wired to the engine's
 * loadFile. Shows the decoded file's summary and any load error.
 */
export default function LoadPanel() {
  const load = useKeyedStore(engineStore, 'load');
  const file = useKeyedStore(engineStore, 'file');
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  /* A drop that misses the zone must never navigate the tab away (the
   * browser would open the dropped file). Swallow window-level dragover
   * and drop for as long as this panel is mounted. */
  useEffect(() => {
    const preventDefault = (event: DragEvent) => event.preventDefault();
    window.addEventListener('dragover', preventDefault);
    window.addEventListener('drop', preventDefault);
    return () => {
      window.removeEventListener('dragover', preventDefault);
      window.removeEventListener('drop', preventDefault);
    };
  }, []);

  const handleFiles = useCallback((files: FileList | null) => {
    const next = files?.[0];
    if (next) {
      void loadFile(next);
    }
  }, []);

  const error = load.phase === 'error' ? load.error : null;
  const busy = load.phase === 'loading';

  const decodedBytes = file
    ? file.durationSec * file.decodedSampleRate * file.channels * BYTES_PER_SAMPLE
    : 0;
  const decodedMegabytes = Math.round(decodedBytes / (1024 * 1024));

  return (
    <section
      aria-labelledby="load-heading"
      className="rounded-3xl border border-border bg-white/[0.03] p-5 shadow-2xl shadow-black/20 sm:p-8"
    >
      <h2
        id="load-heading"
        className="text-2xl font-black tracking-tight sm:text-3xl"
      >
        Load audio
      </h2>
      <p className="mt-2 max-w-2xl text-base leading-7 text-muted">
        Pick an audio file, or drop one on the area below. It is decoded
        locally in your browser — nothing is uploaded.
      </p>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          if (event.dataTransfer.types.includes('Files')) {
            setDragging(true);
          }
        }}
        onDragLeave={(event) => {
          const next = event.relatedTarget;
          if (next instanceof Node && event.currentTarget.contains(next)) {
            return;
          }
          setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          handleFiles(event.dataTransfer.files);
        }}
        className={`mt-6 flex w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border px-4 py-10 text-center transition-colors ${
          dragging
            ? 'border-solid border-accent bg-accent/10'
            : 'border-dashed border-border bg-white/[0.02]'
        }`}
      >
        <Upload aria-hidden="true" className="size-8 text-accent" />
        <span className="font-semibold">
          {busy ? 'Decoding…' : 'Drop an audio file here, or click to browse'}
        </span>
        <span className="text-sm text-muted">MP3, WAV, M4A, OGG, FLAC…</span>
      </button>

      <input
        ref={inputRef}
        type="file"
        hidden
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = '';
        }}
      />

      <div className="mt-4 space-y-2 text-sm">
        <output className="flex min-h-6 items-center gap-2 text-muted">
          {busy ? (
            'Decoding…'
          ) : file ? (
            <>
              <FileAudio aria-hidden="true" className="size-4 text-accent" />
              <span className="font-semibold text-fg">
                {formatFileInfo(file)}
              </span>
            </>
          ) : null}
        </output>
        {decodedBytes > LARGE_DECODED_BYTES ? (
          <p className="text-ab-original">
            Large file: about {decodedMegabytes} MB of memory once decoded.
            Editing may be slow on this device.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="font-semibold text-danger">
            {error.message}
            {file ? ' The previously loaded file is still open.' : ''}
          </p>
        ) : null}
      </div>
    </section>
  );
}
