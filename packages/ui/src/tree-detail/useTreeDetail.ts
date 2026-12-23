import { useLayoutEffect, useMemo, useSyncExternalStore } from 'react';
import type { PageUiStateStorage } from '../page-ui-state.js';
import { TreeDetailController, type TreeDetailUiState } from './tree-detail-controller.js';
import type { TreeDetailSource } from './tree-detail-provider.js';

/** Include logical source scope in stateKey; keep source stable and change queryKey with the query. */
export function useTreeDetail<Item, Query>(stateKey: string, source: TreeDetailSource<Item, Query>, query: Query, queryKey: string, store?: PageUiStateStorage) {
  const controller = useMemo(() => {
    const initial: TreeDetailUiState = { selectedId: null, focusedId: null, expandedIds: [], showDetail: false };
    return new TreeDetailController<Item, Query>(store?.get(stateKey, initial) ?? initial,
      store ? state => store.set(stateKey, state, state) : undefined);
  }, [stateKey, store]);
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  useLayoutEffect(() => { controller.connect(source, query); return () => controller.disconnect(); }, [controller, source, queryKey]);
  return { ...state, controller, rows: controller.rows() };
}
