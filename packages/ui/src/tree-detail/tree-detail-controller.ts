import type { TreeDetailSource } from './tree-detail-provider.js';

export interface TreeDetailUiState {
  selectedId: string | null;
  focusedId: string | null;
  expandedIds: string[];
  showDetail: boolean;
  /** Retained page extent, never provider cursors or cached records. */
  branchPages?: Array<[string | null, number]>;
  selectedPath?: string[];
}
export interface TreeDetailBranch<Item> {
  items: Item[];
  loaded: boolean;
  loading: boolean;
  error: string;
  nextCursor: string | null;
  cursors: string[];
}
export interface TreeDetailState<Item> extends TreeDetailUiState {
  branches: ReadonlyMap<string | null, TreeDetailBranch<Item>>;
  selected: Item | null;
  itemLoading: boolean;
  itemError: string;
  revealLoading: boolean;
  revealError: string;
  focusRequest: number;
  restoring: boolean;
}
export interface TreeDetailRow<Item> {
  id: string;
  item: Item;
  parentId: string | null;
  level: number;
  position: number;
  setSize: number;
  branch: boolean;
  expanded: boolean;
  selectable: boolean;
  empty: boolean;
  containsSelection: boolean;
}
const emptyBranch = <Item>(): TreeDetailBranch<Item> => ({ items: [], loaded: false, loading: false, error: '', nextCursor: null, cursors: [] });
const message = (error: unknown) => error instanceof Error ? error.message : String(error);

/** Owns tree navigation and reads; domain mutations and unsaved-draft policy stay with the feature. */
export class TreeDetailController<Item, Query> {
  private state: TreeDetailState<Item>;
  private listeners = new Set<() => void>();
  private nodes = new Map<string, { item: Item; parentId: string | null }>();
  private requests = new Map<string | null, { abort: AbortController; promise: Promise<boolean> }>();
  private itemRequest?: AbortController;
  private revealRequest?: AbortController;
  private revealTarget?: string;
  private revealOptions: { select?: boolean; focus?: boolean } = {};
  private active = false;
  private generation = 0;
  private source!: TreeDetailSource<Item, Query>;
  private query!: Query;

  constructor(initial: TreeDetailUiState, private retain: (state: TreeDetailUiState) => void = () => {}) {
    this.state = { ...initial, expandedIds: [...initial.expandedIds], branchPages: [...(initial.branchPages ?? [])], selectedPath: [...(initial.selectedPath ?? [])], branches: new Map(), selected: null,
      itemLoading: false, itemError: '', revealLoading: false, revealError: '', focusRequest: 0, restoring: false };
  }
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private patch(patch: Partial<TreeDetailState<Item>>) {
    if (!this.active) return;
    this.state = { ...this.state, ...patch };
    const { selectedId, focusedId, expandedIds, showDetail, branchPages, selectedPath } = this.state;
    this.retain({ selectedId, focusedId, expandedIds, showDetail, branchPages, selectedPath });
    this.listeners.forEach(listener => listener());
  }
  connect(source: TreeDetailSource<Item, Query>, query: Query) {
    this.disconnect();
    this.active = true; this.source = source; this.query = query;
    this.nodes.clear();
    this.patch({ branches: new Map(), selected: null, itemLoading: false, revealLoading: false, revealError: '', itemError: '', restoring: true });
    const generation = this.generation;
    void this.restoreBranch(null, generation).finally(() => { if (this.active && this.generation === generation) this.patch({ restoring: false }); });
    if (this.state.selectedId) void this.reloadItem();
  }
  disconnect() {
    this.active = false;
    this.generation++;
    this.requests.forEach(request => request.abort.abort()); this.requests.clear();
    this.itemRequest?.abort(); this.revealRequest?.abort();
  }
  refresh = () => this.connect(this.source, this.query);
  private branchPatch(parentId: string | null, patch: Partial<TreeDetailBranch<Item>>, ui: Partial<TreeDetailUiState> = {}) {
    const branches = new Map(this.state.branches);
    branches.set(parentId, { ...(branches.get(parentId) ?? emptyBranch<Item>()), ...patch });
    this.patch({ branches, ...ui });
  }
  loadBranch = (parentId: string | null, more = false): Promise<boolean> => {
    if (!this.active) return Promise.resolve(false);
    const running = this.requests.get(parentId);
    if (running) return running.promise;
    const previous = this.state.branches.get(parentId) ?? emptyBranch<Item>();
    if (more && !previous.nextCursor) return Promise.resolve(true);
    const abort = new AbortController(), source = this.source, query = this.query;
    const cursor = more ? previous.nextCursor : null;
    this.branchPatch(parentId, { loading: true, error: '' });
    // Start on the next microtask so even synchronous provider failures see their request registered.
    const promise = Promise.resolve().then(async () => {
      const current = () => this.active && !abort.signal.aborted && this.requests.get(parentId)?.abort === abort;
      try {
        const result = await source.children({ parentId, query, ...(cursor ? { cursor } : {}), signal: abort.signal });
        if (!current()) return false;
        const consumed = more ? previous.cursors : [];
        if (result.nextCursor && (result.nextCursor === cursor || consumed.includes(result.nextCursor))) throw new Error('The tree source repeated a branch cursor. Retry this branch.');
        const items = more ? [...previous.items] : [], ids = new Set(items.map(item => source.getId(item)));
        for (const item of result.items) {
          const id = source.getId(item), known = this.nodes.get(id);
          if (!id || id === parentId || (known && known.parentId !== parentId)) throw new Error('Tree node IDs must be nonempty and unique across the hierarchy.');
          if (!ids.has(id)) { items.push(item); ids.add(id); }
        }
        for (const item of items) this.nodes.set(source.getId(item), { item, parentId });
        const cursors = [...consumed, ...(cursor ? [cursor] : [])];
        const retained = this.state.branchPages?.find(([id]) => id === parentId)?.[1] ?? 1;
        const pageCount = result.nextCursor ? Math.max(retained, cursors.length + 1) : cursors.length + 1;
        const branchPages = [...(this.state.branchPages ?? []).filter(([id]) => id !== parentId), [parentId, pageCount] as [string | null, number]];
        this.branchPatch(parentId, { items, loaded: true, loading: false, error: '', nextCursor: result.nextCursor, cursors }, { branchPages });
        return true;
      } catch (error) {
        if (current()) this.branchPatch(parentId, { loading: false, error: message(error) });
        return false;
      } finally { if (this.requests.get(parentId)?.abort === abort) this.requests.delete(parentId); }
    });
    this.requests.set(parentId, { abort, promise });
    return promise;
  };
  private ensureBranch(parentId: string | null) {
    return this.state.branches.get(parentId)?.loaded ? Promise.resolve(true) : this.loadBranch(parentId);
  }
  private async restoreBranch(parentId: string | null, generation: number): Promise<boolean> {
    const pages = this.state.branchPages?.find(([id]) => id === parentId)?.[1] ?? 1;
    const current = () => this.active && this.generation === generation;
    if (!current() || !await this.ensureBranch(parentId) || !current()) return false;
    let branch = this.state.branches.get(parentId)!;
    while (branch.nextCursor && branch.cursors.length + 1 < pages) {
      if (!await this.loadBranch(parentId, true) || !current()) return false;
      branch = this.state.branches.get(parentId)!;
    }
    await Promise.all(branch.items.filter(item => this.state.expandedIds.includes(this.source.getId(item)) && this.source.childrenKind(item) !== 'leaf')
      .map(item => this.restoreBranch(this.source.getId(item), generation)));
    return current();
  }
  private async continueBranch(parentId: string | null, more: boolean) {
    const generation = this.generation;
    if (!await this.loadBranch(parentId, more) || !this.active || generation !== this.generation) return false;
    return this.restoreBranch(parentId, generation);
  }
  retryBranch = (parentId: string | null) => this.continueBranch(parentId, !!this.state.branches.get(parentId)?.nextCursor);
  loadMore = (parentId: string | null) => this.continueBranch(parentId, true);
  private isDescendant(id: string, ancestor: string) {
    if (!this.nodes.has(id) && id === this.state.selectedId) {
      const path = this.state.selectedPath ?? [];
      return path.includes(ancestor) && ancestor !== id;
    }
    const seen = new Set<string>();
    let parent = this.nodes.get(id)?.parentId;
    while (parent && !seen.has(parent)) {
      if (parent === ancestor) return true;
      seen.add(parent); parent = this.nodes.get(parent)?.parentId;
    }
    return false;
  }
  rows = (): TreeDetailRow<Item>[] => {
    const rows: TreeDetailRow<Item>[] = [], expanded = new Set(this.state.expandedIds);
    const visit = (parentId: string | null, level: number) => {
      const siblings = this.state.branches.get(parentId);
      siblings?.items.forEach((item, index) => {
        const id = this.source.getId(item), children = this.state.branches.get(id), kind = this.source.childrenKind(item);
        const empty = kind !== 'leaf' && !!children?.loaded && !children.items.length && !children.nextCursor;
        const branch = kind !== 'leaf' && !empty;
        rows.push({ id, item, parentId, level, position: index + 1, setSize: siblings.nextCursor ? -1 : siblings.items.length,
          branch, expanded: branch && expanded.has(id), selectable: this.source.canSelect?.(item) ?? true, empty,
          containsSelection: !!this.state.selectedId && !expanded.has(id) && this.isDescendant(this.state.selectedId, id) });
        if (branch && expanded.has(id)) visit(id, level + 1);
      });
    };
    if (this.active) visit(null, 1);
    return rows;
  };
  label = (item: Item) => this.source.getLabel(item);
  private cancelReveal() { this.revealRequest?.abort(); this.patch({ revealLoading: false, revealError: '' }); }
  expand = (id: string) => {
    this.cancelReveal();
    if (!this.state.expandedIds.includes(id)) this.patch({ expandedIds: [...this.state.expandedIds, id] });
    return this.restoreBranch(id, this.generation);
  };
  collapse = (id: string) => {
    this.cancelReveal();
    const moveFocus = !!this.state.focusedId && this.isDescendant(this.state.focusedId, id);
    this.patch({ expandedIds: this.state.expandedIds.filter(key => key !== id),
      ...(moveFocus ? { focusedId: id, focusRequest: this.state.focusRequest + 1 } : {}) });
  };
  focus = (id: string, request = false) => {
    this.cancelReveal();
    this.patch({ focusedId: id, ...(request ? { focusRequest: this.state.focusRequest + 1 } : {}) });
  };
  select = (item: Item) => {
    if (this.source.canSelect?.(item) === false) return;
    this.cancelReveal();
    const id = this.source.getId(item), selectedPath = [id], seen = new Set([id]);
    let parent = this.nodes.get(id)?.parentId;
    while (parent && !seen.has(parent)) { selectedPath.unshift(parent); seen.add(parent); parent = this.nodes.get(parent)?.parentId; }
    this.patch({ selectedId: id, selectedPath, selected: item, showDetail: true, itemError: '' });
    void this.reloadItem();
  };
  reloadItem = async () => {
    this.itemRequest?.abort();
    if (!this.active || !this.state.selectedId) return;
    const abort = this.itemRequest = new AbortController(), id = this.state.selectedId, source = this.source, query = this.query;
    this.patch({ itemLoading: true, itemError: '' });
    try {
      const item = await source.get(id, { query, signal: abort.signal });
      if (this.active && !abort.signal.aborted) this.patch({ selected: item, ...(item ? {} : { selectedPath: [] }), itemError: item ? '' : 'Selected item is no longer available.' });
    } catch (error) { if (this.active && !abort.signal.aborted) this.patch({ itemError: message(error) }); }
    finally { if (this.active && !abort.signal.aborted) this.patch({ itemLoading: false }); }
  };
  reveal = async (id: string, options: { select?: boolean; focus?: boolean } = {}): Promise<boolean> => {
    this.revealRequest?.abort();
    if (!this.active) return false;
    const abort = this.revealRequest = new AbortController(), source = this.source, query = this.query;
    const current = () => this.active && !abort.signal.aborted;
    this.revealTarget = id;
    this.revealOptions = { ...options };
    this.patch({ revealLoading: true, revealError: '' });
    try {
      const path = await source.path(id, { query, signal: abort.signal });
      if (!current()) return false;
      if (!path?.length || path.at(-1) !== id || new Set(path).size !== path.length) throw new Error('Requested tree item is unavailable.');
      let parentId: string | null = null, target: Item | undefined;
      for (const part of path) {
        if (!await this.ensureBranch(parentId)) throw new Error('Could not load the requested tree path. Retry navigation.');
        if (!current()) return false;
        let branch = this.state.branches.get(parentId)!;
        target = branch.items.find(item => source.getId(item) === part);
        while (!target && branch.nextCursor) {
          if (!await this.loadBranch(parentId, true)) throw new Error('Could not load the requested tree path. Retry navigation.');
          if (!current()) return false;
          branch = this.state.branches.get(parentId)!;
          target = branch.items.find(item => source.getId(item) === part);
        }
        if (!target) throw new Error('Requested tree item is unavailable.');
        if (part !== id) {
          if (source.childrenKind(target) === 'leaf') throw new Error('Requested tree path contains a leaf ancestor.');
          if (!this.state.expandedIds.includes(part)) this.patch({ expandedIds: [...this.state.expandedIds, part] });
        }
        parentId = part;
      }
      if (!current() || !target) return false;
      this.patch({ revealLoading: false });
      if (options.select !== false) this.select(target);
      if (options.focus !== false) this.focus(id, true);
      return true;
    } catch (error) { if (current()) this.patch({ revealLoading: false, revealError: message(error) }); return false; }
  };
  retryReveal = () => this.revealTarget ? this.reveal(this.revealTarget, this.revealOptions) : Promise.resolve(false);
  restoreFocus = () => {
    const rows = this.rows(), visible = new Set(rows.map(row => row.id));
    let id = this.state.focusedId ?? this.state.selectedId;
    while (id && !visible.has(id)) id = this.nodes.get(id)?.parentId ?? null;
    id ??= rows[0]?.id ?? null;
    if (id) this.focus(id, true);
  };
  back = () => this.patch({ showDetail: false });
}
