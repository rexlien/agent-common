export const safeTaskId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,199}$/.test(value);
export const MOCK_TASK_ID = /^[a-z0-9][a-z0-9._-]{0,79}$/;

export type ItemLinkKind = 'requirement' | 'dashboard-requirement' | 'dashboard-task' | 'mock-task';
export interface ItemLinkTarget { kind: ItemLinkKind; project: string; id: string }
const encode = (value: string) => encodeURIComponent(value).replace(/[!'()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);

/** Canonical in-app destinations carry only a view, configured project locator and item identity. */
export function buildItemLink(target: ItemLinkTarget): string | undefined {
  if (typeof target.project !== 'string' || !target.project.trim() || target.project.length > 4096 || /[\u0000-\u001f\u007f]/.test(target.project)) return;
  const validId = target.kind === 'dashboard-task' ? safeTaskId(target.id) : target.kind === 'mock-task'
    ? typeof target.id === 'string' && MOCK_TASK_ID.test(target.id)
    : (target.kind === 'requirement' || target.kind === 'dashboard-requirement') && typeof target.id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(target.id);
  if (!validId) return;
  try { return `agent-hub://item/${target.kind}?project=${encode(target.project)}&id=${encode(target.id)}`; } catch { return; }
}

export function parseItemLink(value: unknown): ItemLinkTarget | undefined {
  if (typeof value !== 'string' || value.length > 40000) return;
  try {
    const url = new URL(value);
    if (url.protocol !== 'agent-hub:' || url.host !== 'item' || url.username || url.password || url.hash || url.searchParams.size !== 2) return;
    const target = { kind: url.pathname.slice(1) as ItemLinkKind, project: url.searchParams.get('project') ?? '', id: url.searchParams.get('id') ?? '' };
    return buildItemLink(target) === value ? target : undefined;
  } catch { return; }
}
