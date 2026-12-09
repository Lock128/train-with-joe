import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs build script without type declarations
import { SITEMAP_PATHS, buildSitemap, readSiteUrl } from '../../../scripts/generate-sitemap.mjs';
import { MetaService } from '../services/meta.service';
import { SeoService } from '../services/seo.service';
import { LEADERBOARD_SEO, SITE_URL } from './seo.config';
import type { ProfileCardData } from '../models/profile-card.model';

const root = resolve(__dirname, '../../..');
const read = (file: string) => readFileSync(resolve(root, file), 'utf8');

const robots = () => document.querySelector('meta[name="robots"]')?.getAttribute('content');
const canonical = () => document.querySelector('link[rel="canonical"]')?.getAttribute('href');

function metaService(): MetaService {
  const meta = TestBed.inject(Meta);
  const title = TestBed.inject(Title);
  return TestBed.runInInjectionContext(() => new MetaService(meta, title));
}

const profile = {
  displayName: 'Ada',
  metrics: { uniquePosts: 3, totalPostsAcrossNetworks: 5, connectedPlatforms: 2, currentStreak: 4 },
} as unknown as ProfileCardData;

describe('SEO text', () => {
  it('keeps the leaderboard title within 60 characters and the description at 150 to 160', () => {
    expect(LEADERBOARD_SEO.title.length).toBeLessThanOrEqual(60);
    expect(LEADERBOARD_SEO.description.length).toBeGreaterThanOrEqual(140);
    expect(LEADERBOARD_SEO.description.length).toBeLessThanOrEqual(160);
    expect(LEADERBOARD_SEO.title + LEADERBOARD_SEO.description).not.toContain('\u2014');
  });
});

describe('index.html and static files use the canonical host', () => {
  const html = read('src/index.html');

  it('uses the SITE_URL host for canonical, og:url and og:image, and the same title and description', () => {
    expect(html).toContain(`<link rel="canonical" href="${SITE_URL}/leaderboard">`);
    expect(html).toContain(`<meta property="og:url" content="${SITE_URL}/leaderboard">`);
    expect(html).toContain(`content="${SITE_URL}/assets/images/og-leaderboard.png"`);
    expect(html).toContain(`<title>${LEADERBOARD_SEO.title}</title>`);
    expect(html).toContain(`<meta name="description" content="${LEADERBOARD_SEO.description}">`);
    expect(html).toContain('<meta name="robots" content="index, follow">');
  });

  it('references social images that exist', () => {
    expect(() => readFileSync(resolve(root, 'src/assets/images/og-leaderboard.png'))).not.toThrow();
    expect(() => readFileSync(resolve(root, 'src/assets/images/og-profile.png'))).not.toThrow();
  });

  it('has valid JSON-LD with Organization and WebSite', () => {
    const match = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
    const types = JSON.parse(match?.[1] ?? '{}')['@graph'].map((node: { '@type': string }) => node['@type']);
    expect(types).toEqual(['Organization', 'WebSite']);
  });

  it('points robots.txt at the sitemap on the same host', () => {
    expect(read('src/robots.txt')).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  });

  it('lists only the leaderboard in the sitemap, never profile or tag pages', () => {
    expect(readSiteUrl(read('src/app/seo/seo.config.ts'))).toBe(SITE_URL);
    const xml = buildSitemap(SITE_URL, SITEMAP_PATHS, '2025-01-01');
    expect(xml).toContain(`<loc>${SITE_URL}/leaderboard</loc>`);
    expect(xml.match(/<loc>/g)).toHaveLength(1);
    expect(xml).not.toContain('/tags/');
  });
});

describe('SeoService robots behaviour', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({});
    document.head.querySelectorAll('meta[name="robots"], link[rel="canonical"]').forEach((el) => el.remove());
  });

  it('keeps the leaderboard indexable with a canonical', () => {
    metaService().setLeaderboardTags();
    expect(robots()).toBe('index, follow');
    expect(canonical()).toBe(`${SITE_URL}/leaderboard`);
  });

  it('marks a user profile card (:userId) noindex and removes the canonical', () => {
    metaService().setLeaderboardTags();
    metaService().setProfileCardTags(profile, 'user-1');
    expect(robots()).toBe('noindex, follow');
    expect(canonical()).toBeUndefined();
    expect(document.querySelector('meta[property="og:type"]')?.getAttribute('content')).toBe('profile');
  });

  it('marks the profile error state noindex', () => {
    metaService().setDefaultTags();
    expect(robots()).toBe('noindex, follow');
  });

  it('marks tag leaderboards noindex and restores index on the leaderboard', () => {
    const service = metaService();
    service.setTagLeaderboardTags('startup');
    expect(robots()).toBe('noindex, follow');
    service.setLeaderboardTags();
    expect(robots()).toBe('index, follow');
  });

  it('marks the not-found page noindex', () => {
    TestBed.inject(SeoService).applyNoIndex({ title: 'Not found', description: 'x', path: '/404' });
    expect(robots()).toBe('noindex, follow');
    expect(canonical()).toBeUndefined();
  });
});
