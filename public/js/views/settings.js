// Settings: display currency, backup (export/import), sample data, reset.

import { el, icon } from './dom.js';
import { pageHeader } from './components.js';
import { currencyControl } from './currencyControl.js';
import { MAX_IMPORT_BYTES } from '../services/importExport.js';

export const title = 'Settings';

// The result of the last import attempt, shown until the next render that
// isn't caused by it (so the message survives the re-render after a change).
let importMessage = null;

function settingsItem(titleText, description, controls, id) {
  return el('div', { class: 'card settings-item', id },
    el('div', { class: 'settings-item__text' },
      el('h3', null, titleText),
      Array.isArray(description) ? description : el('p', null, description)
    ),
    el('div', { class: 'page-header__actions' }, controls)
  );
}

function importFeedback() {
  if (!importMessage) return null;
  const message = importMessage;
  importMessage = null;
  if (message.ok) {
    return el('div', { class: 'banner banner--success', role: 'status' }, el('p', { class: 'banner__text' }, message.text));
  }
  return el('div', { class: 'banner banner--error', role: 'alert', id: 'import-errors', tabindex: '-1' },
    el('div', { class: 'banner__text' },
      el('p', null, el('strong', null, 'Nothing was imported. '), message.text),
      message.errors && message.errors.length
        ? el('ul', { class: 'error-list' },
          message.errors.map(function toItem(text) { return el('li', null, text); }),
          message.errorCount > message.errors.length ? el('li', null, `\u2026and ${message.errorCount - message.errors.length} more.`) : null)
        : null
    )
  );
}

export function render(main, ctx) {
  const fileInput = el('input', {
    type: 'file', accept: 'application/json,.json', id: 'import-file', class: 'visually-hidden', tabindex: '-1', 'aria-hidden': 'true'
  });

  // async/await: reading a file is asynchronous (File.text() returns a Promise).
  fileInput.addEventListener('change', async function onFileChosen() {
    const file = fileInput.files[0];
    fileInput.value = ''; // choosing the same file again should fire "change" again
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      showImportResult({ ok: false, text: 'The file is larger than 5 MB, which is more than this browser can store.' });
      return;
    }
    const outcome = await ctx.importBackup(await file.text());
    if (outcome) showImportResult(outcome);
  });

  function showImportResult(outcome) {
    importMessage = outcome;
    main.replaceChildren();
    render(main, ctx);
    const target = document.getElementById(outcome.ok ? 'import-button' : 'import-errors');
    if (target) target.focus();
  }

  const used = new Blob([JSON.stringify(ctx.state.toJSON())]).size;
  const counts = `${ctx.state.transactionCount} transactions and ${ctx.state.budgets.length} budgets`;

  main.append(
    pageHeader({ title: 'Settings', subtitle: 'Currency, backups and your data.' }),
    el('section', { 'aria-labelledby': 'currency-title' },
      el('h2', { id: 'currency-title', class: 'section__header' }, 'Display currency'),
      currencyControl(ctx)
    ),
    el('section', { class: 'section', 'aria-labelledby': 'data-title' },
      el('h2', { id: 'data-title', class: 'section__header' }, 'Your data'),
      el('div', { class: 'settings-list' },
        importFeedback(),
        settingsItem('Export a backup',
          `Downloads all ${counts} as a JSON file. Keep it somewhere safe: your data lives only in this browser.`,
          el('button', { type: 'button', class: 'btn btn--primary', id: 'export-button', onClick: function exportData() { ctx.exportBackup(); } }, icon('download'), 'Export backup')),
        settingsItem('Import a backup',
          'Replaces everything with a Ledgerly backup file. The file is checked first; a file with any problem is rejected and nothing changes.',
          [
            el('button', { type: 'button', class: 'btn btn--secondary', id: 'import-button', onClick: function choose() { fileInput.click(); } }, icon('upload'), 'Import backup\u2026'),
            fileInput
          ]),
        settingsItem('Sample data',
          'Replaces your data with about three months of example entries and budgets.',
          el('button', { type: 'button', class: 'btn btn--secondary', id: 'sample-button', onClick: function sample() { ctx.loadSampleData(); } }, 'Load sample data')),
        settingsItem('Reset all data',
          'Deletes every transaction, budget and setting from this browser. This can\u2019t be undone, so export a backup first.',
          el('button', { type: 'button', class: 'btn btn--danger', id: 'reset-button', onClick: function reset() { ctx.resetAllData(); } }, icon('trash'), 'Reset all data'))
      )
    ),
    el('section', { class: 'section', 'aria-labelledby': 'about-title' },
      el('h2', { id: 'about-title', class: 'section__header' }, 'Storage and shortcuts'),
      el('div', { class: 'card stack' },
        el('p', null, `Stored in this browser: ${counts}, about ${Math.max(1, Math.round(used / 1024))} KB of the roughly 5 MB browsers allow.`),
        el('div', { class: 'table-wrap' },
          el('table', { class: 'data-table' },
            el('caption', { class: 'visually-hidden' }, 'Keyboard shortcuts'),
            el('thead', null, el('tr', null, el('th', { scope: 'col' }, 'Action'), el('th', { scope: 'col' }, 'Windows / Linux'), el('th', { scope: 'col' }, 'Mac'))),
            el('tbody', null,
              el('tr', null, el('th', { scope: 'row' }, 'Undo'), el('td', null, el('kbd', null, 'Ctrl + Z')), el('td', null, el('kbd', null, '\u2318 + Z'))),
              el('tr', null, el('th', { scope: 'row' }, 'Redo'), el('td', null, el('kbd', null, 'Ctrl + Shift + Z'), ' or ', el('kbd', null, 'Ctrl + Y')), el('td', null, el('kbd', null, '\u2318 + Shift + Z')))
            )
          )
        ),
        el('p', { class: 'muted text-sm' }, 'Shortcuts are ignored while you type in a field, so they never interfere with text editing.')
      )
    )
  );
}
