// Shown for any hash that isn't a known route, e.g. #/budget (missing "s").

import { el } from './dom.js';
import { pageHeader } from './components.js';

export const title = 'Page not found';

export function render(main, ctx, routeName) {
  main.append(
    pageHeader({ title: 'Page not found' }),
    el('div', { class: 'card empty-state' },
      el('p', null, `There\u2019s no page called \u201c${routeName}\u201d.`),
      el('a', { href: '#/dashboard', class: 'btn btn--primary' }, 'Go to the dashboard')
    )
  );
}
