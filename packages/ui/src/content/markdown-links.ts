export interface MarkdownLinkOperations {
  openItemLink(href: string): Promise<void>;
  openExternalLink(href: string, workspacePath?: string): Promise<void>;
}

export interface MarkdownLinkOptions {
  linkOperations?: MarkdownLinkOperations;
  onOpenFile?(href: string): void;
  onOpenItem?(href: string): void;
  onOpenBrowser?(href: string): void;
  workspacePath?: string;
  linkMenuContainer?: () => HTMLElement | null;
}
