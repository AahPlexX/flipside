# Flipside — MP3 Editor

Flipside is a browser-based MP3 editor built around one idea: flip between the
edited and original versions without interrupting playback. Audio is processed
locally in the browser; there is no account, upload server, or payment flow.

> Phase 2 status: this repository currently contains the production scaffold
> and application shell. The full editor feature port follows the frozen
> architecture in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Setup

Requirements:

- Node.js 22 (the local scaffold was also verified with Node 24)
- pnpm 10.15.0, pinned by `packageManager` in `package.json`

Install dependencies:

```bash
pnpm install --frozen-lockfile
```

Start the development server:

```bash
pnpm dev
```

## Scripts

| Script | Purpose |
| --- | --- |
| `pnpm dev` | Start the Vite development server. |
| `pnpm build` | Type-check the project and build `dist/` for deployment. |
| `pnpm lint` | Run oxlint with warnings denied. |
| `pnpm typecheck` | Run the TypeScript project build in check mode. |
| `pnpm test` | Run the Vitest suite. |
| `pnpm preview` | Preview the production build locally. |

## Deployment

GitHub Actions deploys the Vite `dist/` output to GitHub Pages:

- Live site: https://aahplexx.github.io/flipside/
- Vite base path: `/flipside/`
- Deploy workflow: `.github/workflows/deploy.yml`
- CI workflow: `.github/workflows/ci.yml`

Runtime asset paths must use `import.meta.env.BASE_URL`; workers must be
referenced with `new URL(..., import.meta.url)` so they keep working under the
GitHub Pages subpath.

## Council note

Flipside began as a single-file editor designed by a three-provider AI
engineering council. Muse facilitates the repository conversion and is the
only agent that writes to the repo; architecture decisions and dissent are
recorded in `docs/ARCHITECTURE.md`.
