import { useCallback, useEffect, useRef, useState } from 'react';
import { FileAudio, Upload } from 'lucide-react';

import { formatFileInfo } from '../../engine/decode';
import { engineStore, loadFile } from '../../engine/engine';
import { useKeyedStore } from '../../hooks/useKeyedStore';

/**
 * File intake: picker button + drag-and-drop zone, wired to the engine's
 * loadFile. Shows the decoded file's summary or the load error.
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

  const error = load.error;
  const busy = load.phase === 'loading';

  return (
    <section
      aria-labelledby="load-heading"
      className="rounded-3xl border border-border bg-white/[0.03] p-5 shadow-2xl shadow-black/20 sm:p-8"
    >
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ab-original">
        Phase 3 · Round 1
      </p>
      <h2
        id="load-heading"
        className="mt-3 text-2xl font-black tracking-tight sm:text-3xl"
      >
        Load audio
      </h2>
      <p className="mt-2 max-w-2xl text-base leading-7 text-muted">
        Pick an audio file or drop one anywhere on this panel. It is decoded
        locally in your browser — nothing is uploaded.
      </p>

      <button
        type="button"
        aria-label="Drop an audio file here, or activate to choose a file"
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          handleFiles(event.dataTransfer.files);
        }}
        className={`mt-6 flex w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-dashed px-4 py-10 text-center transition-colors ${
          dragging
            ? 'border-accent bg-accent/10'
            : 'border-border bg-white/[0.02]'
        }`}
      >
        <Upload aria-hidden="true" className="size-8 text-accent" />
        <span className="font-semibold">
          {busy ? 'Decoding…' : 'Drop an audio file, or click to browse'}
        </span>
        <span className="text-sm text-muted">MP3, WAV, M4A, OGG, FLAC…</span>
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac"
        className="sr-only"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = '';
        }}
      />

      <div aria-live="polite" className="mt-4 min-h-6 text-sm">
        {error ? (
          <p role="alert" className="font-semibold text-danger">
            {error.message}
          </p>
        ) : file ? (
          <p className="flex items-center gap-2 text-muted">
            <FileAudio aria-hidden="true" className="size-4 text-accent" />
            <span className="font-semibold text-fg">{formatFileInfo(file)}</span>
          </p>
        ) : busy ? (
          <p className="text-muted">Decoding…</p>
        ) : null}
      </div>
    </section>
  );
}
