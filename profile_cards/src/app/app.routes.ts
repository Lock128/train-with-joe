import type { Routes } from '@angular/router';
import { ProfileCardComponent } from './components/profile-card/profile-card.component';
import { LeaderboardComponent } from './components/leaderboard/leaderboard.component';
import { NotFoundComponent } from './components/not-found/not-found.component';

export const routes: Routes = [
  // Leaderboard routes with optional tab parameter
  { path: 'leaderboard/tags/:tagName', component: LeaderboardComponent },
  { path: 'leaderboard/:tab', component: LeaderboardComponent },
  { path: 'leaderboard', component: LeaderboardComponent },

  // User profile card route
  { path: ':userId', component: ProfileCardComponent },

  // Default route redirects to leaderboard
  { path: '', redirectTo: '/leaderboard', pathMatch: 'full' },

  // Unknown paths (more than one segment) show a client-side not-found page with noindex.
  { path: '**', component: NotFoundComponent },
];
