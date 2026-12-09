import { RenderMode } from '@angular/ssr';
import type { ServerRoute } from '@angular/ssr';
import competitorConfig from '../assets/config/competitors.json';

// Static output only. The competitor slugs come from the same JSON file the app loads, so they cannot drift.
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: '404', renderMode: RenderMode.Prerender },
  {
    path: ':competitor',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => competitorConfig.competitors.map((competitor) => ({ competitor: competitor.slug })),
  },
  { path: '**', renderMode: RenderMode.Client },
];
