# SEO for the public join page

The join page (`join_page/`, host `trainwithjoe.app`) is the only indexable site. The Flutter app (`app.` subdomain) is private and returns `X-Robots-Tag: noindex, nofollow`. `competitors_page/` and `profile_cards/` are not deployed by any workflow in this repository. Their SEO setup is described in the last two sections.

## Rendering

The join page is Angular, prerendered at build time to static HTML (`/`, `/privacy`, `/terms`, `/impressum`, `/delete-data`, plus `404.html`). Every page contains its full content, title, description, canonical URL, Open Graph and Twitter tags and JSON-LD without running JavaScript. Hydration is not enabled.

## Per-route metadata

Titles (at most 60 characters) and descriptions (about 150 characters) live in `join_page/src/app/seo/routes.seo.json`. `SeoService`, `scripts/generate-sitemap.mjs` and the validator read the same data. `/delete-data` is `noindex, follow` and stays out of the sitemap. Unknown paths get `404.html` (`noindex`).

## CloudFront (`backend/lib/distribution-stack.ts`)

- Join page: S3 403 and 404 return status 404 with `/404.html`. Before, they returned the app shell with status 200.
- A viewer-request function (`backend/lib/viewer-request-function.ts`) 301-redirects other hosts (for example `*.cloudfront.net`) to the canonical host when a custom domain exists, 301-redirects `/index.html`, `/<path>/index.html` and `/<path>/` to `/<path>`, and rewrites `/<path>` to `/<path>/index.html`.
- Response headers: HSTS (1 year, no `includeSubDomains`), `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`. Compression is on.
- The Flutter app keeps its SPA fallback and gets `X-Robots-Tag: noindex, nofollow`.

## Build outputs and validation

`npm run build` in `join_page/` writes `sitemap.xml` (with `lastmod` from git), `robots.txt` (all crawlers allowed, including AI crawlers), `llms.txt` and `404.html`. Non-production deployments replace `robots.txt` with `Disallow: /` through `scripts/patch-robots-for-environment.sh`.

```bash
cd join_page
npm run build
npm run seo:validate
```

The validator checks title and description length, one `h1`, canonical host and path, Open Graph tags, unique titles and descriptions, `noindex` pages staying out of the sitemap, sitemap and built pages agreeing, a `Sitemap:` line in `robots.txt` and a `noindex` `404.html`. CI runs it after the join page build, and the production deployment runs it before the S3 sync.

## Search Console

Set the repository variable `GOOGLE_SITE_VERIFICATION` to the `content` value of the Search Console "HTML tag" method. The production build adds the meta tag. It is not a secret. Without it, no tag is added. Submit `https://trainwithjoe.app/sitemap.xml` in Search Console once verified.

## Consent for telemetry

Dash0 web telemetry starts only after a visitor accepts the cookie banner (`src/app/consent/`). Rejecting or ignoring the banner loads nothing. The banner only appears in builds that contain a Dash0 config.

## Known gaps

No blog exists, so there is nothing to prune or to build hub-and-spoke linking for. Content is available in a single language. `og-image.png` and `favicon.png` were re-encoded; other images were not audited.

## competitors_page

Build output: `dist/competitor-comparison/browser`. Static prerendering (`outputMode: static`) covers `/`, the 13 competitor slugs and `404` (turned into `404.html` by `scripts/generate-404.mjs`). Slugs are read from `src/assets/config/competitors.json` in `src/app/app.routes.server.ts`, so they cannot drift from the data. During prerendering an HTTP interceptor in `src/app/app.config.server.ts` serves that same JSON file from the bundle, so no web server is needed.

Settings live in `src/app/seo/seo.config.ts`:

- `SEO_INDEXABLE = false`. Every page renders `noindex, follow` and no `sitemap.xml` is built. The reason is the data: `competitors.json` describes social media tools with `example-*.com` websites, which contradicts the page copy and `index.html` (vocabulary app for kids). It looks like placeholder content. Set the constant to `true` once the data is real. Then pages render exactly `index, follow`, `scripts/generate-sitemap.mjs` writes `sitemap.xml` (overview plus 13 slugs) and appends a `Sitemap:` line to `robots.txt`.
- `SITE_BASE_URL = https://trainwithjoe.app/compare`. The production host is not defined anywhere in the repository. This value is the base the old `og-meta.service.ts` used. Confirm it before enabling indexing.

Titles and descriptions are built in `src/app/seo/page-seo.ts` (title at most 60 characters, descriptions 148 to 151 characters for the current data). The titles are generic ("Train with Joe vs X: Features and Pricing") because the data and the page copy disagree about the topic. Content was not deleted or merged. The social image is `your-product-logo.png` (512x96) because the referenced `og-compare.png` never existed. Competitor logo files named in `competitors.json` (for example `socialflow-logo.svg`) do not exist in `src/assets/images/competitors/` (those files are named after real products), so logos are broken images with alt text.

Unknown paths and unknown slugs show the not-found page (noindex). The robots file allows crawling, including AI crawlers.

Google Analytics loads only after consent and only when `GA_MEASUREMENT_ID` is set at build time to a real GA4 id (`G-...`). The placeholder `GA_MEASUREMENT_ID` is never loaded. `scripts/generate-site-config.mjs` writes the gitignored `src/site-config.generated.ts` before build and test. The consent storage key (`twj_consent`) matches `join_page`, the banner is English only.

## profile_cards

The leaderboard needs API data at runtime, so the app stays client-rendered (no `@angular/ssr`). `src/index.html` carries accurate head tags for the leaderboard, JSON-LD (Organization, WebSite) and a `noscript` summary. `scripts/generate-sitemap.mjs` writes `sitemap.xml` with `/leaderboard` only. Prerender exceptions: `/:userId` profile cards and `/leaderboard/tags/:tagName` are dynamic user content. `SeoService` sets `noindex, follow` on them at runtime and removes the canonical. Unknown multi-segment paths show a client-side not-found page (noindex); a single unknown segment is treated as a user id and shows "Profile not found" (noindex).

Host: `SITE_URL` in `src/app/seo/seo.config.ts` is `https://cards.trainwithjoe.com`, the value from the README and `environment.prod.ts`. The repo's main domain is `trainwithjoe.app` and no workflow or CDK stack deploys this app, so the correct host is unconfirmed. `index.html` and `robots.txt` repeat the host, and `src/app/seo/seo.spec.ts` fails if they drift from the constant. `og-profile.png` and `og-leaderboard.png` exist (1200x630).

Dash0 starts only after the visitor accepts the banner (`src/main.ts`).
