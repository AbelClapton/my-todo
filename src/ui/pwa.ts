/**
 * The service worker, registered only in the shipped build.
 *
 * `public/sw.js` is the worker itself. It is skipped in development on purpose:
 * caching Vite's dev modules would fight HMR, and the install prompt is a
 * property of the deployed app, which is HTTPS.
 *
 * A browser without service workers, or a registration that fails, still gets
 * the app — the worker is an offline/install improvement, not a dependency of
 * a single write. Registration is therefore fire-and-forget.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    return;
  }
  void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
    // Offline support is the only thing lost. Nothing in the app waits on it.
  });
}
