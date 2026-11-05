# Unhappy Buster launch-readiness audit — 2026-08-25

## Verdict

The local upgrade is a credible public beta candidate, but it is not ready to promote as the shipped product. The main blocker is release state: 53 modified/untracked worktree entries contain the new progression, challenge, PWA, analytics, and CI work, while the live deployment is nine days old and still returns 404 for the manifest and challenge routes.

## Current-run flow evidence

1. **Home — healthy with mobile hierarchy risk.** The daily boss and primary CTA are clear. At 390×844, the lower scenario row and field guide sit behind or immediately above the fixed navigation.
2. **Field guide — functionally healthy.** Level, XP, 3-of-7 rhythm, unlocks, collection and local data controls are present. Much of the supporting copy is 10px and several controls are 40px tall.
3. **Reveal — healthy.** The boss identity, weakness and arena CTA are visible without scrolling, although the lower half of the screen is mostly empty.
4. **Calm arena — usable but cramped.** Untimed mode works, but the guided attack and stop controls are not simultaneously visible at the tested mobile size.
5. **Arcade arena — core mechanic works.** The timer remained at 30 before the first attack and began after the first hit. Strategy cues correctly mapped Bonk to Off Balance and Smush to Ego Shield.
6. **Summary — logic and hierarchy risk.** One correct hit followed by timeout produced 9% cleared, 100% accuracy and an A grade. The main share/replay/new-round actions are below the first viewport.
7. **Challenge landing — healthy locally.** The allowlisted boss and 42-second target appeared, and the CTA skipped Reveal into locked Arcade mode.
8. **Live production — outdated.** It shows the older 30-second-only product, with no Reset Rank presentation. `/manifest.webmanifest`, the challenge route and challenge-card API all return 404.

## Must fix before a promoted launch

- Commit/review the local release as a coherent change set, push it, run CI remotely, deploy a preview, execute a mobile Chrome/Safari/WebKit smoke test, then promote.
- Fix the 390×844 arena/summary action visibility so the stop action and next action are not obscured by the fixed bottom navigation.
- Make competitive grades reflect meaningful participation or completion; one correct hit should not yield an A beside 9% progress.
- Verify the founder analytics report secret and retrieve a real report. The linked production request returned 404, so PMF measurement is not operationally proven.
- Decide whether launch is curated-first or AI-personalized. Production has Upstash/analytics variables but no `OPENAI_API_KEY`; custom text falls back to curated monsters and custom portraits return unavailable.

## Strong foundations already verified

- Strict lint, TypeScript, 18 test files / 110 tests and production build pass.
- Production dependency audit reports zero vulnerabilities.
- Local production routes, PWA files, challenge card and privacy route return 200.
- Security headers, bounded Upstash rate limits, anonymous allowlisted analytics, sensitive-input blocking, PII redaction and no raw vent persistence are implemented.
- Calm mode, reduced-motion handling, focus styles, privacy disclosure and a local data-clear control exist.

## Next-stage work after launch

- Add Playwright mobile Chrome/WebKit plus axe checks, API contract tests against real Upstash/OpenAI test projects, load tests, and a synthetic daily-boss journey.
- Add error monitoring and performance/cost telemetry for AI latency, fallback rate, 429s, image spend and funnel drop-off.
- Move from the `vercel.app` hostname to a custom domain and add support/terms surfaces before paid acquisition.
- Treat Reset Rank as guest-first. Only add optional account sync after retention is proven; do not add public rankings until runs are server-verifiable.

## Evidence limits

- No code was changed in this audit.
- Phase-two and finisher completion were not captured in this run because the 30-second Arcade round expired during inspection.
- No live retention claim is supported: the production founder report could not be retrieved, and the new funnel is not deployed.
