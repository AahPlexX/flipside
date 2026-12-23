import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';

import { getPeakColumns } from '../../engine/analysis/peaks';
import {
  engineStore,
  getEditedBuffer,
  setSelection,
  setView,
} from '../../engine/engine';
import {
  ZOOM_STEP,
  clamp,
  panView,
  selectionBetween,
  viewIncluding,
  xToTime,
  zoomView,
} from '../../engine/timeline';
import { getPlayheadSec, seek, togglePlay } from '../../engine/transport';
import type { FileInfo, ViewRange } from '../../engine/types';
import { useKeyedStore } from '../../hooks/useKeyedStore';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { formatTime } from '../../lib/formatTime';
import { subscribeFrame } from '../../lib/frameLoop';
import { drawWaveform } from './drawWaveform';
import { readWaveformColors } from './waveformColors';

/** A press must travel this far before it counts as a drag, not a click. */
const DRAG_THRESHOLD_PX = 3;

/** With reduced motion, the playhead steps four times a second. */
const REDUCED_MOTION_FRAME_GAP_MS = 250;

/** The accessible slider tracks the live playhead about ten times a second. */
const SLIDER_UPDATE_GAP_MS = 100;

type Drag = {
  /** Only this pointer's events belong to the drag. */
  pointerId: number;
  anchorSec: number;
  startClientX: number;
  moved: boolean;
};

type WaveformCanvasProps = {
  file: FileInfo;
  view: ViewRange;
  /** Id of the element that describes the keyboard controls. */
  hintId: string;
};

/**
 * The waveform itself: a canvas for the picture and pointer input, with an
 * invisible native range input on top for keyboard and screen-reader
 * input. The range input is the accessible control; the canvas is hidden
 * from assistive technology.
 */
export default function WaveformCanvas({ file, view, hintId }: WaveformCanvasProps) {
  const selection = useKeyedStore(engineStore, 'selection');
  const transport = useKeyedStore(engineStore, 'transport');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<Drag | null>(null);
  /* The fixed end of the selection; the playhead is the moving end. */
  const selectionAnchorRef = useRef(0);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const durationSec = file.durationSec;

  /* Track the canvas's CSS size so the drawing matches the layout. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const observer = new ResizeObserver(() => {
      setSize({ width: canvas.clientWidth, height: canvas.clientHeight });
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  /* Draw. One paint whenever anything visible changes; while playing, a
   * frame loop repaints the moving playhead and turns the page when the
   * playhead leaves the visible range. */
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    const buffer = getEditedBuffer();
    if (!canvas || !context || !buffer || size.width === 0 || size.height === 0) {
      return;
    }

    const pixelRatio = window.devicePixelRatio || 1;
    const widthPx = Math.round(size.width * pixelRatio);
    const heightPx = Math.round(size.height * pixelRatio);
    if (canvas.width !== widthPx) canvas.width = widthPx;
    if (canvas.height !== heightPx) canvas.height = heightPx;

    const columns = getPeakColumns(
      buffer,
      Math.round(view.startSec * buffer.sampleRate),
      Math.round(view.endSec * buffer.sampleRate),
      widthPx,
    );
    const colors = readWaveformColors(canvas);

    const draw = () => {
      drawWaveform(context, {
        widthPx,
        heightPx,
        pixelRatio,
        columns,
        view,
        selection,
        loop: transport.loop,
        playheadSec: getPlayheadSec(),
        colors,
      });
    };

    draw();
    if (transport.status !== 'playing') {
      return;
    }

    const isVisible = (sec: number) => sec >= view.startSec && sec <= view.endSec;

    /* Follow the playhead only when it LEAVES this view. If the user has
     * scrolled away from it, it starts out not visible and the view stays
     * where they put it. */
    let playheadWasVisible = isVisible(getPlayheadSec());

    const minFrameGapMs = reducedMotion ? REDUCED_MOTION_FRAME_GAP_MS : 0;
    let lastDrawMs = 0;
    let lastSliderMs = 0;

    /* One shared frame loop drives every subscriber (ADR D3). */
    return subscribeFrame((nowMs) => {
      if (nowMs - lastDrawMs >= minFrameGapMs) {
        lastDrawMs = nowMs;
        draw();

        const playheadSec = getPlayheadSec();
        const visible = isVisible(playheadSec);
        if (!visible && playheadWasVisible) {
          setView(viewIncluding(view, playheadSec, file.durationSec));
        }
        playheadWasVisible = visible;
      }

      /* The slider's value and value text track the LIVE playhead, not
       * the stored anchor: an assistive-technology increment fires
       * onChange from the input's current value, and a stale anchor
       * would seek playback back to where it started. Updated
       * imperatively, about ten times a second (ADR D3). */
      if (nowMs - lastSliderMs >= SLIDER_UPDATE_GAP_MS) {
        lastSliderMs = nowMs;
        const slider = sliderRef.current;
        if (slider) {
          const playheadSec = getPlayheadSec();
          const currentSelectionText = selection
            ? `Selection ${formatTime(selection.startSec)} to ${formatTime(selection.endSec)}.`
            : 'No selection.';
          slider.value = String(playheadSec);
          slider.setAttribute(
            'aria-valuetext',
            `Playhead ${formatTime(playheadSec)} of ${formatTime(durationSec)}. ${currentSelectionText}`,
          );
        }
      }
    });
  }, [file, view, selection, transport, size, reducedMotion, durationSec]);

  /* When playback starts, the playhead must be on screen. After Stop it
   * sits at 0, which can be outside a zoomed view, and the draw loop's
   * follow logic only turns the page for a playhead it has already seen
   * visible — so bring it into view here, once, at the transition. */
  const wasPlayingRef = useRef(false);
  useEffect(() => {
    const playing = transport.status === 'playing';
    const justStarted = playing && !wasPlayingRef.current;
    wasPlayingRef.current = playing;
    if (!justStarted) {
      return;
    }
    const playheadSec = getPlayheadSec();
    if (playheadSec < view.startSec || playheadSec > view.endSec) {
      setView(viewIncluding(view, playheadSec, durationSec));
    }
  }, [transport.status, view, durationSec]);

  /* Wheel: Ctrl/Cmd + wheel (and trackpad pinch) zooms at the pointer;
   * a sideways wheel scrolls. A plain vertical wheel is left to the page.
   * Registered natively because React's wheel listener cannot cancel. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const handleWheel = (event: WheelEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const focusSec = xToTime(event.clientX - rect.left, view, rect.width);
        const factor = clamp(Math.exp(event.deltaY * 0.005), 0.5, 2);
        setView(zoomView(view, factor, focusSec, durationSec));
      } else if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        event.preventDefault();
        const spanSec = view.endSec - view.startSec;
        setView(panView(view, (event.deltaX / rect.width) * spanSec, durationSec));
      }
    };
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [view, durationSec]);

  function timeAtPointer(event: PointerEvent<HTMLCanvasElement>): number {
    const rect = event.currentTarget.getBoundingClientRect();
    return xToTime(event.clientX - rect.left, view, rect.width);
  }

  /** The fixed end for a Shift action: the existing one, else the playhead. */
  function currentAnchorSec(): number {
    return selection ? selectionAnchorRef.current : getPlayheadSec();
  }

  /* Pressing the mouse on the canvas (which cannot hold focus) would take
   * keyboard focus away from the slider that handlePointerDown focuses. */
  function handleMouseDown(event: MouseEvent<HTMLCanvasElement>) {
    event.preventDefault();
  }

  function handlePointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    sliderRef.current?.focus({ preventScroll: true });

    const pointerSec = timeAtPointer(event);
    let anchorSec: number;
    if (event.shiftKey && selection) {
      /* Shift extends the existing selection from the edge FARTHER from
       * the pointer: extending a 2–6 s selection with a click at 8 s
       * gives 2–8 s, not a fresh 6–8 s selection that discards the rest. */
      anchorSec =
        Math.abs(pointerSec - selection.startSec) >=
        Math.abs(pointerSec - selection.endSec)
          ? selection.startSec
          : selection.endSec;
    } else if (event.shiftKey) {
      anchorSec = currentAnchorSec();
    } else {
      anchorSec = pointerSec;
    }
    selectionAnchorRef.current = anchorSec;
    dragRef.current = {
      pointerId: event.pointerId,
      anchorSec,
      startClientX: event.clientX,
      moved: event.shiftKey, // Shift + click extends at once.
    };
    if (event.shiftKey) {
      setSelection(selectionBetween(anchorSec, pointerSec, durationSec));
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }
    const travelPx = Math.abs(event.clientX - drag.startClientX);
    if (!drag.moved && travelPx < DRAG_THRESHOLD_PX) {
      return;
    }
    drag.moved = true;
    setSelection(selectionBetween(drag.anchorSec, timeAtPointer(event), durationSec));
  }

  function handlePointerUp(event: PointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }
    dragRef.current = null;

    const dragged = drag.moved ? engineStore.getSnapshot('selection') : null;
    if (dragged) {
      /* Playback starts at the selection start, so that is the moving end
       * and the selection end becomes the fixed end. */
      selectionAnchorRef.current = dragged.endSec;
      seek(dragged.startSec);
    } else {
      setSelection(null);
      seek(drag.anchorSec);
    }
  }

  function handlePointerCancel(event: PointerEvent<HTMLCanvasElement>) {
    if (dragRef.current && event.pointerId === dragRef.current.pointerId) {
      dragRef.current = null;
    }
  }

  /** Moves the playhead; with `extend`, selects from the fixed end to it. */
  function movePlayhead(targetSec: number, extend: boolean) {
    const target = clamp(targetSec, 0, durationSec);
    if (extend) {
      const anchorSec = currentAnchorSec();
      selectionAnchorRef.current = anchorSec;
      setSelection(selectionBetween(anchorSec, target, durationSec));
    } else {
      selectionAnchorRef.current = target;
      setSelection(null);
    }
    seek(target);
    setView(viewIncluding(view, target, durationSec));
  }

  function selectAll() {
    selectionAnchorRef.current = durationSec;
    setSelection({ startSec: 0, endSec: durationSec });
    seek(0);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const commandKey = event.ctrlKey || event.metaKey;
    const isSelectAll = commandKey && event.key.toLowerCase() === 'a';
    if ((commandKey || event.altKey) && !isSelectAll) {
      return; // Leave browser shortcuts (such as page zoom) alone.
    }

    const playheadSec = getPlayheadSec();
    const stepSec = (view.endSec - view.startSec) / 50;
    const extend = event.shiftKey;

    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        movePlayhead(playheadSec - stepSec, extend);
        break;
      case 'ArrowRight':
      case 'ArrowUp':
        movePlayhead(playheadSec + stepSec, extend);
        break;
      case 'PageDown':
        movePlayhead(playheadSec - stepSec * 10, extend);
        break;
      case 'PageUp':
        movePlayhead(playheadSec + stepSec * 10, extend);
        break;
      case 'Home':
        movePlayhead(0, extend);
        break;
      case 'End':
        movePlayhead(durationSec, extend);
        break;
      case 'Escape':
        setSelection(null);
        break;
      case '+':
      case '=':
        setView(zoomView(view, 1 / ZOOM_STEP, playheadSec, durationSec));
        break;
      case '-':
        setView(zoomView(view, ZOOM_STEP, playheadSec, durationSec));
        break;
      case ' ':
        if (!event.repeat) {
          void togglePlay();
        }
        break;
      case 'a':
      case 'A':
        if (!isSelectAll) {
          return;
        }
        selectAll();
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  const positionText = `Playhead ${formatTime(transport.positionSec)} of ${formatTime(durationSec)}.`;
  const selectionText = selection
    ? `Selection ${formatTime(selection.startSec)} to ${formatTime(selection.endSec)}.`
    : 'No selection.';

  return (
    <div className="relative mt-4 overflow-hidden rounded-2xl border border-border focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="block h-40 w-full cursor-text touch-pan-y sm:h-56"
        onMouseDown={handleMouseDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      />
      <input
        ref={sliderRef}
        type="range"
        aria-label="Waveform playhead"
        aria-describedby={hintId}
        aria-valuetext={`${positionText} ${selectionText}`}
        min={0}
        max={durationSec}
        step={0.1}
        value={transport.positionSec}
        onChange={(event) => movePlayhead(Number(event.target.value), false)}
        onKeyDown={handleKeyDown}
        className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
      />
    </div>
  );
}
