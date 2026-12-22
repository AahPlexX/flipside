import { describe, expect, it } from 'vitest';

import {
  BASE_BUCKET_SAMPLES,
  MAX_CACHED_VIEWS,
  buildPeakPyramid,
  computePeakColumns,
  getPeakColumns,
  getPeakPyramid,
  queryPeakRange,
  type PeakSource,
} from '../analysis/peaks';

function makeSource(channels: number[][], length?: number): PeakSource {
  return {
    length: length ?? channels[0].length,
    numberOfChannels: channels.length,
    getChannelData: (channel: number) => Float32Array.from(channels[channel]),
  };
}

function noise(length: number, seed = 1): number[] {
  const values: number[] = [];
  let state = seed;
  for (let i = 0; i < length; i++) {
    state = (state * 1103515245 + 12345) % 2147483648;
    values.push(state / 1073741824 - 1);
  }
  return values;
}

/** Brute-force exact min/max, the ground truth every test compares against. */
function bruteForce(
  source: PeakSource,
  startSample: number,
  endSample: number,
): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (let channel = 0; channel < source.numberOfChannels; channel++) {
    const data = source.getChannelData(channel);
    for (let i = startSample; i < endSample; i++) {
      if (data[i] < min) min = data[i];
      if (data[i] > max) max = data[i];
    }
  }
  return min <= max ? { min, max } : { min: 0, max: 0 };
}

describe('queryPeakRange', () => {
  it('matches a full scan on a 1500-sample stereo source', () => {
    const source = makeSource([noise(1500, 1), noise(1500, 2)]);
    const pyramid = buildPeakPyramid(source);
    for (const [start, end] of [
      [0, 1500],
      [0, 1],
      [100, 900],
      [255, 256],
      [256, 512],
      [1499, 1500],
    ] as const) {
      expect(queryPeakRange(pyramid, start, end)).toEqual(
        bruteForce(source, start, end),
      );
    }
  });

  it('matches a full scan on a 70,000-sample source, across pyramid levels', () => {
    const source = makeSource([noise(70000, 3)]);
    const pyramid = buildPeakPyramid(source);
    for (let start = 0; start < 70000; start += 997) {
      const end = Math.min(70000, start + 5000);
      expect(queryPeakRange(pyramid, start, end)).toEqual(
        bruteForce(source, start, end),
      );
    }
  });

  it('finds a one-sample spike wherever it sits', () => {
    for (const spikeAt of [0, 50, 255, 256, 999, 4095, 4999]) {
      const data = new Array(5000).fill(0);
      data[spikeAt] = 0.9;
      const pyramid = buildPeakPyramid(makeSource([data]));
      const spikeRange = queryPeakRange(pyramid, 0, 5000);
      expect(spikeRange.min).toBe(0);
      expect(spikeRange.max).toBeCloseTo(0.9, 6);
    }
  });

  it('takes the envelope across channels instead of mixing them', () => {
    const pyramid = buildPeakPyramid(makeSource([[0.5, -0.5], [-0.5, 0.5]]));
    // A (ch0 + ch1) / 2 mix would report 0 for both samples.
    expect(queryPeakRange(pyramid, 0, 2)).toEqual({ min: -0.5, max: 0.5 });
  });

  it('includes every channel, not just the first two', () => {
    const pyramid = buildPeakPyramid(
      makeSource([[0, 0], [0, 0], [0, 0], [-0.8, 0.8]]),
    );
    const allChannels = queryPeakRange(pyramid, 0, 2);
    expect(allChannels.min).toBeCloseTo(-0.8, 6);
    expect(allChannels.max).toBeCloseTo(0.8, 6);
  });

  it('clamps the range to the source', () => {
    const pyramid = buildPeakPyramid(makeSource([[0.2, -0.3, 0.1]]));
    const clamped = queryPeakRange(pyramid, -10, 99);
    expect(clamped.min).toBeCloseTo(-0.3, 6);
    expect(clamped.max).toBeCloseTo(0.2, 6);
  });

  it('returns zeros for an empty range or an empty source', () => {
    const pyramid = buildPeakPyramid(makeSource([[0.5, -0.5]]));
    expect(queryPeakRange(pyramid, 1, 1)).toEqual({ min: 0, max: 0 });
    expect(
      queryPeakRange(buildPeakPyramid(makeSource([[]], 0)), 0, 0),
    ).toEqual({ min: 0, max: 0 });
  });
});

describe('computePeakColumns', () => {
  it('gives each sample its own column when the counts match', () => {
    const pyramid = buildPeakPyramid(makeSource([[0.5, -0.25, 0.75]]));
    const columns = computePeakColumns(pyramid, 0, 3, 3);
    expect(Array.from(columns.min)).toEqual([0.5, -0.25, 0.75]);
    expect(Array.from(columns.max)).toEqual([0.5, -0.25, 0.75]);
  });

  it('covers every sample exactly once across the columns', () => {
    const source = makeSource([noise(10000, 4)]);
    const pyramid = buildPeakPyramid(source);
    const columns = computePeakColumns(pyramid, 0, 10000, 100);
    for (let column = 0; column < 100; column++) {
      const expected = bruteForce(source, column * 100, (column + 1) * 100);
      expect(columns.min[column]).toBe(expected.min);
      expect(columns.max[column]).toBe(expected.max);
    }
  });

  it('respects the sample range, so zooming reads only that range', () => {
    const source = makeSource([noise(10000, 5)]);
    const pyramid = buildPeakPyramid(source);
    const columns = computePeakColumns(pyramid, 2000, 4000, 10);
    for (let column = 0; column < 10; column++) {
      const expected = bruteForce(
        source,
        2000 + column * 200,
        2000 + (column + 1) * 200,
      );
      expect(columns.min[column]).toBe(expected.min);
      expect(columns.max[column]).toBe(expected.max);
    }
  });

  it('repeats samples when there are more columns than samples', () => {
    const pyramid = buildPeakPyramid(makeSource([[0.5, -0.5]]));
    const columns = computePeakColumns(pyramid, 0, 2, 4);
    expect(columns.min.length).toBe(4);
    expect(Array.from(columns.max)).toEqual([0.5, 0.5, -0.5, -0.5]);
  });

  it('returns no columns for a non-positive column count', () => {
    const pyramid = buildPeakPyramid(makeSource([[0.5]]));
    expect(computePeakColumns(pyramid, 0, 1, 0).min.length).toBe(0);
    expect(computePeakColumns(pyramid, 0, 1, -3).min.length).toBe(0);
  });
});

describe('caching', () => {
  it('builds one pyramid per source', () => {
    const source = makeSource([noise(1000, 6)]);
    expect(getPeakPyramid(source)).toBe(getPeakPyramid(source));
  });

  it('returns the identical columns for the same range and count', () => {
    const source = makeSource([noise(1000, 7)]);
    expect(getPeakColumns(source, 0, 1000, 10)).toBe(
      getPeakColumns(source, 0, 1000, 10),
    );
  });

  it('keys the cache by sample range and by column count', () => {
    const source = makeSource([noise(1000, 8)]);
    const a = getPeakColumns(source, 0, 1000, 10);
    const b = getPeakColumns(source, 0, 500, 10);
    const c = getPeakColumns(source, 0, 1000, 20);
    expect(a).not.toBe(b);
    expect(a).not.toBe(c);
    expect(b.min.length).toBe(10);
    expect(c.min.length).toBe(20);
  });

  it('drops the least recently used view once the cache is full', () => {
    const source = makeSource([noise(1000, 9)]);
    const first = getPeakColumns(source, 0, 100, 2);
    for (let i = 1; i <= MAX_CACHED_VIEWS; i++) {
      getPeakColumns(source, i * 100, i * 100 + 100, 2);
    }
    expect(getPeakColumns(source, 0, 100, 2)).not.toBe(first);
  });

  it('keeps a recently used view when the cache fills', () => {
    const source = makeSource([noise(1000, 10)]);
    const kept = getPeakColumns(source, 0, 100, 2);
    for (let i = 1; i < MAX_CACHED_VIEWS; i++) {
      getPeakColumns(source, i * 100, i * 100 + 100, 2);
    }
    // Touch it again so it is the most recently used view.
    getPeakColumns(source, 0, 100, 2);
    getPeakColumns(source, 900, 1000, 2);
    expect(getPeakColumns(source, 0, 100, 2)).toBe(kept);
  });

  it('builds a pyramid with one level per halving, base buckets of 256', () => {
    const pyramid = buildPeakPyramid(makeSource([noise(70000, 11)]));
    expect(pyramid.levels[0].min.length).toBe(
      Math.ceil(70000 / BASE_BUCKET_SAMPLES),
    );
    expect(pyramid.levels[pyramid.levels.length - 1].min.length).toBe(1);
  });
});
