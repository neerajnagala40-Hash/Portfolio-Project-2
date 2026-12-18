// A tiny helper for building DOM elements in code.
//
// Why not innerHTML with template strings: anything the user typed (a note,
// an imported file) could contain HTML and would run as markup (XSS). Here,
// text always goes in through text nodes / textContent, which the browser
// never parses as HTML. Why not a framework: this project shows the DOM API
// itself; this helper is ~60 lines.
//
//   el('button', { class: 'btn', type: 'button', onClick: save }, 'Save')

const PROPERTY_KEYS = new Set(['value', 'checked', 'selected', 'indeterminate']);

export function el(tag, props, ...children) {
  const element = document.createElement(tag);
  const deferred = [];

  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) {
      continue;
    }
    if (key === 'class') {
      element.className = value;
    } else if (key === 'text') {
      element.textContent = value;
    } else if (key === 'dataset') {
      Object.assign(element.dataset, value);
    } else if (key === 'style') {
      Object.assign(element.style, value);
    } else if (key.startsWith('on') && typeof value === 'function') {
      element.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (PROPERTY_KEYS.has(key)) {
      // A <select>'s value can only be set after its options exist.
      deferred.push([key, value]);
    } else {
      element.setAttribute(key, value === true ? '' : String(value));
    }
  }

  append(element, children);

  for (const [key, value] of deferred) {
    element[key] = value;
  }
  return element;
}

// Appends strings (as safe text nodes), elements and nested arrays; skips null/false.
export function append(parent, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) {
      continue;
    }
    parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return parent;
}

// Small inline SVG icons (stroke style, inherit the text colour).
const ICON_PATHS = {
  plus: ['M12 5v14', 'M5 12h14'],
  edit: ['M4 20h4L19 9l-4-4L4 16v4z', 'M14 6l4 4'],
  trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  repeat: ['M17 2l4 4-4 4', 'M3 11V9a3 3 0 0 1 3-3h15', 'M7 22l-4-4 4-4', 'M21 13v2a3 3 0 0 1-3 3H3'],
  chevronLeft: ['M15 18l-6-6 6-6'],
  chevronRight: ['M9 18l6-6-6-6'],
  download: ['M12 4v11', 'M7 10l5 5 5-5', 'M5 20h14'],
  upload: ['M12 20V9', 'M7 14l5-5 5 5', 'M5 4h14'],
  copy: ['M9 9h11v11H9z', 'M5 15H4V4h11v1']
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const d of ICON_PATHS[name] || []) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}
