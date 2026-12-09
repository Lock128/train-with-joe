import seoConfig from './routes.seo.json';

/**
 * Per-route SEO metadata. The data lives in routes.seo.json so the build scripts
 * (scripts/generate-sitemap.mjs) read the same source as the app.
 */
export interface RouteSeo {
  /** Absolute path without trailing slash ('/' for home). */
  path: string;
  /** Unique title, at most 60 characters. */
  title: string;
  /** Unique description, 140 to 160 characters. */
  description: string;
  /** false renders 'noindex, follow' and keeps the route out of the sitemap. */
  indexable: boolean;
  changefreq?: string;
  priority?: number;
  /** Name of the last breadcrumb item. Pages with a breadcrumb get BreadcrumbList JSON-LD. */
  breadcrumb?: string;
  /** Marks the not-found page: no canonical, prerendered as 404.html. */
  notFound?: boolean;
  /** Source files used for the sitemap lastmod (git last-commit date). */
  sources?: string[];
}

export interface SiteSeo {
  siteUrl: string;
  siteName: string;
  locale: string;
  image: { url: string; width: number; height: number; alt: string };
  routes: RouteSeo[];
}

export const SITE_SEO: SiteSeo = seoConfig;

export const NOT_FOUND_SEO_PATH = '/404';

export function findRouteSeo(path: string): RouteSeo | undefined {
  return SITE_SEO.routes.find((route) => route.path === path);
}

/** Absolute canonical URL for a path: https://trainwithjoe.app + path, never a trailing slash except for home. */
export function canonicalUrl(path: string): string {
  const clean = path === '/' ? '/' : path.replace(/\/+$/, '');
  return `${SITE_SEO.siteUrl}${clean}`;
}
