import type { Routes } from '@angular/router';
import { CompetitorGuard } from './guards/competitor.guard';

const notFound = () => import('./components/not-found/not-found.component').then((m) => m.NotFoundComponent);

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./components/comparison-overview/comparison-overview.component').then(
        (m) => m.ComparisonOverviewComponent,
      ),
    title: 'Train with Joe vs Competitors: Features and Pricing',
  },
  // Prerendered once and turned into 404.html by scripts/generate-404.mjs. Also shown for unknown slugs.
  { path: '404', loadComponent: notFound, title: 'Page Not Found | Train with Joe' },
  {
    path: ':competitor',
    loadComponent: () =>
      import('./components/competitor-detail/competitor-detail.component').then((m) => m.CompetitorDetailComponent),
    canActivate: [CompetitorGuard],
    title: 'Train with Joe vs Competitor: Features and Pricing',
  },
  { path: '**', loadComponent: notFound, title: 'Page Not Found | Train with Joe' },
];
