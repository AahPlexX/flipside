/**
 * Waveform peaks: min/max buckets for drawing the waveform at any zoom.
 *
 * SAMPLING — read this before trusting a column. Within a bucket we do NOT
 * scan every sample: we stride through the bucket reading at most
 * `SAMPLES_PER_BUCKET` samples (stride = max(1, floor(bucketLength / 64))).
 * A narrow transient that falls between two read positions is MISSED and
 * the column under-reports its true peak. This is the prototype's behavior,
 * kept deliberately for Round 1: at overview zooms the error is invisible,
 * and an exact min/max pyramid is scheduled for Round 2 (see TODO.md).
 * Do not "fix" the stride silently — the tests pin the miss on purpose.
 *
 * Channel handling: channel 0 is used alone for mono; for stereo (and
 * beyond) the first two channels are mixed as (ch0 + ch1) / 2, matching the
 * prototype. Channels past the second are ignored.
 *
 * Pure and framework-free: anything shaped like an AudioBuffer works.
 */

/** Structural subset of AudioBuffer this module needs. */
export type PeakSource = {
  readonly length: number;
  readonly numberOfChannels: number;
  getChannelData: (channel: number) => Float32Array;
};

export type PeakColumn = {
  min: number;
  max: number;
};

export type Peaks = {
  columns: PeakColumn[];
  channelCount: number;
  /** Source length in samples. */
  length: number;
};

/** Maximum samples read per bucket; wider buckets stride. See header. */
const SAMPLES_PER_BUCKET = 64;

export function computePeaks(source: PeakSource, columnCount: number): Peaks {
  const { length, numberOfChannels } = source;
  const columns: PeakColumn[] = [];

  if (columnCount <= 0) {
    return { columns, channelCount: numberOfChannels, length };
  }

  const ch0 = numberOfChannels > 0 ? source.getChannelData(0) : null;
  const ch1 = numberOfChannels > 1 ? source.getChannelData(1) : null;
  const bucketLength = length / columnCount;

  for (let column = 0; column < columnCount; column++) {
    const start = Math.floor(column * bucketLength);
    const end = Math.min(length, Math.floor((column + 1) * bucketLength));

    let min = 0;
    let max = 0;

    if (ch0 && end > start) {
      const stride = Math.max(
        1,
        Math.floor((end - start) / SAMPLES_PER_BUCKET),
      );
      let seen = false;
      for (let i = start; i < end; i += stride) {
        const a = ch0[i] as number;
        const value = ch1 ? (a + (ch1[i] as number)) / 2 : a;
        if (!seen || value < min) min = value;
        if (!seen || value > max) max = value;
        seen = true;
      }
    }

    columns.push({ min, max });
  }

  return { columns, channelCount: numberOfChannels, length };
}

const peaksCache = new WeakMap<PeakSource, Map<number, Peaks>>();

/**
 * Cached {@link computePeaks}: repeated calls with the same source object
 * and column count return the identical Peaks object. Buffers are immutable
 * in the engine (edits produce new buffers), so the cache cannot go stale.
 */
export function getPeaks(source: PeakSource, columnCount: number): Peaks {
  let byColumnCount = peaksCache.get(source);
  if (!byColumnCount) {
    byColumnCount = new Map<number, Peaks>();
    peaksCache.set(source, byColumnCount);
  }

  const cached = byColumnCount.get(columnCount);
  if (cached) {
    return cached;
  }

  const peaks = computePeaks(source, columnCount);
  byColumnCount.set(columnCount, peaks);
  return peaks;
}
