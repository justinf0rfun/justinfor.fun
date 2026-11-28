import records from "./x-bookmarks.json" with { type: "json" };

export function orderXBookmarks(bookmarks: ReadonlyArray<(typeof records)[number]>) {
  return bookmarks.toSorted((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export const xBookmarks = orderXBookmarks(records);
export const folderXBookmarks = xBookmarks.slice(0, 4);
