# sft.church

**A self-hosted "link in bio" page for a church, with an "Upcoming event" card
that fills itself in from the church calendar.**

Live demo — this exact repo, deployed: **https://sft.church**

<p align="center">
  <img src="docs/screenshot.png" alt="sft.church on a phone: logo, name and tagline over a blurred hero photo, link buttons, social buttons, an Upcoming Event card, a phone number card, and an event flyer" width="340">
</p>

This is the real site of [Solid Foundation Texas](https://solidfoundationtx.com),
a church in New Braunfels, TX. It replaced a Linktree: same idea, but it's one
HTML file we own, it's free to host, and it knows what our next event is
without anyone editing it.

- No framework, no bundler, no server — `index.html` is the whole page.
- A GitHub Action fetches the church calendar, picks the next event, and
  deploys the site to Cloudflare Pages. On a schedule and on every push.
- Fork it (use the **Use this template** button), swap in your church's links
  and images, add two secrets, and you have the same thing.

Contents: [How it works](#how-it-works) · [Files](#files) ·
[The event card](#the-event-card) · [The images](#the-images) ·
[The Action](#the-action) · [Configuration](#configuration) ·
[Make your own](#make-your-own) · [Local preview](#local-preview) ·
[License](#license)

## How it works

```
 church calendar (public iCal feed)
        │
        │  GitHub Action  ─ on push to main, on a cron, or by hand
        ▼
 scripts/fetch-events.js  ─ parse the feed, keep the next "SFT - …" event
        │
        ▼
 event.json  ─ one small file: title, start, end, location, description
        │
        ▼
 scripts/build.js  ─ copy index.html + images + event.json into dist/
        │
        ▼
 Cloudflare Pages  ─ wrangler uploads dist/;  sft.church points at it
        │
        ▼
 the browser  ─ index.html fetches /event.json and renders the card
```

Nothing generated is ever committed. `calendar.ics`, `event.json`, and
`dist/` are rebuilt from scratch on every run and are gitignored. If the
calendar fetch fails, the run stops before the deploy step and the previous
deploy stays live — a red run means "nothing changed," never "the event card
vanished."

## Files

| Path | What it is |
|------|------------|
| `index.html` | The whole page: styles, markup, and the JavaScript that renders the event card. Edit this to change anything visible. |
| `give/index.html` | A second page, `/give`, with Cash App / Zelle / card giving options. Same look, same assets. |
| `scripts/fetch-events.js` | Parses `calendar.ics` with [node-ical](https://github.com/jens-maus/node-ical) and writes `event.json`. |
| `scripts/build.js` | Assembles `dist/` (the deployable site) and refuses to run without `event.json`. |
| `.github/workflows/deploy.yml` | The Action: fetch → pick event → build → deploy. Fully commented. |
| `avatar.webp`, `hero-bg.webp`, `og-image.png`, favicons | The images — see [The images](#the-images). |
| `robots.txt` | Allows everything. |
| `docs/` | This README's screenshot. Not deployed. |

## The event card

The card under **Upcoming event** is the only thing on the page fed by the
build pipeline. (One other thing is dynamic in the browser: the **Live
Translation** button polls VoxLive's public live-status endpoint every 30
seconds and glows red while a service broadcast is live — see the script at
the bottom of `index.html`.)

**How an event gets on the site.** The church keeps one calendar (Timely
Church, but any public iCal feed works). `scripts/fetch-events.js` keeps the
events whose title starts with `SFT - ` (or `SFT-`), drops cancelled ones,
drops past ones, and writes the *earliest remaining one* to `event.json`.
So: name an event `SFT - Baptism Service` in the calendar and it shows up on
the next run; name it `Baptism Service` and it doesn't. That prefix is how we
tell church-wide events apart from the weekly services and other ministries'
events that share the same calendar.

**What the page does with it.** `index.html` fetches `/event.json`, strips the
`SFT - ` prefix for display, shows the date and time in Central time, and opens
a modal with the description, the address, and Apple / Google Maps buttons when
tapped. If `event.json` is `null` (nothing upcoming) or can't be loaded, the
card is simply hidden.

**When it refreshes.** On every run of the Action — see the schedule below.
Between runs the site is completely static.

## The images

All images live in the repo root next to `index.html`. Keep the filenames and
the rough dimensions and everything just works.

| File | Size | Where it shows | Notes |
|------|------|----------------|-------|
| `avatar.webp` | 256 × 256 | The round logo at the top of both pages. | Any square image; `.webp` keeps it tiny (8 KB). |
| `hero-bg.webp` | 1200 × 630 | The blurred photo behind the header. | It's blurred and faded by CSS, so a modest-quality photo is fine. |
| `og-image.png` | 1200 × 630 | The preview card when the link is shared on iMessage, Facebook, WhatsApp, etc. | Referenced with `?v=2` in the `<meta>` tags — bump that number when you replace the file so chat apps refetch it. |
| `apple-touch-icon.png` | 180 × 180 | Home-screen icon on iOS. | |
| `favicon-32x32.png`, `favicon-16x16.png` | 32 / 16 px | Browser tab icon. | |

Images are served exactly as committed — there's no image pipeline. Shrink
them before committing (Squoosh, ImageOptim, `cwebp`); the whole site is under
1 MB.

## The Action

`.github/workflows/deploy.yml`, step by step:

1. **Checkout + Node 24 + `npm ci`** — the only dependency is `node-ical`.
2. **Fetch the calendar** — `curl` downloads the iCal feed to `calendar.ics`.
   Retries three times; fails the run if the host won't serve it.
3. **Pick the next event** — `node scripts/fetch-events.js` writes
   `event.json`. If the feed parsed to zero events (e.g. an error page came
   back instead of a calendar), it exits 1 and the run stops here.
4. **Build** — `node scripts/build.js` copies the site into `dist/`. It refuses
   to run without `event.json`, so steps 2–3 can never be skipped by accident.
5. **Deploy** — [`cloudflare/wrangler-action`](https://github.com/cloudflare/wrangler-action)
   uploads `dist/` to Cloudflare Pages. The first run creates the Pages project
   if it doesn't exist yet. If the `CLOUDFLARE_API_TOKEN` secret isn't set, this
   step is skipped with a notice instead of failing, so the build still runs
   green on a fresh fork.

**When it runs:** every push to `main`, every Sunday / Monday / Friday and
every other day at 12:00 UTC (6–7 AM Central), and whenever you press
**Run workflow** in the Actions tab. Runs never overlap (`concurrency`).

**Runner.** Defaults to GitHub's `ubuntu-latest`. If your calendar host blocks
GitHub's IP ranges, set the `RUNNER_LABEL` variable to a
[self-hosted runner](https://docs.github.com/actions/hosting-your-own-runners)
label — but note GitHub's advice against self-hosted runners on public
repositories, and keep the triggers as they are here (no `pull_request`), so
nobody can run code on your machine by opening a PR.

## Configuration

Everything the workflow needs is set in the repo's
**Settings → Secrets and variables → Actions**. No file edits.

| Kind | Name | Required | Default | What it is |
|------|------|----------|---------|------------|
| Secret | `CLOUDFLARE_API_TOKEN` | to deploy | — | An API token with the **Cloudflare Pages: Edit** permission ([create one](https://dash.cloudflare.com/profile/api-tokens) → *Create Token* → *Custom token* → Account · Cloudflare Pages · Edit). |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | to deploy | — | Shown in the right sidebar of any zone in the Cloudflare dashboard, or by `npx wrangler whoami`. |
| Variable | `CF_PAGES_PROJECT` | no | `sft-church-web` | Pages project name. Lowercase letters, numbers, hyphens. Your site appears at `https://<name>.pages.dev`. |
| Variable | `ICAL_URL` | no | the SFT calendar | Any public iCal (`.ics`) URL. If yours embeds a private token, make it a **secret** and change the workflow's `env:` line to read `secrets.ICAL_URL` instead. |
| Variable | `EVENT_TITLE_PREFIXES` | no | `SFT - ,SFT-` | Comma-separated. Only events whose title starts with one of these are shown. Set it to an empty value to show every event. |
| Variable | `RUNNER_LABEL` | no | `ubuntu-latest` | See *Runner* above. |

## Make your own

1. **Use this template** (green button at the top of the repo) to create your
   own copy — a template copy can be private; a fork of a public repo cannot.
2. **Put your content in `index.html`.** It's plain HTML; search for these and
   replace them:
   - name, tagline, `<title>`, and the `og:title` / `og:description` meta tags;
   - the `og:url` and `og:image` absolute URLs (they must be *your* domain —
     three places in `index.html`, two in `give/index.html`);
   - the four link buttons (website, events calendar, donate, live
     translation), the four social buttons, and the phone number;
   - the Live Translation button's VoxLive slug (`sftchurch`, two places:
     the button's `href` and the poll URL at the bottom of the script) — or
     delete the button and that script block if you don't use VoxLive;
   - the giving options in `give/index.html` and in the donate section of
     `index.html`;
   - the two places that strip the event-title prefix for display —
     `replace(/^SFT\s*-?\s*/i, '')` — if your prefix isn't `SFT - `.
3. **Replace the images** with the same filenames — see [The images](#the-images).
4. **Point it at your calendar:** set the `ICAL_URL` variable and either name
   your events with a prefix and set `EVENT_TITLE_PREFIXES`, or set that
   variable to empty to show whatever is next.
5. **Add the two Cloudflare secrets** from the table above. Push (or run the
   workflow by hand). The first run creates the Pages project and deploys to
   `https://<project>.pages.dev`.
6. **Custom domain:** Cloudflare dashboard → Workers & Pages → your project →
   *Custom domains* → add yours. If your DNS is on Cloudflare it's one click;
   otherwise add the CNAME it shows you.

That's it. From then on the site rebuilds itself on the schedule.

## Local preview

```sh
npm install
npm run fetch      # downloads the calendar and writes event.json (needs curl)
npm run build      # assembles dist/
npm run preview    # serves dist/ locally and prints the URL
```

or just `npm start` for all three. To preview with a different calendar:
`ICAL_URL=https://… npm run fetch`.

## License

[MIT](LICENSE). Built by volunteers at Solid Foundation Texas — issues and pull
requests welcome, especially from other churches making this their own.
Calendar parsing by [node-ical](https://github.com/jens-maus/node-ical);
hosting by [Cloudflare Pages](https://pages.cloudflare.com/).
