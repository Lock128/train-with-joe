import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readSiteVerification, renderSiteConfigFile } from './generate-site-config.mjs';

test('verification token is optional', () => {
  assert.equal(readSiteVerification({}), '');
  assert.equal(readSiteVerification({ GOOGLE_SITE_VERIFICATION: '  ' }), '');
});

test('accepts a plain token and rejects markup', () => {
  assert.equal(readSiteVerification({ GOOGLE_SITE_VERIFICATION: ' abc-DEF_123 ' }), 'abc-DEF_123');
  assert.throws(() => readSiteVerification({ GOOGLE_SITE_VERIFICATION: '"><script>' }));
});

test('renders a TypeScript module', () => {
  const file = renderSiteConfigFile({ googleSiteVerification: 'tok' });
  assert.match(file, /export const siteConfig = \{\n {2}googleSiteVerification: 'tok',\n\};/);
});
