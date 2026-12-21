/*
 * The 'maui/go element: a button that leaves Maui for another address, such
 * as the sign-in page in front of it. Used from Eta as maui:go
 * (src/maui/ui.eta). Only http(s) addresses and paths on this site are
 * followed, never javascript: or the like.
 */
const allowed = (href) => typeof href === 'string' && /^(https?:\/\/|\/(?!\/))/.test(href);

export default function mount(el, first) {
  let p = first;
  const a = document.createElement('a');
  a.className = 'button primary';
  a.style.display = 'inline-block';
  a.style.textDecoration = 'none';
  a.style.textAlign = 'center';
  el.append(a);
  const draw = () => {
    a.textContent = p.label ?? 'Go';
    if (allowed(p.href)) a.href = p.href; else a.removeAttribute('href');
  };
  draw();
  return {
    update(next) {
      p = next;
      draw();
    },
    destroy() {},
  };
}
