import { describe, expect, it, vi } from 'vitest';
import { createKeyedStore } from '../store';

describe('createKeyedStore', () => {
  it('returns snapshots and notifies only the changed key', () => {
    const store = createKeyedStore({ playing: false, volume: 0.8 });
    const playingListener = vi.fn();
    const volumeListener = vi.fn();

    store.subscribe('playing', playingListener);
    store.subscribe('volume', volumeListener);

    expect(store.getSnapshot('playing')).toBe(false);

    store.set('playing', true);

    expect(store.getSnapshot('playing')).toBe(true);
    expect(playingListener).toHaveBeenCalledTimes(1);
    expect(volumeListener).not.toHaveBeenCalled();
  });

  it('does not notify when a value is unchanged', () => {
    const store = createKeyedStore({ mode: 'edited' });
    const listener = vi.fn();

    store.subscribe('mode', listener);
    store.set('mode', 'edited');

    expect(listener).not.toHaveBeenCalled();
  });

  it('stops notifying after unsubscribe', () => {
    const store = createKeyedStore({ count: 0 });
    const listener = vi.fn();
    const unsubscribe = store.subscribe('count', listener);

    unsubscribe();
    store.set('count', 1);

    expect(listener).not.toHaveBeenCalled();
  });
});
