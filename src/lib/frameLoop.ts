/**
 * The one shared animation-frame loop (ADR D3). High-frequency UI work —
 * the waveform playhead, the transport timecode, and later the meters and
 * spectrum — subscribes here instead of each component running its own
 * `requestAnimationFrame`. Nothing driven by this loop enters React
 * state; subscribers write straight to the DOM or canvas.
 *
 * The loop runs only while at least one subscriber is registered.
 */

type FrameCallback = (nowMs: number) => void;

const subscribers = new Set<FrameCallback>();
let frameId: number | null = null;

function tick(nowMs: number): void {
  frameId = requestAnimationFrame(tick);
  for (const callback of [...subscribers]) {
    callback(nowMs);
  }
}

/**
 * Registers `callback` to run on every animation frame and returns the
 * unsubscribe function. The first subscription starts the loop; removing
 * the last one stops it.
 */
export function subscribeFrame(callback: FrameCallback): () => void {
  subscribers.add(callback);
  if (frameId === null) {
    frameId = requestAnimationFrame(tick);
  }
  return () => {
    subscribers.delete(callback);
    if (subscribers.size === 0 && frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
  };
}
