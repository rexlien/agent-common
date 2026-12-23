export interface ListDetailSearchOption { value: string; label: string; }
export type ListDetailSearchKey<Query> = { [Key in Extract<keyof Query, string>]: NonNullable<Query[Key]> extends string ? Key : never }[Extract<keyof Query, string>];
/** Data-only control descriptions. Async choices may come from the feature's database/API. */
export type ListDetailSearchCriterion<Query> = {
  key: ListDetailSearchKey<Query>;
  label: string;
} & ({ kind: 'text'; placeholder?: string } | {
  kind: 'select';
  options: readonly ListDetailSearchOption[] | ((signal: AbortSignal) => Promise<readonly ListDetailSearchOption[]>);
});

/** Browser-safe boundary. Database/transport details belong to the feature adapter. */
export interface ListDetailSource<Item, Query> {
  readonly searchCriteria?: readonly ListDetailSearchCriterion<Query>[];
  getId(item: Item): string;
  list(request: { query: Query; limit: number; cursor?: string; signal: AbortSignal }): Promise<{ items: Item[]; nextCursor: string | null }>;
  get(id: string, options: { signal: AbortSignal }): Promise<Item | null>;
}

/** Read-only consumers use ListDetailSource; editable features supply these operations. */
export interface ListDetailProvider<Item, Query, Create, Save> extends ListDetailSource<Item, Query> {
  create(input: Create): Promise<Item>;
  save(item: Item, input: Save): Promise<Item>;
  remove?(item: Item): Promise<void>;
}
