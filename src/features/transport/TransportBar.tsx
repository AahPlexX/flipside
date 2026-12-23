import { useEffect, useRef } from 'react';
import { Pause, Play, Repeat, Square } from 'lucide-react';

import Button from '../../components/ui/Button';
import { engineStore } from '../../engine/engine';
import {
  getPlayheadSec,
  setLoop,
  stop,
  togglePlay,
} from '../../engine/transport';
import { useKeyedStore } from '../../hooks/useKeyedStore';
import { formatTime } from '../../lib/formatTime';
import { subscribeFrame } from '../../lib/frameLoop';
import { isInteractiveTarget } from '../../lib/keyboard';

/** The timecode is rewritten at most this often while audio plays. */
const TIMECODE_UPDATE_GAP_MS = 100;

/**
 * Play/pause, stop, loop, and the position readout. Also owns the global
 * Space shortcut. Renders nothing until a file is loaded.
 */
export default function TransportBar() {
  const file = useKeyedStore(engineStore, 'file');
  const transport = useKeyedStore(engineStore, 'transport');
  const selection = useKeyedStore(engineStore, 'selection');
  const playing = transport.status === 'playing';

  /* ADR D3: the playhead is computed, not stored, and never enters React
   * state. While playing, the shared frame loop rewrites the timecode
   * span's textContent about ten times a second; this component does not
   * re-render as the playhead moves. */
  const timecodeRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!playing) {
      return;
    }
    let lastUpdateMs = 0;
    return subscribeFrame((nowMs) => {
      if (nowMs - lastUpdateMs < TIMECODE_UPDATE_GAP_MS) {
        return;
      }
      lastUpdateMs = nowMs;
      const span = timecodeRef.current;
      if (span) {
        span.textContent = formatTime(getPlayheadSec());
      }
    });
  }, [playing]);

  /* Space plays or pauses from anywhere on the page, except inside a
   * control that uses Space itself (buttons, inputs, links). The waveform
   * handles its own Space key. The shortcut exists only while a file is
   * loaded — before that, Space must keep its ordinary job (scrolling). */
  useEffect(() => {
    if (!file) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      const modified = event.ctrlKey || event.metaKey || event.altKey;
      if (event.code !== 'Space' || event.repeat || modified) {
        return;
      }
      if (isInteractiveTarget(event.target)) {
        return;
      }
      event.preventDefault();
      void togglePlay();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [file]);

  if (!file) {
    return null;
  }

  const durationSec = file.durationSec;
  const loop = transport.loop;

  function toggleLoop() {
    if (loop) {
      setLoop(null);
    } else {
      setLoop(selection ?? { startSec: 0, endSec: durationSec });
    }
  }

  return (
    <section
      aria-labelledby="transport-heading"
      className="rounded-3xl border border-border bg-white/[0.03] p-5 shadow-2xl shadow-black/20 sm:px-8"
    >
      <h2 id="transport-heading" className="sr-only">
        Transport
      </h2>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" onClick={() => void togglePlay()}>
          {playing ? (
            <Pause aria-hidden="true" className="size-4" />
          ) : (
            <Play aria-hidden="true" className="size-4" />
          )}
          {playing ? 'Pause' : 'Play'}
        </Button>
        <Button onClick={stop}>
          <Square aria-hidden="true" className="size-4" />
          Stop
        </Button>
        <Button aria-pressed={loop !== null} onClick={toggleLoop}>
          <Repeat aria-hidden="true" className="size-4" />
          Loop
        </Button>

        <p className="ml-auto font-mono text-lg tabular-nums">
          <span className="sr-only">Position </span>
          <span ref={timecodeRef}>{formatTime(getPlayheadSec())}</span>
          <span className="text-muted"> / {formatTime(durationSec)}</span>
        </p>
      </div>

      <p className="mt-3 text-sm text-muted">
        {loop
          ? `Looping ${formatTime(loop.startSec)} – ${formatTime(loop.endSec)}.`
          : selection
            ? 'Loop will repeat the selection.'
            : 'Loop will repeat the whole file.'}
      </p>
    </section>
  );
}
