import test from 'node:test';
import assert from 'node:assert/strict';
import { isAutomatedTraffic } from './automated-traffic.ts';

test('detects headless Chrome and crawlers', () => {
  assert.equal(isAutomatedTraffic('Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/159.0.0.0 Safari/537.36'), true);
  assert.equal(isAutomatedTraffic('Sogou web spider/4.0(+http://www.sogou.com/docs/help/webmasters.htm#07)'), true);
  assert.equal(isAutomatedTraffic('Mozilla/5.0 (compatible; Googlebot/2.1)'), true);
});

test('detects WebDriver', () => {
  assert.equal(isAutomatedTraffic('Mozilla/5.0 Chrome/145.0.0.0', true), true);
});

test('ignores normal browsers and empty values', () => {
  assert.equal(
    isAutomatedTraffic('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/145.0.0.0 Safari/537.36'),
    false,
  );
  assert.equal(isAutomatedTraffic(''), false);
  assert.equal(isAutomatedTraffic(undefined), false);
});
