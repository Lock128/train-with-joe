import { describe, expect, test } from 'vitest';

import { buildViewerRequestCode } from '../lib/viewer-request-function';

type Result = { statusCode?: number; headers?: { location: { value: string } }; uri?: string };

function run(code: string, uri: string, host = 'trainwithjoe.app', querystring: Record<string, unknown> = {}): Result {
  const handler = new Function(`${code}; return handler;`)();
  return handler({ request: { uri, headers: { host: { value: host } }, querystring } });
}

describe('viewer request function', () => {
  const code = buildViewerRequestCode({ canonicalHost: 'trainwithjoe.app', rewriteToIndex: true });

  test('rewrites extensionless paths to the directory index', () => {
    expect(run(code, '/privacy').uri).toBe('/privacy/index.html');
    expect(run(code, '/').uri).toBe('/');
    expect(run(code, '/assets/og-image.png').uri).toBe('/assets/og-image.png');
    expect(run(code, '/sitemap.xml').uri).toBe('/sitemap.xml');
  });

  test('redirects trailing slash and index.html forms to the canonical path', () => {
    expect(run(code, '/privacy/').headers?.location.value).toBe('https://trainwithjoe.app/privacy');
    expect(run(code, '/privacy/index.html').statusCode).toBe(301);
    expect(run(code, '/index.html').headers?.location.value).toBe('https://trainwithjoe.app/');
  });

  test('redirects other hosts to the canonical host and keeps the query string', () => {
    const result = run(code, '/terms', 'd123.cloudfront.net', { a: { value: '1' } });
    expect(result.statusCode).toBe(301);
    expect(result.headers?.location.value).toBe('https://trainwithjoe.app/terms?a=1');
  });

  test('does not redirect hosts when no canonical host is configured', () => {
    const open = buildViewerRequestCode({ rewriteToIndex: true });
    expect(run(open, '/terms', 'd123.cloudfront.net').uri).toBe('/terms/index.html');
  });
});
