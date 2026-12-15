import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import {
  LEADERBOARD_SEO,
  ROBOTS_INDEX,
  ROBOTS_NOINDEX,
  SITE_NAME,
  SITE_URL,
  SOCIAL_IMAGE,
  absoluteUrl,
} from '../seo/seo.config';

export interface PageSeo {
  title: string;
  description: string;
  /** Site path, used for canonical and og:url. */
  path: string;
  image?: { path: string; width: number; height: number };
  /** false renders 'noindex, follow' and omits the canonical link. */
  indexable: boolean;
  type?: string;
}

/**
 * Runtime head management for the client-rendered pages. Indexable: the leaderboard.
 * Not indexable (noindex, follow): user profile cards, tag leaderboards and the not-found page.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  apply(seo: PageSeo): void {
    const image = seo.image ?? SOCIAL_IMAGE.default;
    const imageUrl = `${SITE_URL}${image.path}`;
    const url = absoluteUrl(seo.path);

    this.title.setTitle(seo.title);
    this.setName('description', seo.description);
    this.setName('robots', seo.indexable ? ROBOTS_INDEX : ROBOTS_NOINDEX);
    this.setCanonical(seo.indexable ? url : null);

    this.setProperty('og:title', seo.title);
    this.setProperty('og:description', seo.description);
    this.setProperty('og:type', seo.type ?? 'website');
    this.setProperty('og:url', url);
    this.setProperty('og:site_name', SITE_NAME);
    this.setProperty('og:image', imageUrl);
    this.setProperty('og:image:width', String(image.width));
    this.setProperty('og:image:height', String(image.height));
    this.setProperty('og:image:alt', SOCIAL_IMAGE.alt);

    this.setName('twitter:card', 'summary_large_image');
    this.setName('twitter:title', seo.title);
    this.setName('twitter:description', seo.description);
    this.setName('twitter:image', imageUrl);
    this.setName('twitter:image:alt', SOCIAL_IMAGE.alt);
  }

  applyLeaderboard(path = '/leaderboard'): void {
    this.apply({
      ...LEADERBOARD_SEO,
      path,
      image: SOCIAL_IMAGE.leaderboard,
      indexable: true,
    });
  }

  /** Dynamic user content and tag pages: crawlable links, but kept out of the index. */
  applyNoIndex(seo: Omit<PageSeo, 'indexable'>): void {
    this.apply({ ...seo, indexable: false });
  }

  private setName(name: string, content: string): void {
    this.meta.updateTag({ name, content }, `name="${name}"`);
  }

  private setProperty(property: string, content: string): void {
    this.meta.updateTag({ property, content }, `property="${property}"`);
  }

  private setCanonical(href: string | null): void {
    const head = this.document.head;
    let link = head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!href) {
      link?.remove();
      return;
    }
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      head.appendChild(link);
    }
    link.setAttribute('href', href);
  }
}
