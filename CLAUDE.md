# CLAUDE.md — sft.church

Public repo. Static "link in bio" site for Solid Foundation Texas, live at
https://sft.church. **Read `README.md` first** — it documents the page, the
images, the calendar pipeline, and the deploy workflow in full.

## Rules

- **Nothing generated is committed.** `calendar.ics`, `event.json`, and
  `dist/` are build outputs (gitignored). The workflow
  (`.github/workflows/deploy.yml`) rebuilds and redeploys on every push to
  `main` and on a schedule; there is no commit-back step.
- **No secrets or private URLs in the repo.** Pipeline configuration is via
  GitHub Actions secrets/variables (see README → Configuration). The calendar
  feed is a public URL.
- **Keep it forkable.** Site content lives in `index.html` and
  `give/index.html`; anything a fork must change is listed in README →
  "Make your own".
- A failed calendar fetch must fail the run *before* the deploy step
  (`scripts/fetch-events.js` exits 1 on 0 events; `scripts/build.js` refuses
  to build without `event.json`). Don't "fix" a red run by deploying anyway.
- The `SFT - ` title prefix is configurable for the fetch
  (`EVENT_TITLE_PREFIXES`), but `index.html` also strips it for display
  (`replace(/^SFT\s*-?\s*/i, '')`, two places) — change both together.
- Sibling: `sftchurch/sftya.com` (private) is the Young Adults site; it
  shares this pipeline's design but still commits generated files.
