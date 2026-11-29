// Minimal stubs so review pages can import the feature modules without the app shell.
export function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
export function elValue(tag, text, cls) {
  const n = document.createElement(tag);
  if (text != null) n.textContent = String(text);
  if (cls) n.className = cls;
  return n;
}
export function elClass(tag, cls, text) { return elValue(tag, text, cls); }
export const t = (id, params) => String(id).replace(/\{(\w+)\}/g, (_, k) => (params && k in params ? String(params[k]) : k));
export const text = (value) => (value && typeof value === 'object' && 'text' in value ? String(value.text) : String(value ?? ''));
export const on = () => {};
export default { t, text, on, el };
