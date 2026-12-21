/*
 * The 'maui/sign-in element: an admin's name and password, one above the
 * other, with the button under them. Used from Eta as maui:sign-in
 * (src/maui/ui.eta). Both are sent once, when Enter or the button is pressed,
 * to 'on-enter as {name, password}; the password is then cleared. Neither is
 * ever a prop, so the password is never sent back to the page.
 */
let seq = 0;

function field(labelText, type, autocomplete) {
  const id = `maui-sign-in-${++seq}`;
  const wrap = document.createElement('div');
  wrap.className = 'field text-input';
  const label = document.createElement('label');
  label.className = 'field-label';
  label.htmlFor = id;
  label.textContent = labelText;
  const box = document.createElement('input');
  box.id = id;
  box.type = type;
  box.autocomplete = autocomplete;
  box.style.width = '100%';
  box.style.boxSizing = 'border-box';
  wrap.append(label, box);
  return { wrap, box };
}

export default function mount(el, first, emit) {
  let p = first;
  const root = document.createElement('form');
  root.style.display = 'flex';
  root.style.flexDirection = 'column';
  root.style.gap = '12px';
  const name = field('Name', 'text', 'username');
  const password = field('Password', 'password', 'current-password');
  const button = document.createElement('button');
  button.type = 'submit';
  button.className = 'button primary';
  button.style.alignSelf = 'stretch';
  root.append(name.wrap, password.wrap, button);
  el.append(root);

  const draw = () => {
    button.textContent = p.busy ? 'Checking...' : (p.button ?? 'Sign in');
    for (const b of [name.box, password.box, button]) b.disabled = !!p.busy;
  };
  root.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (p.busy) return;
    if (name.box.value.trim() === '') { name.box.focus(); return; }
    if (password.box.value === '') { password.box.focus(); return; }
    const value = { name: name.box.value.trim(), password: password.box.value };
    password.box.value = '';
    emit(p['on-enter'], value);
  });

  draw();
  setTimeout(() => name.box.focus(), 0);
  return {
    update(next) {
      p = next;
      draw();
    },
    destroy() {},
  };
}
