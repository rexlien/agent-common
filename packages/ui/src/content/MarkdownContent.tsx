import React, { useCallback, useMemo } from 'react';
import { richMessageBlocks } from '@agent-common/core/rich-blocks';
import { RichBlockCard } from './RichBlockCard.js';
import { PlainMarkdownContent } from './PlainMarkdownContent.js';
import type { MarkdownLinkOptions } from './markdown-links.js';

function MarkdownContentView({ content, onOpenFile, onOpenItem, onOpenBrowser, workspacePath, linkMenuContainer, linkOperations }: MarkdownLinkOptions & { content: string }) {
  const links = useMemo(() => ({ onOpenFile, onOpenItem, onOpenBrowser, workspacePath, linkMenuContainer, linkOperations }),
    [onOpenFile, onOpenItem, onOpenBrowser, workspacePath, linkMenuContainer, linkOperations]);
  const matches = useMemo(() => richMessageBlocks(content), [content]);
  const byLine = useMemo(() => new Map(matches.map(match => [match.line, match.block])), [matches]);
  const renderCodeBlock = useCallback((line: number) => {
    const block = byLine.get(line);
    return block ? <RichBlockCard key={block.id + block.kind} block={block} {...links} /> : undefined;
  }, [byLine, links]);
  const document = byLine.get(0);
  if (document) return <RichBlockCard block={document} {...links} />;
  return <PlainMarkdownContent content={content} {...links} renderCodeBlock={renderCodeBlock} />;
}

export const MarkdownContent = React.memo(MarkdownContentView);
