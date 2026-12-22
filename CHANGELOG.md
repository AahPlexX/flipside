# Changelog

All notable changes to Flipside are recorded here, in the same commit as the
change itself (ADR D10). Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- `LoadState` is now a discriminated union (`error` exists only on the
  `'error'` member); `LoadPhase` derived from it (audit follow-up).
- `LimiterStage` is the literal `{ enabled: true; ceilingDb: -1 }` — a spec
  that disables the limiter or raises the ceiling no longer compiles
  (audit follow-up).
- Peaks API replaced: `getPeakColumns(source, startSample, endSample,
  columnCount)` over an exact pyramid; a column is the envelope across ALL
  channels (supersedes the Round 1 (ch0+ch1)/2 ruling); narrow columns
  repeat the neighbouring sample instead of going empty.
- `TransportState.positionSec` is documented and tested as the ANCHOR
  position (at last play/pause/seek); the live playhead is computed from
  the audio clock and never stored (audit follow-up).

### Added

- Phase 3 Round 2 — waveform, transport, exact peaks (author: Fable;
  facilitator integration): exact min/max peaks pyramid with a bounded,
  range-aware LRU view cache (`src/engine/analysis/peaks.ts` rewritten);
  `src/engine/timeline.ts` (selection, zoom, pixel mapping, playhead math);
  `src/engine/transport.ts` (play, pause, stop, seek, loop on the single
  AudioContext clock); waveform canvas with click/drag and keyboard
  selection, zoom controls, playhead and follow mode
  (`src/features/waveform/`); transport bar with loop-from-selection
  (`src/features/transport/TransportBar.tsx`); decoded-size memory warning
  in the load panel; shared `Button` component; `formatTime`,
  `isInteractiveTarget`, `useMediaQuery` helpers. Test suite grows from
  34 to 108 tests.
- Repository audit (Fable, solo, 2026-12-22) — applied changes:
  `src/engine/__tests__/types.test.ts` pinning `CHAIN_STAGE_ORDER` (limiter
  last, every stage exactly once) and the default limiter (enabled,
  −1 dB ceiling); two decode tests for callback-only decoders;
  `.github/dependabot.yml` (weekly GitHub Actions updates); guarded
  `vite:preloadError` reload handler in `src/main.tsx` (ADR D8 — reloads
  only when no file is loaded, at most once per 10 s); production source
  maps in `vite.config.ts` (ADR D4); `prefers-reduced-motion` support,
  safe-area padding, and a visible focus ring in `src/index.css`;
  description, license, homepage, repository, and engines fields in
  `package.json`.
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

### Changed

- Load panel accessibility (audit, 2026-12-22): the drop zone's accessible
  name now comes from its visible text (WCAG 2.5.3); the file input is
  `hidden` instead of a focusable sr-only control; the file summary is an
  `<output>` and errors are a separate `role="alert"` (no longer nested
  inside an `aria-live` region); a failed load no longer hides the summary
  of the file that is still open; the drag state no longer flickers over
  child elements and has a non-colour cue (solid border); the "Phase 3 ·
  Round 1" dev label was removed from the panel.
- App shell copy reflects the current state (file loading and decoding
  work today); the A/B legend is a labelled `<fieldset>` group instead of
  an `aria-label` on a plain `<div>`, and "Local only" no longer uses the
  danger colour.
- `index.html`: the social image points at the existing 512 px icon with
  a summary card until the real 1200×630 image exists; added
  `color-scheme` meta, `apple-touch-icon`, social image alt text, and a
  `<noscript>` message.
- `README.md`, `HANDOFF.md`, and `TODO.md` brought back in line with the
  repository (Phase 3 status, GitHub Actions enabled, deploy verified) —
  they still described Actions as not enabled, which was already untrue
  when Round 1 landed.

### Fixed

- `decodeAudioFile` could throw — leaving the load state stuck on
  `loading` — when the decoder used only the callback form of
  `decodeAudioData` and returned no promise (the legacy WebKit path that
  `context.ts` falls back to). Both conventions are now handled, and a
  missing buffer is reported as a decode failure.
- `src/index.css`: the font stack used the non-existent keyword
  `ui-sans-system`; corrected to `ui-sans-serif`.
- `public/robots.txt`: removed a `Sitemap:` line that pointed at the HTML
  page rather than a sitemap.
- `docs/THIRD_PARTY.md`: the lamejs fork link pointed at a repository that
  does not exist; corrected to the fork named in the package's npm
  metadata.
- The workflow files were first uploaded as directories
  (`.github/workflows/ci.yml/ci.yml`, `.github/workflows/deploy.yml/deploy.yml`)
  and were not discovered by GitHub; they now sit directly under
  `.github/workflows/` (deploy.yml in commit `0080c65`).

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
