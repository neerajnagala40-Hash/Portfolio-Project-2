// Temporary view for screens that later phases build.

import { el } from './dom.js';
import { pageHeader } from './components.js';

export function makePlaceholder(title, phase) {
  return {
    title,
    render: function render(main) {
      main.append(
        pageHeader({ title }),
        el('div', { class: 'card empty-state' }, el('p', null, `This screen is built in Phase ${phase}.`))
      );
    }
  };
}
