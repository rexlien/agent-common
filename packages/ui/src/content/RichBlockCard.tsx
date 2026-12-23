import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/joy';
import { richBlockFormats, type RichBlock, type RichBlockKind } from '@agent-common/core/rich-blocks';
import { PlainMarkdownContent, markdownContentSx } from './PlainMarkdownContent.js';
import { MermaidDiagram } from './MermaidPreview.js';
import { HtmlPreview } from './HtmlPreview.js';
import type { MarkdownLinkOptions } from './markdown-links.js';

interface PreviewProps extends MarkdownLinkOptions { source: string; title: string }
const renderers: Record<RichBlockKind, React.ComponentType<PreviewProps>> = {
  mermaid: MermaidDiagram,
  html: HtmlPreview,
  markdown: ({ title: _title, source, ...links }) => <PlainMarkdownContent content={source} {...links} />,
};

export function RichBlockCard({ block, onOpenFile, onOpenItem, onOpenBrowser, workspacePath, linkMenuContainer, linkOperations }: MarkdownLinkOptions & { block: RichBlock }) {
  const [source, setSource] = useState(false);
  const [copied, setCopied] = useState<string>();
  const [error, setError] = useState('');
  const currentSource = useRef<string | undefined>(block.source);
  useEffect(() => { currentSource.current = block.source; setCopied(undefined); setError(''); return () => { currentSource.current = undefined; }; }, [block.source]);
  const Renderer = renderers[block.kind];
  return <Box data-ui="rich-block.card" data-rich-kind={block.kind} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 'sm', bgcolor: 'background.body', fontFamily: 'body', overflow: 'hidden', flexShrink: 0, my: 1 }}>
    <Stack direction="row" sx={{ px: 1, py: 0.5, alignItems: 'center', gap: 0.5, flexWrap: 'wrap', borderBottom: '1px solid', borderColor: 'divider' }}>
      <Typography level="body-sm" sx={{ flex: '1 1 120px', minWidth: 0, overflowWrap: 'anywhere' }}>{block.title}</Typography>
      <Typography level="body-xs" sx={{ color: 'text.secondary' }}>{richBlockFormats[block.kind].label}</Typography>
      <Button size="sm" variant={!source ? 'soft' : 'plain'} color="neutral" aria-pressed={!source} data-ui="rich-block.preview" onClick={() => setSource(false)}>Preview</Button>
      <Button size="sm" variant={source ? 'soft' : 'plain'} color="neutral" aria-pressed={source} data-ui="rich-block.source" onClick={() => setSource(true)}>Source</Button>
      <Button size="sm" variant="plain" color="neutral" data-ui="rich-block.copy" onClick={async () => {
        setError(''); setCopied(undefined);
        try { await navigator.clipboard.writeText(block.source); if (currentSource.current === block.source) setCopied(block.source); }
        catch (reason) { if (currentSource.current === block.source) setError(reason instanceof Error ? reason.message : String(reason)); }
      }}>{copied === block.source ? 'Copied' : 'Copy'}</Button>
    </Stack>
    {error && <Alert role="alert" color="danger">Unable to copy preview: {error}</Alert>}
    <Box data-ui="rich-block.content" sx={{ p: 1.5, ...markdownContentSx }}>
      {source ? <Box component="pre" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontFamily: 'code', fontSize: 12 }}>{block.source}</Box>
        : <Renderer source={block.source} title={block.title} onOpenFile={onOpenFile}
            {...(block.kind === 'markdown' && { onOpenItem, onOpenBrowser, workspacePath, linkMenuContainer, linkOperations })} />}
    </Box>
  </Box>;
}
