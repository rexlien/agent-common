import type { ListDetailSource } from './list-detail-provider.js';

export interface ListDetailUiState {
  selectedId: string | null;
  creating: boolean;
  showDetail: boolean;
  page: number;
  pageSize: number;
}

export interface ListDetailState<Item> extends ListDetailUiState {
  items: Item[];
  nextCursor: string | null;
  selected: Item | null;
  loading: boolean;
  itemLoading: boolean;
  error: string;
  itemError: string;
}

const message = (error: unknown) => error instanceof Error ? error.message : String(error);

/** Mounted presentation coordinator. Only lightweight UI state is retained by its caller. */
export class ListDetailController<Item, Query> {
  private state: ListDetailState<Item>;
  private listeners = new Set<() => void>();
  private active = false;
  private source!: ListDetailSource<Item, Query>;
  private query!: Query;
  private queryKey: string | undefined;
  private listRequest?: AbortController;
  private itemRequest?: AbortController;
  private selectionScope = {};

  constructor(initial: ListDetailUiState, private retain: (state: ListDetailUiState) => void = () => {}) {
    this.state = { ...initial, items: [], nextCursor: null, selected: null, loading: true, itemLoading: false, error: '', itemError: '' };
  }

  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };

  private patch(patch: Partial<ListDetailState<Item>>) {
    if (!this.active) return;
    this.state = { ...this.state, ...patch };
    const { selectedId, creating, showDetail, page, pageSize } = this.state;
    this.retain({ selectedId, creating, showDetail, page, pageSize });
    this.listeners.forEach(listener => listener());
  }

  connect(source: ListDetailSource<Item, Query>, query: Query, queryKey: string) {
    const changed = this.queryKey !== undefined && this.queryKey !== queryKey;
    this.disconnect();
    this.active = true; this.source = source; this.query = query; this.queryKey = queryKey;
    this.selectionScope = {};
    this.patch({ items: [], nextCursor: null, error: '', ...(changed ? { page: 0 } : {}) });
    void this.load(this.state.page, this.state.pageSize, true);
    if (this.state.selectedId && !this.state.creating) void this.reloadItem();
  }

  disconnect() {
    this.active = false;
    this.listRequest?.abort(); this.itemRequest?.abort();
  }

  private async load(targetPage: number, limit: number, reset: boolean) {
    if (!this.active) return;
    this.listRequest?.abort();
    const request = this.listRequest = new AbortController();
    const source = this.source, query = this.query;
    const items = reset ? [] : [...this.state.items];
    let cursor = reset ? null : this.state.nextCursor;
    const seen = new Set<string>();
    this.patch({ loading: true, error: '' });
    try {
      let first = reset;
      while (first || (cursor && items.length < (targetPage + 1) * limit)) {
        first = false;
        if (cursor) {
          if (seen.has(cursor)) throw new Error('The data provider repeated a page cursor. Refresh the list to retry.');
          seen.add(cursor);
        }
        const result = await source.list({ query, limit, ...(cursor ? { cursor } : {}), signal: request.signal });
        if (request.signal.aborted || !this.active) return;
        const ids = new Set(items.map(item => source.getId(item)));
        for (const item of result.items) if (!ids.has(source.getId(item))) { items.push(item); ids.add(source.getId(item)); }
        cursor = result.nextCursor;
      }
      if (!request.signal.aborted) this.patch({ items, nextCursor: cursor, page: Math.min(targetPage, Math.max(0, Math.ceil(items.length / limit) - 1)) });
    } catch (error) { if (!request.signal.aborted) this.patch({ error: message(error) }); }
    finally { if (!request.signal.aborted) this.patch({ loading: false }); }
  }

  refresh = async () => {
    await Promise.all([this.load(this.state.page, this.state.pageSize, true), this.state.selectedId ? this.reloadItem() : Promise.resolve()]);
  };

  goToPage = (page: number) => this.load(Math.max(0, page), this.state.pageSize, false);

  changePageSize = (pageSize: number, anchorIndex = this.state.page * this.state.pageSize) => {
    if (![15, 30, 50].includes(pageSize)) return Promise.resolve();
    const page = Math.floor(Math.max(0, anchorIndex) / pageSize);
    this.patch({ pageSize, page });
    return this.load(page, pageSize, false);
  };

  select = (item: Item) => {
    this.selectionScope = {};
    this.patch({ selectedId: this.source.getId(item), selected: item, creating: false, showDetail: true, itemError: '' });
    void this.reloadItem();
  };

  reloadItem = async () => {
    this.itemRequest?.abort();
    const id = this.state.selectedId;
    if (!this.active || !id || this.state.creating) return;
    const request = this.itemRequest = new AbortController();
    this.patch({ itemLoading: true, itemError: '' });
    try {
      const item = await this.source.get(id, { signal: request.signal });
      if (!request.signal.aborted) this.patch({ selected: item, itemError: item ? '' : 'Selected item is no longer available.' });
    } catch (error) { if (!request.signal.aborted) this.patch({ itemError: message(error) }); }
    finally { if (!request.signal.aborted) this.patch({ itemLoading: false }); }
  };

  create = () => {
    this.selectionScope = {};
    this.itemRequest?.abort();
    this.patch({ selectedId: null, selected: null, creating: true, showDetail: true, itemLoading: false, itemError: '' });
  };
  back = () => this.patch({ showDetail: false });

  /** Bind mutation completions to the provider/selection that started the operation. */
  itemActions() {
    const scope = this.selectionScope;
    return {
      saved: async (item: Item) => { if (this.active && scope === this.selectionScope) await this.saved(item); },
      deleted: async () => { if (this.active && scope === this.selectionScope) await this.deleted(); },
    };
  }

  private saved = async (item: Item) => {
    if (!this.active) return;
    this.itemRequest?.abort();
    this.patch({ selectedId: this.source.getId(item), selected: item, creating: false, itemLoading: false, itemError: '' });
    await this.load(this.state.page, this.state.pageSize, true);
  };
  private deleted = async () => {
    this.itemRequest?.abort();
    this.patch({ selectedId: null, selected: null, creating: false, showDetail: false, itemLoading: false, itemError: '' });
    await this.load(this.state.page, this.state.pageSize, true);
  };
}
