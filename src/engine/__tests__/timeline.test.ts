import { describe, expect, it } from 'vitest';

import {
  MIN_VIEW_SPAN_SEC,
  clamp,
  computePlayheadSec,
  fitView,
  fullView,
  isFullView,
  loopFromRange,
  orderedRange,
  panView,
  selectionBetween,
  timeToX,
  viewForRange,
  viewIncluding,
  xToTime,
  zoomView,
} from '../timeline';

describe('clamp', () => {
  it('keeps a value inside the bounds', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });
});

describe('selection math', () => {
  it('orders two times given in either order', () => {
    expect(orderedRange(8, 3, 10)).toEqual({ startSec: 3, endSec: 8 });
  });

  it('clamps both ends to the file', () => {
    expect(orderedRange(-5, 50, 10)).toEqual({ startSec: 0, endSec: 10 });
  });

  it('builds a selection between an anchor and a caret', () => {
    expect(selectionBetween(6, 2, 10)).toEqual({ startSec: 2, endSec: 6 });
  });

  it('treats an empty selection as no selection', () => {
    expect(selectionBetween(4, 4, 10)).toBeNull();
    expect(selectionBetween(12, 15, 10)).toBeNull();
  });

  it('accepts a loop of usable length, in either order', () => {
    expect(loopFromRange({ startSec: 3, endSec: 1 }, 10)).toEqual({
      startSec: 1,
      endSec: 3,
    });
  });

  it('rejects a loop that is too short', () => {
    expect(loopFromRange({ startSec: 1, endSec: 1.005 }, 10)).toBeNull();
  });
});

describe('time and pixel mapping', () => {
  const view = { startSec: 10, endSec: 20 };

  it('maps a time to its pixel and back', () => {
    expect(timeToX(15, view, 500)).toBe(250);
    expect(xToTime(250, view, 500)).toBe(15);
  });

  it('clamps pixels outside the canvas to the view edges', () => {
    expect(xToTime(-50, view, 500)).toBe(10);
    expect(xToTime(999, view, 500)).toBe(20);
  });

  it('returns the view start for a canvas with no width', () => {
    expect(xToTime(100, view, 0)).toBe(10);
  });
});

describe('zoom math', () => {
  it('fullView covers the file and isFullView recognises it', () => {
    expect(fullView(10)).toEqual({ startSec: 0, endSec: 10 });
    expect(isFullView(fullView(10), 10)).toBe(true);
    expect(isFullView({ startSec: 1, endSec: 10 }, 10)).toBe(false);
  });

  it('fitView moves a view that hangs past the end back inside', () => {
    expect(fitView(9, 4, 10)).toEqual({ startSec: 6, endSec: 10 });
  });

  it('fitView limits the span to the file length', () => {
    expect(fitView(0, 100, 10)).toEqual({ startSec: 0, endSec: 10 });
  });

  it('fitView enforces the minimum span', () => {
    const view = fitView(1, 0, 10);
    expect(view.startSec).toBe(1);
    expect(view.endSec - view.startSec).toBeCloseTo(MIN_VIEW_SPAN_SEC);
  });

  it('fitView handles a file shorter than the minimum span', () => {
    expect(fitView(0, 5, 0.01)).toEqual({ startSec: 0, endSec: 0.01 });
  });

  it('zooms in around the focus point', () => {
    expect(zoomView({ startSec: 0, endSec: 10 }, 0.5, 5, 10)).toEqual({
      startSec: 2.5,
      endSec: 7.5,
    });
  });

  it('keeps the focus at the same place on screen', () => {
    const before = { startSec: 0, endSec: 10 };
    const after = zoomView(before, 0.5, 2, 10);
    expect(timeToX(2, after, 1000)).toBeCloseTo(timeToX(2, before, 1000));
  });

  it('zooms back out to the whole file and no further', () => {
    const zoomedOut = zoomView({ startSec: 2.5, endSec: 7.5 }, 2, 5, 10);
    expect(zoomedOut).toEqual({ startSec: 0, endSec: 10 });
    expect(zoomView(zoomedOut, 2, 5, 10)).toEqual({ startSec: 0, endSec: 10 });
  });

  it('does not zoom in past the minimum span', () => {
    const view = zoomView({ startSec: 0, endSec: MIN_VIEW_SPAN_SEC }, 0.5, 0, 10);
    expect(view.endSec - view.startSec).toBeCloseTo(MIN_VIEW_SPAN_SEC);
  });

  it('pans without changing the zoom and stops at the ends', () => {
    expect(panView({ startSec: 2, endSec: 4 }, 1, 10)).toEqual({
      startSec: 3,
      endSec: 5,
    });
    expect(panView({ startSec: 2, endSec: 4 }, 10, 10)).toEqual({
      startSec: 8,
      endSec: 10,
    });
    expect(panView({ startSec: 2, endSec: 4 }, -10, 10)).toEqual({
      startSec: 0,
      endSec: 2,
    });
  });

  it('viewIncluding returns the same object when the time is visible', () => {
    const view = { startSec: 2, endSec: 4 };
    expect(viewIncluding(view, 3, 10)).toBe(view);
  });

  it('viewIncluding pages to a time outside the view', () => {
    const view = viewIncluding({ startSec: 0, endSec: 2 }, 5, 10);
    expect(view.startSec).toBeCloseTo(4.8);
    expect(view.endSec).toBeCloseTo(6.8);
  });

  it('viewForRange frames a range with padding', () => {
    const view = viewForRange({ startSec: 4, endSec: 6 }, 10);
    expect(view.startSec).toBeCloseTo(3.9);
    expect(view.endSec).toBeCloseTo(6.1);
  });

  it('viewForRange never goes narrower than the minimum span', () => {
    const view = viewForRange({ startSec: 5, endSec: 5.001 }, 10);
    expect(view.endSec - view.startSec).toBeCloseTo(MIN_VIEW_SPAN_SEC);
  });
});

describe('computePlayheadSec', () => {
  it('advances from the anchor by the elapsed clock time', () => {
    expect(
      computePlayheadSec({ anchorSec: 2, elapsedSec: 3, durationSec: 10, loop: null }),
    ).toBe(5);
  });

  it('never runs past the end of the file', () => {
    expect(
      computePlayheadSec({ anchorSec: 8, elapsedSec: 5, durationSec: 10, loop: null }),
    ).toBe(10);
  });

  it('ignores a negative elapsed time', () => {
    expect(
      computePlayheadSec({ anchorSec: 2, elapsedSec: -1, durationSec: 10, loop: null }),
    ).toBe(2);
  });

  const loop = { startSec: 2, endSec: 4 };

  it('plays normally until it reaches the loop end', () => {
    expect(
      computePlayheadSec({ anchorSec: 1, elapsedSec: 2, durationSec: 10, loop }),
    ).toBe(3);
  });

  it('wraps inside the loop after reaching the loop end', () => {
    expect(
      computePlayheadSec({ anchorSec: 1, elapsedSec: 3.5, durationSec: 10, loop }),
    ).toBe(2.5);
  });

  it('wraps to the loop start exactly at the loop end', () => {
    expect(
      computePlayheadSec({ anchorSec: 3, elapsedSec: 1, durationSec: 10, loop }),
    ).toBe(2);
  });

  it('does not loop when playback started after the loop end', () => {
    expect(
      computePlayheadSec({ anchorSec: 5, elapsedSec: 2, durationSec: 10, loop }),
    ).toBe(7);
  });
});
