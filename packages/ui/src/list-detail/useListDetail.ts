import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import type { PageUiStateStorage } from '../page-ui-state.js';
import { ListDetailController } from './list-detail-controller.js';
import type { ListDetailSource } from './list-detail-provider.js';

/** Keep stateKey and store stable for the mounted workspace; queryKey identifies the logical filter scope. */
export function useListDetail<Item, Query>(stateKey: string, source: ListDetailSource<Item, Query>, query: Query, queryKey: string, store?: PageUiStateStorage) {
  const [controller] = useState(() => new ListDetailController<Item, Query>({
    selectedId: store?.get<string | null>(`${stateKey}.selected`, null) ?? null,
    creating: store?.get(`${stateKey}.creating`, false) ?? false,
    showDetail: store?.get(`${stateKey}.detail`, false) ?? false,
    page: store?.get(`${stateKey}.page`, 0) ?? 0,
    pageSize: store?.get(`${stateKey}.page-size`, 30) ?? 30,
  }, store ? state => {
    store.set(`${stateKey}.selected`, state.selectedId, null);
    store.set(`${stateKey}.creating`, state.creating, false);
    store.set(`${stateKey}.detail`, state.showDetail, false);
    store.set(`${stateKey}.page`, state.page, 0);
    store.set(`${stateKey}.page-size`, state.pageSize, 30);
  } : undefined));
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  useLayoutEffect(() => {
    controller.connect(source, query, queryKey);
    return () => controller.disconnect();
  }, [controller, source, queryKey]);
  const start = state.page * state.pageSize;
  return { ...state, controller, visible: state.items.slice(start, start + state.pageSize), start,
    hasNext: Boolean(state.nextCursor) || start + state.pageSize < state.items.length };
}
