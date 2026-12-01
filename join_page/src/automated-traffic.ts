/**
 * Detects traffic that should not be recorded as real user sessions: Dash0
 * synthetic checks and other headless browsers, WebDriver-controlled browsers
 * and crawlers (for example Sogou, which produced slow LCP outliers).
 */
const AUTOMATED_USER_AGENT_PATTERN =
  /headlesschrome|phantomjs|playwright|puppeteer|selenium|lighthouse|sogou|bot\b|crawler|spider|slurp|baiduspider|yandex|bingpreview|facebookexternalhit/i;

export function isAutomatedTraffic(userAgent: string | undefined | null, webdriver?: boolean): boolean {
  if (webdriver) return true;
  return !!userAgent && AUTOMATED_USER_AGENT_PATTERN.test(userAgent);
}
