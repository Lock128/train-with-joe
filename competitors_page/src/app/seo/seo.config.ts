/**
 * Single place for site-wide SEO settings. scripts/generate-sitemap.mjs reads SEO_INDEXABLE and
 * SITE_BASE_URL from this file with a regular expression, so keep both as plain string or boolean literals.
 */

/**
 * false renders 'noindex, follow' on every page and leaves sitemap.xml out of the build.
 *
 * The comparison data in src/assets/config/competitors.json is placeholder content (example-*.com websites,
 * social media management tools) that does not match the vocabulary app, so the site is kept out of search
 * results. Set this to true once the data is real, then rebuild.
 */
export const SEO_INDEXABLE = false;

/**
 * Public base URL of the comparison site, without trailing slash. Canonical, og:url and sitemap URLs are built from it.
 * TODO: the production host for this site is not defined anywhere in the repository. This value is the
 * baseline from the previous og-meta.service.ts (origin + '/compare'). Confirm it before enabling indexing.
 */
export const SITE_BASE_URL = 'https://trainwithjoe.app/compare';

/** Origin of the main Train with Joe site, used for the Organization entity. */
export const ORGANIZATION_URL = 'https://trainwithjoe.app';

export const SITE_NAME = 'Train with Joe';

/** Image that exists in src/assets (the former og-compare.png was never created). */
export const SOCIAL_IMAGE = {
  path: '/assets/images/your-product-logo.png',
  width: 512,
  height: 96,
  alt: 'Train with Joe logo',
};

/** Value of the robots meta tag. Indexable pages use exactly 'index, follow' (scripts/patch-robots-for-environment.sh). */
export const ROBOTS_CONTENT = SEO_INDEXABLE ? 'index, follow' : 'noindex, follow';

/** Absolute URL for a site path ('/' is the overview). No trailing slash. */
export function absoluteUrl(path: string): string {
  const clean = path === '/' ? '' : `/${path.replace(/^\/+|\/+$/g, '')}`;
  return `${SITE_BASE_URL}${clean}`;
}
