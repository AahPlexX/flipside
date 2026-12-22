/**
 * Timeline math: pure functions for selection, zoom, time-to-pixel mapping,
 * and the playhead position. No store, no DOM, no audio — every function
 * here takes plain numbers and is unit-tested directly.
 */

import type { Selection, TimeRange, ViewRange } from './types';

/** The waveform never zooms in further than this many seconds across. */
export const MIN_VIEW_SPAN_SEC = 0.02;

/** A loop shorter than this is rejected (it would be a buzz, not a loop). */
export const MIN_LOOP_SEC = 0.01;

/** Zoom buttons and keys change the visible span by this factor. */
export const ZOOM_STEP = 2;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Two times in any order, clamped to the file, returned as start <= end. */
export function orderedRange(
  aSec: number,
  bSec: number,
  durationSec: number,
): TimeRange {
  const a = clamp(aSec, 0, durationSec);
  const b = clamp(bSec, 0, durationSec);
  return { startSec: Math.min(a, b), endSec: Math.max(a, b) };
}

/**
 * The selection between a fixed anchor and a moving caret, or `null` when
 * the two coincide (an empty selection is no selection).
 */
export function selectionBetween(
  anchorSec: number,
  caretSec: number,
  durationSec: number,
): Selection | null {
  const range = orderedRange(anchorSec, caretSec, durationSec);
  return range.endSec > range.startSec ? range : null;
}

/** A range as a loop region, or `null` when it is too short to loop. */
export function loopFromRange(
  range: TimeRange,
  durationSec: number,
): TimeRange | null {
  const loop = orderedRange(range.startSec, range.endSec, durationSec);
  return loop.endSec - loop.startSec >= MIN_LOOP_SEC ? loop : null;
}

/** Horizontal pixel position of a time within the visible view. */
export function timeToX(sec: number, view: ViewRange, widthPx: number): number {
  return ((sec - view.startSec) / (view.endSec - view.startSec)) * widthPx;
}

/**
 * Time at a horizontal pixel position. Positions outside the canvas are
 * clamped to its edges, so a drag that leaves the canvas selects up to the
 * edge of the visible view.
 */
export function xToTime(xPx: number, view: ViewRange, widthPx: number): number {
  if (widthPx <= 0) {
    return view.startSec;
  }
  const ratio = clamp(xPx, 0, widthPx) / widthPx;
  return view.startSec + ratio * (view.endSec - view.startSec);
}

/** The view that shows the whole file. */
export function fullView(durationSec: number): ViewRange {
  return { startSec: 0, endSec: durationSec };
}

export function isFullView(view: ViewRange, durationSec: number): boolean {
  return view.startSec <= 0 && view.endSec >= durationSec;
}

/**
 * A valid view from a requested start and span: the span is kept between
 * the minimum zoom span and the file length, and the start is moved so the
 * view stays inside the file.
 */
export function fitView(
  startSec: number,
  spanSec: number,
  durationSec: number,
): ViewRange {
  const minSpan = Math.min(MIN_VIEW_SPAN_SEC, durationSec);
  const span = clamp(spanSec, minSpan, durationSec);
  const start = clamp(startSec, 0, durationSec - span);
  return { startSec: start, endSec: start + span };
}

/**
 * Zooms by `factor` (below 1 zooms in, above 1 zooms out) while keeping
 * `focusSec` at the same horizontal position on screen.
 */
export function zoomView(
  view: ViewRange,
  factor: number,
  focusSec: number,
  durationSec: number,
): ViewRange {
  const span = view.endSec - view.startSec;
  const focusRatio = clamp((focusSec - view.startSec) / span, 0, 1);
  const focus = view.startSec + focusRatio * span;
  const minSpan = Math.min(MIN_VIEW_SPAN_SEC, durationSec);
  const newSpan = clamp(span * factor, minSpan, durationSec);
  return fitView(focus - focusRatio * newSpan, newSpan, durationSec);
}

/** Scrolls the view sideways by `deltaSec` without changing the zoom. */
export function panView(
  view: ViewRange,
  deltaSec: number,
  durationSec: number,
): ViewRange {
  const span = view.endSec - view.startSec;
  return fitView(view.startSec + deltaSec, span, durationSec);
}

/**
 * Returns the SAME view object when `sec` is already visible; otherwise a
 * view of the same zoom with `sec` one tenth of the way in from the left.
 */
export function viewIncluding(
  view: ViewRange,
  sec: number,
  durationSec: number,
): ViewRange {
  if (sec >= view.startSec && sec <= view.endSec) {
    return view;
  }
  const span = view.endSec - view.startSec;
  return fitView(sec - span * 0.1, span, durationSec);
}

/** The view that frames a range with 5% padding on each side. */
export function viewForRange(range: TimeRange, durationSec: number): ViewRange {
  const length = range.endSec - range.startSec;
  const padding = length * 0.05;
  return fitView(range.startSec - padding, length + padding * 2, durationSec);
}

/**
 * The live playhead position: the anchor plus the time elapsed on the
 * audio clock since playback started from that anchor.
 *
 * Looping mirrors what the audio source does. Playback that starts BEFORE
 * the loop end runs into the loop and wraps inside it forever. Playback
 * that starts AT or AFTER the loop end never enters the loop and runs to
 * the end of the file (`transport.ts` only arms the loop in the first case).
 */
export function computePlayheadSec(input: {
  anchorSec: number;
  elapsedSec: number;
  durationSec: number;
  loop: TimeRange | null;
}): number {
  const { anchorSec, elapsedSec, durationSec, loop } = input;
  const raw = anchorSec + Math.max(0, elapsedSec);

  if (loop && anchorSec < loop.endSec && raw >= loop.endSec) {
    const loopLength = loop.endSec - loop.startSec;
    return loop.startSec + ((raw - loop.startSec) % loopLength);
  }

  return Math.min(raw, durationSec);
}
