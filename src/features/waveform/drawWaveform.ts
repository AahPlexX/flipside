import type { PeakColumns } from '../../engine/analysis/peaks';
import { clamp, timeToX } from '../../engine/timeline';
import type { TimeRange, ViewRange } from '../../engine/types';
import type { WaveformColors } from './waveformColors';

export type WaveformScene = {
  /** Canvas size in device pixels. */
  widthPx: number;
  heightPx: number;
  /** Device pixels per CSS pixel; line thickness scales with it. */
  pixelRatio: number;
  /** One min/max pair per device-pixel column. */
  columns: PeakColumns;
  view: ViewRange;
  selection: TimeRange | null;
  loop: TimeRange | null;
  playheadSec: number;
  colors: WaveformColors;
};

/**
 * Paints one complete frame, back to front: background, selection, centre
 * line, waveform, loop markers, playhead.
 */
export function drawWaveform(
  context: CanvasRenderingContext2D,
  scene: WaveformScene,
): void {
  const { widthPx, heightPx, view, colors } = scene;
  const middle = heightPx / 2;
  const line = Math.max(1, Math.round(scene.pixelRatio));
  const xOf = (sec: number) => Math.round(timeToX(sec, view, widthPx));

  context.globalAlpha = 1;
  context.fillStyle = colors.background;
  context.fillRect(0, 0, widthPx, heightPx);

  if (scene.selection) {
    const left = xOf(scene.selection.startSec);
    const right = xOf(scene.selection.endSec);
    context.fillStyle = colors.selection;
    context.globalAlpha = 0.25;
    context.fillRect(left, 0, right - left, heightPx);
    /* Solid edges, so the selection does not rely on the tint alone. */
    context.globalAlpha = 1;
    context.fillRect(left, 0, line, heightPx);
    context.fillRect(right - line, 0, line, heightPx);
  }

  context.fillStyle = colors.centerLine;
  context.fillRect(0, Math.round(middle), widthPx, line);

  context.fillStyle = colors.wave;
  for (let x = 0; x < scene.columns.min.length; x++) {
    const top = middle - clamp(scene.columns.max[x], -1, 1) * middle;
    const bottom = middle - clamp(scene.columns.min[x], -1, 1) * middle;
    context.fillRect(x, top, 1, Math.max(1, bottom - top));
  }

  if (scene.loop) {
    const left = xOf(scene.loop.startSec);
    const right = xOf(scene.loop.endSec);
    context.fillStyle = colors.loop;
    context.fillRect(left, 0, right - left, line * 4); // Bar along the top.
    context.fillRect(left, 0, line, heightPx);
    context.fillRect(right - line, 0, line, heightPx);
  }

  const playheadX = xOf(scene.playheadSec);
  if (playheadX >= 0 && playheadX <= widthPx) {
    context.fillStyle = colors.playhead;
    context.fillRect(playheadX - line, 0, line * 2, heightPx);
  }
}
