import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSENT_STORAGE_KEY, readConsent, startWhenConsented, writeConsent } from './consent-state';
import { ConsentService } from './consent.service';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key: string) => (key in data ? data[key] : null),
    setItem: (key: string, value: string) => {
      data[key] = String(value);
    },
  };
}

describe('consent-state', () => {
  it('reads the stored choice and treats everything else as unset', () => {
    expect(readConsent(memoryStorage({ [CONSENT_STORAGE_KEY]: 'granted' }))).toBe('granted');
    expect(readConsent(memoryStorage({ [CONSENT_STORAGE_KEY]: 'denied' }))).toBe('denied');
    expect(readConsent(memoryStorage({ [CONSENT_STORAGE_KEY]: 'yes' }))).toBe('unset');
    expect(readConsent(null)).toBe('unset');
  });

  it('writes the choice under the shared twj_consent key', () => {
    const storage = memoryStorage();
    writeConsent(storage, 'granted');
    expect(storage.data['twj_consent']).toBe('granted');
  });

  it('starts only after consent is granted, and only once', () => {
    const start = vi.fn();
    const update = startWhenConsented('unset', start);
    expect(start).not.toHaveBeenCalled();
    update('denied');
    expect(start).not.toHaveBeenCalled();
    update('granted');
    update('granted');
    expect(start).toHaveBeenCalledTimes(1);
  });
});

describe('ConsentService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => localStorage.clear());

  it('starts unset and notifies subscribers on grant', () => {
    const service = TestBed.inject(ConsentService);
    const listener = vi.fn();
    expect(service.consent()).toBe('unset');
    service.subscribe(listener);
    expect(listener).toHaveBeenLastCalledWith('unset');
    service.grant();
    expect(listener).toHaveBeenLastCalledWith('granted');
    expect(localStorage.getItem(CONSENT_STORAGE_KEY)).toBe('granted');
  });

  it('remembers a denied choice', () => {
    TestBed.inject(ConsentService).deny();
    expect(localStorage.getItem(CONSENT_STORAGE_KEY)).toBe('denied');
  });
});
