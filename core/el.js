// post-3.172-BK BK24: the one shared element builder for browser modules (it replaced dozens of identical local copies).
// Text always goes in as textContent, never as HTML; the class goes in as className. Nothing else is set, so listeners
// stay with the caller (and its feature scope).
//
// Two spellings, because the copies came in two kinds and each caller keeps what it had:
//   el(tag, text, cls)       sets the text only when it is truthy: '' , 0, false, null and undefined leave the element empty.
//   elValue(tag, text, cls)  sets any text except null and undefined: 0 shows as "0", false as "false".
//   elClass(tag, cls, text)  elValue with the class first (the character sheets' and kits' order).

/** @param {string} tag @param {*} [text] @param {string} [cls] @returns {HTMLElement} */
export function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}

/** @param {string} tag @param {*} [text] @param {string} [cls] @returns {HTMLElement} */
export function elValue(tag, text, cls) {
  const n = document.createElement(tag);
  if (text != null) n.textContent = String(text);
  if (cls) n.className = cls;
  return n;
}

/** @param {string} tag @param {string} [cls] @param {*} [text] @returns {HTMLElement} */
export function elClass(tag, cls, text) {
  return elValue(tag, text, cls);
}
