import { describe, expect, it } from 'vitest';

import type { PeakColumns } from '../../../engine/analysis/peaks';
import { drawWaveform, type WaveformScene } from '../drawWaveform';
import type { WaveformColors } from '../waveformColors';

const COLORS: WaveformColors = {
  background: 'background',
  centerLine: 'center',
  wave: 'wave',
  selection: 'selection',
  loop: 'loop',
  playhead: 'playhead',
};

type Rect = { x: number; y: number; w: number; h: number; fill: string };

function fakeContext(): {
  context: CanvasRenderingContext2D;
  rects: Rect[];
} {
  const rects: Rect[] = [];
  const context = {
    globalAlpha: 1,
    fillStyle: '',
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push({ x, y, w, h, fill: context.fillStyle });
    },
  };
  return {
    context: context as unknown as CanvasRenderingContext2D,
    rects,
  };
}

function scene(columns: PeakColumns): WaveformScene {
  return {
    widthPx: columns.min.length,
    heightPx: 100,
    pixelRatio: 1,
    columns,
    view: { startSec: 0, endSec: 4 },
    selection: null,
    loop: null,
    playheadSec: 999, // Off-canvas: no playhead rect.
    colors: COLORS,
  };
}

function waveRects(rects: Rect[]): Rect[] {
  return rects.filter((rect) => rect.fill === 'wave');
}

describe('drawWaveform', () => {
  it('joins single-sample columns to their neighbours at deep zoom', () => {
    // Every column is a point (min === max), as at ~1 sample per column.
    const values = new Float32Array([0.5, -0.5, 0.25, 0]);
    const { context, rects } = fakeContext();
    drawWaveform(context, scene({ min: values, max: values }));

    const wave = waveRects(rects);
    expect(wave).toHaveLength(4);
    // Column 0 (0.5) joins column 1 (−0.5): spans −0.5…0.5 of a 100 px
    // canvas centred at 50 → y 25, height 50. Unjoined it would be 1 px.
    expect(wave[0]).toMatchObject({ x: 0, y: 25, h: 50 });
    // Column 3 (0) joins column 2 (0.25): spans 0…0.25 → y 37.5, h 12.5.
    expect(wave[3]).toMatchObject({ x: 3, y: 37.5, h: 12.5 });
  });

  it('leaves ordinary min/max columns untouched', () => {
    const { context, rects } = fakeContext();
    drawWaveform(
      context,
      scene({
        min: new Float32Array([-0.5]),
        max: new Float32Array([0.5]),
      }),
    );
    const wave = waveRects(rects);
    expect(wave).toHaveLength(1);
    expect(wave[0]).toMatchObject({ x: 0, y: 25, h: 50 });
  });
});
