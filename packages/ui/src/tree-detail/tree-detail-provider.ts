import type { ListDetailSearchCriterion } from '../list-detail/list-detail-provider.js';

/** IDs are opaque, globally unique within a source, and independent of labels and positions. */
export interface TreeDetailSource<Item, Query> {
  readonly searchCriteria?: readonly ListDetailSearchCriterion<Query>[];
  getId(item: Item): string;
  getLabel(item: Item): string;
  childrenKind(item: Item): 'leaf' | 'branch' | 'unknown';
  canSelect?(item: Item): boolean;
  children(request: { parentId: string | null; query: Query; cursor?: string; signal: AbortSignal }): Promise<{ items: Item[]; nextCursor: string | null }>;
  get(id: string, options: { query: Query; signal: AbortSignal }): Promise<Item | null>;
  /** Root-to-target IDs, including the target; null means unavailable in this query. */
  path(id: string, options: { query: Query; signal: AbortSignal }): Promise<string[] | null>;
}
