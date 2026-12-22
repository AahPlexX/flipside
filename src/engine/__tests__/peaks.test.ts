import { describe, expect, it } from 'vitest';

import { computePeaks, getPeaks, type PeakSource } from '../analysis/peaks';

function makeSource(channels: number[][]): PeakSource {
  const data = channels.map((samples) => Float32Array.from(samples));
  return {
    length: data[0]?.length ?? 0,
    numberOfChannels: data.length,
    getChannelData: (channel: number) => data[channel] as Float32Array,
  };
}

describe('computePeaks', () => {
  it('computes exact min/max for a mono source when buckets hold one sample', () => {
    const peaks = computePeaks(makeSource([[0.5, -0.25, 0.125]]), 3);

    expect(peaks.columns).toEqual([
      { min: 0.5, max: 0.5 },
      { min: -0.25, max: -0.25 },
      { min: 0.125, max: 0.125 },
    ]);
    expect(peaks.channelCount).toBe(1);
    expect(peaks.length).toBe(3);
  });

  it('mixes the first two channels (ch0 + ch1) / 2 for stereo', () => {
    const peaks = computePeaks(makeSource([[0.8], [0.4]]), 1);

    expect(peaks.columns[0]?.min).toBeCloseTo(0.6);
    expect(peaks.columns[0]?.max).toBeCloseTo(0.6);
  });

  it('ignores channels past the second', () => {
    const peaks = computePeaks(
      makeSource([
        [0.5, -0.5],
        [0.5, -0.5],
        [100, -100],
      ]),
      2,
    );

    expect(peaks.columns).toEqual([
      { min: 0.5, max: 0.5 },
      { min: -0.5, max: -0.5 },
    ]);
    expect(peaks.channelCount).toBe(3);
  });

  it('returns zeroed columns for an empty source', () => {
    const peaks = computePeaks(makeSource([[]]), 4);

    expect(peaks.columns).toEqual([
      { min: 0, max: 0 },
      { min: 0, max: 0 },
      { min: 0, max: 0 },
      { min: 0, max: 0 },
    ]);
    expect(peaks.length).toBe(0);
  });

  it('returns no columns for a non-positive column count', () => {
    expect(computePeaks(makeSource([[1, 2]]), 0).columns).toEqual([]);
  });

  it('handles buckets narrower than one sample in a short buffer', () => {
    /* 2 samples across 4 columns: bucket boundaries floor to [0,0), [0,1),
     * [1,1), [1,2) — empty buckets stay zeroed. */
    const peaks = computePeaks(makeSource([[0.25, -0.75]]), 4);

    expect(peaks.columns).toEqual([
      { min: 0, max: 0 },
      { min: 0.25, max: 0.25 },
      { min: 0, max: 0 },
      { min: -0.75, max: -0.75 },
    ]);
  });

  it('finds the extremes of a sine wave', () => {
    const samples = Array.from({ length: 4410 }, (_, i) =>
      Math.sin((i / 4410) * Math.PI * 2),
    );
    const peaks = computePeaks(makeSource([samples]), 10);

    const overallMax = Math.max(...peaks.columns.map((c) => c.max));
    const overallMin = Math.min(...peaks.columns.map((c) => c.min));
    expect(overallMax).toBeCloseTo(1, 1);
    expect(overallMin).toBeCloseTo(-1, 1);
  });

  /* Stride: 1000 samples in 1 column -> stride floor(1000/64) = 15, so the
   * reads land on indices 0, 15, 30, ... The next two tests pin the
   * sampling behavior documented in peaks.ts — including the miss. */
  it('stride: a spike between read positions is missed (pinned behavior)', () => {
    const samples = new Array<number>(1000).fill(0);
    samples[50] = 1; // 50 is not a multiple of 15

    const peaks = computePeaks(makeSource([samples]), 1);

    expect(peaks.columns[0]).toEqual({ min: 0, max: 0 });
  });

  it('stride: a spike on a read position is found', () => {
    const samples = new Array<number>(1000).fill(0);
    samples[90] = 1; // 90 = 6 * 15

    const peaks = computePeaks(makeSource([samples]), 1);

    expect(peaks.columns[0]).toEqual({ min: 0, max: 1 });
  });
});

describe('getPeaks', () => {
  it('returns the identical object for the same source and column count', () => {
    const source = makeSource([[0.1, -0.2, 0.3]]);

    expect(getPeaks(source, 3)).toBe(getPeaks(source, 3));
  });

  it('computes separately for a different column count', () => {
    const source = makeSource([[0.1, -0.2, 0.3]]);

    expect(getPeaks(source, 3)).not.toBe(getPeaks(source, 2));
    expect(getPeaks(source, 2).columns).toHaveLength(2);
  });
});
