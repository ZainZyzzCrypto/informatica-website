# Natura

A responsive wildlife learning website, built with plain HTML, CSS, and JavaScript. No frameworks, dependencies, build process, or account required.

## Run

Open `index.html` in a browser, or serve this folder with a static server. For example, `python -m http.server 8000`, then visit `http://localhost:8000`.

## Structure

- `index.html`: document shell, navigation, and footer.
- `css/styles.css`: design system, page layouts, responsive rules, and reduced-motion support.
- `css/forest-theme.css`: deep forest greens, warm orange accents, beige and sage surfaces, and expressive typography.
- `js/data.js`: animal profiles, threats, challenges, and quiz questions.
- `js/app.js`: hash routes, page rendering, map, filtering, quiz, and local progress.
- `js/credits.js`: photo attributions, displayed on the about page.
- `assets/`: local wildlife photographs and image credits.
- `tests/`: functional browser checks.
- `scripts/fetch-assets.py`: optional photo acquisition tool; not required to run the website.

## Features

The homepage connects to a searchable animal directory, 12 animal profiles, a keyboard-accessible SVG world map, six challenges, a ten-question quiz, an explorer profile, and an about/source page. Links use hash routes so a static host needs no rewrite configuration. Every route can be bookmarked.

Each main challenge rewards 30–100 XP; animal-specific challenges reward 25 XP. XP is calculated from unique completed challenge IDs, so revisiting a page cannot award duplicates. Unchecking a challenge subtracts its reward. Levels unlock every 200 XP, with Wildlife Hero at 800 XP. Animal visits, challenges, and the best quiz score are stored in `localStorage` under `natura-progress-v1`. The profile includes a confirmed reset. There is no backend or analytics.

The quiz supplies immediate feedback, remembers your best finished score, and recommends profiles for missed answers. Map markers show representative discovery locations, not exact animal ranges. Marine species can appear in more than one continental filter.

## Content and assets

The project uses English throughout. Conservation sources are linked from profiles and the about page. Species names are specific to avoid implying that all turtles, elephants, or rhinos share one status. Population descriptions express uncertainty rather than false precision. The 45,000+ headline is a conservative lower bound across assessed animals, plants, and fungi; consult the linked IUCN summary statistics for updated figures.

Google Fonts loads Fraunces for expressive headlines and Plus Jakarta Sans for modern, readable text when online; system fonts provide a fallback. Photographs are local so the core experience can work offline. See `assets/credits.json` for sources and licenses.

## Verification

`tests/browser-checks.cjs` uses Playwright with the locally installed Microsoft Edge browser to check routing, image loading, combined filters, keyboard map interactions, XP and persistence, quiz results, badges, progress reset, and responsive overflow. Start the static server before running it. If Playwright is outside the normal module path, set `NATURA_PLAYWRIGHT` to its installed package directory. Playwright is used for testing only.

## Cloudflare deployment

Public site: [natura-wildlife.natura-wildlife.workers.dev](https://natura-wildlife.natura-wildlife.workers.dev).

The website deploys as static assets on Cloudflare Workers under the name `natura-wildlife`. No frontend framework or server code is needed. Wrangler is a development-only dependency, pinned in the package manifest and lockfile.

Copy `.env.example` to `.env` if the private file is missing. For an API token, fill in `CLOUDFLARE_API_TOKEN`. For a Global API Key, leave the token blank and fill in `CLOUDFLARE_API_KEY` and `CLOUDFLARE_EMAIL`. Set `CLOUDFLARE_ACCOUNT_ID` if account selection is needed. Never add these values to HTML or browser JavaScript.

With Node.js 22 or later, install dependencies using `pnpm install` and run `pnpm deploy:check` to validate packaging or `pnpm deploy` to publish. `pnpm dev` previews the deployment locally. The wrapper loads credentials into Wrangler’s process environment without printing them. The build copies only the public website into `dist/`; `.env`, scripts, tests, and project configuration are excluded.
