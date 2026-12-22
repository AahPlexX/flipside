import { useEffect, useState } from 'react';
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
import { isInteractiveTarget } from '../../lib/keyboard';

/** The time readout refreshes this often while audio plays. */
const READOUT_INTERVAL_MS = 250;

/**
 * Play/pause, stop, loop, and the position readout. Also owns the global
 * Space shortcut. Renders nothing until a file is loaded.
 */
export default function TransportBar() {
  const file = useKeyedStore(engineStore, 'file');
  const transport = useKeyedStore(engineStore, 'transport');
  const selection = useKeyedStore(engineStore, 'selection');
  const playing = transport.status === 'playing';

  /* The playhead is computed, not stored, so nothing re-renders this
   * component as it moves. Tick four times a second while playing. */
  const [, setReadoutTick] = useState(0);
  useEffect(() => {
    if (!playing) {
      return;
    }
    const timer = window.setInterval(
      () => setReadoutTick((tick) => tick + 1),
      READOUT_INTERVAL_MS,
    );
    return () => window.clearInterval(timer);
  }, [playing]);

  /* Space plays or pauses from anywhere on the page, except inside a
   * control that uses Space itself (buttons, inputs, links). The waveform
   * handles its own Space key. */
  useEffect(() => {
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
  }, []);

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
          {formatTime(getPlayheadSec())}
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
