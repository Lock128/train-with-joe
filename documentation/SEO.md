# SEO for the public join page

The join page (`join_page/`, host `trainwithjoe.app`) is the only indexable site. The Flutter app (`app.` subdomain) is private and returns `X-Robots-Tag: noindex, nofollow`. `competitors_page/` and `profile_cards/` are not deployed by any workflow in this repository and are not covered here.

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
