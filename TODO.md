# Flipside — TODO

Kept in sync with the work in the same commit (ADR D10). Mirrors the council
file manifest. Check items off as they land on `main` with gates green.

## Phase 0 — Intake ✅

- [x] Inventory the single-file prototype (`index.html`) feature set
- [x] Confirm repo state (LICENSE only) and Pages target (`/flipside/`)

## Phase 1 — Architecture ✅

- [x] Council proposals from ChatGPT, Claude, Genspark (Fable 5.2)
- [x] Freeze ADR-0001 as `docs/ARCHITECTURE.md` (D1–D8)
- [x] Owner amendment D9 — Lightswind UI as default motion library
- [x] Owner amendment D10 — documentation freshness rule

## Phase 2 — Scaffold ✅

- [x] `package.json` (pnpm pinned, scripts: dev/build/lint/typecheck/test/preview)
- [x] Vite config (base `/flipside/`, worker format `es`), tsconfigs (strict)
- [x] oxlint config incl. engine React-import ban + `import/no-cycle`
- [x] App shell (`index.html` meta, `src/main.tsx`, `src/App.tsx`, theme tokens)
- [x] `src/engine/store.ts` + unit tests
- [x] CI workflow (`.github/workflows/ci.yml`)
- [x] Deploy workflow (`.github/workflows/deploy.yml`) → GitHub Pages
- [x] Public assets: favicon, robots, web manifest, PWA icons (192/512)
- [x] `docs/ARCHITECTURE.md`, `docs/THIRD_PARTY.md` (stub), `README.md`
- [x] Living docs: `HANDOFF.md`, `TODO.md`, `CHANGELOG.md`
- [x] Base UI export spike (all 17 components confirmed in pinned release)
- [x] All gates green locally (install/lint/typecheck/test/build)
- [x] First GitHub Actions deploy verified + live URL serves the shell —
      Actions enabled; deploy runs 1 (`0080c65`) and 2 (`6ec6829`)
      succeeded, confirmed by the 2026-12-22 repository audit
- [ ] Token push route live (blocked: first token write failed 2026-12-21
      with GitHub 403 "Resource not accessible by personal access token";
      read access verified, no commit landed. Re-save a corrected
      flipside-only token, then verify a push by read-back)

## Phase 3 — Implementation rounds (port the prototype)

- [x] **R1** — Engine contracts (`types.ts`), AudioContext singleton,
      load & decode (file picker, drag-and-drop, `decodeAudioData`),
      peaks (`analysis/peaks.ts`), load panel UI
- [x] **R2** — Exact peaks pyramid, timeline math, transport engine
      (play/pause/stop/seek/loop), waveform canvas with selection + zoom,
      transport bar (author: Fable)
- [ ] R1 follow-ups:
  - [ ] Store `batch()` — add only if a round demonstrates multi-key
        updates causing visible intermediate renders (trigger condition,
        not speculative)
  - [x] Peaks: exact min/max pyramid in R2 (R1 keeps the prototype's
        strided sampling; the miss is pinned in tests) — done in R2
  - [ ] `sourceSampleRate` header sniff (R1 leaves it `null` — decoders
        resample to the context rate)
  - [ ] File-size cap decision for load (none in R1)
  - [x] Decoded-size warning in the R2 UI (deferred from R1) — done in R2
- [ ] Audit follow-ups (2026-12-22 — council decisions needed before the
      round that touches each):
  - [x] Contracts: `LoadState` discriminated union, literal limiter
        (`{ enabled: true; ceilingDb: -1 }`), and `positionSec` pinned as
        the anchor (live playhead computed, never stored) — done in R2
  - [x] Peaks cache: bounded LRU view cache keyed by sample range and
        column count — done in R2
  - [ ] Store: decide whether a throwing listener may abort the remaining
        notifications (today it can strand `load` on `loading`)
  - [ ] Lint: enforce that only `src/components/ui/` imports
        `@base-ui/react`, and decide whether `lucide-react` is covered by
        the same isolation rule (it is imported directly today)
  - [ ] Workflows: move the action majors forward (all six are behind;
        Dependabot PRs will propose the bumps) and verify with a
        `workflow_dispatch` run
  - [ ] ADR: owner-approved addendum closing the two stale "Open items"
        (Base UI spike; action-major confirmation)
  - [ ] Confirm the default chain against the prototype's reset preset
- [x] Waveform rendering, selection, zoom — done in R2
- [x] Transport (play/pause/stop, seek, loop) on a single clock — done in R2
- [ ] A/B engine — Edited | Original toggle + hold, 12 ms crossfade,
      delay-compensated original, loudness match, ABX mode
- [ ] Effect chain via one `buildChain`: trim → high-pass → 3-band EQ →
      compressor → saturation → feedback delay → reverb → M/S width →
      drive → limiter (−1 dBTP ceiling, last peak-altering stage)
- [ ] Presets (Voice, Loudness Master, Telephone, Lo-Fi, Reset)
- [ ] Buffer edits + undo/redo (history cap 20)
- [ ] Meters, spectrum, approximate LUFS readout (labelled "approx.")
- [ ] Export MP3 (128–320 kbps, ID3v2.3 title, lamejs worker) with
      decode-back duration verification
- [ ] Export WAV
- [ ] Null self-test (in-app check)
- [ ] Overlay routes: `#/help`, `#/shortcuts`, `#/about`, `#/selftest`,
      `#/export` (custom hash router, D5)
- [ ] Base UI wrappers in `src/components/ui/` as features land
- [ ] Lightswind motion components where motion is needed (D9 rules)

## Pre-launch / docs

- [ ] `public/og-image.png` — real 1200×630 social image; then switch
      `index.html` back to it with `twitter:card` = `summary_large_image`
      (the 512 px icon stands in until then)
- [ ] `docs/THIRD_PARTY.md` — full LGPL-3.0 text + attribution review

## Phase 4 — Hardening

- [ ] Playwright e2e suite
- [ ] Lighthouse / code-splitting pass
- [ ] Accessibility audit (WCAG 2.2 AA), `forced-colors` check
- [ ] Written sign-off from all three council members
