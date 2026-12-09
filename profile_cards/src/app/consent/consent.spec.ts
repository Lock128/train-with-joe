import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSENT_STORAGE_KEY, readConsent, startWhenConsented, writeConsent } from './consent-state';
import { ConsentService } from './consent.service';

vi.mock('@dash0/sdk-web', () => ({ init: vi.fn() }));
vi.mock('../../dash0-config.generated', () => ({
  dash0BuildConfig: { endpointUrl: 'https://ingress.example.test', authToken: 'token' },
}));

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

  it('uses the same storage key as join_page', () => {
    const storage = memoryStorage();
    writeConsent(storage, 'granted');
    expect(storage.data['twj_consent']).toBe('granted');
  });
});

describe('Dash0 consent gating', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('does not start before consent, and starts once after it is granted', async () => {
    const { init } = await import('@dash0/sdk-web');
    const { initDash0 } = await import('../../dash0');
    vi.mocked(init).mockClear();

    const onConsentChange = startWhenConsented(readConsent(memoryStorage()), () => initDash0());
    expect(init).not.toHaveBeenCalled();

    onConsentChange('denied');
    expect(init).not.toHaveBeenCalled();

    onConsentChange('granted');
    onConsentChange('granted');
    expect(init).toHaveBeenCalledTimes(1);
  });

  it('starts at load when the stored choice is granted', async () => {
    const { init } = await import('@dash0/sdk-web');
    const { initDash0 } = await import('../../dash0');
    vi.mocked(init).mockClear();
    startWhenConsented(readConsent(memoryStorage({ [CONSENT_STORAGE_KEY]: 'granted' })), () => initDash0());
    expect(init).toHaveBeenCalledTimes(1);
  });

  it('never starts for a stored denial', async () => {
    const { init } = await import('@dash0/sdk-web');
    const { initDash0 } = await import('../../dash0');
    vi.mocked(init).mockClear();
    startWhenConsented(readConsent(memoryStorage({ [CONSENT_STORAGE_KEY]: 'denied' })), () => initDash0());
    expect(init).not.toHaveBeenCalled();
  });
});

describe('ConsentService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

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
