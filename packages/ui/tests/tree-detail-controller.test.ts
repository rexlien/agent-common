import { afterEach, describe, expect, it, vi } from 'vitest';
import { TreeDetailController, type TreeDetailUiState, type TreeDetailSource } from '@agent-common/ui/tree-detail';

type Item = { id: string; name: string; kind: 'leaf' | 'branch' | 'unknown' };
const node = (id: string, kind: Item['kind'] = 'branch'): Item => ({ id, name: id, kind });
const global = node('global'), project = node('project'), team = node('team'), teammate = node('teammate', 'leaf'), other = node('other', 'leaf');
const branches: Record<string, Item[]> = { root: [global, other], global: [project], project: [team], team: [teammate] };
const initial: TreeDetailUiState = { selectedId: null, focusedId: null, expandedIds: [], showDetail: false };
const controllers: TreeDetailController<Item, string>[] = [];
afterEach(() => controllers.splice(0).forEach(controller => controller.disconnect()));
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function setup(overrides: Partial<TreeDetailSource<Item, string>> = {}, ui = initial) {
  const source: TreeDetailSource<Item, string> = {
    getId: item => item.id, getLabel: item => item.name, childrenKind: item => item.kind,
    async children({ parentId }) { return { items: branches[parentId ?? 'root'] ?? [], nextCursor: null }; },
    async get(id) { return Object.values(branches).flat().find(item => item.id === id) ?? null; },
    async path(id) { return id === 'other' ? ['other'] : ['global', 'project', 'team', 'teammate'].slice(0, ['global', 'project', 'team', 'teammate'].indexOf(id) + 1); },
    ...overrides,
  };
  const retain = vi.fn(), controller = new TreeDetailController<Item, string>(ui, retain);
  controllers.push(controller); controller.connect(source, 'first');
  return { source, controller, retain };
}
const settled = (controller: TreeDetailController<Item, string>, id: string | null = null) => vi.waitFor(() => expect(controller.getSnapshot().branches.get(id)?.loading).toBe(false));

describe('tree–detail asynchronous navigation', () => {
  it('loads the entire path for scoped entry, selects branches independently and retains hidden selection', async () => {
    const { controller, retain } = setup(); await settled(controller);
    expect(await controller.reveal('teammate')).toBe(true);
    expect(controller.rows().map(row => row.id)).toEqual(['global', 'project', 'team', 'teammate', 'other']);
    expect(controller.getSnapshot()).toMatchObject({ selectedId: 'teammate', focusedId: 'teammate', expandedIds: ['global', 'project', 'team'], showDetail: true });
    controller.collapse('global');
    expect(controller.getSnapshot()).toMatchObject({ selectedId: 'teammate', focusedId: 'global', showDetail: true });
    expect(controller.rows()[0].containsSelection).toBe(true);
    controller.select(global);
    expect(controller.getSnapshot().expandedIds).not.toContain('global');
    expect(retain.mock.lastCall?.[0]).toMatchObject({ selectedId: 'global' });
  });

  it('reveals through paginated branches without global pagination and reports unknown sibling count', async () => {
    const children = vi.fn<TreeDetailSource<Item, string>['children']>(async ({ parentId, cursor }) => parentId === null
      ? { items: cursor ? [global] : [other], nextCursor: cursor ? null : 'next' }
      : { items: branches[parentId] ?? [], nextCursor: null });
    const { controller } = setup({ children }); await settled(controller);
    expect(controller.rows()[0].setSize).toBe(-1);
    expect(await controller.reveal('team')).toBe(true);
    expect(children.mock.calls.map(([request]) => [request.parentId, request.cursor])).toEqual([[null, undefined], [null, 'next'], ['global', undefined], ['project', undefined]]);
    expect(controller.rows().find(row => row.id === 'team')).toMatchObject({ level: 3, position: 1, setSize: 1 });
  });

  it('cancels a superseded reveal and a reveal interrupted by user focus', async () => {
    const pending = deferred<string[]>();
    const { controller } = setup({ path: id => id === 'teammate' ? pending.promise : Promise.resolve(['other']) });
    await settled(controller);
    const first = controller.reveal('teammate'); await controller.reveal('other');
    pending.resolve(['global', 'project', 'team', 'teammate']); expect(await first).toBe(false);
    expect(controller.getSnapshot()).toMatchObject({ selectedId: 'other', expandedIds: [] });
    const pendingAgain = deferred<string[]>();
    const { controller: second } = setup({ path: () => pendingAgain.promise }); await settled(second);
    const reveal = second.reveal('teammate'); second.focus('other', true);
    pendingAgain.resolve(['global', 'project', 'team', 'teammate']); expect(await reveal).toBe(false);
    expect(second.getSnapshot()).toMatchObject({ selectedId: null, focusedId: 'other', expandedIds: [], revealLoading: false });
  });

  it('ignores stale scope responses and clears stale selected content while reloading', async () => {
    const stale = deferred<{ items: Item[]; nextCursor: null }>();
    const { source, controller } = setup({ children: ({ query }) => query === 'first' ? stale.promise : Promise.resolve({ items: [other], nextCursor: null }) });
    controller.select(global); await vi.waitFor(() => expect(controller.getSnapshot().selected).toEqual(global));
    source.get = () => new Promise(() => {});
    controller.connect(source, 'second'); expect(controller.getSnapshot().selected).toBeNull();
    await settled(controller); stale.resolve({ items: [global], nextCursor: null }); await Promise.resolve();
    expect(controller.rows().map(row => row.id)).toEqual(['other']);
    controller.disconnect(); const snapshot = controller.getSnapshot(); controller.focus('global');
    expect(controller.getSnapshot()).toBe(snapshot);
  });

  it('ignores old selected-item results and supports unavailable/retry detail states', async () => {
    const old = deferred<Item | null>(), fresh = deferred<Item | null>();
    const { controller } = setup({ get: id => id === 'global' ? old.promise : fresh.promise }); await settled(controller);
    controller.select(global); controller.select(other); old.reject(new Error('Stale failure')); await Promise.resolve();
    expect(controller.getSnapshot()).toMatchObject({ selectedId: 'other', itemLoading: true, itemError: '' });
    fresh.resolve(null); await vi.waitFor(() => expect(controller.getSnapshot().itemLoading).toBe(false));
    expect(controller.getSnapshot().itemError).toContain('no longer available');
  });

  it('restores retained expansion, selected content and a visible focus ancestor', async () => {
    const { controller } = setup({}, { selectedId: 'teammate', focusedId: 'teammate', expandedIds: ['global', 'project', 'team'], showDetail: true });
    await vi.waitFor(() => expect(controller.rows()).toHaveLength(5));
    expect(controller.getSnapshot().selected).toEqual(teammate);
    controller.collapse('project'); controller.restoreFocus();
    expect(controller.getSnapshot().focusedId).toBe('project');
  });

  it('coalesces branch reads, retries failures and distinguishes confirmed empty from unknown', async () => {
    const children = vi.fn<TreeDetailSource<Item, string>['children']>().mockResolvedValueOnce({ items: [node('empty', 'unknown')], nextCursor: null })
      .mockRejectedValueOnce(new Error('Offline')).mockResolvedValue({ items: [], nextCursor: null });
    const { controller } = setup({ children }); await settled(controller);
    expect(controller.rows()[0]).toMatchObject({ branch: true, empty: false });
    const a = controller.expand('empty'), b = controller.expand('empty'); await Promise.all([a, b]); expect(children).toHaveBeenCalledTimes(2);
    expect(controller.getSnapshot().branches.get('empty')?.error).toBe('Offline');
    await controller.loadBranch('empty'); expect(controller.rows()[0]).toMatchObject({ branch: false, empty: true });
  });

  it('rejects cursor loops and cross-branch duplicate IDs without losing earlier siblings', async () => {
    const { controller } = setup({ children: async ({ parentId }) => parentId === null ? { items: [global, other], nextCursor: 'same' } : { items: [other], nextCursor: null } });
    await settled(controller); expect(await controller.loadBranch(null, true)).toBe(false);
    expect(controller.getSnapshot().branches.get(null)?.error).toContain('repeated');
    await controller.expand('global');
    expect(controller.getSnapshot().branches.get('global')?.error).toContain('unique');
    expect(controller.rows().map(row => row.id)).toEqual(['global', 'other']);
  });

  it('reports missing paths, retries navigation and does not silently substitute another node', async () => {
    const path = vi.fn<TreeDetailSource<Item, string>['path']>().mockResolvedValueOnce(null).mockResolvedValue(['global']);
    const { controller } = setup({ path }); await settled(controller);
    expect(await controller.reveal('global')).toBe(false);
    expect(controller.getSnapshot()).toMatchObject({ selectedId: null, revealLoading: false });
    expect(controller.getSnapshot().revealError).toContain('unavailable');
    expect(await controller.retryReveal()).toBe(true); expect(controller.getSnapshot().selectedId).toBe('global');
  });

  it('preserves reveal-only options when navigation is retried', async () => {
    const path = vi.fn<TreeDetailSource<Item, string>['path']>().mockResolvedValueOnce(null).mockResolvedValue(['global', 'project']);
    const { controller } = setup({ path }); await settled(controller);
    controller.select(other); controller.focus('other');
    expect(await controller.reveal('project', { select: false, focus: false })).toBe(false);
    expect(await controller.retryReveal()).toBe(true);
    expect(controller.getSnapshot()).toMatchObject({ selectedId: 'other', focusedId: 'other', expandedIds: ['global'] });
  });

  it('restores later-page expanded ancestors and branch pages using fresh cursors', async () => {
    const children = vi.fn<TreeDetailSource<Item, string>['children']>(async ({ parentId, cursor }) => {
      if (parentId === null) return cursor ? { items: [global], nextCursor: null } : { items: [other], nextCursor: 'root-page-2' };
      if (parentId === 'global') return cursor ? { items: [project], nextCursor: null } : { items: [], nextCursor: 'child-page-2' };
      return { items: branches[parentId] ?? [], nextCursor: null };
    });
    const { controller, source, retain } = setup({ children }); await settled(controller);
    expect(await controller.reveal('teammate')).toBe(true);
    controller.collapse('team');
    const retained = retain.mock.lastCall![0] as TreeDetailUiState;
    controller.disconnect();
    const restored = new TreeDetailController<Item, string>(retained); controllers.push(restored); restored.connect(source, 'first');
    await vi.waitFor(() => expect(restored.getSnapshot().restoring).toBe(false));
    expect(restored.rows().map(row => row.id)).toEqual(['other', 'global', 'project', 'team']);
    expect(restored.getSnapshot()).toMatchObject({ selectedId: 'teammate', expandedIds: ['global', 'project'] });
    expect(restored.rows().find(row => row.id === 'team')?.containsSelection).toBe(true);
    expect(restored.getSnapshot().branches.get('global')?.cursors).toEqual(['child-page-2']);
  });

  it('resumes retained branch restoration after a failed initial root read is retried', async () => {
    let fail = true;
    const { controller } = setup({ children: async ({ parentId, cursor }) => {
      if (parentId === null && fail) throw new Error('Offline root');
      if (parentId === null) return { items: cursor ? [global] : [other], nextCursor: cursor ? null : 'next' };
      return { items: branches[parentId] ?? [], nextCursor: null };
    } }, { ...initial, expandedIds: ['global', 'project'], branchPages: [[null, 2]] });
    await vi.waitFor(() => expect(controller.getSnapshot().restoring).toBe(false));
    fail = false; expect(await controller.retryBranch(null)).toBe(true);
    expect(controller.rows().map(row => row.id)).toEqual(['other', 'global', 'project', 'team']);
  });
});
