import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConsentService } from '../consent/consent.service';
import { AnalyticsService, GA_MEASUREMENT_ID, isUsableMeasurementId } from './analytics.service';

function gtagScripts(): HTMLScriptElement[] {
  return Array.from(document.querySelectorAll<HTMLScriptElement>('script[src*="googletagmanager.com"]'));
}

function createWithId(id: string): AnalyticsService {
  TestBed.configureTestingModule({ providers: [{ provide: GA_MEASUREMENT_ID, useValue: id }] });
  return TestBed.inject(AnalyticsService);
}

describe('AnalyticsService consent gating', () => {
  beforeEach(() => {
    localStorage.clear();
    gtagScripts().forEach((script) => script.remove());
    delete (window as { gtag?: unknown }).gtag;
    delete (window as { dataLayer?: unknown }).dataLayer;
  });

  afterEach(() => {
    localStorage.clear();
    gtagScripts().forEach((script) => script.remove());
  });

  it('accepts only real GA4 ids', () => {
    expect(isUsableMeasurementId('G-ABC123XYZ9')).toBe(true);
    expect(isUsableMeasurementId('GA_MEASUREMENT_ID')).toBe(false);
    expect(isUsableMeasurementId('')).toBe(false);
    expect(isUsableMeasurementId(undefined)).toBe(false);
  });

  it('loads nothing before consent', () => {
    const service = createWithId('G-ABC123XYZ9');
    expect(gtagScripts()).toHaveLength(0);
    expect(window.gtag).toBeUndefined();
    service.trackEngagement('x');
    expect(service.isAnalyticsReady()).toBe(false);
  });

  it('loads gtag after consent is granted', () => {
    const service = createWithId('G-ABC123XYZ9');
    TestBed.inject(ConsentService).grant();
    expect(gtagScripts()).toHaveLength(1);
    expect(gtagScripts()[0].src).toContain('id=G-ABC123XYZ9');
    expect(service.isAnalyticsReady()).toBe(true);
  });

  it('loads nothing when consent is denied', () => {
    createWithId('G-ABC123XYZ9');
    TestBed.inject(ConsentService).deny();
    expect(gtagScripts()).toHaveLength(0);
  });

  it('never loads for the placeholder id, even after consent', () => {
    const service = createWithId('GA_MEASUREMENT_ID');
    TestBed.inject(ConsentService).grant();
    expect(gtagScripts()).toHaveLength(0);
    expect(window.gtag).toBeUndefined();
    expect(service.isAnalyticsReady()).toBe(false);
  });

  it('never loads for an empty id, even after consent', () => {
    createWithId('');
    TestBed.inject(ConsentService).grant();
    expect(gtagScripts()).toHaveLength(0);
  });
});
