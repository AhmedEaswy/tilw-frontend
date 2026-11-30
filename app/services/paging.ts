/**
 * The one page contract every list uses: `Page<T>` = `{ items, nextCursor }` (services/types.ts).
 * The library and recordings endpoints answer `{ data, meta: { nextCursor, hasMore, ... } }`; `fromMeta` turns that
 * into a Page and keeps the rest of `meta` (e.g. libraryCount) next to it, so components never see raw API shapes.
 */
import type { CursorMeta, Page } from './types'

export type MetaPage<T, M extends CursorMeta = CursorMeta> = { data: T[]; meta: M }

/** `{ data, meta }` → `Page<T> & { meta }`. `nextCursor` is null on the last page whatever `meta` says. */
export function fromMeta<T, M extends CursorMeta>(page: MetaPage<T, M>): Page<T> & { meta: M } {
  const { data, meta } = page
  return { items: data, nextCursor: meta.hasMore && meta.nextCursor ? meta.nextCursor : null, meta }
}

/**
 * Pages over rows already in memory (client-side order or filter). The cursor is the offset as a string.
 * `paginate(rows, null, 20)` is the first page; feed back `nextCursor` for the next one.
 */
export function paginate<T>(rows: readonly T[], cursor: string | null | undefined, limit: number): Page<T> {
  const start = cursor ? Math.max(0, Number.parseInt(cursor, 10) || 0) : 0
  const end = start + limit
  return { items: rows.slice(start, end), nextCursor: end < rows.length ? String(end) : null }
}

/** A page source over an in-memory array, for usePagedQuery: `fromArray(() => ranked.value, 20)`. */
export function fromArray<T>(rows: () => readonly T[], limit: number) {
  return (cursor: string | null): Promise<Page<T>> => Promise.resolve(paginate(rows(), cursor, limit))
}
