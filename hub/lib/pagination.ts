/**
 * Pure pagination maths shared by the usePagination hook and the <Pager> footer.
 * No React imports here, so it is unit-tested directly (lib/__tests__).
 */

export type PageMeta = {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  /** 1-based index of the first and last row on the page ("Showing 11–20 of 52"). */
  from: number;
  to: number;
};

export type PageSlice<T> = PageMeta & { pageItems: T[] };

/** Slice one page; an out-of-range page is clamped instead of showing nothing. */
export function paginate<T>(items: readonly T[], page: number, pageSize: number): PageSlice<T> {
  const size = Math.max(1, Math.floor(pageSize));
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  const start = (current - 1) * size;
  const pageItems = items.slice(start, start + size);
  return {
    page: current,
    pageCount,
    pageSize: size,
    total,
    from: total === 0 ? 0 : start + 1,
    to: start + pageItems.length,
    pageItems,
  };
}

/** How many page numbers the pager shows at once. */
export const PAGE_WINDOW = 3;

/**
 * Sliding window of page numbers that follows the current page:
 * 1 2 3 → (on 4 of 5) 3 4 5. Centred where possible, pinned at both ends.
 */
export function pageWindow(page: number, pageCount: number, size = PAGE_WINDOW): number[] {
  const count = Math.max(0, Math.floor(pageCount));
  const width = Math.min(size, count);
  if (width === 0) return [];
  const start = Math.min(Math.max(1, page - Math.floor(width / 2)), count - width + 1);
  return Array.from({ length: width }, (_, index) => start + index);
}

/** Server `pagination` block ({page, page_size, total, pages}) → PageMeta for <Pager>. */
export function metaFromServer(
  meta: { page: number; page_size: number; total: number; pages: number } | undefined,
  shown: number,
): PageMeta {
  const page = meta?.page ?? 1;
  const pageSize = meta?.page_size ?? 10;
  const total = meta?.total ?? 0;
  const from = total ? (page - 1) * pageSize + 1 : 0;
  return { page, pageCount: meta?.pages ?? 1, pageSize, total, from, to: from ? from + shown - 1 : 0 };
}
