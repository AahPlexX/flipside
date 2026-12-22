import { useCallback, useSyncExternalStore } from 'react';

import type { KeyedStore } from '../engine/store';

/**
 * Subscribes a component to one key of a keyed store (ADR D3). The
 * component re-renders only when that key's value changes.
 */
export function useKeyedStore<
  State extends Record<string, unknown>,
  Key extends keyof State,
>(store: KeyedStore<State>, key: Key): State[Key] {
  const subscribe = useCallback(
    (onStoreChange: () => void) => store.subscribe(key, onStoreChange),
    [store, key],
  );
  const getSnapshot = useCallback(() => store.getSnapshot(key), [store, key]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
