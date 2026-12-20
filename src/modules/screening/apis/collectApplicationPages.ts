import { ApiError } from "@/lib/api";

interface CursorPage {
  has_more: boolean;
  next_cursor: string | null;
}

/** Restart once if a batch or expired search session invalidates a cursor. */
export async function collectApplicationPages<T extends CursorPage>(
  fetchPage: (cursor: string | null) => Promise<T>,
): Promise<{ pages: T[]; pageParams: (string | null)[] }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const pages: T[] = [];
    const pageParams: (string | null)[] = [];
    let cursor: string | null = null;
    try {
      do {
        const page = await fetchPage(cursor);
        pages.push(page);
        pageParams.push(cursor);
        cursor = page.has_more ? page.next_cursor : null;
        if (cursor && pageParams.includes(cursor)) throw new Error("Search returned a repeated cursor.");
      } while (cursor);
      return { pages, pageParams };
    } catch (error) {
      if (attempt === 0 && cursor && error instanceof ApiError && error.status === 400) continue;
      throw error;
    }
  }
  throw new Error("Search session could not be restarted.");
}
