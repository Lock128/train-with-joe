import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import type { ActivatedRouteSnapshot } from '@angular/router';
import { siteConfig } from '../../site-config.generated';
import { NOT_FOUND_SEO_PATH, SITE_SEO, canonicalUrl, findRouteSeo } from '../seo/routes.seo';
import type { RouteSeo } from '../seo/routes.seo';
import { TranslationService } from './translation.service';

const ROUTE_JSON_LD_ID = 'route-structured-data';

/** FAQ entries shown on the home page. FAQPage JSON-LD is built from the same English texts. */
export const FAQ_KEYS = ['free', 'devices', 'how', 'parents', 'safe'] as const;

/**
 * Sets title, description, canonical, robots, Open Graph, Twitter and per-route JSON-LD.
 * Runs during prerendering, so the tags are part of the static HTML, and again on client navigation.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly i18n = inject(TranslationService);

  /** Applies the metadata for the deepest activated route (route data 'seo' holds the config path). */
  applyForSnapshot(root: ActivatedRouteSnapshot): void {
    let snapshot = root;
    while (snapshot.firstChild) snapshot = snapshot.firstChild;
    const key = (snapshot.data['seo'] as string | undefined) ?? NOT_FOUND_SEO_PATH;
    const seo = findRouteSeo(key) ?? findRouteSeo(NOT_FOUND_SEO_PATH);
    if (seo) this.apply(seo);
  }

  apply(seo: RouteSeo): void {
    const url = canonicalUrl(seo.path);
    const image = SITE_SEO.image;

    this.title.setTitle(seo.title);
    this.setName('description', seo.description);
    // Keep exactly 'index, follow' for indexable pages: scripts/patch-robots-for-environment.sh rewrites that string.
    this.setName('robots', seo.indexable ? 'index, follow' : 'noindex, follow');
    this.setCanonical(seo.notFound ? null : url);

    this.setProperty('og:title', seo.title);
    this.setProperty('og:description', seo.description);
    this.setProperty('og:type', 'website');
    this.setProperty('og:url', url);
    this.setProperty('og:site_name', SITE_SEO.siteName);
    this.setProperty('og:locale', SITE_SEO.locale);
    this.setProperty('og:image', image.url);
    this.setProperty('og:image:width', String(image.width));
    this.setProperty('og:image:height', String(image.height));
    this.setProperty('og:image:alt', image.alt);

    this.setName('twitter:card', 'summary_large_image');
    this.setName('twitter:title', seo.title);
    this.setName('twitter:description', seo.description);
    this.setName('twitter:image', image.url);
    this.setName('twitter:image:alt', image.alt);

    if (siteConfig.googleSiteVerification) {
      this.setName('google-site-verification', siteConfig.googleSiteVerification);
    }

    this.setRouteJsonLd(this.routeJsonLd(seo));
  }

  private routeJsonLd(seo: RouteSeo): object | null {
    if (seo.path === '/') {
      return {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ_KEYS.map((key) => ({
          '@type': 'Question',
          name: this.i18n.translate(`faq.${key}.q`, 'en'),
          acceptedAnswer: { '@type': 'Answer', text: this.i18n.translate(`faq.${key}.a`, 'en') },
        })),
      };
    }
    if (seo.breadcrumb) {
      return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: canonicalUrl('/') },
          { '@type': 'ListItem', position: 2, name: seo.breadcrumb, item: canonicalUrl(seo.path) },
        ],
      };
    }
    return null;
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

  private setRouteJsonLd(data: object | null): void {
    const head = this.document.head;
    let script = head.querySelector<HTMLScriptElement>(`script#${ROUTE_JSON_LD_ID}`);
    if (!data) {
      script?.remove();
      return;
    }
    if (!script) {
      script = this.document.createElement('script');
      script.setAttribute('type', 'application/ld+json');
      script.setAttribute('id', ROUTE_JSON_LD_ID);
      head.appendChild(script);
    }
    // '<' is escaped so the JSON can never close the script element.
    script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
  }
}
