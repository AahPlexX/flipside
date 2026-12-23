# Flipside — Handoff

**This is the living handoff document.** It is updated in the same commit as the
work it describes (see ADR D10 in `docs/ARCHITECTURE.md`). Any agent or provider
picking up this project should be able to resume from this file, `TODO.md`,
`CHANGELOG.md`, and `docs/ARCHITECTURE.md` alone.

Last updated: 2026-12-23 (Round 2 corroborating-review fixes landed —
seek-to-end, live slider, textContent timecode, play-selection, shared
frame loop; token push route still write-blocked — see below).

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

**Phase 3 is in progress: Rounds 1–2 are complete.** Phases: 0 Intake ✅,
1 Architecture ✅, 2 Scaffold ✅, 3 Implementation rounds 🔶 (R2 of 6
done), 4 Hardening ⬜.

**Round 2 record.** Author: Fable. Scope: exact min/max peaks pyramid
(bounded range-aware LRU cache), timeline math, transport engine on the
single AudioContext clock, waveform canvas (selection, zoom, playhead,
follow), transport bar with loop, decoded-size warning. Nine contract
changes were approved for this round, including the `LoadState`
discriminated union, the literal limiter type, and the peaks all-channel
envelope superseding the R1 mix ruling. **Invariant: the live playhead is
computed from the anchor and the audio clock, never stored.**
Integration note: the first delivery was corrupted in transmission
between the council chat and disk (files arrived written against an API
that does not exist on main); the author disputed the failure, supplied
verification greps and a line-count manifest, and the facilitator
re-transcribed the set from the verified texts — the author's checks
pass on the integrated files (no forbidden identifiers; 19 of 21 line
counts match the author's hand-counted manifest exactly, the remaining
two are test files within hand-count error). Three test-only repairs
were needed at the gates (float32-precision assertions, one
buffer-identity assertion, strict-mode test typing); no production code
was changed by the facilitator. Claude and ChatGPT reviews of the R2
diff are the immediate next step, with fixes as a fast follow-up commit.
Next round: R3 — A/B engine (author: ChatGPT).

**Round 2 review follow-up (2026-12-23).** A corroborating review of R2
by Claude Opus 5.6 (Genspark) returned **approve with changes**; no
architecture invariant was violated. All High and Medium findings were
fixed in the follow-up commit: seek-to-end during playback pauses at the
end instead of resetting to 0; the accessible slider tracks the live
playhead (~10 Hz imperative updates); the timecode is a ref'd span
written via `textContent` at ~10 Hz (ADR D3); Shift+click extends the
selection from its farther edge; play-selection is implemented (below);
Space key repeats are ignored on the waveform; playback start brings an
off-screen playhead into view; the two load tests were repaired to prove
what they claim; single-sample waveform columns at deep zoom are joined
to their neighbours. Cheap lows fixed in the same commit: the global
Space shortcut is active only with a file loaded, `stop()` wins over a
pending `play()`, waveform drags track their pointerId, a duplicated
`setView` test was removed, and the app shell copy no longer calls the
workspace "under construction".

**Play-selection decision (facilitator).** The round plan listed
play-selection for `transport.ts` without specifying the prototype's
opt-in checkbox. The port implements it in the transport,
unconditionally: with a selection present and Loop off, playback halts
at the selection end and pauses there (a stop scheduled on the audio
clock; no timers). An armed loop takes precedence. Play still starts
from the anchor — a fresh selection drag already anchors at the
selection start.

**Recorded deviations (council notes).** (1) The round plan called for
Base UI Toolbar wrappers in `src/components/ui/` for the transport bar;
the bar uses the shared native `Button` component instead. Facilitator
keeps the native button: three buttons need no toolbar roving-tabindex
semantics, and the simpler code achieves parity (D11). Revisit when a
round genuinely needs toolbar/slider semantics (R4 chain UI is the
candidate). (2) ADR D3's "one shared rAF loop" is now implemented as
specified: `src/lib/frameLoop.ts` drives the waveform, slider, and
timecode; R5 meters/spectrum subscribe to the same loop.

**Round 1 record.** Author: Claude. Reviewers: ChatGPT — approve with
changes (FileInfo field renames, `LoadState` shape: `error` absent unless
phase is `'error'`); Fable — conditional sign-off (its workflow-path catch
was fixed separately, outside this commit). Facilitator rulings: peaks keep
the prototype's strided sampling and (ch0+ch1)/2 mix, with the exact min/max
pyramid scheduled for R2; the decoded-size warning is deferred to the R2 UI.

**Repository audit record (2026-12-22).** Auditor: Fable (solo, at the
owner's request), against `main` at `6ec6829`. Applied in this commit:
`decodeAudioFile` no longer throws for callback-only decoders (both the
promise and callback conventions of `decodeAudioData` are handled, and a
missing buffer is a decode failure); load panel accessibility fixes
(accessible name from visible text, hidden file input, `<output>` summary +
separate `role="alert"`, failed load no longer hides the still-open file's
summary, non-colour drag cue); reduced-motion, safe-area, and focus-ring
styles; production source maps (D4); the guarded `vite:preloadError`
reload handler (D8); the `CHAIN_STAGE_ORDER` / default-limiter test;
Dependabot for GitHub Actions; the social image pointed at an asset that
exists; the third-party fork link corrected; README/HANDOFF/TODO/CHANGELOG
brought back in line with the repo. **Not applied** — these need council or
owner decisions and are listed under "Audit follow-ups" in `TODO.md`:
contract tightening in `types.ts` (discriminated `LoadState`, literal
limiter), peaks cache bounds, store listener error isolation,
component-library lint enforcement, workflow action version bumps, and an
ADR open-items addendum.

### Stack (frozen — see `docs/ARCHITECTURE.md`, ADR-0001)

- pnpm 10.15.0 (pinned via `packageManager`), committed `pnpm-lock.yaml`
- TypeScript strict, Vite (base `/flipside/`), React 19, Tailwind CSS v4
- Components: **Base UI** (`@base-ui/react`) + `lucide-react`, imports isolated
  in `src/components/ui/`; motion components: **Lightswind UI** (D9)
- State: hand-rolled keyed observable stores + `useSyncExternalStore` (no
  state library); framework-free `src/engine/` (React imports banned by lint)
- MP3 encoding: `@breezystack/lamejs` 1.2.7, worker-only lazy chunk (D4);
  the dependency is installed but **not yet imported by any source file** —
  the export worker arrives in the Phase 3 export round
- Lint: oxlint (`pnpm lint` = `oxlint --deny-warnings`); tests: Vitest
- Routing: tiny custom hash router for overlay routes only (D5); dark-only
  theme at launch with semantic tokens (D6)

**Current deviation:** `src/components/ui/` holds the shared native
`Button` component; the transport bar uses it rather than the Base UI
Toolbar wrappers the round plan called for (council note in the Round 2
record above). `lucide-react` is imported directly by `src/App.tsx` and
`src/features/load/LoadPanel.tsx` (recorded as an audit follow-up in
`TODO.md`).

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

- Config: `package.json`, `pnpm-lock.yaml`, `vite.config.ts` (base
  `/flipside/`, ES module workers, production source maps), `tsconfig*.json`,
  `.oxlintrc.json`, `.gitignore`
- App shell: `index.html` (SEO/OG meta, `/flipside/` base), `src/main.tsx`
  (root render + guarded `vite:preloadError` reload), `src/App.tsx` (shell
  with the load panel mounted), `src/index.css` (Tailwind v4 `@theme`
  semantic tokens, focus ring, reduced-motion, safe-area padding)
- Engine seed: `src/engine/store.ts` (keyed observable store) + unit tests
- Engine R1: `src/engine/types.ts` (ChainSpec with 10 stages,
  `CHAIN_STAGE_ORDER` limiter last, EditOp, transport/A-B/ABX state,
  EngineSnapshot), `src/engine/context.ts` (lazy AudioContext singleton),
  `src/engine/decode.ts` (`decodeAudioFile` — never throws, handles both
  promise and callback decoders; `formatFileInfo` lives here),
  `src/engine/engine.ts` (`engineStore`, `loadFile` with a Symbol generation
  token so superseded loads are discarded; buffers held as module state
  outside the snapshot)
- Engine R2: `src/engine/analysis/peaks.ts` (rewritten — exact min/max
  pyramid with a bounded range-aware LRU view cache),
  `src/engine/timeline.ts` (selection/zoom/pixel/playhead math),
  `src/engine/transport.ts` (play, pause, stop, seek, loop, and
  play-selection on the single AudioContext clock; the live playhead is
  computed from the anchor, never stored)
- Engine tests: `src/engine/__tests__/` — store, decode, peaks, engine,
  types, timeline, transport
- UI R1: `src/hooks/useKeyedStore.ts` (`useSyncExternalStore` over one store
  key) and `src/features/load/LoadPanel.tsx` (picker + drag-and-drop,
  window-level drop prevention, file summary / error display), mounted in
  `src/App.tsx`
- UI R2: `src/features/waveform/` (canvas waveform with selection, zoom,
  keyboard control, playhead follow; `drawWaveform.ts` + tests),
  `src/features/transport/TransportBar.tsx` (play/pause, stop, loop,
  `textContent` timecode), `src/components/ui/Button.tsx` (shared native
  button), `src/lib/` (`formatTime`, `keyboard`, and `frameLoop.ts` —
  the shared animation-frame loop of ADR D3, with tests)
- CI/CD: `.github/workflows/ci.yml` and `.github/workflows/deploy.yml`
  (landed via web upload — the GitHub connector cannot write workflow files),
  `.github/dependabot.yml` (weekly GitHub Actions updates)
- Public: `favicon.svg`, `robots.txt`, `site.webmanifest`,
  `public/icons/icon-192.png`, `public/icons/icon-512.png` (via web upload)
- Docs: `docs/ARCHITECTURE.md` (frozen ADR), `docs/THIRD_PARTY.md` (stub),
  `README.md`, and this file + `TODO.md` + `CHANGELOG.md` (the living docs
  landed in commit `e96b1b3`)
- Push route (pending): a flipside-only fine-grained GitHub token is
  connected via the `custom.github-flipside` connector. Read access was
  verified on 2026-12-21, but the first write through the token helper
  (`gh_flipside.py`) failed that day: GitHub returned 403 "Resource not
  accessible by personal access token" on the first blob upload, and no
  commit landed (`main` stayed at `e96b1b3`). Do not treat the token route
  as live until a corrected token is re-saved and a push verifies by
  read-back. Until then, pushes use the GitHub App connector (text files)
  or web upload (binaries, `.github/workflows/`).

### Gate status

All gates green locally for the R2 review-fix commit (2026-12-23):
`pnpm install --frozen-lockfile` ✅ (lockfile unchanged) · `pnpm lint` ✅
(0 warnings/errors) · `pnpm typecheck` ✅ · `pnpm test` ✅ (119/119,
10 files: store, decode, peaks, engine, types, timeline, transport,
formatTime, frameLoop, drawWaveform) · `pnpm build` ✅. Base UI spike
passed: all 17 required components exist in the pinned `@base-ui/react`
1.10.0.

### Deployment

**Live.** GitHub Actions is enabled, and "Deploy to GitHub Pages" succeeded
for `0080c65` (run 1) and `6ec6829` (run 2);
https://aahplexx.github.io/flipside/ returns the built shell with hashed
assets under `/flipside/assets/` (checked 2026-12-22 by HTTP fetch — a
real-browser render check is still worth doing after each deploy).
`ci.yml` runs only on pull requests and manual dispatch, so it has not run
yet; every push so far went straight to `main`, where `deploy.yml` runs the
same gates.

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
null self-test → overlay routes (help/shortcuts/about). **Before Round 2
starts, settle the contract items under "Audit follow-ups" in `TODO.md`** —
R2's waveform builds directly on `LoadState`, the peaks cache key, and the
transport position semantics. Exit criteria: every prototype feature
working, manifest clean, gates green, Pages deploy verified, written
sign-off from all three council members.

### Known open items

- `public/og-image.png` (1200×630 social image) is still owed —
  `index.html` uses `icons/icon-512.png` with a summary card until then.
- `docs/THIRD_PARTY.md` is a stub: full LGPL-3.0 text/attribution review for
  `@breezystack/lamejs` is owed before production release.
- Playwright e2e arrives in Phase 4 (D7).
- The ADR's "Open items" are stale (the Base UI spike is done; the Pages
  action majors were not confirmed at write time). The ADR is frozen, so
  closing them needs an owner-approved addendum.
