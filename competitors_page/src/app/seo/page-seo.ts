import type { CompetitorData } from '../models/competitor.interface';
import { SITE_NAME } from './seo.config';

export interface PageSeo {
  /** Site path: '/' or '/<slug>'. */
  path: string;
  /** At most 60 characters. */
  title: string;
  /** About 155 characters. */
  description: string;
}

export const OVERVIEW_SEO: PageSeo = {
  path: '/',
  title: `${SITE_NAME} vs Competitors: Features and Pricing`,
  description:
    'Compare Train with Joe with other tools side by side. See the feature matrix, pricing tiers and a detailed one-to-one comparison for every alternative.',
};

export const NOT_FOUND_SEO: PageSeo = {
  path: '/404',
  title: `Page Not Found | ${SITE_NAME}`,
  description: 'This comparison page does not exist. Go back to the overview to see all Train with Joe comparisons.',
};

export function competitorSeo(competitor: Pick<CompetitorData, 'name' | 'slug'>): PageSeo {
  return {
    path: `/${competitor.slug}`,
    title: `${SITE_NAME} vs ${competitor.name}: Features and Pricing`,
    description: `Compare Train with Joe and ${competitor.name} feature by feature. See pricing tiers, strengths, areas for improvement and the monthly savings from switching.`,
  };
}
