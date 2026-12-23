import React, { useMemo } from 'react';
import { Box } from '@mui/joy';
import DOMPurify from 'dompurify';

export function HtmlPreview({ source, title }: { source: string; title: string }) {
  const document = useMemo(() => {
    // Keep author styles, but make the document self-contained and inert. The
    // empty sandbox also gives it an opaque origin without access to Hub APIs.
    const sanitized = DOMPurify.sanitize(source, {
      WHOLE_DOCUMENT: true,
      ADD_TAGS: ['style'],
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'base', 'link', 'meta', 'form'],
      FORBID_ATTR: ['href', 'xlink:href', 'srcset', 'action', 'formaction', 'target', 'ping', 'download'],
    });
    const head = `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'"><style>html{color-scheme:light}body{margin:16px;font:14px/1.6 system-ui,sans-serif;color:#17202a;background:#fff}img,svg{max-width:100%}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>`;
    return '<!doctype html>' + sanitized.replace('<head>', '<head>' + head);
  }, [source]);
  return <Box component="iframe" data-ui="rich-block.html" title={`HTML preview: ${title}`} sandbox="" referrerPolicy="no-referrer" srcDoc={document}
    sx={{ display: 'block', width: '100%', height: 360, minHeight: 240, border: '1px solid', borderColor: 'divider', borderRadius: 'sm', bgcolor: '#fff' }} />;
}
