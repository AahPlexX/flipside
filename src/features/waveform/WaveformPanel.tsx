import { useId } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';

import Button from '../../components/ui/Button';
import { engineStore, setView } from '../../engine/engine';
import {
  ZOOM_STEP,
  fullView,
  isFullView,
  viewForRange,
  zoomView,
} from '../../engine/timeline';
import { getPlayheadSec } from '../../engine/transport';
import { useKeyedStore } from '../../hooks/useKeyedStore';
import { formatTime } from '../../lib/formatTime';
import WaveformCanvas from './WaveformCanvas';

/**
 * The waveform section: zoom controls, the waveform, a scroll bar for the
 * zoomed view, and the selection readout. Renders nothing until a file is
 * loaded.
 */
export default function WaveformPanel() {
  const file = useKeyedStore(engineStore, 'file');
  const view = useKeyedStore(engineStore, 'view');
  const selection = useKeyedStore(engineStore, 'selection');
  const hintId = useId();

  if (!file || !view) {
    return null;
  }

  const durationSec = file.durationSec;
  const spanSec = view.endSec - view.startSec;
  const showsWholeFile = isFullView(view, durationSec);

  /** Zoom around the playhead when it is visible, else the view centre. */
  function zoomBy(factor: number) {
    if (!view) {
      return;
    }
    const playheadSec = getPlayheadSec();
    const playheadVisible =
      playheadSec >= view.startSec && playheadSec <= view.endSec;
    const focusSec = playheadVisible ? playheadSec : view.startSec + spanSec / 2;
    setView(zoomView(view, factor, focusSec, durationSec));
  }

  return (
    <section
      aria-labelledby="waveform-heading"
      className="rounded-3xl border border-border bg-white/[0.03] p-5 shadow-2xl shadow-black/20 sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="waveform-heading"
          className="text-2xl font-black tracking-tight sm:text-3xl"
        >
          Waveform
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button aria-label="Zoom out" onClick={() => zoomBy(ZOOM_STEP)}>
            <ZoomOut aria-hidden="true" className="size-4" />
          </Button>
          <Button aria-label="Zoom in" onClick={() => zoomBy(1 / ZOOM_STEP)}>
            <ZoomIn aria-hidden="true" className="size-4" />
          </Button>
          <Button onClick={() => setView(fullView(durationSec))}>Fit all</Button>
          <Button
            disabled={!selection}
            onClick={() => {
              if (selection) {
                setView(viewForRange(selection, durationSec));
              }
            }}
          >
            Zoom to selection
          </Button>
        </div>
      </div>

      <WaveformCanvas file={file} view={view} hintId={hintId} />

      <input
        type="range"
        aria-label="Scroll waveform"
        min={0}
        max={Math.max(0, durationSec - spanSec)}
        step="any"
        value={view.startSec}
        disabled={showsWholeFile}
        onChange={(event) => {
          const startSec = Number(event.target.value);
          setView({ startSec, endSec: startSec + spanSec });
        }}
        className="mt-3 w-full accent-accent disabled:opacity-40"
      />

      <div className="mt-3 flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm text-muted">
        <p>
          Showing{' '}
          <span className="font-mono tabular-nums text-fg">
            {formatTime(view.startSec)} – {formatTime(view.endSec)}
          </span>
        </p>
        <p>
          {selection ? (
            <>
              Selection{' '}
              <span className="font-mono tabular-nums text-fg">
                {formatTime(selection.startSec)} – {formatTime(selection.endSec)}
              </span>{' '}
              ({formatTime(selection.endSec - selection.startSec)} long)
            </>
          ) : (
            'No selection'
          )}
        </p>
      </div>

      <p id={hintId} className="mt-3 text-sm leading-6 text-muted">
        Click to move the playhead; drag to select. Keyboard: Left and Right
        arrows move the playhead, Shift with an arrow selects, Home and End
        jump to the ends, Page Up and Page Down move further, plus and minus
        zoom, Control or Command with A selects everything, Escape clears the
        selection, and Space plays or pauses.
      </p>
    </section>
  );
}
