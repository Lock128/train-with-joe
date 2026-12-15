import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../../services/seo.service';

/** Shown for unknown paths. Client-rendered, because static hosting cannot answer per-path 404s, and marked noindex. */
@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="not-found">
      <h1>Page not found</h1>
      <p>We could not find this page.</p>
      <p>
        <a routerLink="/leaderboard">Go to the leaderboard</a>
      </p>
    </div>
  `,
  styles: [
    `
      .not-found {
        max-width: 640px;
        margin: 0 auto;
        padding: 64px 24px;
        text-align: center;
      }
    `,
  ],
})
export class NotFoundComponent {
  constructor() {
    inject(SeoService).applyNoIndex({
      title: 'Page Not Found | Train with Joe',
      description: 'This page does not exist. Go to the Train with Joe leaderboard to see the most active users.',
      path: '/404',
    });
  }
}
