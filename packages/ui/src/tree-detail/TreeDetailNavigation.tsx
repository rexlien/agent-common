import React, { useLayoutEffect, useRef } from 'react';
import { Box, Button, Dropdown, IconButton, Menu, MenuButton, MenuItem, Typography, type BoxProps } from '@mui/joy';
import type { TreeDetailController, TreeDetailRow } from './tree-detail-controller.js';
import { usePageUiScroll, type PageUiStateStorage } from '../page-ui-state.js';

export interface TreeDetailAction<Item> {
  id: string;
  label: string;
  disabled?: boolean;
  onClick(item: Item): void;
}

export interface TreeDetailNodeState<Item> extends TreeDetailRow<Item> {
  selected: boolean;
  /** The current roving keyboard target; DOM focus may be outside the tree. */
  focused: boolean;
}

type TreeDetailSx = NonNullable<BoxProps['sx']>;
export interface TreeDetailStyleProps { sx?: TreeDetailSx }
export type TreeDetailNodeSlot = 'node' | 'row' | 'group' | 'disclosure' | 'content' | 'label' | 'hint' | 'actions' | 'menu';
export type TreeDetailNavigationSlotProps<Item> = {
  scroll?: TreeDetailStyleProps;
  tree?: TreeDetailStyleProps;
  branchState?: TreeDetailStyleProps;
} & Partial<Record<TreeDetailNodeSlot, TreeDetailStyleProps | ((state: TreeDetailNodeState<Item>) => TreeDetailStyleProps)>>;

export interface TreeDetailNavigationProps<Item, Query> {
  controller: TreeDetailController<Item, Query>;
  stateKey: string;
  store?: PageUiStateStorage;
  label: string;
  dataUi: string;
  renderMetadata?(item: Item): React.ReactNode;
  actions?(item: Item): readonly TreeDetailAction<Item>[];
  /** Optional guard: call controller.select only after feature-owned draft checks succeed. */
  onSelect?(item: Item): void;
  sx?: TreeDetailSx;
  /** Style-only slots: handlers, refs, roles and keyboard behavior remain owned by the tree. */
  slotProps?: TreeDetailNavigationSlotProps<Item>;
}

function mergeSx(defaults: TreeDetailSx, override?: TreeDetailSx): TreeDetailSx {
  return [...(Array.isArray(defaults) ? defaults : [defaults]), ...(Array.isArray(override) ? override : [override ?? false])];
}

/** Shared outline navigation. Features own labels, metadata, operations and navigation/draft policy. */
export function TreeDetailNavigation<Item, Query>({ controller, stateKey, label, dataUi, renderMetadata, actions, onSelect, sx, slotProps, store }: TreeDetailNavigationProps<Item, Query>) {
  const state = controller.getSnapshot(), rows = controller.rows();
  const scroll = useRef<HTMLDivElement>(null);
  const navigation = useRef<HTMLDivElement>(null);
  const appliedFocus = useRef({ controller, request: 0 });
  const ownedFocus = useRef(false);
  const elements = useRef(new Map<string, HTMLDivElement>());
  const menus = useRef(new Map<string, HTMLButtonElement>());
  const typeahead = useRef({ text: '', time: 0 });
  const focusId = rows.some(row => row.id === state.focusedId) ? state.focusedId : rows[0]?.id;
  usePageUiScroll(stateKey, scroll, !!state.branches.get(null)?.loaded && !state.restoring, store);
  useLayoutEffect(() => {
    const focus = (event: FocusEvent) => {
      if (event.target === document.body && controller.getSnapshot().restoring) return;
      ownedFocus.current = navigation.current?.contains(event.target as Node) ?? false;
    };
    const pointer = (event: PointerEvent) => { if (!navigation.current?.contains(event.target as Node)) ownedFocus.current = false; };
    document.addEventListener('focusin', focus);
    document.addEventListener('pointerdown', pointer, true);
    return () => { document.removeEventListener('focusin', focus); document.removeEventListener('pointerdown', pointer, true); };
  }, [controller]);
  useLayoutEffect(() => {
    if (ownedFocus.current && !state.restoring && !state.revealLoading && rows.length && navigation.current?.getClientRects().length && document.activeElement === document.body) controller.restoreFocus();
  }, [controller, state.restoring, state.revealLoading, rows.length]);
  useLayoutEffect(() => {
    if (!state.focusRequest || !state.focusedId || state.restoring || (appliedFocus.current.controller === controller && appliedFocus.current.request === state.focusRequest)) return;
    const focus = () => {
      const element = elements.current.get(state.focusedId!);
      if (!element?.getClientRects().length) return false;
      element.focus({ preventScroll: true });
      element.querySelector('[data-tree-line]')?.scrollIntoView({ block: 'nearest' });
      appliedFocus.current = { controller, request: state.focusRequest };
      return true;
    };
    if (focus() || !navigation.current) return;
    // A restored detail pane can hide the tree until its container is measured.
    const observer = new ResizeObserver(() => { if (focus()) observer.disconnect(); });
    observer.observe(navigation.current);
    return () => observer.disconnect();
  }, [controller, state.focusRequest, state.focusedId, state.restoring]);
  const select = (item: Item) => onSelect ? onSelect(item) : controller.select(item);
  function keyDown(event: React.KeyboardEvent, row: TreeDetailRow<Item>) {
    if (event.target !== event.currentTarget) return;
    const index = rows.findIndex(entry => entry.id === row.id);
    let target: string | undefined;
    switch (event.key) {
      case 'ArrowDown': target = rows[Math.min(rows.length - 1, index + 1)]?.id; break;
      case 'ArrowUp': target = rows[Math.max(0, index - 1)]?.id; break;
      case 'Home': target = rows[0]?.id; break;
      case 'End': target = rows.at(-1)?.id; break;
      case 'ArrowRight':
        if (row.branch && !row.expanded) void controller.expand(row.id);
        else if (row.expanded) target = rows.find(entry => entry.parentId === row.id)?.id;
        break;
      case 'ArrowLeft':
        if (row.expanded) controller.collapse(row.id);
        else target = row.parentId ?? undefined;
        break;
      case 'Enter': case ' ': if (row.selectable) select(row.item); break;
      case 'F10': if (!event.shiftKey || !menus.current.has(row.id)) return; menus.current.get(row.id)?.click(); break;
      default: {
        if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
        const now = Date.now(), previous = typeahead.current;
        const text = (now - previous.time < 700 ? previous.text : '') + event.key.toLocaleLowerCase();
        typeahead.current = { text, time: now };
        const match = [...rows.slice(index + 1), ...rows.slice(0, index + 1)].find(entry => controller.label(entry.item).toLocaleLowerCase().startsWith(text));
        target = match?.id;
      }
    }
    event.preventDefault(); event.stopPropagation();
    if (target) controller.focus(target, true);
  }
  function branchStatus(parentId: string | null) {
    const branch = state.branches.get(parentId);
    const owner = parentId ? controller.label(rows.find(row => row.id === parentId)!.item) : label;
    return <Box data-ui={`${dataUi}.branch-state`} sx={mergeSx({ px: 1 }, slotProps?.branchState?.sx)}>
      {branch?.loading && <Typography role="status" level="body-sm">Loading {owner}…</Typography>}
      {branch?.error && <Box role="alert"><Typography level="body-sm" color="danger"><span aria-hidden>✕ </span>{branch.error}</Typography><Button size="sm" variant="plain" color="neutral" data-ui={`${dataUi}.retry`} onClick={() => void controller.retryBranch(parentId)}>Retry {owner}</Button></Box>}
      {branch?.loaded && !branch.items.length && !branch.nextCursor && !branch.error && !branch.loading && <Typography level="body-sm" sx={{ color: 'text.tertiary' }}>No items</Typography>}
      {branch?.nextCursor && !branch.error && <Button size="sm" variant="plain" color="neutral" disabled={branch.loading} data-ui={`${dataUi}.more`} onClick={() => void controller.loadMore(parentId)}>Load more in {owner}</Button>}
    </Box>;
  }
  function renderBranch(parentId: string | null): React.ReactNode {
    return rows.filter(row => row.parentId === parentId).map(row => {
      const selected = row.id === state.selectedId, name = controller.label(row.item), nodeActions = actions?.(row.item) ?? [];
      const ownerState: TreeDetailNodeState<Item> = { ...row, selected, focused: row.id === focusId };
      const nodeSx = (slot: TreeDetailNodeSlot, defaults: TreeDetailSx = {}) => {
        const props = slotProps?.[slot];
        return mergeSx(defaults, (typeof props === 'function' ? props(ownerState) : props)?.sx);
      };
      const branchSurface = row.level <= 2 ? 'background.level1' : 'transparent';
      return <Box key={row.id} role="treeitem" aria-label={name} aria-selected={selected} aria-expanded={row.branch ? row.expanded : undefined}
        aria-level={row.level} aria-posinset={row.position} aria-setsize={row.setSize} tabIndex={row.id === focusId ? 0 : -1}
        data-ui={`${dataUi}.node`} data-tree-id={row.id} ref={(element: HTMLDivElement | null) => {
          if (element) elements.current.set(row.id, element);
          else { if (elements.current.get(row.id)?.contains(document.activeElement)) ownedFocus.current = true; elements.current.delete(row.id); }
        }}
        onFocus={event => { if (event.target === event.currentTarget && state.focusedId !== row.id) controller.focus(row.id); }}
        onKeyDown={event => keyDown(event, row)}
        onContextMenu={event => { if (nodeActions.length) { event.preventDefault(); event.stopPropagation(); controller.focus(row.id, true); menus.current.get(row.id)?.click(); } }}
        sx={nodeSx('node', { minWidth: 0, ...(row.level === 1 && row.branch ? { border: '1px solid', borderColor: 'divider', borderRadius: 'sm', p: 0.5 } : {}),
          '& + [role="treeitem"]': { mt: row.level === 1 ? 1.5 : 0.75 },
          outline: 'none', '&:focus-visible > [data-tree-line]': { outline: '2px solid', outlineColor: 'primary.outlinedColor', outlineOffset: 2 } })}>
        <Box data-tree-line data-ui={`${dataUi}.row`} onClick={() => { controller.focus(row.id, true); if (row.selectable) select(row.item); }}
          sx={nodeSx('row', { position: 'relative', display: 'flex', alignItems: 'center', gap: 0.5, minHeight: '2.25rem', pl: row.branch ? 0.75 : 1.25, pr: 0.5, py: 0.75,
            cursor: row.selectable ? 'pointer' : 'default', border: '1px solid', borderColor: selected ? 'primary.outlinedColor' : row.branch ? 'transparent' : 'divider', borderRadius: 'sm',
            bgcolor: selected ? 'primary.softBg' : row.branch ? branchSurface : 'background.surface',
            '&:hover': { bgcolor: selected ? 'primary.softHoverBg' : row.branch && row.level <= 2 ? 'background.surface' : 'background.level1' },
            '&::before': { content: '""', position: 'absolute', left: 0, top: 6, bottom: 6, width: 3, borderRadius: 'sm', bgcolor: selected ? 'primary.plainColor' : 'transparent' } })}>
          {row.branch ? <IconButton tabIndex={-1} size="sm" variant="plain" color="neutral" data-ui={`${dataUi}.disclosure`} aria-label={`${row.expanded ? 'Collapse' : 'Expand'} ${name}`} title={`${row.expanded ? 'Collapse' : 'Expand'} ${name}`}
            onClick={event => { event.stopPropagation(); controller.focus(row.id, true); if (row.expanded) controller.collapse(row.id); else void controller.expand(row.id); }} sx={nodeSx('disclosure', { minWidth: 24, minHeight: 24, width: 24, height: 24, flexShrink: 0 })}><span aria-hidden>{row.expanded ? '▾' : '▸'}</span></IconButton> : <Box aria-hidden sx={nodeSx('disclosure', { width: 24, flexShrink: 0 })} />}
          <Box sx={nodeSx('content', { flex: 1, minWidth: 0 })}>
            <Typography level="body-sm" title={name} sx={nodeSx('label', { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'text.primary', fontWeight: row.branch ? 'md' : 'normal', ...(row.branch && row.level === 1 ? { fontSize: '0.8125rem', fontWeight: 'lg' } : {}) })}>{name}</Typography>
            {renderMetadata?.(row.item)}
            {row.containsSelection && <Typography level="body-xs" sx={nodeSx('hint', { color: 'text.tertiary' })}>Contains selection</Typography>}
            {row.empty && <Typography level="body-xs" sx={nodeSx('hint', { color: 'text.tertiary' })}>No items</Typography>}
          </Box>
          {!!nodeActions.length && <Dropdown><MenuButton slots={{ root: IconButton }} tabIndex={row.id === focusId ? 0 : -1} size="sm" variant="plain" color="neutral" aria-label={`Actions for ${name}`} title={`Actions for ${name}`} data-ui={`${dataUi}.actions`}
            ref={(element: HTMLButtonElement | null) => { if (element) menus.current.set(row.id, element); else menus.current.delete(row.id); }} onClick={event => event.stopPropagation()} sx={nodeSx('actions', { minWidth: 24, minHeight: 24, flexShrink: 0 })}><span aria-hidden>⋯</span></MenuButton>
            <Menu size="sm" sx={nodeSx('menu')} onClick={event => event.stopPropagation()}>{nodeActions.map(action => <MenuItem key={action.id} disabled={action.disabled} onClick={() => action.onClick(row.item)}>{action.label}</MenuItem>)}</Menu></Dropdown>}
        </Box>
        {row.expanded && <>{branchStatus(row.id)}<Box role="group" sx={nodeSx('group', { mt: 0.75, ...(row.level <= 6 ? { ml: 1, pl: 0.75, borderLeft: '1px solid', borderColor: 'divider' } : {}) })}>{renderBranch(row.id)}</Box></>}
      </Box>;
    });
  }
  const hiddenSelection = !!state.selectedId && !rows.some(row => row.id === state.selectedId);
  return <Box ref={navigation} onFocusCapture={() => { ownedFocus.current = true; }} sx={mergeSx({ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }, sx)} data-ui={dataUi}>
    {(hiddenSelection || state.revealLoading || state.revealError) && <Box sx={{ p: 1 }}>
      {hiddenSelection && <Button size="sm" variant="plain" color="neutral" disabled={state.revealLoading} data-ui={`${dataUi}.reveal`} onClick={() => void controller.reveal(state.selectedId!, { select: false })}>Reveal selected</Button>}
      {state.revealLoading && <Typography role="status" level="body-sm">Revealing item…</Typography>}
      {state.revealError && <Box role="alert"><Typography color="danger" level="body-sm"><span aria-hidden>✕ </span>{state.revealError}</Typography><Button size="sm" variant="plain" color="neutral" onClick={() => void controller.retryReveal()}>Retry navigation</Button></Box>}
    </Box>}
    <Box ref={scroll} data-ui={`${dataUi}.scroll`} sx={mergeSx({ flex: 1, minHeight: 0, overflow: 'auto', p: 1 }, slotProps?.scroll?.sx)}>
      <Box role="tree" aria-label={label} aria-busy={state.branches.get(null)?.loading || undefined} sx={slotProps?.tree?.sx}>{renderBranch(null)}</Box>
      {branchStatus(null)}
    </Box>
  </Box>;
}
