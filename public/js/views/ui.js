// Shared UI pieces: screen-reader announcements, toasts, banners and dialogs.

import { el, icon } from './dom.js';

// ---------- Announcements (screen readers) ----------

let announceTimer = null;

// Why clear first and set after a short pause: screen readers only announce a
// live region when its text *changes*, so the same message twice in a row
// ("Deleted: Food…") would otherwise be silent the second time.
export function announce(message) {
  const region = document.getElementById('announcer');
  if (!region) return;
  region.textContent = '';
  clearTimeout(announceTimer);
  announceTimer = setTimeout(function speak() {
    region.textContent = message;
  }, 60);
}

// ---------- Toasts ----------

const TOAST_MS = 8000;
let toastTimer = null;

// Shows one short message at the bottom with an optional action (e.g. Undo).
// Only one toast at a time: a new one replaces the old.
// The timer pauses while the pointer or keyboard focus is on the toast, so
// nobody loses the Undo button while reaching for it.
export function showToast(message, options = {}) {
  const region = document.getElementById('toast-region');
  if (!region) return;
  clearTimeout(toastTimer);
  region.replaceChildren();

  function dismiss() {
    clearTimeout(toastTimer);
    toast.remove();
  }

  function startTimer() {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(dismiss, TOAST_MS);
  }

  // `stop` is a function declaration below; declarations are hoisted, so it
  // can be referenced here before the line that defines it.
  const toast = el('div', { class: 'toast', onMouseenter: stop, onMouseleave: startTimer, onFocusin: stop, onFocusout: startTimer },
    el('span', { class: 'toast__text', text: message }),
    options.actionLabel
      ? el('button', {
        type: 'button',
        class: 'link-button',
        onClick: function runAction() {
          dismiss();
          options.onAction();
        }
      }, options.actionLabel)
      : null,
    el('button', { type: 'button', class: 'toast__close', 'aria-label': 'Dismiss message', onClick: dismiss }, icon('close'))
  );

  function stop() {
    clearTimeout(toastTimer);
  }

  // The toast itself has no live role: the separate live region announces
  // the message once (two live regions would read it twice).
  region.append(toast);
  announce(options.announcement || message);
  startTimer();
}

// ---------- Banners (persistent warnings at the top) ----------

// kind: 'error' | 'warning' | 'info' | 'success'. Banners with the same id replace each other.
export function showBanner(id, kind, message, actions = []) {
  const container = document.getElementById('banners');
  if (!container) return;
  removeBanner(id);
  const banner = el('div', { class: `banner banner--${kind}`, id: `banner-${id}`, role: kind === 'error' ? 'alert' : 'status' },
    el('p', { class: 'banner__text' }, message),
    actions.map(function toButton(action) {
      return el('button', { type: 'button', class: 'btn btn--secondary btn--small', onClick: action.onClick }, action.label);
    }),
    el('button', {
      type: 'button',
      class: 'btn btn--ghost btn--small',
      'aria-label': 'Dismiss',
      onClick: function dismiss() { removeBanner(id); }
    }, icon('close'))
  );
  container.append(banner);
}

export function removeBanner(id) {
  const existing = document.getElementById(`banner-${id}`);
  if (existing) existing.remove();
}

// ---------- Dialogs ----------

// Opens a modal <dialog>. Why <dialog>: the browser traps focus inside it,
// closes it with Esc, adds a backdrop and returns focus to the opener, all
// without custom code. `body` is an element or a function that receives a
// `close` function and returns an element.
export function openDialog({ title, body, labelledBy = 'dialog-title', onClose }) {
  const dialog = el('dialog', { class: 'dialog', 'aria-labelledby': labelledBy });

  function close(returnValue) {
    if (dialog.open) {
      dialog.close(returnValue);
    }
  }

  dialog.append(
    el('div', { class: 'dialog__header' },
      el('h2', { id: labelledBy, text: title }),
      el('button', { type: 'button', class: 'btn btn--ghost dialog__close', 'aria-label': 'Close', onClick: function closeClicked() { close('cancel'); } }, icon('close'))
    ),
    el('div', { class: 'dialog__body' }, typeof body === 'function' ? body(close) : body)
  );

  dialog.addEventListener('close', function cleanUp() {
    dialog.remove();
    if (onClose) onClose(dialog.returnValue);
  });

  // A click on the backdrop lands on the <dialog> element itself.
  dialog.addEventListener('click', function backdropClick(event) {
    if (event.target === dialog) close('cancel');
  });

  document.body.append(dialog);
  dialog.showModal();
  return { dialog, close };
}

// A "Are you sure?" dialog that resolves to true or false.
// Why not window.confirm: it can't be styled, blocks the whole page, and its
// buttons can't say what they do ("Replace all data" is clearer than "OK").
export function confirmDialog({ title, message, confirmLabel, danger = false }) {
  return new Promise(function waitForChoice(resolve) {
    let confirmed = false;
    openDialog({
      title,
      body: function buildBody(close) {
        const messages = Array.isArray(message) ? message : [message];
        return el('div', null,
          messages.map(function toParagraph(text) { return typeof text === 'string' ? el('p', null, text) : text; }),
          el('div', { class: 'form-actions' },
            el('button', { type: 'button', class: 'btn btn--ghost', autofocus: true, onClick: function cancel() { close('cancel'); } }, 'Cancel'),
            el('button', {
              type: 'button',
              class: danger ? 'btn btn--danger' : 'btn btn--primary',
              onClick: function confirm() {
                confirmed = true;
                close('confirm');
              }
            }, confirmLabel)
          )
        );
      },
      onClose: function done() {
        resolve(confirmed);
      }
    });
  });
}
