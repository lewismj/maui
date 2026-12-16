/*
 * The 'maui/dial element: a knob to turn with the mouse, beside a box holding
 * the same number to type into. It comes from eta-workbench. Used from Eta as
 * maui:dial (src/maui/ui.eta), which documents the props and checks the value
 * again.
 *
 * Turning the knob, the wheel (while it has the focus) and the arrow keys
 * move by `step`. The value is sent when the knob is let go, not on the
 * way. A typed number must be in range, whole when `whole` is set, and a
 * multiple of `step` when `strict` is set; otherwise the box says what is
 * allowed and nothing is sent.
 */
import { allowed, clean, problem, show, toPos, toValue } from './scale.js';

const SWEEP = 270; // degrees from the lowest to the highest value
const TICKS = 11;
const KEY_PAUSE_MS = 350;

function css() {
  const href = new URL('./dial.css', import.meta.url).href;
  if (document.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.append(link);
}

const svg = (name, attrs) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};

const angleOf = (pos) => -SWEEP / 2 + SWEEP * pos;

let seq = 0;

export default function mount(el, first, emit) {
  css();
  let p = first;
  let value = p.value;
  let turning = null;
  let timer = 0;
  const id = `maui-dial-${++seq}`;

  const root = document.createElement('div');
  root.className = 'maui-dial';
  const face = svg('svg', { viewBox: '0 0 72 72', class: 'maui-dial-face' });
  const ticks = [];
  for (let i = 0; i < TICKS; i++) {
    const t = svg('line', { x1: 36, y1: 2, x2: 36, y2: 6.5, class: 'maui-dial-tick', transform: `rotate(${angleOf(i / (TICKS - 1))} 36 36)` });
    ticks.push(t);
    face.append(t);
  }
  const knob = svg('g', { class: 'maui-dial-knob', tabindex: 0, role: 'slider' });
  const pointer = svg('line', { x1: 36, y1: 13.5, x2: 36, y2: 23, class: 'maui-dial-pointer' });
  knob.append(svg('circle', { cx: 36, cy: 36, r: 26, class: 'maui-dial-cap' }), pointer);
  face.append(knob);

  const side = document.createElement('div');
  side.className = 'maui-dial-side';
  const label = document.createElement('label');
  label.className = 'field-label';
  label.htmlFor = id;
  const box = document.createElement('input');
  box.id = id;
  box.type = 'text';
  box.inputMode = 'decimal';
  box.autocomplete = 'off';
  box.className = 'maui-dial-box';
  const note = document.createElement('div');
  note.className = 'maui-dial-note';
  note.id = `${id}-note`;
  box.setAttribute('aria-describedby', note.id);
  side.append(label, box, note);
  root.append(face, side);
  el.append(root);

  const complain = (text) => {
    box.classList.toggle('bad', text !== '');
    box.setAttribute('aria-invalid', String(text !== ''));
    note.classList.toggle('bad', text !== '');
    note.textContent = text || p.hint || '';
  };

  const draw = () => {
    const pos = toPos(value, p);
    pointer.setAttribute('transform', `rotate(${angleOf(pos)} 36 36)`);
    ticks.forEach((t, i) => t.classList.toggle('on', i / (TICKS - 1) <= pos + 1e-9));
    label.textContent = p.label;
    knob.setAttribute('aria-label', p.label);
    knob.setAttribute('aria-valuemin', String(p.min));
    knob.setAttribute('aria-valuemax', String(p.max));
    knob.setAttribute('aria-valuenow', String(value));
    box.title = allowed(p);
    // Never replace what someone is typing.
    if (document.activeElement !== box) {
      box.value = show(value);
      complain('');
    }
  };

  const commit = () => {
    clearTimeout(timer);
    timer = 0;
    if (value !== p.value) emit(p['on-change'], { value });
  };
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(commit, KEY_PAUSE_MS);
  };
  const move = (v) => {
    value = clean(v, p);
    draw();
  };

  // Turning: the knob follows the pointer's angle about its centre, from
  // wherever it was taken hold of, so taking hold never makes it jump.
  const pointerAngle = (ev) => {
    const r = face.getBoundingClientRect();
    return (Math.atan2(ev.clientX - (r.left + r.width / 2), r.top + r.height / 2 - ev.clientY) * 180) / Math.PI;
  };
  knob.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    knob.focus();
    knob.setPointerCapture(ev.pointerId);
    turning = { last: pointerAngle(ev), pos: toPos(value, p) };
    root.classList.add('turning');
  });
  knob.addEventListener('pointermove', (ev) => {
    if (!turning) return;
    const a = pointerAngle(ev);
    let d = a - turning.last;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    turning.last = a;
    turning.pos += d / SWEEP;
    move(toValue(Math.min(1, Math.max(0, turning.pos)), p));
  });
  const release = () => {
    if (!turning) return;
    turning = null;
    root.classList.remove('turning');
    commit();
  };
  knob.addEventListener('pointerup', release);
  knob.addEventListener('pointercancel', release);

  knob.addEventListener('keydown', (ev) => {
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[ev.key];
    if (by !== undefined) move(value + by * p.step);
    else if (ev.key === 'Home') move(p.min);
    else if (ev.key === 'End') move(p.max);
    else return;
    ev.preventDefault();
    later();
  });
  // The wheel turns it only once it has been clicked, so scrolling the
  // page over a dial never changes a number.
  knob.addEventListener(
    'wheel',
    (ev) => {
      if (document.activeElement !== knob) return;
      ev.preventDefault();
      move(value + (ev.deltaY < 0 ? p.step : -p.step));
      later();
    },
    { passive: false },
  );

  const typed = () => {
    const text = box.value.trim();
    const wrong = problem(text, p);
    complain(wrong);
    if (wrong) return false;
    value = Number(text);
    commit();
    return true;
  };
  box.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      if (typed()) box.blur();
    } else if (ev.key === 'Escape') {
      box.value = show(value);
      complain('');
      box.blur();
    }
  });
  box.addEventListener('focus', () => box.select());
  box.addEventListener('blur', () => {
    if (typed()) draw();
  });

  draw();
  return {
    update(next) {
      const moved = next.value !== p.value;
      p = next;
      // A value on its way to Eta is newer than the one just received.
      if (!turning && !timer && (moved || box.getAttribute('aria-invalid') !== 'true')) value = p.value;
      draw();
    },
    destroy() {
      clearTimeout(timer);
    },
  };
}
