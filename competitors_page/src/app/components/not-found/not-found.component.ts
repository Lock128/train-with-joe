import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NOT_FOUND_SEO } from '../../seo/page-seo';
import { SeoService } from '../../services/seo.service';

/** Shown for unknown paths and unknown competitor slugs. Prerendered as 404.html and marked noindex. */
@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="not-found">
      <h1>Page not found</h1>
      <p>We could not find this comparison page.</p>
      <p>
        <a routerLink="/">See all Train with Joe comparisons</a>
      </p>
    </main>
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
    inject(SeoService).apply(NOT_FOUND_SEO, { notFound: true });
  }
}
