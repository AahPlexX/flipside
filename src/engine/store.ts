export type Listener = () => void;
export type Unsubscribe = () => void;

export class KeyedStore<State extends Record<string, unknown>> {
  private state: State;
  private readonly listeners = new Map<keyof State, Set<Listener>>();

  constructor(initialState: State) {
    this.state = initialState;
  }

  getSnapshot = <Key extends keyof State>(key: Key): State[Key] => this.state[key];

  subscribe = <Key extends keyof State>(key: Key, listener: Listener): Unsubscribe => {
    const keyListeners = this.listeners.get(key) ?? new Set<Listener>();
    keyListeners.add(listener);
    this.listeners.set(key, keyListeners);

    return () => {
      keyListeners.delete(listener);
      if (keyListeners.size === 0) {
        this.listeners.delete(key);
      }
    };
  };

  set = <Key extends keyof State>(key: Key, value: State[Key]): void => {
    if (Object.is(this.state[key], value)) {
      return;
    }

    this.state = { ...this.state, [key]: value };
    this.listeners.get(key)?.forEach((listener) => listener());
  };
}

export function createKeyedStore<State extends Record<string, unknown>>(
  initialState: State,
): KeyedStore<State> {
  return new KeyedStore(initialState);
}
