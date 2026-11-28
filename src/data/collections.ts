import { folderPreviewUses } from "./uses";
import { musicTracks } from "./music";
import { folderMemoryPhotos } from "./memories";
import { folderXBookmarks } from "./x-bookmarks";
import { projects, projectsSummary } from "./projects";

/* Card sizes are percentages of the folder's width. */
type Shape = { w: number; ratio: string; top: number };
type CardContent =
  | { kind: "photo"; src: string }
  | { kind: "logo"; logo: string; label: string }
  | { kind: "note"; note: string; body: string[] };
type CollectionItem = CardContent & Partial<Shape>;
export type Card = CardContent & Shape;

const memoryPreviewShapes = [
  { w: 34, top: 4 },
  { w: 33, top: 8 },
  { w: 34, top: 3 },
  { w: 33, top: 7 },
  { w: 34, top: 5 },
];

export interface Collection {
  slug: string;
  title: string;
  meta: string;
  items: CollectionItem[];
  layout: "uses" | "projects" | "music" | "writing" | "memory" | "x-bookmarks";
}

export const collectionDetails = {
  uses: { slug: "what-i-use", title: "What I Use", meta: "Tools I use every day" },
  projects: { slug: "projects", title: "Projects", meta: projectsSummary },
  music: { slug: "music", title: "Music", meta: `${musicTracks.length} tracks on repeat` },
  memory: { slug: "memory", title: "Memory", meta: "Photographs I want to remember" },
  writing: { slug: "thoughts", title: "Thoughts", meta: "Ideas I’m working through" },
  "x-bookmarks": { slug: "x-threads", title: "Finds", meta: "A small card index" },
} satisfies Record<Collection["layout"], Pick<Collection, "slug" | "title" | "meta">>;

const withPreview = (layout: Collection["layout"], items: CollectionItem[]): Collection =>
  ({ ...collectionDetails[layout], layout, items });

export const collections = [
  withPreview("uses", folderPreviewUses.map(({ logo, name }) => ({ kind: "logo", logo, label: name }))),
  withPreview("projects", projects.map(({ image, preview }) => ({ kind: "photo", src: image, ratio: "1200/630", ...preview }))),
  withPreview("music", []),
  withPreview("memory", folderMemoryPhotos.map((photo, index) => ({
    kind: "photo",
    src: photo.src,
    ratio: `${photo.width}/${photo.height}`,
    ...memoryPreviewShapes[index],
  }))),
  withPreview("writing", []),
  withPreview("x-bookmarks", folderXBookmarks.map((bookmark) => ({
    kind: "note",
    note: `@${bookmark.snapshot.authorHandle}`,
    body: [
      bookmark.snapshot.text.startsWith("https://t.co/")
        ? "Media post saved from X."
        : bookmark.snapshot.text,
    ],
  }))),
];

/* A stack of identically-shaped cards reads as a template. Cycling shapes and
   hanging them at different heights makes a folder look like real things stuffed
   into it. Photos vary the most; logos want to stay square and paper stays
   portrait, so those cycles only vary width and how far they're pushed in. */
const SHAPES = {
  photo: [
    { w: 31.28, ratio: "4/5", top: 5 },
    { w: 40.48, ratio: "4/3", top: 9 },
    { w: 34.04, ratio: "1/1", top: 4 },
    { w: 38.64, ratio: "3/2", top: 10 },
    { w: 29.44, ratio: "3/4", top: 6 },
  ],
  logo: [
    { w: 28.8, ratio: "1/1", top: 6 },
    { w: 32, ratio: "1/1", top: 10 },
    { w: 27.2, ratio: "1/1", top: 4 },
    { w: 30.4, ratio: "1/1", top: 12 },
  ],
  /* Pages, not cards: same-ish widths but genuinely different heights, like a
     sheaf of manuscripts rather than a template. */
  note: [
    { w: 33, ratio: "3/4.6", top: 3 },
    { w: 36, ratio: "3/3.8", top: 10 },
    { w: 32, ratio: "3/5", top: 1 },
    { w: 35, ratio: "3/4.2", top: 12 },
  ],
};

export function normalise(items: CollectionItem[]): Card[] {
  return items.map((item, index) => {
    const cycle = SHAPES[item.kind];
    return { ...cycle[index % cycle.length], ...item };
  });
}
