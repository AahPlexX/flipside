# Flipside — Handoff

**This is the living handoff document.** It is updated in the same commit as the
work it describes (see ADR D10 in `docs/ARCHITECTURE.md`). Any agent or provider
picking up this project should be able to resume from this file, `TODO.md`,
`CHANGELOG.md`, and `docs/ARCHITECTURE.md` alone.

Last updated: 2026-12-21 (Phase 2 scaffold complete; Phase 3 not started).

## What Flipside is

A standalone, browser-based MP3 editor, ported from a council-designed
single-file prototype (`index.html`, ~204 KB, built 2026-12-21) into a
production multi-file repository. Signature feature: a live **Edited | Original
A/B toggle with no play disruption** (one transport clock, both branches always
running, 12 ms complementary linear crossfade, delay-compensated original
branch). No auth, no payments, fully client-side.

- Repo: `AahPlexX/flipside` (public, MIT)
- Live URL: https://aahplexx.github.io/flipside/ (GitHub Pages, base `/flipside/`)

## Current state

**Phase 2 (scaffold) is complete.** Phases: 0 Intake ✅, 1 Architecture ✅,
2 Scaffold ✅, 3 Implementation rounds ⬜, 4 Hardening ⬜.

### Stack (frozen — see `docs/ARCHITECTURE.md`, ADR-0001)

- pnpm 10.15.0 (pinned via `packageManager`), committed `pnpm-lock.yaml`
- TypeScript strict, Vite (base `/flipside/`), React 19, Tailwind CSS v4
- Components: **Base UI** (`@base-ui/react`) + `lucide-react`, imports isolated
  in `src/components/ui/`; motion components: **Lightswind UI** (D9)
- State: hand-rolled keyed observable stores + `useSyncExternalStore` (no
  state library); framework-free `src/engine/` (React imports banned by lint)
- MP3 encoding: `@breezystack/lamejs` 1.2.7, worker-only lazy chunk (D4)
- Lint: oxlint (`pnpm lint` = `oxlint --deny-warnings`); tests: Vitest
- Routing: tiny custom hash router for overlay routes only (D5); dark-only
  theme at launch with semantic tokens (D6)

### Frozen decisions (summary — full text in `docs/ARCHITECTURE.md`)

D1 feature UI over isolated engine · D2 Base UI + lucide · D3 hand-rolled
stores · D4 breezystack lamejs in a worker · D5 hash router for overlays ·
D6 dark-only, token-based · D7 Vitest now, Playwright in Phase 4 · D8 Actions →
Pages deploy · D9 Lightswind UI for motion (owner amendment) · D10
documentation freshness (owner amendment).

**Invariants (never break):** one `buildChain(ctx, spec)` for live + offline;
the A/B monitor mix is never the export source; the A/B toggle never touches
transport; limiter is the last peak-altering stage, ceiling −1 dBTP; exports
verified by decode-back.

### What's in the repo now

- Config: `package.json`, `pnpm-lock.yaml`, `vite.config.ts`, `tsconfig*.json`,
  `.oxlintrc.json`, `.gitignore`
- App shell: `index.html` (SEO/OG meta, `/flipside/` base), `src/main.tsx`,
  `src/App.tsx` (clean shell only — no features yet), `src/index.css`
  (Tailwind v4 `@theme` semantic tokens)
- Engine seed: `src/engine/store.ts` (keyed observable store) + unit tests
- CI/CD: `.github/workflows/ci.yml` and `.github/workflows/deploy.yml`
  (landed via web upload — the GitHub connector cannot write workflow files)
- Public: `favicon.svg`, `robots.txt`, `site.webmanifest`,
  `public/icons/icon-192.png`, `public/icons/icon-512.png` (via web upload)
- Docs: `docs/ARCHITECTURE.md` (frozen ADR), `docs/THIRD_PARTY.md` (stub),
  `README.md`, and this file + `TODO.md` + `CHANGELOG.md`

### Gate status

All gates green locally at scaffold completion (2026-12-21):
`pnpm install --frozen-lockfile` ✅ · `pnpm lint` ✅ (0 warnings/errors) ·
`pnpm typecheck` ✅ · `pnpm test` ✅ (3/3) · `pnpm build` ✅ (dist asset paths
verified under `/flipside/`). Base UI spike passed: all 17 required components
exist in the pinned `@base-ui/react` 1.10.0.

**In progress:** GitHub Actions enablement / first deploy verification — the
workflows are on `main`; confirm the deploy run succeeds and the live URL
serves the shell. Until that is confirmed, do not treat the site as deployed.

## How to continue

### Facilitator protocol (how this project is run)

- The **council** (ChatGPT, Claude, Genspark running Claude Fable 5.2) designs
  and reviews; **Muse (facilitator) is the only agent that writes to the
  repo.** Architecture decisions are by majority vote (2 of 3), dissent
  recorded, frozen in `docs/ARCHITECTURE.md`. The owner (Luccas) can override
  by amendment (see D9, D10).
- Work proceeds in **rounds**: one author per file group, the other two
  members review, the facilitator applies writes and runs the gates
  (`pnpm install`, `lint`, `typecheck`, `test`, `build`) before each commit.
- **Standing rules:** gates green before anything lands on `main`; no stubs,
  placeholders, or TODOs in shipped code; **documentation is updated in the
  same commit as the work it describes (D10)** — `HANDOFF.md`, `TODO.md`,
  `CHANGELOG.md`, and any affected internal docs never go stale.
- Council session working files (transcripts, per-round proposals, the live
  file manifest) live on the facilitator's machine at
  `~/workspace/ai-council/sessions/2026-12-21-flipside/`. That path is local
  only — **the repo's own docs are the portable record**; anything needed to
  resume must be in the repo, not only in the session folder.

### Next steps (Phase 3 — implementation rounds)

Port every feature of the single-file prototype, in rounds, per `TODO.md`:
load/decode → waveform + selection → transport → A/B engine → effect chain →
presets → buffer edits + undo/redo → meters/spectrum → export (MP3/WAV) →
null self-test → overlay routes (help/shortcuts/about). Exit criteria: every
prototype feature working, manifest clean, gates green, Pages deploy verified,
written sign-off from all three council members.

### Known open items

- `public/og-image.png` (1200×630 social image) is still owed — `index.html`
  and the manifest already reference it.
- `docs/THIRD_PARTY.md` is a stub: full LGPL-3.0 text/attribution review for
  `@breezystack/lamejs` is owed before production release.
- Playwright e2e arrives in Phase 4 (D7).
