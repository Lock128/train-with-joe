import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import type { PageSeo } from '../seo/page-seo';
import {
  ORGANIZATION_URL,
  ROBOTS_CONTENT,
  SITE_BASE_URL,
  SITE_NAME,
  SOCIAL_IMAGE,
  absoluteUrl,
} from '../seo/seo.config';

const JSON_LD_ID = 'page-structured-data';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

/**
 * Sets title, description, canonical, robots, Open Graph, Twitter and JSON-LD.
 * Uses DOCUMENT only, so it runs during prerendering and in the browser.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  apply(
    seo: PageSeo,
    options: { notFound?: boolean; breadcrumbs?: BreadcrumbItem[]; itemList?: { name: string; path: string }[] } = {},
  ): void {
    const url = absoluteUrl(seo.path);
    const imageUrl = `${SITE_BASE_URL}${SOCIAL_IMAGE.path}`;

    this.title.setTitle(seo.title);
    this.setName('description', seo.description);
    this.setName('robots', options.notFound ? 'noindex, follow' : ROBOTS_CONTENT);
    this.setCanonical(options.notFound ? null : url);

    this.setProperty('og:title', seo.title);
    this.setProperty('og:description', seo.description);
    this.setProperty('og:type', 'website');
    this.setProperty('og:url', url);
    this.setProperty('og:site_name', SITE_NAME);
    this.setProperty('og:image', imageUrl);
    this.setProperty('og:image:width', String(SOCIAL_IMAGE.width));
    this.setProperty('og:image:height', String(SOCIAL_IMAGE.height));
    this.setProperty('og:image:alt', SOCIAL_IMAGE.alt);

    this.setName('twitter:card', 'summary');
    this.setName('twitter:title', seo.title);
    this.setName('twitter:description', seo.description);
    this.setName('twitter:image', imageUrl);
    this.setName('twitter:image:alt', SOCIAL_IMAGE.alt);

    this.setJsonLd(options.notFound ? null : this.buildJsonLd(options));
  }

  private buildJsonLd(options: {
    breadcrumbs?: BreadcrumbItem[];
    itemList?: { name: string; path: string }[];
  }): object {
    const graph: object[] = [
      { '@type': 'Organization', '@id': `${ORGANIZATION_URL}/#organization`, name: SITE_NAME, url: ORGANIZATION_URL },
      { '@type': 'WebSite', '@id': `${SITE_BASE_URL}/#website`, name: SITE_NAME, url: SITE_BASE_URL },
    ];
    if (options.breadcrumbs?.length) {
      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: options.breadcrumbs.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.name,
          item: absoluteUrl(item.path),
        })),
      });
    }
    if (options.itemList?.length) {
      graph.push({
        '@type': 'ItemList',
        name: 'Train with Joe comparisons',
        itemListElement: options.itemList.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.name,
          url: absoluteUrl(item.path),
        })),
      });
    }
    return { '@context': 'https://schema.org', '@graph': graph };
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

  private setJsonLd(data: object | null): void {
    const head = this.document.head;
    let script = head.querySelector<HTMLScriptElement>(`script#${JSON_LD_ID}`);
    if (!data) {
      script?.remove();
      return;
    }
    if (!script) {
      script = this.document.createElement('script');
      script.setAttribute('type', 'application/ld+json');
      script.setAttribute('id', JSON_LD_ID);
      head.appendChild(script);
    }
    // '<' is escaped so the JSON can never close the script element.
    script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
  }
}
