# Changelog

All notable changes to Flipside are recorded here, in the same commit as the
change itself (ADR D10). Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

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
