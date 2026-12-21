# ADR-0001 — Flipside Architecture

Status: **Frozen** by council vote, 2026-12-21. Facilitator: Muse. Members: ChatGPT, Claude (Sonnet 5.5), Genspark (Claude Fable 5.2).

## Context

Port the council-built single-file MP3 editor (`index.html`, 204,499 bytes) to a production multi-file repo deployed on GitHub Pages under `/flipside/`. Fixed stack (owner): pnpm + committed lockfile + pinned `packageManager`, TypeScript strict, Vite `base: '/flipside/'`, React, Tailwind CSS, oxlint (react/typescript/import/jsx-a11y), `lint` + `typecheck` scripts, hash routing or 404 fallback, no auth, no payments, WCAG 2.2 AA, fully responsive.

## Decisions

### D1. Structure — feature UI over an isolated engine (consensus 3–0)
`src/engine/` is framework-free TypeScript (no React imports; enforced by oxlint `no-restricted-imports` + `import/no-cycle`). `src/features/*` own feature UI and hooks; `src/components/ui/` holds the only imports of the component library; `src/hooks/`, `src/lib/`, `src/types/` support. Engine layout: `engine.ts` facade, `store.ts`, `context.ts`, `graph/` (buildChain + stages), `deck/` (A/B), `edits/`, `history.ts`, `analysis/`, `export/` (+ `mp3.worker.ts`), `selftest/`.

### D2. Component library — Base UI (`@base-ui/react`) + lucide-react (2–1)
Base UI covers: Button, Toolbar, Toggle/ToggleGroup, Switch, Slider, Select, Tabs, Menu, Dialog, AlertDialog, Tooltip, Popover, Progress, Toast, NumberField, Meter. Styled with Tailwind via data-attribute state variants; all imports isolated in `src/components/ui/` so a swap touches one folder. Day-1 spike must confirm the pinned release's component names/exports.
**Dissent (ChatGPT):** Radix UI + shadcn-style wrappers — more battle-tested. Recorded; Base UI's isolation rule is the mitigation.

### D3. State — hand-rolled keyed observable stores, no state library (2–1)
Engine is a lazily created singleton (first user gesture). UI reads low-frequency state through small immutable stores via `useSyncExternalStore`, with keyed subscriptions so a chain slider re-renders only itself. High-frequency data (playhead, meters, spectrum) is drawn imperatively to canvas from one shared rAF loop and never enters React state; timecode updates via `textContent` at ~10 Hz.
**Dissent (Fable):** Zustand stores for session/chainSpec/prefs. Recorded; revisit only if cross-store derived state becomes painful.

### D4. MP3 encoder — `@breezystack/lamejs`, worker-only (2–1)
Pinned exact version; imported only inside `mp3.worker.ts` (module worker, lazy chunk — encoder loads on first export). App code sees only a narrow `Mp3Encoder` interface; a single cast lives at the import boundary. LGPL-3.0 posture: encoder kept in its own replaceable chunk, source maps shipped, notice + source link in `docs/THIRD_PARTY.md`. CI smoke test: encode 1 s of sine, assert MPEG frame sync + decodability.
**Dissent (ChatGPT):** stock `lamejs`. Outvoted: the stock npm package lags upstream and can throw `MPEGMode is not defined` (flagged independently by Claude and Fable, and hit during the single-file design phase).

### D5. Routing — tiny custom hash router for overlays (facilitator tiebreak)
No router library. The workspace itself is unrouted (its state is a loaded file). A ~30-line hash router (hashchange + `useSyncExternalStore`) serves overlay routes `#/help`, `#/shortcuts`, `#/about`, `#/selftest`, `#/export` so dialogs get deep links and a working Back button. Hashes not starting with `#/` (e.g. the `#main` skip link) are ignored by the router. No 404.html needed.
Positions: ChatGPT — React Router HashRouter; Claude — custom hash router; Fable — no router, dialogs only + 404.html copy. Facilitator adopted Claude's middle position: it satisfies the fixed-stack clause with zero dependency weight while preserving deep links Fable's dialogs lose.

### D6. Theming — dark-only at launch, light-ready (2–1)
Dark only for v1 (`color-scheme: dark`), with all colors as semantic Tailwind v4 `@theme` tokens; canvases read colors from tokens at draw time. `forced-colors: active` support ships in v1. Light theme is a later token swap + audit, not a retrofit.
**Dissent (Fable):** ship light in v1 — cheaper now than retrofit. Recorded; the token discipline is the compromise.

### D7. Testing — Vitest for engine units (consensus)
Vitest covers pure DSP/state: LUFS, peaks, history, WAV writer, A/B mixer state machine, buildChain live/offline parity, encoder smoke. Playwright e2e is deferred to Phase 4 hardening unless a round needs it sooner.

### D8. Deployment — GitHub Actions → Pages (consensus)
`.github/workflows/ci.yml` (PRs: install `--frozen-lockfile`, lint, typecheck, test, build) and `deploy.yml` (main: same gates, then `configure-pages` → `upload-pages-artifact` (dist) → `deploy-pages`; permissions `contents: read, pages: write, id-token: write`; concurrency group `pages`, `cancel-in-progress: false`). Actions pinned by major at write time, SHA-pinning + Dependabot as a hardening item. Runtime asset paths always via `import.meta.env.BASE_URL`; workers via `new URL(..., import.meta.url)`; OG/canonical absolute via site URL. A `vite:preloadError` handler reloads the page (stale tab across deploys). Pages cannot set COOP/COEP → nothing may depend on SharedArrayBuffer.

### Non-negotiable invariants (carried from the design council)
- ONE `buildChain(ctx, spec)` builds the graph for live playback and offline export.
- The A/B monitor mix is never the export source; export renders the edited program through the same spec.
- A/B toggle never touches transport: one clock, both branches always running, 12 ms complementary (sum = 1) linear crossfade, delay-compensated original branch.
- Limiter is the last peak-altering stage in the render path; ceiling −1 dBTP; export verified by decode-back.

## Open items
- Day-1 spike: confirm Base UI pinned-release exports (Slider, Toolbar, Progress, NumberField, Meter, Toast names).
- Confirm `upload-pages-artifact` / `deploy-pages` current majors when writing the workflow.
- Repo LICENSE is MIT; LGPL posture for the encoder chunk per D4.

## Owner amendment (2026-12-21, Luccas)

Owner decisions recorded after the freeze; they amend ADR-0001 without reopening the voted items.

### D9. Motion components — Lightswind UI is the default motion library
Animated and micro-interaction elements use **Lightswind UI** copy-in source components (shadcn-style ownership: the source lives in this repo and is ours to change). Constraints:
- **Free set only** — no Pro components and no paid API keys (standing owner rule: no spending on this work).
- Every motion component must honor `prefers-reduced-motion`.
- Heavy 3D/WebGL pieces are excluded from the core editor unless separately approved by the owner.
- Bundle impact of any motion component is checked at the build gates.
- Waveform, meters, and spectrum remain hand-built canvas; no motion library touches them.
(Facilitator had recommended Viberdy; the owner chose Lightswind. Recorded as an owner override.)

### D10. Documentation freshness — docs land in the same commit as the work
Internal documentation must never go stale. `HANDOFF.md` (the living handoff), `TODO.md`, `CHANGELOG.md`, and any other affected internal documents are updated **in the same commit** as the work they describe. No commit may leave internal documentation describing a state the repo is no longer in. The documents are the portable record of the project: any provider or agent continuing the work must be able to resume seamlessly from `HANDOFF.md`, `TODO.md`, `CHANGELOG.md`, and this ADR alone, at any point.
