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
- [ ] Verify first GitHub Actions deploy run + live URL serves the shell

## Phase 3 — Implementation rounds (port the prototype)

- [ ] Load & decode (file picker, drag-and-drop, `decodeAudioData`)
- [ ] Waveform rendering, selection, zoom
- [ ] Transport (play/pause/stop, seek, loop) on a single clock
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

- [ ] `public/og-image.png` — real 1200×630 social image
- [ ] `docs/THIRD_PARTY.md` — full LGPL-3.0 text + attribution review

## Phase 4 — Hardening

- [ ] Playwright e2e suite
- [ ] Lighthouse / code-splitting pass
- [ ] Accessibility audit (WCAG 2.2 AA), `forced-colors` check
- [ ] Written sign-off from all three council members
