/**
 * Waveform peaks: EXACT min/max for any sample range, at any zoom.
 *
 * How it works — a min/max pyramid:
 *   - Level 0 stores the min and max of every 256-sample bucket, found by
 *     reading every sample of every channel once.
 *   - Each level above stores the min/max of two buckets from the level
 *     below, until a single bucket covers the whole file.
 *
 * A query for samples [start, end) reads the few raw samples at the ragged
 * edges (fewer than 256 on each side) and covers everything in between
 * with the largest whole buckets that fit. No sample is skipped, so a
 * one-sample spike is always found; the cost is a few hundred reads per
 * column however long the file is.
 *
 * Channel handling: a column is the envelope across ALL channels (lowest
 * min, highest max). Nothing is mixed, so out-of-phase stereo does not
 * cancel and the waveform never under-reports a channel.
 *
 * Buffers are immutable in the engine (edits produce new buffers), so a
 * pyramid built for a buffer never goes stale.
 *
 * Pure and framework-free: anything shaped like an AudioBuffer works.
 */

/** Structural subset of AudioBuffer this module needs. */
export type PeakSource = {
  readonly length: number;
  readonly numberOfChannels: number;
  getChannelData: (channel: number) => Float32Array;
};

/** Lowest and highest sample value in a range. */
export type PeakRange = {
  min: number;
  max: number;
};

/** One min and one max per waveform column. */
export type PeakColumns = {
  min: Float32Array;
  max: Float32Array;
};

type PeakLevel = {
  min: Float32Array;
  max: Float32Array;
};

export type PeakPyramid = {
  /** Source length in samples. */
  length: number;
  channels: Float32Array[];
  /** levels[0] has 256-sample buckets; each next level halves the count. */
  levels: PeakLevel[];
};

/** Samples per bucket at the finest pyramid level. */
export const BASE_BUCKET_SAMPLES = 256;

/** Column sets remembered per buffer before the oldest is dropped. */
export const MAX_CACHED_VIEWS = 8;

function emptyRange(): PeakRange {
  return { min: Infinity, max: -Infinity };
}

/** Widens `range` with every sample in [from, to) of every channel. */
function includeSamples(
  range: PeakRange,
  channels: Float32Array[],
  from: number,
  to: number,
): void {
  for (const data of channels) {
    for (let i = from; i < to; i++) {
      const value = data[i];
      if (value < range.min) range.min = value;
      if (value > range.max) range.max = value;
    }
  }
}

/** Widens `range` with one precomputed bucket. */
function includeBucket(range: PeakRange, level: PeakLevel, index: number): void {
  if (level.min[index] < range.min) range.min = level.min[index];
  if (level.max[index] > range.max) range.max = level.max[index];
}

function buildBaseLevel(channels: Float32Array[], length: number): PeakLevel {
  const bucketCount = Math.ceil(length / BASE_BUCKET_SAMPLES);
  const level: PeakLevel = {
    min: new Float32Array(bucketCount),
    max: new Float32Array(bucketCount),
  };

  for (let bucket = 0; bucket < bucketCount; bucket++) {
    const from = bucket * BASE_BUCKET_SAMPLES;
    const to = Math.min(length, from + BASE_BUCKET_SAMPLES);
    const range = emptyRange();
    includeSamples(range, channels, from, to);
    level.min[bucket] = range.min;
    level.max[bucket] = range.max;
  }

  return level;
}

/** Each bucket of the new level covers two buckets of the level below. */
function buildCoarserLevel(below: PeakLevel): PeakLevel {
  const belowCount = below.min.length;
  const bucketCount = Math.ceil(belowCount / 2);
  const level: PeakLevel = {
    min: new Float32Array(bucketCount),
    max: new Float32Array(bucketCount),
  };

  for (let bucket = 0; bucket < bucketCount; bucket++) {
    const left = bucket * 2;
    const right = Math.min(left + 1, belowCount - 1);
    level.min[bucket] = Math.min(below.min[left], below.min[right]);
    level.max[bucket] = Math.max(below.max[left], below.max[right]);
  }

  return level;
}

/** Reads every sample once and builds the full pyramid. */
export function buildPeakPyramid(source: PeakSource): PeakPyramid {
  const channels: Float32Array[] = [];
  for (let channel = 0; channel < source.numberOfChannels; channel++) {
    channels.push(source.getChannelData(channel));
  }

  let top = buildBaseLevel(channels, source.length);
  const levels = [top];
  while (top.min.length > 1) {
    top = buildCoarserLevel(top);
    levels.push(top);
  }

  return { length: source.length, channels, levels };
}

/**
 * Exact min/max of samples [startSample, endSample). The range is clamped
 * to the source; an empty range returns `{ min: 0, max: 0 }`.
 */
export function queryPeakRange(
  pyramid: PeakPyramid,
  startSample: number,
  endSample: number,
): PeakRange {
  const start = Math.min(pyramid.length, Math.max(0, Math.floor(startSample)));
  const end = Math.min(pyramid.length, Math.max(start, Math.floor(endSample)));
  const range = emptyRange();

  /* Whole base buckets inside the range are [firstBucket, lastBucket). */
  let left = Math.ceil(start / BASE_BUCKET_SAMPLES);
  let right = Math.floor(end / BASE_BUCKET_SAMPLES);

  if (left >= right) {
    /* The range fits inside one or two buckets: read the samples directly. */
    includeSamples(range, pyramid.channels, start, end);
  } else {
    /* Ragged edges: raw samples before the first and after the last bucket. */
    includeSamples(range, pyramid.channels, start, left * BASE_BUCKET_SAMPLES);
    includeSamples(range, pyramid.channels, right * BASE_BUCKET_SAMPLES, end);

    /* Climb the pyramid. At each level, a bucket whose pair partner lies
     * outside the range is taken here; the rest are covered by the level
     * above, where every bucket stands for a complete pair. */
    for (let level = 0; left < right; level++) {
      const buckets = pyramid.levels[level];
      if (left % 2 === 1) {
        includeBucket(range, buckets, left);
        left += 1;
      }
      if (right % 2 === 1) {
        right -= 1;
        includeBucket(range, buckets, right);
      }
      left /= 2;
      right /= 2;
    }
  }

  return range.min <= range.max ? range : { min: 0, max: 0 };
}

/**
 * Splits samples [startSample, endSample) into `columnCount` columns and
 * returns the exact min/max of each. When there are more columns than
 * samples, neighbouring columns repeat a sample rather than going empty.
 */
export function computePeakColumns(
  pyramid: PeakPyramid,
  startSample: number,
  endSample: number,
  columnCount: number,
): PeakColumns {
  const count = Math.max(0, Math.floor(columnCount));
  const columns: PeakColumns = {
    min: new Float32Array(count),
    max: new Float32Array(count),
  };
  const span = endSample - startSample;

  for (let column = 0; column < count; column++) {
    const from = startSample + Math.floor((column * span) / count);
    const to = startSample + Math.floor(((column + 1) * span) / count);
    const range = queryPeakRange(pyramid, from, Math.max(to, from + 1));
    columns.min[column] = range.min;
    columns.max[column] = range.max;
  }

  return columns;
}

type PeakCacheEntry = {
  pyramid: PeakPyramid;
  /** Key: `${startSample}:${endSample}:${columnCount}`, oldest first. */
  views: Map<string, PeakColumns>;
};

const peakCache = new WeakMap<PeakSource, PeakCacheEntry>();

function getCacheEntry(source: PeakSource): PeakCacheEntry {
  let entry = peakCache.get(source);
  if (!entry) {
    entry = { pyramid: buildPeakPyramid(source), views: new Map() };
    peakCache.set(source, entry);
  }
  return entry;
}

/** The pyramid for a source, built on first use and reused afterwards. */
export function getPeakPyramid(source: PeakSource): PeakPyramid {
  return getCacheEntry(source).pyramid;
}

/**
 * Cached {@link computePeakColumns}. The cache key includes the sample
 * range, so every zoom and scroll position has its own entry, and at most
 * {@link MAX_CACHED_VIEWS} entries are kept per source (least recently
 * used is dropped first). The pyramid itself is released with the buffer.
 */
export function getPeakColumns(
  source: PeakSource,
  startSample: number,
  endSample: number,
  columnCount: number,
): PeakColumns {
  const { pyramid, views } = getCacheEntry(source);
  const key = `${startSample}:${endSample}:${columnCount}`;

  const cached = views.get(key);
  if (cached) {
    views.delete(key);
    views.set(key, cached); // Move to the newest position.
    return cached;
  }

  if (views.size >= MAX_CACHED_VIEWS) {
    const oldestKey = views.keys().next().value;
    if (oldestKey !== undefined) {
      views.delete(oldestKey);
    }
  }

  const columns = computePeakColumns(pyramid, startSample, endSample, columnCount);
  views.set(key, columns);
  return columns;
}
