import React, { useEffect, useId, useState } from 'react';
import { Box, Button, FormControl, FormLabel, Input, Option, Select, Typography } from '@mui/joy';
import type { ListDetailSearchCriterion, ListDetailSearchOption } from './list-detail-provider.js';

interface SearchProps<Query> {
  dataUi: string;
  query: Query;
  onQueryChange(query: Query): void;
  disabled?: boolean;
  criterionErrors?: Partial<Record<keyof Query, string>>;
  renderOption?(criterion: ListDetailSearchCriterion<Query>, option: ListDetailSearchOption): React.ReactNode;
}

function SearchCriterion<Query>({ criterion, dataUi, query, onQueryChange, disabled, renderOption, criterionErrors }: SearchProps<Query> & { criterion: ListDetailSearchCriterion<Query> }) {
  const id = useId();
  const options = criterion.kind === 'select' ? criterion.options : undefined;
  const [choices, setChoices] = useState<readonly ListDetailSearchOption[]>([]);
  const [loading, setLoading] = useState(typeof options === 'function');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (typeof options !== 'function') { setChoices(options ?? []); setLoading(false); setError(''); return; }
    const request = new AbortController();
    setChoices([]); setLoading(true); setError('');
    void Promise.resolve().then(() => options(request.signal)).then(result => {
      if (!request.signal.aborted) setChoices(result);
    }).catch(reason => {
      if (!request.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason));
    }).finally(() => { if (!request.signal.aborted) setLoading(false); });
    return () => request.abort();
  }, [options, retry]);
  const value = String(query[criterion.key] ?? '');
  const change = (next: string) => onQueryChange({ ...query, [criterion.key]: next });
  const available = typeof options === 'function' ? choices : options ?? [];
  const optionId = `${dataUi}.filters.${criterion.key}`;
  const validationError = criterionErrors?.[criterion.key];
  return <FormControl size="sm" sx={{ width: 160, minWidth: 0, maxWidth: '100%' }}>
    <FormLabel htmlFor={id} sx={{ color: 'property.key', fontSize: 'md', fontWeight: 'lg' }}>{criterion.label}</FormLabel>
    {criterion.kind === 'text'
      ? <Input data-ui={optionId} error={!!validationError} slotProps={{ input: { id, 'aria-invalid': !!validationError, 'aria-describedby': validationError ? `${id}-validation` : undefined } }} value={value} placeholder={criterion.placeholder} disabled={disabled} onChange={event => change(event.target.value)} />
      : <Select data-ui={optionId} slotProps={{ button: { id, 'aria-describedby': error ? `${id}-error` : undefined } }} aria-label={criterion.label} aria-busy={loading} value={value} disabled={disabled || loading || Boolean(error)} onChange={(_, next) => { if (next !== null) change(next); }}>
        {!available.some(option => option.value === value) && <Option value={value}>{value || (loading ? 'Loading…' : '—')}</Option>}
        {available.map(option => <Option key={option.value} value={option.value}>{renderOption?.(criterion, option) ?? option.label}</Option>)}
      </Select>}
    {validationError && <Typography id={`${id}-validation`} role="alert" level="body-xs" color="danger">{validationError}</Typography>}
    {error && <Box id={`${id}-error`} role="alert" sx={{ mt: 0.5, overflowWrap: 'anywhere' }}><Typography level="body-xs" color="danger">{criterion.label}: {error}</Typography><Button size="sm" variant="plain" color="neutral" disabled={disabled} onClick={() => setRetry(value => value + 1)}>Retry {criterion.label.toLowerCase()}</Button></Box>}
  </FormControl>;
}

/** Collection-wide heading and schema-generated criteria; pages/providers own query meaning. */
export function ListDetailHeader<Query>({ title, description, criteria = [], ...search }: SearchProps<Query> & {
  title: React.ReactNode;
  description?: React.ReactNode;
  criteria?: readonly ListDetailSearchCriterion<Query>[];
}) {
  return <Box component="header" data-ui={`${search.dataUi}.collection-header`} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1.5, mb: 1.5, flexShrink: 0, minWidth: 0 }}>
    <Box sx={{ flex: '1 1 260px', minWidth: 0 }}><Typography level="h4" sx={{ overflowWrap: 'anywhere' }}>{title}</Typography>{description && <Typography level="body-sm" textColor="text.secondary">{description}</Typography>}</Box>
    {criteria.length > 0 && <Box data-ui={`${search.dataUi}.filters`} role="group" aria-label="Collection search criteria" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'flex-end', gap: 1.5, ml: 'auto', minWidth: 0, maxWidth: '100%' }}>
      {criteria.map(criterion => <SearchCriterion key={criterion.key} criterion={criterion} {...search} />)}
    </Box>}
  </Box>;
}
