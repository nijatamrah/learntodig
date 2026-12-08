import type { MetadataRoute } from "next";

const BASE = "https://learntodig.org";

// Yalnız login tələb etməyən, açıq səhifələr.
const PUBLIC_PATHS: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/modules", priority: 0.9 },
  { path: "/modules/drilling", priority: 0.8 },
  { path: "/modules/well-log", priority: 0.8 },
  { path: "/modules/petrel", priority: 0.8 },
  { path: "/modules/eclipse", priority: 0.8 },
  { path: "/modules/prosper", priority: 0.8 },
  { path: "/equipment", priority: 0.7 },
  { path: "/equipment/bop", priority: 0.6 },
  { path: "/equipment/christmas-tree", priority: 0.6 },
  { path: "/equipment/derrick", priority: 0.6 },
  { path: "/equipment/mud-system", priority: 0.6 },
  { path: "/azerbaijan-fields", priority: 0.7 },
  { path: "/industry-map", priority: 0.6 },
  { path: "/news", priority: 0.6 },
  { path: "/debates", priority: 0.5 },
  { path: "/about", priority: 0.5 },
  { path: "/privacy", priority: 0.2 },
  { path: "/terms", priority: 0.2 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return PUBLIC_PATHS.map(({ path, priority }) => ({
    url: `${BASE}${path === "/" ? "" : path}`,
    lastModified,
    priority,
  }));
}
