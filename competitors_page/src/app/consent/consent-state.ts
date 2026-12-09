// Framework-free consent helpers. Used by ConsentService and by src/main.ts before Angular starts,
// and unit-tested with node --test (consent-state.test.mjs).

export type ConsentState = 'unset' | 'granted' | 'denied';

export const CONSENT_STORAGE_KEY = 'twj_consent';

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

/** Reads the stored choice. Missing storage, blocked storage or unknown values count as 'unset'. */
export function readConsent(storage: ReadableStorage | null | undefined): ConsentState {
  try {
    const value = storage?.getItem(CONSENT_STORAGE_KEY);
    return value === 'granted' || value === 'denied' ? value : 'unset';
  } catch {
    return 'unset';
  }
}

export function writeConsent(storage: WritableStorage | null | undefined, state: 'granted' | 'denied'): void {
  try {
    storage?.setItem(CONSENT_STORAGE_KEY, state);
  } catch {
    // Storage can be blocked (private mode, strict settings). The choice then only lasts for this page view.
  }
}

/** Returns window.localStorage in a browser, or null on the server and when access throws. */
export function browserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Calls start() once, and only after consent is 'granted'. Returns a listener to feed later consent
 * changes into. start() is never called for 'unset' or 'denied'.
 */
export function startWhenConsented(initial: ConsentState, start: () => void): (state: ConsentState) => void {
  let started = false;
  const update = (state: ConsentState) => {
    if (state !== 'granted' || started) return;
    started = true;
    start();
  };
  update(initial);
  return update;
}
