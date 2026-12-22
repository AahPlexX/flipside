# Changelog

All notable changes to Flipside are recorded here, in the same commit as the
change itself (ADR D10). Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Phase 3 Round 1 — engine contracts and load pipeline (author: Claude;
  reviewed by ChatGPT and Fable): `src/engine/types.ts` (ChainSpec with
  all 10 stages and `CHAIN_STAGE_ORDER` with the limiter last, EditOp,
  transport/A-B/ABX state, EngineSnapshot), `src/engine/context.ts` (lazy
  AudioContext singleton), `src/engine/decode.ts` (never-throwing
  `decodeAudioFile`, `formatFileInfo`), `src/engine/analysis/peaks.ts`
  (strided min/max peaks with WeakMap cache), `src/engine/engine.ts`
  (keyed engine store, `loadFile` with superseded-load discard),
  `src/hooks/useKeyedStore.ts`, and the load panel
  (`src/features/load/LoadPanel.tsx`) with picker + drag-and-drop.
  Unit tests for decode, peaks, and the engine load flow (29 total).
- Token push route (pending): a flipside-only fine-grained GitHub token
  connected via the `custom.github-flipside` connector on 2026-12-21.
  Read access verified; the first write failed with GitHub 403 "Resource
  not accessible by personal access token" and no commit landed, so repo
  pushes still use the GitHub App connector / web upload until a corrected
  token is re-saved and a token push verifies by read-back.
- Living project documents: `HANDOFF.md` (resume-from-here handoff),
  `TODO.md` (phase checklist), and this changelog.
- ADR owner amendments in `docs/ARCHITECTURE.md`: D9 (Lightswind UI as the
  default motion library) and D10 (documentation freshness — internal docs
  are updated in the same commit as the work they describe).

## [0.1.0] - 2026-12-21

### Added

- Phase 2 scaffold: pnpm project (pinned `packageManager`, committed
  lockfile), Vite + React 19 + TypeScript (strict) + Tailwind CSS v4 with
  semantic `@theme` tokens and a dark-only shell.
- Configuration: `vite.config.ts` (base `/flipside/`, ES module workers),
  tsconfigs, `.oxlintrc.json` (react/typescript/import/jsx-a11y plugins,
  `import/no-cycle`, and a ban on React imports inside `src/engine/`),
  `.gitignore`.
- App shell: `index.html` with SEO/Open Graph/Twitter meta and
  `viewport-fit=cover`, `src/main.tsx`, `src/App.tsx`.
- Engine seed: `src/engine/store.ts` — keyed observable store with
  `useSyncExternalStore`-friendly API — plus Vitest unit tests.
- GitHub Actions: `ci.yml` (install, lint, typecheck, test, build on pull
  requests) and `deploy.yml` (same gates on `main`, then deploy `dist/` to
  GitHub Pages).
- Public assets: `favicon.svg`, `robots.txt`, `site.webmanifest`, and PWA
  icons (`public/icons/icon-192.png`, `icon-512.png`).
- Documentation: `docs/ARCHITECTURE.md` (frozen ADR-0001, decisions D1–D8),
  `docs/THIRD_PARTY.md` (lamejs LGPL notice stub), `README.md`.
- Dependencies: `@base-ui/react`, `lucide-react`, `@breezystack/lamejs`
  (pinned, worker-only MP3 encoding per ADR D4).
