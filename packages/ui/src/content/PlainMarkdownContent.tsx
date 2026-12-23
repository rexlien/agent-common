import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MenuItem } from '@mui/joy';
import ReactMarkdown, { defaultUrlTransform, type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { isHtmlFileLink, parseLocalFileLink, parseWebLink } from '@agent-common/core/file-links';
import { parseItemLink } from '@agent-common/core/item-links';
import { SyntaxHighlightedCode, syntaxHighlightSx } from './SyntaxHighlightedCode.js';
import { RICH_MESSAGE_LIMIT } from '@agent-common/core/rich-blocks';
import { markdownColorSx } from './markdown-colors.js';
import { markdownSyntaxColors } from '../markdown-syntax.js';
import { tableItemLinks } from '@agent-common/core/markdown-links';
import { remarkItemLinkGuard } from '@agent-common/core/markdown-links';
import { ContextMenu } from './ContextMenu.js';
import type { MarkdownLinkOptions } from './markdown-links.js';

const markdownPlugins = [remarkGfm, remarkItemLinkGuard, tableItemLinks];

export const markdownContentSx = {
  ...markdownColorSx,
  whiteSpace: 'normal', overflowWrap: 'anywhere', lineHeight: 1.7,
  '& > :first-of-type': { mt: 0 }, '& > :last-child': { mb: 0 },
  '& p': { my: 1 }, '& ul, & ol': { my: 0.75, pl: 3 }, '& li': { my: 0.25 },
  '& h1, & h2, & h3, & h4, & h5, & h6': { mt: 1.5, mb: 0.75, color: 'var(--markdown-accent)' },
  '& li::marker': { color: 'var(--markdown-accent)', fontWeight: 600 },
  '& input[type="checkbox"]': { accentColor: 'var(--markdown-accent)' },
  '& blockquote': { mx: 0, my: 1, px: 1.5, py: 0.25, borderLeft: '3px solid', borderColor: 'var(--markdown-accent)', color: 'var(--markdown-muted)', bgcolor: 'var(--markdown-tint)' },
  '& pre': { m: 0.75, mx: 0, p: 1.5, overflowX: 'auto', border: '1px solid', borderColor: 'var(--markdown-border)', borderRadius: 'sm', bgcolor: 'background.level1', whiteSpace: 'pre' },
  '& code': { px: 0.4, py: 0.1, borderRadius: 'xs', color: 'var(--markdown-accent)', bgcolor: 'var(--markdown-tint)', fontFamily: 'code' },
  '& pre code': { p: 0, color: 'text.primary', bgcolor: 'transparent' },
  '& a': { color: 'var(--markdown-accent)', textDecoration: 'underline', textUnderlineOffset: '0.18em' },
  '& a:hover': { textDecorationThickness: '2px' },
  '& a:focus-visible': { outline: '2px solid var(--markdown-accent)', outlineOffset: '2px', borderRadius: '2px' },
  '& hr': { my: 1.5, border: 0, borderTop: '1px solid var(--markdown-border)' },
  '& table': { display: 'block', maxWidth: '100%', overflowX: 'auto', my: 1, borderCollapse: 'collapse' },
  '& th, & td': { border: '1px solid', borderColor: 'var(--markdown-border)', px: 1, py: 0.75, textAlign: 'left' },
  '& th': { color: 'text.primary', bgcolor: 'var(--markdown-tint)', fontWeight: 600 }, '& img': { maxWidth: '100%' },
  ...syntaxHighlightSx,
} as const;

export const codexMarkdownContentSx = {
  ...markdownContentSx,
  '& strong, & em, & h1': { color: 'var(--markdown-emphasis)' },
  '& h2': { color: 'var(--markdown-subheading)' },
  '& h3, & h4, & h5, & h6': { color: 'inherit' },
  '& blockquote': { ...markdownContentSx['& blockquote'], color: 'var(--markdown-quote)', borderColor: 'currentColor', bgcolor: 'transparent' },
  '& code': { ...markdownContentSx['& code'], color: 'var(--markdown-code)', bgcolor: 'transparent' },
  '& pre': { ...markdownContentSx['& pre'], bgcolor: 'transparent' },
  '& a': { ...markdownContentSx['& a'], color: 'var(--markdown-link)' },
  ...Object.fromEntries(markdownSyntaxColors.map(([selector, role]) => [
    selector.split(', ').map(part => `& ${part}`).join(', '),
    role === 'markdown-muted' ? { color: 'var(--markdown-muted)', fontStyle: 'italic' }
      : { color: role === 'inherit' ? role : `var(--${role})` },
  ])),
} as const;

function codeLanguage(className?: string) {
  return className?.split(/\s+/).find(name => name.startsWith('language-'))?.slice('language-'.length);
}

const markdownComponents = {
  pre({ children, node: _node, ...props }) {
    const childElements = React.Children.toArray(children);
    const child = childElements.length === 1 && React.isValidElement(childElements[0]) ? childElements[0] : undefined;
    const childProps = child?.props as { className?: string; children?: React.ReactNode } | undefined;
    const language = codeLanguage(childProps?.className);
    if (typeof childProps?.children === 'string') {
      return <pre {...props}><SyntaxHighlightedCode value={childProps.children} language={language} /></pre>;
    }
    return <pre {...props}>{children}</pre>;
  },
} satisfies Components;

interface PlainMarkdownContentProps extends MarkdownLinkOptions {
  content: string;
  renderCodeBlock?(line: number): React.ReactNode;
}

function PlainMarkdownContentView({ content: message, onOpenFile, onOpenItem: openItem, onOpenBrowser: openExternal,
  workspacePath, linkMenuContainer, renderCodeBlock, linkOperations }: PlainMarkdownContentProps) {
  const [linkError, setLinkError] = useState('');
  const [linkMenu, setLinkMenu] = useState<{ href: string; trigger: HTMLAnchorElement; x: number; y: number }>();
  useEffect(() => { setLinkMenu(undefined); }, [message, workspacePath, openExternal, linkOperations]);
  const reportLinkError = useCallback((reason: unknown) => setLinkError(reason instanceof Error ? reason.message : String(reason)), []);
  const onOpenItem = useCallback((href: string) => {
    setLinkError('');
    if (openItem) openItem(href);
    else if (linkOperations) void linkOperations.openItemLink(href).catch(reportLinkError);
  }, [openItem, linkOperations, reportLinkError]);
  const onOpenBrowser = useCallback((href: string) => {
    setLinkError('');
    if (openExternal) openExternal(href);
    else if (linkOperations) void linkOperations.openExternalLink(href, workspacePath).catch(reportLinkError);
  }, [workspacePath, openExternal, linkOperations, reportLinkError]);
  const canOpenItem = Boolean(openItem || linkOperations);
  const canOpenBrowser = Boolean(openExternal || linkOperations);
  const handlesLocalLinks = Boolean(onOpenFile || (workspacePath && canOpenBrowser));
  const components = useMemo<Components>(() => ({
    ...markdownComponents,
    pre(props) {
      const preview = props.node?.position && renderCodeBlock?.(props.node.position.start.line);
      return preview ?? markdownComponents.pre(props);
    },
    a({ node: _node, href, children, ...props }) {
      const localFile = handlesLocalLinks && href && parseLocalFileLink(href);
      const itemLink = href && parseItemLink(href);
      const webLink = parseWebLink(href);
      const openLink = itemLink ? (canOpenItem ? onOpenItem : undefined)
        : (webLink || localFile) ? onOpenFile ?? (canOpenBrowser ? onOpenBrowser : undefined) : undefined;
      const fileAction = !onOpenFile || isHtmlFileLink(href) ? 'Open in external browser' : 'View file';
      return <a {...props} href={href} data-file-link={localFile ? 'true' : undefined}
        title={localFile ? `${fileAction}: ${localFile.path}` : props.title}
        target={localFile || itemLink ? undefined : '_blank'} rel={localFile || itemLink ? undefined : 'noopener noreferrer'}
        onClick={openLink ? event => {
          event.preventDefault();
          if (event.button !== 0 || event.altKey || event.shiftKey || event.currentTarget.ownerDocument.getSelection()?.isCollapsed === false) return;
          openLink(href!);
        } : undefined}
        onAuxClick={openLink ? event => { event.preventDefault(); } : undefined}
        onContextMenu={href && canOpenBrowser && (webLink || (localFile && (workspacePath || openExternal))) ? event => {
          event.preventDefault();
          event.stopPropagation();
          const trigger = event.currentTarget;
          const bounds = trigger.getBoundingClientRect();
          const fromKeyboard = event.clientX === 0 && event.clientY === 0;
          setLinkMenu({ href, trigger, x: fromKeyboard ? bounds.left : event.clientX, y: fromKeyboard ? bounds.bottom : event.clientY });
        } : undefined}>{children}</a>;
    },
  }), [canOpenItem, canOpenBrowser, handlesLocalLinks, onOpenBrowser, onOpenFile, onOpenItem, openExternal, renderCodeBlock, workspacePath]);
  const closeLinkMenu = () => {
    setLinkMenu(undefined);
    linkMenu?.trigger.focus({ preventScroll: true });
  };
  // A single huge Markdown AST can block the entire workspace. Preserve all text
  // and whitespace without parsing it when a message exceeds the formatting budget.
  if (message.length > RICH_MESSAGE_LIMIT) return <span style={{ whiteSpace: 'pre-wrap' }}>{message}</span>;
  return <><ReactMarkdown remarkPlugins={markdownPlugins} components={components}
    urlTransform={(url, key) => key === 'href' && ((handlesLocalLinks && parseLocalFileLink(url)) || parseItemLink(url)) ? url : defaultUrlTransform(url)}>{message}</ReactMarkdown>
    {linkError && <span role="alert" style={{ color: 'var(--joy-palette-danger-plainColor)' }}>{linkError}</span>}
    {linkMenu?.trigger.isConnected && <ContextMenu size="sm" placement="bottom-start" aria-label="Link actions"
      x={linkMenu.x} y={linkMenu.y} container={linkMenuContainer} onClose={() => setLinkMenu(undefined)}
      onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        closeLinkMenu();
      }}>
      <MenuItem data-ui="markdown.open-browser" ref={item => item?.focus({ preventScroll: true })} onClick={() => {
        closeLinkMenu();
        onOpenBrowser(linkMenu.href);
      }}>Open in External Browser</MenuItem>
    </ContextMenu>}</>;
}

export const PlainMarkdownContent = React.memo(PlainMarkdownContentView);
