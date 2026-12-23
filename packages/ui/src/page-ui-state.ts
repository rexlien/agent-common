import { useCallback, useLayoutEffect, useRef, useSyncExternalStore, type Dispatch, type RefObject, type SetStateAction } from 'react';

type InitialState<T> = T | (() => T);

/** In-memory presentation values and keyed subscriptions. The consumer owns the lifetime. */
export class PageUiStateStore {
  private values = new Map<string, unknown>();
  private listeners = new Map<string, Set<() => void>>();

  get<T>(key: string, initial: InitialState<T>): T {
    if (!this.values.has(key)) this.values.set(key, typeof initial === 'function' ? (initial as () => T)() : initial);
    return this.values.get(key) as T;
  }

  set<T>(key: string, action: SetStateAction<T>, initial: InitialState<T>): void {
    const current = this.get(key, initial);
    const next = typeof action === 'function' ? (action as (value: T) => T)(current) : action;
    if (Object.is(current, next)) return;
    this.values.set(key, next);
    this.listeners.get(key)?.forEach(listener => listener());
  }

  subscribe(key: string, listener: () => void): () => void {
    const listeners = this.listeners.get(key) ?? new Set();
    this.listeners.set(key, listeners);
    listeners.add(listener);
    return () => { listeners.delete(listener); if (!listeners.size) this.listeners.delete(key); };
  }
}

export type PageUiStateStorage = Pick<PageUiStateStore, 'get' | 'set' | 'subscribe'>;

function useStateStorage(providedStore?: PageUiStateStorage): PageUiStateStorage {
  const localStore = useRef<PageUiStateStore | null>(null);
  return providedStore ?? (localStore.current ??= new PageUiStateStore());
}

/** Use a stable, feature-prefixed key; include project/entity identity for scoped state. */
export function usePageUiState<T>(key: string, initial: InitialState<T>, providedStore?: PageUiStateStorage): [T, Dispatch<SetStateAction<T>>] {
  const store = useStateStorage(providedStore);
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const active = useRef(false);
  const activeKey = useRef(key);
  const activeStore = useRef(store);
  useLayoutEffect(() => { active.current = true; activeKey.current = key; activeStore.current = store; return () => { active.current = false; }; }, [key, store]);
  const snapshot = useCallback(() => store.get(key, initialRef.current), [key, store]);
  const subscribe = useCallback((listener: () => void) => store.subscribe(key, listener), [key, store]);
  const set = useCallback<Dispatch<SetStateAction<T>>>(action => {
    if (active.current && activeKey.current === key && activeStore.current === store) store.set(key, action, initialRef.current);
  }, [key, store]);
  return [useSyncExternalStore(subscribe, snapshot, snapshot), set];
}

/** Restore after async content arrives, without letting restoration overwrite the saved position. */
export function usePageUiScroll(key: string, ref: RefObject<HTMLElement | null>, ready = true, providedStore?: PageUiStateStorage): void {
  const store = useStateStorage(providedStore);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !ready) return;
    const storageKey = `${key}.scroll`;
    const position = store.get(storageKey, { top: 0, left: 0 });
    let pending = true;
    let resize: ResizeObserver | undefined;
    let content: MutationObserver | undefined;
    const stopRestoring = () => { pending = false; resize?.disconnect(); content?.disconnect(); };
    const restore = () => {
      if (!pending || !element.clientHeight) return;
      element.scrollTop = position.top;
      element.scrollLeft = position.left;
      pending = element.scrollHeight - element.clientHeight < position.top || element.scrollWidth - element.clientWidth < position.left;
      if (!pending) stopRestoring();
    };
    const save = () => {
      if (!pending && element.clientHeight) store.set(storageKey, { top: element.scrollTop, left: element.scrollLeft }, position);
    };
    const interact = stopRestoring;
    resize = new ResizeObserver(restore);
    content = new MutationObserver(restore);
    resize.observe(element);
    content.observe(element, { childList: true, subtree: true, attributes: true, characterData: true });
    element.addEventListener('scroll', save);
    element.addEventListener('wheel', interact, { passive: true });
    element.addEventListener('pointerdown', interact);
    element.addEventListener('keydown', interact);
    restore();
    return () => {
      resize.disconnect(); content.disconnect();
      element.removeEventListener('scroll', save);
      element.removeEventListener('wheel', interact);
      element.removeEventListener('pointerdown', interact);
      element.removeEventListener('keydown', interact);
    };
  }, [key, ref, ready, store]);
}
