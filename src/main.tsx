import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { engineStore } from './engine/engine';
import './index.css';

/* ADR D8: a tab left open across a deploy can request chunk hashes that no
 * longer exist. Reload to pick up the new build — but never while a file is
 * loaded (the session lives only in memory), and never in a loop. */
const PRELOAD_RELOAD_KEY = 'flipside:preload-reload-at';
const PRELOAD_RELOAD_COOLDOWN_MS = 10_000;

window.addEventListener('vite:preloadError', (event) => {
  if (engineStore.getSnapshot('file') !== null) {
    return;
  }

  let lastReloadAt = 0;
  try {
    lastReloadAt = Number(sessionStorage.getItem(PRELOAD_RELOAD_KEY)) || 0;
  } catch {
    lastReloadAt = 0;
  }
  if (Date.now() - lastReloadAt < PRELOAD_RELOAD_COOLDOWN_MS) {
    return;
  }

  event.preventDefault();
  try {
    sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(Date.now()));
  } catch {
    return;
  }
  window.location.reload();
});

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Missing #root element in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
