/**
 * The shared AudioContext: a lazy singleton created on first use (which, in
 * practice, is the user's first file-load gesture — browsers require a user
 * gesture before an AudioContext may produce sound).
 *
 * Everything in the engine renders or plays through this one context so the
 * live chain and the transport share a single clock.
 */

export class AudioContextUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AudioContextUnavailableError';
  }
}

let sharedContext: AudioContext | null = null;

/**
 * Returns the shared AudioContext, creating it on first call.
 *
 * @throws {AudioContextUnavailableError} when the browser has no Web Audio
 *   implementation at all.
 */
export function ensureAudioContext(): AudioContext {
  if (sharedContext) {
    return sharedContext;
  }

  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!Ctor) {
    throw new AudioContextUnavailableError(
      'Web Audio is not available in this browser.',
    );
  }

  sharedContext = new Ctor({ latencyHint: 'interactive' });
  return sharedContext;
}

/**
 * Resumes the shared context if the browser left it suspended (autoplay
 * policy). Returns true when the context ends up running.
 */
export async function resumeAudioContext(): Promise<boolean> {
  const ctx = ensureAudioContext();
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  return ctx.state === 'running';
}

/** Test hook: forgets the singleton so the next call creates a fresh one. */
export function resetAudioContextForTests(): void {
  sharedContext = null;
}
