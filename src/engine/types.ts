/**
 * Engine contracts for Flipside.
 *
 * These types are the interfaces later rounds build against (ADR D1: the
 * engine is framework-free and the UI depends on these contracts, never the
 * reverse). Reviewers flag contract changes; they are never made silently.
 */

/** A span of audio in seconds, `startSec <= endSec`. */
export type TimeRange = {
  startSec: number;
  endSec: number;
};

/** The user's current selection. Same shape as {@link TimeRange}. */
export type Selection = TimeRange;

/** The visible window of the waveform (zoom state). */
export type ViewRange = TimeRange;

/* ------------------------------------------------------------------ */
/* Loading                                                             */
/* ------------------------------------------------------------------ */

export type LoadErrorCode = 'decode-failed' | 'context-unavailable';

export type LoadError = {
  code: LoadErrorCode;
  message: string;
};

/**
 * Load state for the current file, as a discriminated union: `error` exists
 * only on the `'error'` member, so an idle or loading state can never carry
 * a stale error. Narrow on `phase` before reading `error`.
 */
export type LoadState =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'error'; error: LoadError };

export type LoadPhase = LoadState['phase'];

/** Metadata for the decoded source file. */
export type FileInfo = {
  /** File name including its extension, e.g. `My Song.mp3`. */
  fileName: string;
  /** File name without its extension, e.g. `My Song`. */
  baseName: string;
  /** Decoded duration in seconds. */
  durationSec: number;
  /** Sample rate of the decoded buffer (the context rate). */
  decodedSampleRate: number;
  /**
   * Sample rate of the source file as stored on disk, when known. Decoders
   * resample to the context rate, so this is `null` until a header sniff
   * fills it in.
   */
  sourceSampleRate: number | null;
  /** Channel count of the decoded buffer. */
  channels: number;
};

/* ------------------------------------------------------------------ */
/* Effect chain                                                        */
/* ------------------------------------------------------------------ */

type StageBase = {
  enabled: boolean;
};

/** Stage 1 — input trim gain. */
export type TrimStage = StageBase & {
  gainDb: number;
};

/** Stage 2 — high-pass filter. */
export type HighPassStage = StageBase & {
  freqHz: number;
};

/** Stage 3 — 3-band EQ (low shelf, peaking mid, high shelf). */
export type EqStage = StageBase & {
  lowDb: number;
  midDb: number;
  midFreqHz: number;
  highDb: number;
};

/** Stage 4 — compressor. Attack/release in milliseconds (prototype units). */
export type CompressorStage = StageBase & {
  thresholdDb: number;
  ratio: number;
  attackMs: number;
  releaseMs: number;
};

/** Stage 5 — saturation (oversampled waveshaper). Drive in percent 0–100. */
export type SaturationStage = StageBase & {
  drivePercent: number;
};

/** Stage 6 — feedback delay. Mix in percent 0–100. */
export type DelayStage = StageBase & {
  timeSec: number;
  feedback: number;
  mixPercent: number;
};

/** Stage 7 — reverb (procedural impulse response). Mix in percent 0–100. */
export type ReverbStage = StageBase & {
  mixPercent: number;
  decaySec: number;
};

/** Stage 8 — stereo width (M/S side gain; 0 = mono, 1 = unchanged, 2 = wide). */
export type WidthStage = StageBase & {
  width: number;
};

/** Stage 9 — drive: gain applied BEFORE the limiter (council rule). */
export type DriveStage = StageBase & {
  gainDb: number;
};

/**
 * Stage 10 — limiter. STRICTLY LAST peak-altering stage. The ceiling is a
 * product invariant (−1 dBTP), not a user control, and the limiter cannot
 * be switched off. Both are literal types so a spec that disables the
 * limiter or raises the ceiling does not compile.
 */
export type LimiterStage = {
  enabled: true;
  ceilingDb: -1;
};

/**
 * The full effect-chain specification. One ChainSpec drives both the live
 * monitor chain and the offline export render (single `buildChain` rule).
 */
export type ChainSpec = {
  trim: TrimStage;
  highPass: HighPassStage;
  eq: EqStage;
  compressor: CompressorStage;
  saturation: SaturationStage;
  delay: DelayStage;
  reverb: ReverbStage;
  width: WidthStage;
  drive: DriveStage;
  limiter: LimiterStage;
};

export type ChainStageId = keyof ChainSpec;

/** Canonical stage order. The limiter is last — see {@link LimiterStage}. */
export const CHAIN_STAGE_ORDER: readonly ChainStageId[] = [
  'trim',
  'highPass',
  'eq',
  'compressor',
  'saturation',
  'delay',
  'reverb',
  'width',
  'drive',
  'limiter',
];

/* ------------------------------------------------------------------ */
/* Buffer edits                                                        */
/* ------------------------------------------------------------------ */

/**
 * A destructive edit applied to the working buffer. Edits are data (not
 * closures) so history can store, replay, and describe them.
 */
export type EditOp =
  | { kind: 'delete'; range: TimeRange }
  | { kind: 'keep-only'; range: TimeRange }
  | { kind: 'insert-silence'; atSec: number; durationSec: number }
  | { kind: 'fade'; range: TimeRange; direction: 'in' | 'out' }
  | { kind: 'gain'; range: TimeRange; gainDb: number }
  | { kind: 'reverse'; range: TimeRange }
  | { kind: 'normalize'; range: TimeRange | null; peakDb: number };

/* ------------------------------------------------------------------ */
/* Transport and A/B                                                   */
/* ------------------------------------------------------------------ */

export type TransportStatus = 'stopped' | 'playing' | 'paused';

export type TransportState = {
  status: TransportStatus;
  /**
   * The ANCHOR position in seconds: where the playhead was at the last
   * play, pause, seek, or stop. It is NOT updated while audio plays (ADR
   * D3 keeps per-frame values out of the store). The live playhead is
   * computed from this anchor and the AudioContext clock by
   * `getPlayheadSec()` in `transport.ts`.
   */
  positionSec: number;
  /** Loop region, or `null` when looping is off. */
  loop: TimeRange | null;
};

export type ABMode = 'edited' | 'original';

/**
 * Edited | Original monitor state. The A/B toggle never touches transport:
 * both branches always run and only this mix state changes (12 ms
 * complementary linear crossfade, gE + gO = 1 structurally).
 */
export type ABState = {
  mode: ABMode;
  /** True while the user holds the compare control (momentary Original). */
  holdActive: boolean;
  /** Loudness-match the Original branch to the Edited branch. */
  loudnessMatch: boolean;
};

/** ABX blind-test state: X is secretly one of the two branches. */
export type AbxState = {
  active: boolean;
  /** Which branch X actually is; `null` until a round starts. */
  xSource: ABMode | null;
  /** The user's guess; `null` until they commit one. */
  guess: ABMode | null;
  revealed: boolean;
};

/* ------------------------------------------------------------------ */
/* Snapshot                                                            */
/* ------------------------------------------------------------------ */

/**
 * The full engine snapshot, stored in the keyed store (ADR D3). One key per
 * slice so UI components subscribe only to what they render.
 */
export type EngineSnapshot = {
  load: LoadState;
  file: FileInfo | null;
  chain: ChainSpec;
  selection: Selection | null;
  view: ViewRange | null;
  transport: TransportState;
  ab: ABState;
  abx: AbxState;
};
