# Scam Message Detector (كاشف رسائل الاحتيال)

Paste a suspicious SMS or WhatsApp message (Arabic or English) and the app tells you how risky it looks **and why**.
Everything runs in the browser on your phone: the message is never sent anywhere or stored.
It is an installable offline PWA written in TypeScript with no runtime dependencies.

| Arabic (danger) | English (danger) |
|---|---|
| ![Arabic result](docs/screenshot-danger-ar.png) | ![English result](docs/screenshot-danger-en.png) |

Screenshots are taken from the running app by `npm run e2e` with `SHOTS=1` (390 px wide, Chromium).

## How it works
Three layers, combined into one risk score (0-100):

1. **Rules** (`src/lib/rules.ts`): lists of Arabic and English phrases for common tricks: urgency, account threats,
   requests for codes or card details, prizes, parcel fees, "it is me on a new number", fake "unknown transaction" alerts, "I sent you money by mistake, send it back", fees asked up front, too-good-to-be-true jobs.
   Each rule has a weight and a plain-language explanation.
2. **Link checks** (`src/lib/urls.ts`): finds links and flags shortened links, IP addresses, `@` tricks, look-alike
   characters (`xn--`), unusual endings (`.top`, `.xyz`...) and links that mention a brand (e.g. Absher, Al Rajhi) but are not on its official domain. A link that points exactly to a known official domain (a brand's own domain, `meet.google.com`, `zoom.us`, `teams.microsoft.com`; hand-written list) is not counted as a warning sign and is hidden from the classifier, but threats or secret requests in the same message still raise the risk.
3. **A small Naive Bayes classifier** (`src/lib/bayes.ts`): trained in the browser at start-up on 96 example messages
   (`src/data/training.ts`). It adds evidence when the wording resembles scam messages and shows the words that pushed the score.

Scores are combined with a "noisy OR" (`src/lib/analyze.ts`): every extra sign raises the risk and it can never exceed 100%.
A "do not share this code" warning (typical of real one-time-code messages) lowers it. Levels: below 30 safe-looking, 30-59 suspicious, 60+ likely scam.

## Honest limits
- The training and test messages were **written by the author** to imitate common patterns. They are not real SMS. The model is a demonstration, not a production filter.
- `npm run eval` trains on the 96 examples and scores 36 other hand-written messages (`tests/holdout.ts`). At the time of writing: 36/36 for rules+links+model, 34/36 for Naive Bayes alone. These numbers describe this tiny set only and say nothing about real-world accuracy. The rules were written knowing the kinds of messages in the set.
- The brand/official-domain list (`BRANDS` in `src/lib/urls.ts`) is short and written by hand; verify it before relying on it.
- Not financial or legal advice. If you were scammed, contact your bank or the authorities.

## Run it
Needs Node 22.18 or newer (tests run TypeScript directly) and Python 3 for a static server.
```bash
npm ci
npm run build      # compiles src/ to dist/
npm start          # build + serve on http://localhost:8080
```

## Tests
```bash
npm run typecheck  # tsc --noEmit
npm test           # 30 unit tests (node --test): normalisation, links, rules, classifier, scoring, PWA manifest, site build
npm run eval       # held-out accuracy report
npx playwright install chromium && npm run e2e   # browser test at 390 px: Arabic/English, XSS check, share target, no horizontal scroll
```
CI (`.github/workflows/ci.yml`) runs all of them.

## Live demo (GitHub Pages)
`.github/workflows/pages.yml` tests, builds and publishes the app (`scripts/build-site.mjs` copies only the files the service worker caches into `_site/`).
It works once the owner sets *Settings -> Pages -> Source: GitHub Actions* in this repository; until then no demo link exists. This workflow has not run yet, so it is unverified.

## Install on your phone
Open the hosted page (see the repository description once it is deployed; this repo does not host it yet) in the browser.
Android Chrome: menu -> *Add to Home screen* (after that the app also appears in the Share menu, so you can share a message straight to it).
iPhone Safari: Share -> *Add to Home Screen*. These install steps are untested on real devices; the manifest and offline cache are covered by tests.

## Files
- `src/lib/` normalisation, links, rules, classifier, scoring (pure functions, no DOM)
- `src/app.ts` the interface (textContent only, so a message can never inject HTML)
- `sw.js`, `manifest.webmanifest`, `icons/` PWA files
- `EXPLAINED.ar.md` Arabic walkthrough of the project
