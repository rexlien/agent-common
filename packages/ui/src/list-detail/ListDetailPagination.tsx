import React from 'react';
import { Box, FormLabel, IconButton, Option, Select, Stack, Tooltip, Typography } from '@mui/joy';

/** The provider owns cursor traversal; this component only presents page controls. */
export function ListDetailPagination({ dataUi, label, pageSizeId, page, pageSize, count, visibleCount, hasNext, moreAvailable, loading, refreshDisabled = false, onPage, onPageSize, onRefresh }: {
  dataUi: string; label: string; pageSizeId: string; page: number; pageSize: number; count: number; visibleCount: number;
  hasNext: boolean; moreAvailable: boolean; loading: boolean; refreshDisabled?: boolean;
  onPage(page: number): void; onPageSize(size: number): void; onRefresh(): void;
}) {
  const start = page * pageSize;
  return <Box data-ui={`${dataUi}.pages`} component="nav" aria-label={`${label} pages`} sx={{ p: 1.25, borderTop: '1px solid', borderColor: 'divider', flexShrink: 0 }}>
    <Stack direction="row" gap={1} alignItems="center" justifyContent="space-between">
      <FormLabel htmlFor={pageSizeId}>Items per page</FormLabel><Select data-ui={`${dataUi}.pages.items-per-page`} slotProps={{ button: { id: pageSizeId } }} size="sm" aria-label={`${label} items per page`} value={pageSize} disabled={loading} onChange={(_, value) => { if (value) onPageSize(value); }}>{[15, 30, 50].map(size => <Option key={size} value={size}>{size}</Option>)}</Select>
    </Stack>
    <Stack direction="row" gap={0.5} alignItems="center" sx={{ mt: 0.5 }}>
      <Tooltip title="Previous page"><IconButton data-ui={`${dataUi}.pages.previous`} size="sm" variant="plain" color="neutral" aria-label="Previous page" disabled={loading || page === 0} onClick={() => onPage(page - 1)}><span aria-hidden="true">{'<'}</span></IconButton></Tooltip>
      <Typography data-ui={`${dataUi}.pages.summary`} level="body-xs" sx={{ textAlign: 'center', flex: 1, minWidth: 0 }} aria-live="polite">{visibleCount ? `${start + 1}–${start + visibleCount} of ${count}${moreAvailable ? '+' : ''}` : `0 ${label.toLowerCase()}s`} · Page {page + 1}{loading ? ' · Loading…' : ''}</Typography>
      <Tooltip title="Next page"><IconButton data-ui={`${dataUi}.pages.next`} size="sm" variant="plain" color="neutral" aria-label="Next page" disabled={loading || !hasNext} onClick={() => onPage(page + 1)}><span aria-hidden="true">{'>'}</span></IconButton></Tooltip>
      <Tooltip title={`Refresh ${label.toLowerCase()}s`}><IconButton data-ui={`${dataUi}.pages.refresh`} size="sm" variant="plain" color="neutral" disabled={loading || refreshDisabled} aria-label={`Refresh ${label.toLowerCase()}s`} onClick={onRefresh}><span aria-hidden="true">↻</span></IconButton></Tooltip>
    </Stack>
  </Box>;
}
