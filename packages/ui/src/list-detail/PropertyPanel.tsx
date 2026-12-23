import React from 'react';
import { Alert, Box, Stack, Tab, TabList, TabPanel, Tabs } from '@mui/joy';

export const propertyGroupsSx = {
  '& > .MuiFormControl-root, & > [data-property-group], & > [data-property-row] > .MuiFormControl-root': {
    p: 1.5, minWidth: 0, border: '1px solid', borderColor: 'divider', borderRadius: 'sm',
  },
};

/** Shared view/edit frame. Features supply property content, validation and one item action group. */
export function PropertyPanel<Category extends string>({ dataUi, rootRef, header, tools, error, busy, categories, category, onCategory, actions }: {
  dataUi: string; rootRef?: React.Ref<HTMLDivElement>; header: React.ReactNode; tools?: React.ReactNode;
  error?: string; busy?: boolean; category: Category; onCategory(value: Category): void;
  categories: { id: Category; label: string; content: React.ReactNode; scrollRef?: React.Ref<HTMLDivElement>; dataUi?: string }[];
  actions?: React.ReactNode;
}) {
  return <Box ref={rootRef} data-ui={`${dataUi}.editor`} sx={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, minHeight: 0 }}>
    {header}
    {error && <Alert role="alert" color="danger" variant="soft" sx={{ mx: 1.5, mt: 1, flexShrink: 0, maxHeight: 110, overflow: 'auto', overflowWrap: 'anywhere' }}>{error}</Alert>}
    {tools && <Stack direction="row" gap={1} alignItems="center" sx={{ px: 1.5, py: 1, flexWrap: 'wrap', flexShrink: 0 }}>{tools}</Stack>}
    <Box component="fieldset" disabled={busy} sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0, p: 0, m: 0, border: 0 }}>
      <Tabs value={category} onChange={(_, value) => { if (value !== null) onCategory(value as Category); }} sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, bgcolor: 'transparent' }}>
        {categories.length > 1 && <TabList sx={{ px: 1, flexShrink: 0, overflowX: 'auto', '& [role="tab"]': { whiteSpace: 'nowrap', flexShrink: 0 } }}>{categories.map(item => <Tab key={item.id} data-ui={`${dataUi}.categories.${item.id}`} value={item.id}>{item.label}</Tab>)}</TabList>}
        {categories.map(item => <TabPanel key={item.id} ref={item.scrollRef} value={item.id} keepMounted sx={{ p: 1.5, overflow: 'auto', minHeight: 0 }} data-ui={item.dataUi}>{item.content}</TabPanel>)}
      </Tabs>
    </Box>
    {actions && <Stack direction="row" gap={1} justifyContent="space-between" sx={{ p: 1.5, flexShrink: 0, flexWrap: 'wrap', borderTop: '1px solid', borderColor: 'divider' }}>{actions}</Stack>}
  </Box>;
}
