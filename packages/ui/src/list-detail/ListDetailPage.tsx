import React, { useLayoutEffect, useRef, useState } from 'react';
import { Box, Button, Sheet } from '@mui/joy';
import { usePageUiState, type PageUiStateStorage } from '../page-ui-state.js';

export type ListDetailMode = 'split' | 'layered';
export interface ListDetailContentContext {
  singlePane: boolean;
  backButton: React.ReactNode;
}

/** Layout only: callers own feature content, operations and draft policy. Hidden panes stay mounted. */
export function ListDetailPage({ mode = 'split', stateKey, dataUi, listId, resizeLabel, backLabel, list, detail, showDetail, onBack, restoreListFocus, busy = false, defaultListWidth = 320, store }: {
  mode?: ListDetailMode; stateKey: string; dataUi: string; listId: string; resizeLabel: string; backLabel: string;
  list: React.ReactNode; detail(context: ListDetailContentContext): React.ReactNode;
  showDetail: boolean; onBack(): void; busy?: boolean; defaultListWidth?: number;
  restoreListFocus?(): void;
  store?: PageUiStateStorage;
}) {
  const root = useRef<HTMLDivElement>(null);
  const listPane = useRef<HTMLDivElement>(null);
  const detailPane = useRef<HTMLDivElement>(null);
  const fontMeasure = useRef<HTMLSpanElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const previousDetail = useRef(showDetail);
  const drag = useRef<{ pointerId: number; x: number; width: number } | null>(null);
  const [available, setAvailable] = useState(0);
  const [preferredWidth, setPreferredWidth] = usePageUiState(stateKey, defaultListWidth, store);
  const [fontScale, setFontScale] = useState(1);
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setAvailable(element.getBoundingClientRect().width);
      setFontScale((fontMeasure.current?.getBoundingClientRect().width ?? 16) / 16);
    });
    observer.observe(element);
    if (fontMeasure.current) observer.observe(fontMeasure.current);
    return () => observer.disconnect();
  }, []);
  const minimum = Math.round(260 * fontScale);
  const detailMinimum = Math.round(420 * fontScale);
  const singlePane = mode === 'layered' || available < minimum + detailMinimum + 24;
  const maximum = Math.max(minimum, Math.min(520 * fontScale, Math.floor(available * 0.45), available - detailMinimum - 24));
  const clamp = (value: number) => Math.max(minimum, Math.min(maximum, Math.round(value)));
  const width = clamp(preferredWidth);
  useLayoutEffect(() => {
    const focusHeading = () => (detailPane.current?.querySelector<HTMLElement>('[data-detail-heading]') ?? detailPane.current)?.focus({ preventScroll: true });
    if (singlePane && showDetail && (!previousDetail.current || listPane.current?.contains(document.activeElement))) focusHeading();
    if (!showDetail && previousDetail.current) {
      if (restoreListFocus) restoreListFocus();
      else {
        const target = opener.current?.isConnected ? opener.current : listPane.current?.querySelector<HTMLElement>('button[aria-pressed="true"], button');
        target?.focus({ preventScroll: true });
      }
    }
    previousDetail.current = showDetail;
    if (!singlePane || !showDetail || !detailPane.current) return;
    const observer = new MutationObserver(() => { if (document.activeElement === detailPane.current) focusHeading(); });
    observer.observe(detailPane.current, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [showDetail, singlePane, restoreListFocus]);
  function release(event: React.PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    drag.current = null;
  }
  const backButton = singlePane ? <Button data-ui={`${dataUi}.header.back`} size="sm" variant="plain" color="neutral" disabled={busy} onClick={onBack} sx={{ mb: 0.5 }}>← {backLabel}</Button> : null;
  return <Box ref={root} data-ui={`${dataUi}.split`} data-layout-mode={mode} sx={{ display: 'flex', flex: 1, minHeight: 0, minWidth: 0 }}>
    <Box ref={fontMeasure} component="span" aria-hidden sx={{ position: 'absolute', width: '1rem', height: 0, visibility: 'hidden', pointerEvents: 'none' }} />
    <Sheet ref={listPane} id={listId} data-ui={`${dataUi}.list`} variant="outlined" onClickCapture={event => { opener.current = (event.target as HTMLElement).closest<HTMLElement>('button, a, [tabindex]'); }}
      sx={{ display: singlePane && showDetail ? 'none' : 'flex', flexDirection: 'column', width: singlePane ? '100%' : width, flexShrink: 0, minHeight: 0, minWidth: 0, overflow: 'hidden', borderRadius: 'sm' }}>{list}</Sheet>
    {!singlePane && <Box role="separator" aria-label={resizeLabel} aria-orientation="vertical" aria-controls={listId} aria-valuemin={minimum} aria-valuemax={maximum} aria-valuenow={width} aria-valuetext={`${width} pixels`} tabIndex={0}
      title="Drag to resize; use Left/Right arrows, Home or End when focused"
      onPointerDown={event => {
        if (event.button !== 0) return;
        event.preventDefault(); event.currentTarget.focus(); event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { pointerId: event.pointerId, x: event.clientX, width };
      }}
      onPointerMove={event => { const start = drag.current; if (start?.pointerId === event.pointerId) setPreferredWidth(clamp(start.width + event.clientX - start.x)); }}
      onPointerUp={release} onPointerCancel={release} onLostPointerCapture={() => { drag.current = null; }}
      onKeyDown={event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        setPreferredWidth(event.key === 'Home' ? minimum : event.key === 'End' ? maximum : clamp(width + (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 40 : 10)));
      }}
      sx={{ width: 24, flexShrink: 0, cursor: 'col-resize', touchAction: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 'sm', '&::after': { content: '""', width: 3, height: 36, borderRadius: 2, bgcolor: 'text.tertiary' }, '&:hover': { bgcolor: 'background.level2' }, '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.plainColor', outlineOffset: -2, bgcolor: 'primary.softBg' } }} />}
    <Sheet ref={detailPane} tabIndex={-1} aria-label="Item content" data-ui={`${dataUi}.detail`} variant="outlined" sx={{ display: singlePane && !showDetail ? 'none' : 'flex', flexDirection: 'column', flex: 1, minWidth: 0, minHeight: 0, overflow: 'hidden', borderRadius: 'sm' }}>
      {detail({ singlePane, backButton })}
    </Sheet>
  </Box>;
}
