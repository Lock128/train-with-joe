# SEO for the public sites

The join page (`join_page/`, host `trainwithjoe.app`) is the only site that is deployed and indexable. The Flutter app (`app.` subdomain) is private and returns `X-Robots-Tag: noindex, nofollow`. `competitors_page/` and `profile_cards/` are not deployed by any workflow in this repository. They are built and validated in CI only. This file is the single SEO document. The sections at the end describe the two other apps.

## Rendering and prerender exceptions

All three apps are Angular. The join page and competitors_page are prerendered at build time to static HTML, so every page has its content, title, description, canonical URL, Open Graph and Twitter tags and JSON-LD without running JavaScript. Hydration is not enabled. profile_cards stays client-rendered because it needs API data.

| Site | Route | Rendering | Indexable | Reason |
| --- | --- | --- | --- | --- |
| join_page | `/`, `/privacy`, `/terms`, `/impressum` | prerendered | yes | |
| join_page | `/delete-data` | prerendered | no (`noindex, follow`) | Utility page, not useful as a search result. Not in the sitemap. |
| join_page | any other path | `404.html`, real HTTP 404 | no (`noindex, follow`) | Before, unknown paths redirected to `/` (soft 404). |
| join_page | German content | not separate | n/a | The language toggle is client-side, there are no `/de` routes. |
| competitors_page | `/`, 13 slugs under `/compare/<slug>` | prerendered | no (`noindex, follow`) | Decided: stays noindex, see competitors_page. |
| competitors_page | unknown slug or path | `404.html` | no | |
| profile_cards | `/leaderboard` | static shell with accurate head tags | yes | The list itself loads client-side. |
| profile_cards | `/leaderboard/:tab` | client-rendered | no (runtime `noindex`) | Same content as `/leaderboard`, tab is a view state. |
| profile_cards | `/leaderboard/tags/:tagName` | client-rendered | no (runtime `noindex`) | Dynamic user content. |
| profile_cards | `/:userId` | client-rendered | no (runtime `noindex`) | Dynamic, user-generated profile data. Cannot be prerendered. |

## Titles and descriptions: before and after

"Before" is the value on `origin/main` at the time of this change (`git show origin/main:<file>`). The original join page title contains an em dash, shown here as a hyphen. "After" is the prerendered output of the current branch. Numbers are character counts.

### join_page

On `main`, every route served the same `index.html`, so every route had the same title and description.

| Route | Title before | Title after | Description before | Description after |
| --- | --- | --- | --- | --- |
| `/` | Train with Joe - Learn Vocabulary from Photos \| AI-Powered Language Learning (76) | Train with Joe: Fun Vocabulary Games and Word Lists for Kids (60) | Train with Joe turns everyday images into vocabulary lessons. Snap a photo, get vocabulary words with translations, definitions, and example sentences instantly. Available on iOS, Android, and web. (197) | Help your kids learn new words every day with vocabulary games, daily challenges and word lists made from photos. Free plan on web, iOS and Android. (148) |
| `/privacy` | same as `/` (76) | Privacy Policy \| Train with Joe (31) | same as `/` (197) | How Train with Joe collects, uses and protects your data, including account details, learning progress, AI image analysis and consent-based telemetry. (150) |
| `/terms` | same as `/` (76) | Terms of Service \| Train with Joe (33) | same as `/` (197) | The terms for using Train with Joe, the vocabulary learning app for kids and families: accounts, subscriptions, acceptable use, AI content and liability. (153) |
| `/impressum` | same as `/` (76) | Impressum (Legal Notice) \| Train with Joe (41) | same as `/` (197) | Legal notice (Impressum) for Train with Joe under German law: the name, postal address, phone number and email of the person responsible for this site. (151) |
| `/delete-data` | same as `/` (76) | Delete Your Account and Data \| Train with Joe (45) | same as `/` (197) | Request deletion of your Train with Joe account, vocabulary lists, learning progress and profile data. We remove your personal data within 30 days. (147) |
| 404 | same as `/` with HTTP 200 (76) | Page Not Found \| Train with Joe (31), HTTP 404 | same as `/` (197) | The page you are looking for does not exist or has moved. Go back to the Train with Joe home page to discover fun vocabulary games for kids and parents. (152) |

### competitors_page

On `main` the static `index.html` held the first row. The runtime service (`og-meta.service.ts`) replaced title and description after JavaScript ran, so crawlers that do not run JavaScript saw the static values on every route.

| Route | Title before | Title after | Description before | Description after |
| --- | --- | --- | --- | --- |
| `/` | static: Vocabulary Training App Comparison - Train with Joe (51). Runtime: Train with Joe vs Competitors - Complete Social Media Management Comparison (75) | Train with Joe vs Competitors: Features and Pricing (51) | static: Compare vocabulary training apps for kids including Train with Joe, Duolingo Kids, and others. See features, pricing, and find the best app for your child. (155). Runtime: Compare Train with Joe with Buffer, Hootsuite, Later, and other social media management tools. See features, pricing, and why Train with Joe offers the best AI-powered automation. (179) | Compare Train with Joe with other tools side by side. See the feature matrix, pricing tiers and a detailed one-to-one comparison for every alternative. (151) |
| `/<slug>`, for example SocialFlow | static values of `/`. Runtime: Train with Joe vs SocialFlow - Detailed Feature & Pricing Comparison (68) | Train with Joe vs SocialFlow: Features and Pricing (50) | static values of `/`. Runtime: Compare Train with Joe with SocialFlow. See detailed feature comparison, pricing analysis, and why users are switching to Train with Joe's AI-powered social media automation. (174) | Compare Train with Joe and SocialFlow feature by feature. See pricing tiers, strengths, areas for improvement and the monthly savings from switching. (149) |
| 404 | not present (unknown slugs redirected) | Page Not Found \| Train with Joe (31) | not present | This comparison page does not exist. Go back to the overview to see all Train with Joe comparisons. (99) |

The other 12 slugs follow the same pattern. Titles are 48 to 52 characters and descriptions 147 to 151 characters (ContentHive, ContentQueue, CrossPost, EngageMax, MetricsHub, PostFlow, SchedulePro, SocialHub, SocialSync, TeamSync, ThreadCraft, VisualPost).

### profile_cards

| Route | Title before | Title after | Description before | Description after |
| --- | --- | --- | --- | --- |
| `/leaderboard` | static: Train with Joe Profile Cards - View Your Learning Stats (55). Runtime: Most Active Users - Train with Joe (34) | Most Active Users Leaderboard \| Train with Joe (46) | static: View user statistics and achievements on Train with Joe. Track vocabulary progress, streaks, and learning milestones. (117). Runtime: Top contributors on Train with Joe by unique posts, total posts across networks, and AI usage (93) | See who is most active on Train with Joe. Rankings by unique posts, total posts across networks, AI usage, practice streaks, likes and impressions. (147) |
| `/:userId`, `/leaderboard/tags/:tagName` | runtime only | runtime only, `noindex, follow`, no canonical | runtime only | runtime only |

## Canonical domain policy

The canonical host of the join page is `https://trainwithjoe.app` (apex, no trailing slash except for `/`). Every page has one absolute canonical, which the validator checks. Non-production deployments (`<namespace>.trainwithjoe.app`) are blocked from indexing, see below.

## CloudFront (`backend/lib/distribution-stack.ts`)

- Join page: S3 403 and 404 return status 404 with `/404.html`. Before, they returned the app shell with status 200.
- A viewer-request function (`backend/lib/viewer-request-function.ts`, runtime `cloudfront-js-2.0`) 301-redirects other hosts (for example `*.cloudfront.net`) to the canonical host when a custom domain exists, 301-redirects `/index.html`, `/<path>/index.html` and `/<path>/` to `/<path>`, and rewrites `/<path>` to `/<path>/index.html`, because S3 does not resolve directory indexes. No `www` alias, DNS record or certificate exists today, so no `www` redirect is configured. The host check redirects any non-canonical host, so it applies to `www` as soon as an alias is added.
- Response headers: HSTS (1 year, without `includeSubDomains` because other subdomains of the zone are managed separately), `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`. A `Permissions-Policy` and a Content-Security-Policy are not set: a CSP has to allow Google Fonts and the Dash0 endpoint and was not verified against a deployed page, a wrong policy would break the page.
- Compression: `compress: true` with the managed `CachingOptimized` policy serves Brotli and gzip.
- Caching: the deploy workflows sync `*.js` and `*.css` (hashed file names) with `Cache-Control: public,max-age=31536000,immutable` and everything else with `public,max-age=300`. The workflows invalidate `/*` after every deploy.
- The Flutter app keeps its SPA fallback and gets `X-Robots-Tag: noindex, nofollow`.

Tests: `backend/test/distribution-stack.spec.ts` and `backend/test/viewer-request-function.spec.ts`.

## Non-production environments

`scripts/patch-robots-for-environment.sh <namespace>` runs after the build and before the S3 sync. Outside `production` it replaces `robots.txt` with `Disallow: /`, deletes `sitemap.xml` and `llms.txt`, and rewrites `<meta name="robots" content="index, follow">` (also `index,follow`) to `noindex, nofollow` in every `*.html` file of the join page build, not only the root `index.html`. The validator must run before this script, because it expects a sitemap. `scripts/patch-robots-for-environment.test.ts` covers both modes.

## robots.txt policy for AI crawlers

Decided for `join_page`, `competitors_page` and `profile_cards`. All three `robots.txt` files use the same groups (reference: `lockhead-cloud/astro-blog/public/robots.txt`):

- `User-agent: *` is `Allow: /`.
- Search and answer bots are allowed: `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Perplexity-User`, `Claude-SearchBot`, `Claude-User`, `DuckAssistBot`. They fetch pages to answer a user's question or to build a search index.
- Model training crawlers are disallowed with `Disallow: /`: `GPTBot`, `CCBot`, `ClaudeBot`, `Google-Extended`, `Applebot-Extended`, `Bytespider`, `Meta-ExternalAgent`, `cohere-ai`.
- The `Sitemap:` line stays (join_page, profile_cards, and competitors_page only when indexing is enabled).
- The old groups for `Claude-Web` and `anthropic-ai` were removed. They were `Allow` entries from the previous "allow everyone" policy.

`robots.txt` is advisory. Crawlers that ignore it are not blocked. The non-production patch (below) still replaces the whole file with `Disallow: /`.

`scripts/seo/validate-seo.mjs` enforces the policy for every profile: `*` must not be disallowed, no search bot may be disallowed or missing, and every training crawler must have `Disallow: /`.

## Build outputs

`npm run build` in `join_page/` writes `sitemap.xml` (with `lastmod` from git), `robots.txt` (policy above), `llms.txt` and `404.html`. The postbuild script `scripts/generate-404.mjs` (join_page and competitors_page) also deletes `index.csr.html`, the client-side rendering fallback that Angular writes next to the prerendered `index.html`. Nothing links to it, but it was an indexable copy of the home page that the S3 sync would have uploaded. The validator fails if the file is present.

## Validator

`scripts/seo/validate-seo.mjs` has no dependencies and checks any built output:

```bash
node scripts/seo/validate-seo.mjs --dir join_page/dist/train-with-joe-join/browser --origin https://trainwithjoe.app
node scripts/seo/validate-seo.mjs --dir competitors_page/dist/competitor-comparison/browser --origin https://trainwithjoe.app/compare --profile competitors
node scripts/seo/validate-seo.mjs --dir profile_cards/dist/browser --origin https://cards.trainwithjoe.com --profile cards
```

`npm run seo:validate` in `join_page/` runs the first command. Profiles set defaults: `join` requires a sitemap, `competitors` has no sitemap and requires every page to be `noindex`, `cards` maps the client-rendered `index.html` to `/leaderboard`. `--sitemap`, `--no-sitemap` and `--route <file>=<path>` override them.

Per page it checks: title (60 characters at most, unique), description (70 to 160 characters, unique), one `h1`, one absolute canonical on the origin that matches the route, `og:title`, `og:description`, `og:url`, `og:image`, `twitter:card`, JSON-LD that parses, and `alt` on every `<img>`. Per site it checks the `robots.txt` policy (see above), that `index.csr.html` is absent, that sitemap and built pages agree, that `noindex` pages are not in the sitemap, that `robots.txt` has a `Sitemap:` line on the origin, that `llms.txt` exists, and that `404.html` is `noindex`. It exits 1 and lists every problem on failure. Unit tests: `scripts/seo/validate-seo.test.ts`.

CI: `ci-cd.yml` builds and validates the join page in `join-page-test`, and builds and validates competitors_page and profile_cards in `public-sites-seo`. `ci-cd.yml`, `promotion-pipeline.yml` and `production-deployment.yml` run the validator right after the join page build, before the robots patch. No workflow prints the environment or secret values. The files under `.github/` are owned by the devops team.

## Search Console

Set the repository variable `GOOGLE_SITE_VERIFICATION` to the `content` value of the Search Console "HTML tag" method. The production build adds the meta tag. It is not a secret. Without it, no tag is added. Submit `https://trainwithjoe.app/sitemap.xml` in Search Console once verified.

## IndexNow

`scripts/seo/indexnow.mjs` is optional. Create a key of 8 to 128 letters, digits or dashes and store it as the repository secret `INDEXNOW_KEY`. In `production-deployment.yml` the step `Write IndexNow key file` writes `<key>.txt` into the build before the S3 sync, and the step `Notify IndexNow of the new pages` posts the sitemap URLs to `https://api.indexnow.org/IndexNow` after the CloudFront invalidation. Both steps use `continue-on-error`. Without the secret the script prints a notice and exits 0, on network errors too. The key value is never printed. Only production runs it. Tests: `scripts/seo/indexnow.test.ts`.

## Consent for telemetry

Dash0 web telemetry (join page, profile_cards) and Google Analytics (competitors_page) start only after a visitor accepts the cookie banner. No analytics is in use at the moment: `gtag` is only injected when `GA_MEASUREMENT_ID` is a real `G-...` id at build time, and none is configured. Rejecting or ignoring the banner loads nothing. The consent storage key is `twj_consent` in all apps.

## competitors_page

Build output: `dist/competitor-comparison/browser`. Static prerendering (`outputMode: static`) covers `/`, the 13 competitor slugs and `404` (turned into `404.html` by `scripts/generate-404.mjs`). Slugs are read from `src/assets/config/competitors.json` in `src/app/app.routes.server.ts`, so they cannot drift from the data. During prerendering an HTTP interceptor in `src/app/app.config.server.ts` serves that same JSON file from the bundle, so no web server is needed.

Settings live in `src/app/seo/seo.config.ts`:

- `SEO_INDEXABLE = false`. Every page renders `noindex, follow` and no `sitemap.xml` is built. The reason is the data: `competitors.json` describes social media tools with `example-*.com` websites, which contradicts the page copy and `index.html` (vocabulary app for kids). It looks like placeholder content. Set the constant to `true` once the data is real. Then pages render exactly `index, follow`, `scripts/generate-sitemap.mjs` writes `sitemap.xml` (overview plus 13 slugs) and appends a `Sitemap:` line to `robots.txt`.
- `SITE_BASE_URL = https://trainwithjoe.app/compare`. The production host is not defined anywhere in the repository. This value is the base the old `og-meta.service.ts` used. Confirm it before enabling indexing.

Titles and descriptions are built in `src/app/seo/page-seo.ts` (title at most 60 characters, descriptions 148 to 151 characters for the current data). The titles are generic ("Train with Joe vs X: Features and Pricing") because the data and the page copy disagree about the topic. Content was not deleted or merged. The social image is `your-product-logo.png` (512x96) because the referenced `og-compare.png` never existed. Competitor logo files named in `competitors.json` (for example `socialflow-logo.svg`) do not exist in `src/assets/images/competitors/` (those files are named after real products), so logos are broken images with alt text.

Unknown paths and unknown slugs show the not-found page (noindex).

**Decision: competitors_page stays noindex** (confirmed by the owner). It is enforced in these places:

- Every prerendered page, including `404.html`, carries `<meta name="robots" content="noindex, follow">`. The validator profile `competitors` fails on any page that is not noindex.
- No `sitemap.xml` is built (`scripts/generate-sitemap.mjs` removes any old one) and the validator fails if one exists. `robots.txt` has no `Sitemap:` line.
- `robots.txt` does not `Disallow` the pages. A blocked crawler cannot fetch the page and never sees `noindex`, and the URL could still be indexed from external links. The file only applies the AI crawler policy above.
- There is no `X-Robots-Tag` header because the app is not deployed: no CloudFront distribution or workflow serves it (the join page and Flutter app headers are in `backend/lib/distribution-stack.ts`). If it is deployed later, add `X-Robots-Tag: noindex, follow` to its distribution as a second layer.
- `index.csr.html` is deleted after the build.

To change the decision, set `SEO_INDEXABLE` to `true`, switch the validator profile and update this section.

No analytics is in use right now. Google Analytics loads only after consent and only when `GA_MEASUREMENT_ID` is set at build time to a real GA4 id (`G-...`). The placeholder `GA_MEASUREMENT_ID` is never loaded. `scripts/generate-site-config.mjs` writes the gitignored `src/site-config.generated.ts` before build and test. The consent storage key (`twj_consent`) matches `join_page`, the banner is English only.

## profile_cards

The leaderboard needs API data at runtime, so the app stays client-rendered (no `@angular/ssr`). `src/index.html` carries accurate head tags for the leaderboard, JSON-LD (Organization, WebSite) and a `noscript` summary. `scripts/generate-sitemap.mjs` writes `sitemap.xml` with `/leaderboard` only. Prerender exceptions: `/:userId` profile cards and `/leaderboard/tags/:tagName` are dynamic user content. `SeoService` sets `noindex, follow` on them at runtime and removes the canonical. Unknown multi-segment paths show a client-side not-found page (noindex); a single unknown segment is treated as a user id and shows "Profile not found" (noindex).

Host: `SITE_URL` in `src/app/seo/seo.config.ts` is `https://cards.trainwithjoe.com`, the value from the README and `environment.prod.ts`. The repo's main domain is `trainwithjoe.app` and no workflow or CDK stack deploys this app, so the correct host is unconfirmed. `index.html` and `robots.txt` repeat the host, and `src/app/seo/seo.spec.ts` fails if they drift from the constant. `og-profile.png` and `og-leaderboard.png` exist (1200x630).

Dash0 starts only after the visitor accepts the banner (`src/main.ts`).

## Report only

These findings were not changed.

- **competitors_page topic mismatch and placeholder data.** `competitors.json` describes social media tools with `example-*.com` websites, which contradicts the copy and `index.html` (vocabulary app for kids). The logos named in the data do not exist, and the Open Graph image is the 512x96 `your-product-logo.png` because `og-compare.png` was never created. The pages therefore stay `noindex` (`SEO_INDEXABLE = false`, decision confirmed). Decide whether to rewrite the data for the vocabulary market or retire the app. The data is 285 days old according to the build warnings.
- **No blog.** This repository has no blog, so there is nothing to prune and no hub-and-spoke linking to build.
- **Cards domain.** profile_cards uses `https://cards.trainwithjoe.com` (README and `environment.prod.ts`), while the main domain is `trainwithjoe.app`. No workflow or stack deploys the app, so the right host is unconfirmed. Update `SITE_URL`, `index.html`, `robots.txt` and the validator arguments when it is decided.
- **German content.** The DE text is a client-side toggle without `/de` routes, so it cannot be indexed separately and there are no `hreflang` tags.
- **Bundle size.** The join page initial bundle is 731 kB against a 500 kB warning budget (`main` is 665 kB). profile_cards is 526 kB (26 kB over). The build still succeeds. Splitting the translations or lazy-loading the pages would reduce it.
- **Not done.** No CSP and no `Permissions-Policy` header (see CloudFront). No `www` alias or redirect. competitors_page and profile_cards are not deployed. Images other than `og-image.png` and `favicon.png` were not audited. Pre-existing test failures that this work did not touch: `competitors_page` `npm test` (21 failures in 4 files) and `profile_cards` `contribution-graph.component.spec.ts` (8 failures).

