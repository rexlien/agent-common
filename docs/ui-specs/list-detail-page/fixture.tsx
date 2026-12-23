import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Box, Button, CssBaseline, CssVarsProvider, Stack, Typography, useColorScheme } from '@mui/joy';
import { ListDetailPage, type ListDetailMode } from '@agent-common/ui';
import { createSharedTheme } from '@agent-common/ui/theme';

const samples = [
  { id: 'orchard', name: 'Orchard', description: 'Seasonal planning notes.' },
  { id: 'workshop', name: 'Workshop', description: 'Materials for the next workshop.' },
  { id: 'library', name: 'Library', description: 'Reading notes for the sample collection.' },
];
const theme = createSharedTheme();

function Samples() {
  const [layout, setLayout] = useState<ListDetailMode>('split');
  const [selected, setSelected] = useState<string | null>(null);
  const { mode, setMode } = useColorScheme();
  const item = samples.find(sample => sample.id === selected);

  return <Stack data-ui="sample-records" component="main" spacing={2} sx={{ height: '100dvh', boxSizing: 'border-box', p: 2 }}>
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
      <Typography component="h1" level="h3" sx={{ mr: 'auto' }}>Sample records</Typography>
      <Button size="sm" variant="outlined" data-ui="sample-records.layout" aria-pressed={layout === 'layered'}
        onClick={() => setLayout(layout === 'split' ? 'layered' : 'split')}>Layered layout</Button>
      <Button size="sm" variant="outlined" data-ui="sample-records.theme" aria-pressed={mode === 'dark'}
        onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>Dark theme</Button>
    </Stack>
    <ListDetailPage mode={layout} stateKey="sample-records.list-width" dataUi="sample-records.frame"
      listId="sample-record-list" resizeLabel="Resize sample list" backLabel="Back to samples"
      showDetail={Boolean(item)} onBack={() => setSelected(null)}
      list={<Stack spacing={1} sx={{ p: 2 }}>
        {samples.map(sample => <Button key={sample.id} data-ui={`sample-records.item.${sample.id}`}
          variant={sample.id === selected ? 'soft' : 'plain'} aria-pressed={sample.id === selected}
          onClick={() => setSelected(sample.id)} sx={{ justifyContent: 'flex-start' }}>{sample.name}</Button>)}
      </Stack>}
      detail={({ backButton }) => <Box sx={{ p: 2 }}>
        {backButton}
        {item ? <>
          <Typography component="h2" data-detail-heading data-ui="sample-records.heading" tabIndex={-1} level="h4">{item.name}</Typography>
          <Typography>{item.description}</Typography>
        </> : <Typography>Select a sample to see its notes.</Typography>}
      </Box>} />
  </Stack>;
}

createRoot(document.getElementById('root')!).render(
  <CssVarsProvider theme={theme} defaultMode="light" disableTransitionOnChange>
    <CssBaseline />
    <Samples />
  </CssVarsProvider>,
);
