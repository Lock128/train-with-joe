import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONSENT_STORAGE_KEY, readConsent, startWhenConsented, writeConsent } from './consent-state.ts';

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
  };
}

test('readConsent returns the stored choice and unset otherwise', () => {
  assert.equal(readConsent(memoryStorage({ [CONSENT_STORAGE_KEY]: 'granted' })), 'granted');
  assert.equal(readConsent(memoryStorage({ [CONSENT_STORAGE_KEY]: 'denied' })), 'denied');
  assert.equal(readConsent(memoryStorage({ [CONSENT_STORAGE_KEY]: 'yes' })), 'unset');
  assert.equal(readConsent(memoryStorage()), 'unset');
  assert.equal(readConsent(null), 'unset');
  assert.equal(
    readConsent({
      getItem: () => {
        throw new Error('blocked');
      },
    }),
    'unset',
  );
});

test('writeConsent stores under twj_consent and ignores blocked storage', () => {
  const storage = memoryStorage();
  writeConsent(storage, 'granted');
  assert.equal(storage.data.twj_consent, 'granted');
  assert.doesNotThrow(() =>
    writeConsent(
      {
        setItem: () => {
          throw new Error('blocked');
        },
      },
      'denied',
    ),
  );
});

test('Dash0 init is not called before consent', () => {
  let calls = 0;
  const update = startWhenConsented('unset', () => calls++);
  assert.equal(calls, 0);
  update('unset');
  update('denied');
  assert.equal(calls, 0);
});

test('Dash0 init is not called when consent was denied earlier', () => {
  let calls = 0;
  startWhenConsented(readConsent(memoryStorage({ twj_consent: 'denied' })), () => calls++);
  assert.equal(calls, 0);
});

test('Dash0 init is called once after the visitor accepts', () => {
  let calls = 0;
  const update = startWhenConsented('unset', () => calls++);
  update('granted');
  assert.equal(calls, 1);
  update('granted');
  update('denied');
  update('granted');
  assert.equal(calls, 1);
});

test('Dash0 init runs right away when consent was granted on an earlier visit', () => {
  let calls = 0;
  const update = startWhenConsented(readConsent(memoryStorage({ twj_consent: 'granted' })), () => calls++);
  assert.equal(calls, 1);
  update('granted');
  assert.equal(calls, 1);
});
