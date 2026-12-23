import React, { useEffect, useId, useRef, useState } from 'react';
import { Alert, Box, Typography } from '@mui/joy';
import { useColorScheme } from '@mui/joy';
import DOMPurify from 'dompurify';

type Mermaid = (typeof import('mermaid'))['default'];

let mermaidLoader: Promise<Mermaid> | undefined;

function loadMermaid() {
  mermaidLoader ??= import('mermaid').then(({ default: mermaid }) => mermaid);
  return mermaidLoader;
}

export function MermaidDiagram({ source }: { source: string }) {
  const { mode, systemMode } = useColorScheme();
  const diagramTheme = (mode === 'system' ? systemMode : mode) === 'light' ? 'default' : 'dark';
  const reactId = useId();
  const diagramId = `team-console-mermaid-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState('');
  const [rendering, setRendering] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    container.replaceChildren();
    setError('');
    setRendering(true);

    void loadMermaid().then(async mermaid => {
      if (cancelled) return;
      if (source.length > 32_768) throw new Error('Diagram exceeds the 32 KiB preview limit. Its source is preserved.');
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        suppressErrorRendering: true,
        theme: diagramTheme,
        maxTextSize: 32_768, maxEdges: 500, htmlLabels: false, flowchart: { htmlLabels: false },
      });
      const { svg } = await mermaid.render(diagramId, source, container);
      if (cancelled) return;
      container.innerHTML = DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true }, FORBID_TAGS: ['foreignObject'], FORBID_ATTR: ['href', 'xlink:href'] });
      setRendering(false);
    }).catch(reason => {
      if (cancelled) return;
      container.replaceChildren();
      setError(reason instanceof Error ? reason.message : String(reason));
      setRendering(false);
    });

    return () => {
      cancelled = true;
      container.replaceChildren();
    };
  }, [diagramId, source, diagramTheme]);

  return <Box data-mermaid-diagram="true" sx={{ my: 1 }}>
    {rendering && <Typography level="body-xs" sx={{ color: 'text.secondary' }}>Rendering diagram…</Typography>}
    <Box
      ref={containerRef}
      sx={{
        display: error ? 'none' : 'block',
        visibility: rendering ? 'hidden' : 'visible',
        overflowX: 'auto',
        p: 1,
        borderRadius: 'sm',
        bgcolor: 'background.body',
        '& svg': { display: 'block', maxWidth: '100%', height: 'auto', mx: 'auto' },
      }}
    />
    {error && <Alert color="danger" variant="soft" sx={{ alignItems: 'start' }}>
      <Box>
        <Typography level="body-sm">Unable to render Mermaid diagram</Typography>
        <Typography level="body-xs" sx={{ color: 'inherit' }}>{error}</Typography>
        <Box component="details" sx={{ mt: 0.75 }}>
          <Box component="summary" sx={{ cursor: 'pointer' }}>Show source</Box>
          <Box component="pre" sx={{ overflowX: 'auto', whiteSpace: 'pre' }}>{source}</Box>
        </Box>
      </Box>
    </Alert>}
  </Box>;
}
