import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { subscribeFrame } from '../frameLoop';

let pending: Map<number, FrameRequestCallback>;
let nextId: number;

beforeEach(() => {
  pending = new Map();
  nextId = 1;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextId;
    nextId += 1;
    pending.set(id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    pending.delete(id);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Runs the callbacks queued for the next frame, as the browser would. */
function runFrame(nowMs: number): void {
  const callbacks = [...pending.values()];
  pending.clear();
  for (const callback of callbacks) {
    callback(nowMs);
  }
}

describe('subscribeFrame', () => {
  it('delivers frames until unsubscribed', () => {
    const seen: number[] = [];
    const unsubscribe = subscribeFrame((nowMs) => seen.push(nowMs));
    runFrame(16);
    runFrame(32);
    expect(seen).toEqual([16, 32]);
    unsubscribe();
    runFrame(48);
    expect(seen).toEqual([16, 32]);
  });

  it('stops the loop when the last subscriber leaves', () => {
    const unsubscribe = subscribeFrame(() => undefined);
    expect(pending.size).toBe(1);
    unsubscribe();
    expect(pending.size).toBe(0);
  });

  it('shares one loop between subscribers', () => {
    const a: number[] = [];
    const b: number[] = [];
    const unsubscribeA = subscribeFrame((nowMs) => a.push(nowMs));
    const unsubscribeB = subscribeFrame((nowMs) => b.push(nowMs));
    expect(pending.size).toBe(1); // One rAF drives both.
    runFrame(16);
    expect(a).toEqual([16]);
    expect(b).toEqual([16]);
    unsubscribeA();
    expect(pending.size).toBe(1); // Still running for the other.
    runFrame(32);
    expect(b).toEqual([16, 32]);
    unsubscribeB();
    expect(pending.size).toBe(0);
  });

  it('restarts the loop for a later subscriber', () => {
    const first = subscribeFrame(() => undefined);
    first();
    expect(pending.size).toBe(0);
    const seen: number[] = [];
    const second = subscribeFrame((nowMs) => seen.push(nowMs));
    runFrame(16);
    expect(seen).toEqual([16]);
    second();
  });
});
