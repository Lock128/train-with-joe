import { Injectable, inject } from '@angular/core';
import type { CompetitorData } from '../models/competitor.interface';
import { OVERVIEW_SEO, competitorSeo } from '../seo/page-seo';
import { SITE_BASE_URL } from '../seo/seo.config';
import { SeoService } from './seo.service';

/**
 * Page-level meta for the comparison pages. Delegates to SeoService, which is SSR-safe: no window or
 * document globals, and the canonical origin comes from src/app/seo/seo.config.ts.
 */
@Injectable({
  providedIn: 'root',
})
export class OGMetaService {
  private readonly seo = inject(SeoService);

  /**
   * Update meta tags for comparison overview page. Pass the competitors once loaded to add ItemList JSON-LD.
   */
  updateComparisonOverviewMeta(competitors: Pick<CompetitorData, 'name' | 'slug'>[] = []): void {
    this.seo.apply(OVERVIEW_SEO, {
      itemList: competitors.map((competitor) => ({
        name: `Train with Joe vs ${competitor.name}`,
        path: `/${competitor.slug}`,
      })),
    });
  }

  /**
   * Update meta tags for individual competitor comparison page
   */
  updateCompetitorComparisonMeta(competitor: CompetitorData): void {
    const seo = competitorSeo(competitor);
    this.seo.apply(seo, {
      breadcrumbs: [
        { name: 'All comparisons', path: '/' },
        { name: `Train with Joe vs ${competitor.name}`, path: seo.path },
      ],
    });
  }

  /**
   * URL of the social image. The same static image is used for every page.
   */
  generateCompetitorImageUrl(_competitorSlug: string): string {
    return `${SITE_BASE_URL}/assets/images/your-product-logo.png`;
  }
}
