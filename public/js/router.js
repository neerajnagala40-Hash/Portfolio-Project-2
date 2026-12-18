// Hash router: #/dashboard, #/transactions, #/budgets, #/reports, #/settings.
//
// Why hash routes: everything after "#" stays in the browser and is never
// sent to the server. A static host like Render therefore always serves the
// same index.html, and refreshing #/reports can never return a 404.
// (History-API routes like /reports would need the server to redirect every
// path to index.html.) The hashchange event fires on link clicks and on the
// Back/Forward buttons, so one listener handles all navigation.

export const DEFAULT_ROUTE = 'dashboard';

// Pure function (tested): turns a hash into a route name.
//   ''  / '#' / '#/'      → null (go to the default route)
//   '#/reports'           → 'reports'
//   '#/reports/'          → 'reports'
//   '#/REPORTS'           → 'reports'
//   anything else         → the text after '#/' (the app shows "Not found")
export function parseRoute(hash) {
  const value = String(hash || '').replace(/^#\/?/, '').replace(/\/+$/, '').toLowerCase();
  return value === '' ? null : value;
}

// Calls onRoute(name) now and on every hash change. Returns a function that
// re-runs the current route (used after data changes).
export function startRouter(onRoute) {
  function handleHashChange() {
    const name = parseRoute(window.location.hash);
    if (name === null) {
      // replace() swaps the URL without adding a Back-button entry.
      window.location.replace(`#/${DEFAULT_ROUTE}`);
      return;
    }
    onRoute(name);
  }

  window.addEventListener('hashchange', handleHashChange);
  handleHashChange();
}
