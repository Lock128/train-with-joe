import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import competitorConfig from '../../assets/config/competitors.json';
import { NOT_FOUND_SEO, OVERVIEW_SEO, competitorSeo } from './page-seo';
import { ROBOTS_CONTENT, SEO_INDEXABLE, SITE_BASE_URL, absoluteUrl } from './seo.config';
import { SeoService } from '../services/seo.service';

const pages = [OVERVIEW_SEO, NOT_FOUND_SEO, ...competitorConfig.competitors.map((c) => competitorSeo(c))];

describe('page SEO text', () => {
  it('has unique titles of at most 60 characters without em dashes', () => {
    const titles = pages.map((page) => page.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const page of pages) {
      expect(page.title.length).toBeLessThanOrEqual(60);
      expect(page.title + page.description).not.toContain('\u2014');
    }
  });

  it('has unique descriptions of about 155 characters', () => {
    const descriptions = pages.filter((p) => p !== NOT_FOUND_SEO).map((page) => page.description);
    expect(new Set(descriptions).size).toBe(descriptions.length);
    for (const description of descriptions) {
      expect(description.length).toBeGreaterThanOrEqual(140);
      expect(description.length).toBeLessThanOrEqual(160);
    }
  });
});

describe('SeoService', () => {
  const service = () => TestBed.inject(SeoService);

  it('is noindex while SEO_INDEXABLE is false and emits the exact indexable string otherwise', () => {
    expect(ROBOTS_CONTENT).toBe(SEO_INDEXABLE ? 'index, follow' : 'noindex, follow');
  });

  it('sets title, description, canonical, Open Graph and JSON-LD', () => {
    const seo = competitorSeo(competitorConfig.competitors[0]);
    service().apply(seo, {
      breadcrumbs: [
        { name: 'All comparisons', path: '/' },
        { name: 'X', path: seo.path },
      ],
    });
    expect(document.title).toBe(seo.title);
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(absoluteUrl(seo.path));
    expect(document.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(absoluteUrl(seo.path));
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(ROBOTS_CONTENT);
    const ld = JSON.parse(document.querySelector('script#page-structured-data')?.textContent ?? '{}');
    const types = ld['@graph'].map((node: { '@type': string }) => node['@type']);
    expect(types).toEqual(['Organization', 'WebSite', 'BreadcrumbList']);
  });

  it('adds an ItemList on the overview', () => {
    service().apply(OVERVIEW_SEO, { itemList: [{ name: 'A', path: '/a' }] });
    const ld = JSON.parse(document.querySelector('script#page-structured-data')?.textContent ?? '{}');
    expect(ld['@graph'].some((node: { '@type': string }) => node['@type'] === 'ItemList')).toBe(true);
  });

  it('marks the not-found page noindex without canonical or JSON-LD', () => {
    service().apply(NOT_FOUND_SEO, { notFound: true });
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, follow');
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.querySelector('script#page-structured-data')).toBeNull();
  });

  it('builds canonical URLs from the configured base', () => {
    expect(absoluteUrl('/')).toBe(SITE_BASE_URL);
    expect(absoluteUrl('/buffer')).toBe(`${SITE_BASE_URL}/buffer`);
  });
});
