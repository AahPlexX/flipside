import { ArrowLeftRight } from 'lucide-react';

import LoadPanel from './features/load/LoadPanel';
import TransportBar from './features/transport/TransportBar';
import WaveformPanel from './features/waveform/WaveformPanel';

export default function App() {
  return (
    <div className="bg-surface text-fg">
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-surface"
        href="#main"
      >
        Skip to editor workspace
      </a>

      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-10 place-items-center rounded-2xl bg-accent font-black text-surface"
            >
              F
            </span>
            <div>
              <p className="text-lg font-bold leading-tight tracking-tight">Flipside</p>
              <p className="text-sm leading-tight text-muted">MP3 Editor</p>
            </div>
          </div>

          <p className="hidden items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm text-muted sm:flex">
            <ArrowLeftRight aria-hidden="true" className="size-4 text-accent" />
            Edited / Original A/B
          </p>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <section
          aria-labelledby="workspace-heading"
          className="rounded-3xl border border-border bg-white/[0.03] p-5 shadow-2xl shadow-black/20 sm:p-8"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ab-original">
            In development
          </p>
          <h1
            id="workspace-heading"
            className="mt-3 max-w-2xl text-3xl font-black tracking-tight sm:text-5xl"
          >
            Editor workspace
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted sm:text-lg">
            Loading, the waveform, selection, zoom, and playback — including
            loop and play-selection — work today. The Edited / Original
            comparison, processing chain, buffer edits, and export tools are
            being ported into this workspace in the implementation rounds
            that follow.
          </p>

          <fieldset
            aria-label="What Flipside compares"
            className="mt-8 grid min-w-0 gap-3 sm:grid-cols-3"
          >
            <div className="rounded-2xl border border-border p-4">
              <p className="font-semibold text-ab-edited">Edited</p>
              <p className="mt-1 text-sm text-muted">Your working version.</p>
            </div>
            <div className="rounded-2xl border border-border p-4">
              <p className="font-semibold text-ab-original">Original</p>
              <p className="mt-1 text-sm text-muted">The untouched source.</p>
            </div>
            <div className="rounded-2xl border border-border p-4">
              <p className="font-semibold text-accent">Local only</p>
              <p className="mt-1 text-sm text-muted">Audio stays in your browser.</p>
            </div>
          </fieldset>
        </section>

        <div className="mt-6 space-y-6">
          <LoadPanel />
          <TransportBar />
          <WaveformPanel />
        </div>
      </main>
    </div>
  );
}
