/**
 * Single place for the public host and shared SEO values of the profile cards site.
 * scripts/generate-sitemap.mjs reads SITE_URL from this file with a regular expression,
 * so keep it a plain string literal. src/index.html must use the same host (checked by seo.spec.ts).
 *
 * TODO: confirm the production host. The repo has two candidates: https://cards.trainwithjoe.com (README,
 * src/environments/environment.prod.ts cardsDomain and the old index.html) and the repo's main domain
 * trainwithjoe.app (join_page). No CDK or workflow in this repo deploys profile_cards, so nothing confirms
 * either one. cards.trainwithjoe.com is kept because it is the only value configured for this app.
 */
export const SITE_URL = 'https://cards.trainwithjoe.com';

export const SITE_NAME = 'Train with Joe';

/** Exact string, rewritten by scripts/patch-robots-for-environment.sh on non-production environments. */
export const ROBOTS_INDEX = 'index, follow';
export const ROBOTS_NOINDEX = 'noindex, follow';

export const SOCIAL_IMAGE = {
  leaderboard: { path: '/assets/images/og-leaderboard.png', width: 1200, height: 630 },
  default: { path: '/assets/images/og-profile.png', width: 1200, height: 630 },
  alt: 'Train with Joe profile cards and leaderboard',
};

export const LEADERBOARD_SEO = {
  title: 'Most Active Users Leaderboard | Train with Joe',
  description:
    'See who is most active on Train with Joe. Rankings by unique posts, total posts across networks, AI usage, practice streaks, likes and impressions.',
};

export function absoluteUrl(path: string): string {
  const clean = path === '/' ? '' : `/${path.replace(/^\/+|\/+$/g, '')}`;
  return `${SITE_URL}${clean}`;
}
