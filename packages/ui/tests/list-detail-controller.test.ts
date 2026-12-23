import { afterEach, describe, expect, it, vi } from 'vitest';
import { ListDetailController, type ListDetailUiState, type ListDetailSource } from '@agent-common/ui';

type Item = { id: string; title: string };
const all = Array.from({ length: 85 }, (_, i) => ({ id: String(i), title: `Item ${i}` }));
const initial: ListDetailUiState = { selectedId: null, creating: false, showDetail: false, page: 0, pageSize: 30 };
const controllers: ListDetailController<Item, string>[] = [];
afterEach(() => controllers.splice(0).forEach(controller => controller.disconnect()));
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function setup(overrides: Partial<ListDetailSource<Item, string>> = {}, ui = initial) {
  const source: ListDetailSource<Item, string> = {
    getId: item => item.id,
    async list({ cursor, limit }) { const start = Number(cursor ?? 0); return { items: all.slice(start, start + limit), nextCursor: start + limit < all.length ? String(start + limit) : null }; },
    async get(id) { return all.find(item => item.id === id) ?? null; },
    ...overrides,
  };
  const retained = vi.fn();
  const controller = new ListDetailController<Item, string>(ui, retained);
  controllers.push(controller);
  controller.connect(source, 'first', 'first');
  return { source, controller, retained };
}
const settled = (controller: ListDetailController<Item, string>) => vi.waitFor(() => expect(controller.getSnapshot().loading).toBe(false));

describe('list–detail asynchronous presentation controller', () => {
  it('restores a later page by traversing fresh cursors and loads the independently selected item', async () => {
    const list = vi.fn(async ({ cursor, limit }: { cursor?: string; limit: number }) => {
      const start = Number(cursor ?? 0);
      return { items: all.slice(start, start + limit), nextCursor: start + limit < all.length ? String(start + limit) : null };
    });
    const { controller, retained } = setup({ list }, { ...initial, page: 2, selectedId: '1', showDetail: true });
    await settled(controller);
    expect(list.mock.calls.map(([request]) => request.cursor)).toEqual([undefined, '30', '60']);
    expect(controller.getSnapshot()).toMatchObject({ page: 2, selected: all[1], selectedId: '1', items: all });
    expect(retained.mock.lastCall?.[0]).toEqual({ ...initial, page: 2, selectedId: '1', showDetail: true });
  });

  it('ignores an old filter response even when the provider ignores cancellation', async () => {
    const first = deferred<{ items: Item[]; nextCursor: null }>();
    const second = deferred<{ items: Item[]; nextCursor: null }>();
    const { controller, source } = setup({ list: ({ query }) => query === 'first' ? first.promise : second.promise });
    controller.connect(source, 'second', 'second');
    second.resolve({ items: [all[2]], nextCursor: null }); await settled(controller);
    first.resolve({ items: [all[0]], nextCursor: null }); await Promise.resolve();
    expect(controller.getSnapshot()).toMatchObject({ items: [all[2]], page: 0, error: '' });
  });

  it('ignores an old selection success and failure without clearing the current loading state', async () => {
    const first = deferred<Item | null>(), second = deferred<Item | null>();
    const { controller } = setup({ get: id => id === '0' ? first.promise : second.promise });
    await settled(controller);
    controller.select(all[0]); controller.select(all[1]);
    first.reject(new Error('Old selection failed')); await Promise.resolve();
    expect(controller.getSnapshot()).toMatchObject({ selectedId: '1', itemLoading: true, itemError: '' });
    second.resolve({ ...all[1], title: 'Fresh detail' });
    await vi.waitFor(() => expect(controller.getSnapshot().itemLoading).toBe(false));
    expect(controller.getSnapshot().selected?.title).toBe('Fresh detail');
  });

  it('exposes separate item loading/error/unavailable states and retries reads', async () => {
    const get = vi.fn().mockRejectedValueOnce(new Error('Database offline')).mockResolvedValueOnce(null).mockResolvedValue(all[0]);
    const { controller } = setup({ get }); await settled(controller);
    controller.select(all[0]);
    await vi.waitFor(() => expect(controller.getSnapshot().itemError).toBe('Database offline'));
    expect(controller.getSnapshot().error).toBe('');
    await controller.reloadItem(); expect(controller.getSnapshot()).toMatchObject({ selected: null, itemError: 'Selected item is no longer available.' });
    await controller.reloadItem(); expect(controller.getSnapshot()).toMatchObject({ selected: all[0], itemError: '', itemLoading: false });
  });

  it('retains existing data after a list error and supports refresh recovery', async () => {
    const { controller, source } = setup(); await settled(controller);
    const original = source.list;
    source.list = async () => { throw new Error('Database offline'); };
    await controller.refresh(); expect(controller.getSnapshot()).toMatchObject({ items: all.slice(0, 30), error: 'Database offline', loading: false });
    source.list = original;
    await controller.refresh(); expect(controller.getSnapshot().error).toBe('');
  });

  it('keeps selection through paging and uses a stable item index when the page size changes', async () => {
    const { controller } = setup(); await settled(controller);
    controller.select(all[0]); await controller.goToPage(1); await controller.changePageSize(15, 39);
    expect(controller.getSnapshot()).toMatchObject({ page: 2, pageSize: 15, selectedId: '0' });
    await controller.goToPage(5); expect(controller.getSnapshot().page).toBe(5);
    await controller.changePageSize(50, 80); expect(controller.getSnapshot()).toMatchObject({ page: 1, pageSize: 50, selectedId: '0' });
  });

  it('clamps a restored page after the collection shrinks and resets paging when filters change', async () => {
    const { controller, source } = setup({}, { ...initial, page: 2 }); await settled(controller);
    source.list = async () => ({ items: [all[0]], nextCursor: null });
    await controller.refresh(); expect(controller.getSnapshot().page).toBe(0);
    controller.connect(source, 'other filter', 'other'); await settled(controller);
    expect(controller.getSnapshot()).toMatchObject({ page: 0, items: [all[0]] });
  });

  it('prevents duplicate rows and detects a repeated non-progressing cursor', async () => {
    const { controller } = setup({ list: async () => ({ items: [all[0], all[0]], nextCursor: 'same' }) });
    await settled(controller);
    expect(controller.getSnapshot().error).toContain('repeated a page cursor');
    expect(controller.getSnapshot().loading).toBe(false);
  });

  it('retains navigation context on Back and invalidates a pending get when creating', async () => {
    const read = deferred<Item | null>();
    const { controller } = setup({ get: () => read.promise }); await settled(controller);
    await controller.goToPage(1); controller.select(all[31]); controller.back();
    expect(controller.getSnapshot()).toMatchObject({ showDetail: false, page: 1, selectedId: '31' });
    controller.create(); read.resolve(all[31]); await Promise.resolve();
    expect(controller.getSnapshot()).toMatchObject({ showDetail: true, selectedId: null, selected: null, creating: true, page: 1 });
  });

  it('binds mutation completions to the original provider and selected item', async () => {
    const { controller, source } = setup(); await settled(controller);
    controller.select(all[0]); const old = controller.itemActions(); controller.select(all[1]);
    await old.saved({ ...all[0], title: 'Old save' }); await old.deleted();
    expect(controller.getSnapshot().selectedId).toBe('1');
    const beforeSourceChange = controller.itemActions();
    controller.connect({ ...source }, 'second', 'second');
    await beforeSourceChange.saved(all[0]); expect(controller.getSnapshot().selectedId).toBe('1');
    controller.create(); await controller.itemActions().saved({ id: 'new', title: 'Created' });
    expect(controller.getSnapshot()).toMatchObject({ selectedId: 'new', creating: false, selected: { id: 'new', title: 'Created' } });
  });

  it('disposes requests and prevents late results or callbacks from writing retained state', async () => {
    const read = deferred<{ items: Item[]; nextCursor: null }>();
    const { controller, retained } = setup({ list: () => read.promise });
    const callbacks = controller.itemActions(); controller.disconnect(); retained.mockClear();
    read.resolve({ items: all, nextCursor: null }); await Promise.resolve(); await callbacks.saved(all[0]);
    expect(retained).not.toHaveBeenCalled(); expect(controller.getSnapshot().items).toEqual([]);
  });
});
