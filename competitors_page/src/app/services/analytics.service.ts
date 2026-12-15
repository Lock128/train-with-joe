import { DOCUMENT, Injectable, InjectionToken, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { siteConfig } from '../../site-config.generated';
import { ConsentService } from '../consent/consent.service';
import { startWhenConsented } from '../consent/consent-state';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

/** Build-time measurement id. Provide another value in tests. */
export const GA_MEASUREMENT_ID = new InjectionToken<string>('GA_MEASUREMENT_ID', {
  providedIn: 'root',
  factory: () => siteConfig.gaMeasurementId,
});

/** Only real GA4 ids load analytics. Empty values and placeholders never do. */
export function isUsableMeasurementId(id: string | undefined | null): id is string {
  return !!id && /^G-[A-Z0-9]{4,20}$/.test(id);
}

/**
 * Google Analytics 4, loaded only after the visitor grants consent and only when a real measurement id
 * was provided at build time (GA_MEASUREMENT_ID, see scripts/generate-site-config.mjs).
 * Before that no script is requested, no cookie is set and every track* call is a no-op.
 */
@Injectable({
  providedIn: 'root',
})
export class AnalyticsService {
  private isGoogleAnalyticsLoaded = false;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly document = inject(DOCUMENT);
  private readonly consent = inject(ConsentService);
  private readonly measurementId = inject(GA_MEASUREMENT_ID);

  constructor() {
    if (!this.isBrowser || !isUsableMeasurementId(this.measurementId)) {
      return;
    }
    const onConsentChange = startWhenConsented(this.consent.consent(), () => this.initializeGoogleAnalytics());
    this.consent.subscribe(onConsentChange);
  }

  private initializeGoogleAnalytics(): void {
    const id = this.measurementId;
    if (!isUsableMeasurementId(id)) {
      return;
    }

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };

    const script = this.document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    this.document.head.appendChild(script);

    window.gtag('js', new Date());
    window.gtag('config', id, {
      page_title: 'Competitor Comparison',
      page_location: window.location.href,
    });

    this.isGoogleAnalyticsLoaded = true;
  }

  /**
   * Track page views for competitor comparison pages
   */
  trackPageView(pageName: string, pageTitle?: string): void {
    if (!this.isGoogleAnalyticsLoaded || typeof window === 'undefined') {
      return;
    }

    window.gtag?.('config', this.measurementId, {
      page_title: pageTitle || pageName,
      page_location: window.location.href,
      custom_map: {
        custom_parameter_1: 'competitor_comparison',
      },
    });

    // Also send a page_view event
    window.gtag?.('event', 'page_view', {
      page_title: pageTitle || pageName,
      page_location: window.location.href,
      content_group1: 'competitor_comparison',
    });
  }

  /**
   * Track user engagement events
   */
  trackEngagement(action: string, details?: Record<string, unknown>): void {
    if (!this.isGoogleAnalyticsLoaded || typeof window === 'undefined') {
      return;
    }

    window.gtag?.('event', 'engagement', {
      event_category: 'competitor_comparison',
      event_label: action,
      custom_parameter_1: 'engagement',
      ...details,
    });
  }

  /**
   * Track search and filter usage
   */
  trackSearch(searchTerm: string, resultsCount: number): void {
    if (!this.isGoogleAnalyticsLoaded || typeof window === 'undefined') {
      return;
    }

    window.gtag?.('event', 'search', {
      search_term: searchTerm,
      event_category: 'competitor_comparison',
      event_label: 'search_competitors',
      value: resultsCount,
      custom_parameter_1: 'search_functionality',
    });
  }

  /**
   * Track filter usage
   */
  trackFilter(filterType: string, filterValue: string, resultsCount: number): void {
    if (!this.isGoogleAnalyticsLoaded || typeof window === 'undefined') {
      return;
    }

    window.gtag?.('event', 'filter_applied', {
      event_category: 'competitor_comparison',
      event_label: `${filterType}_${filterValue}`,
      filter_type: filterType,
      filter_value: filterValue,
      results_count: resultsCount,
      custom_parameter_1: 'filter_functionality',
    });
  }

  /**
   * Track conversion events (sign-ups, trial starts, etc.)
   */
  trackConversion(conversionType: string, competitorContext?: string): void {
    if (!this.isGoogleAnalyticsLoaded || typeof window === 'undefined') {
      return;
    }

    window.gtag?.('event', 'conversion', {
      event_category: 'competitor_comparison',
      event_label: conversionType,
      conversion_type: conversionType,
      competitor_context: competitorContext,
      custom_parameter_1: 'conversion_tracking',
      value: 1,
    });

    // Also track as a specific conversion event
    window.gtag?.('event', conversionType, {
      event_category: 'conversions',
      source: 'competitor_comparison',
      competitor_context: competitorContext,
    });
  }

  /**
   * Track competitor-specific interactions
   */
  trackCompetitorInteraction(competitorName: string, action: string, details?: Record<string, unknown>): void {
    if (!this.isGoogleAnalyticsLoaded || typeof window === 'undefined') {
      return;
    }

    window.gtag?.('event', 'competitor_interaction', {
      event_category: 'competitor_comparison',
      event_label: `${competitorName}_${action}`,
      competitor_name: competitorName,
      interaction_type: action,
      custom_parameter_1: 'competitor_analysis',
      ...details,
    });
  }

  /**
   * Track feature comparison interactions
   */
  trackFeatureComparison(featureName: string, action: string): void {
    if (!this.isGoogleAnalyticsLoaded || typeof window === 'undefined') {
      return;
    }

    window.gtag?.('event', 'feature_comparison', {
      event_category: 'competitor_comparison',
      event_label: `${featureName}_${action}`,
      feature_name: featureName,
      interaction_type: action,
      custom_parameter_1: 'feature_analysis',
    });
  }

  /**
   * Track pricing comparison interactions
   */
  trackPricingComparison(competitorName: string, action: string, pricingTier?: string): void {
    if (!this.isGoogleAnalyticsLoaded || typeof window === 'undefined') {
      return;
    }

    window.gtag?.('event', 'pricing_comparison', {
      event_category: 'competitor_comparison',
      event_label: `${competitorName}_${action}`,
      competitor_name: competitorName,
      interaction_type: action,
      pricing_tier: pricingTier,
      custom_parameter_1: 'pricing_analysis',
    });
  }

  /**
   * Track time spent on comparison pages
   */
  trackTimeSpent(pageName: string, timeSpentSeconds: number): void {
    if (!this.isGoogleAnalyticsLoaded || typeof window === 'undefined') {
      return;
    }

    window.gtag?.('event', 'timing_complete', {
      name: 'page_engagement',
      value: Math.round(timeSpentSeconds * 1000), // Convert to milliseconds
      event_category: 'competitor_comparison',
      event_label: pageName,
      custom_parameter_1: 'engagement_timing',
    });
  }

  /**
   * Check if analytics is properly loaded and configured
   */
  isAnalyticsReady(): boolean {
    return this.isGoogleAnalyticsLoaded && typeof window !== 'undefined' && !!window.gtag;
  }
}
