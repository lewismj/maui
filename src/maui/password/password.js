/*
 * The 'maui/password element: a field whose text is not shown, with a button
 * to send it. Used from Eta as maui:password (src/maui/ui.eta). The text is
 * sent once, when Enter or the button is pressed, then cleared: it is never
 * a prop, so it is never sent back to the page or kept in its state.
 */
let seq = 0;

export default function mount(el, first, emit) {
  let p = first;
  const id = `maui-password-${++seq}`;
  const root = document.createElement('form');
  root.style.display = 'flex';
  root.style.gap = '8px';
  root.style.alignItems = 'end';
  const side = document.createElement('div');
  side.style.display = 'flex';
  side.style.flexDirection = 'column';
  side.style.flex = '1';
  const label = document.createElement('label');
  label.className = 'field-label';
  label.htmlFor = id;
  const box = document.createElement('input');
  box.id = id;
  box.type = 'password';
  box.autocomplete = 'current-password';
  box.className = 'maui-password-box';
  side.append(label, box);
  const button = document.createElement('button');
  button.type = 'submit';
  button.className = 'button';
  root.append(side, button);
  el.append(root);

  const draw = () => {
    label.textContent = p.label ?? '';
    button.textContent = p.button ?? 'Sign in';
    button.disabled = !!p.busy;
    box.disabled = !!p.busy;
  };
  root.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (box.value === '' || p.busy) return;
    const value = box.value;
    box.value = '';
    emit(p['on-enter'], { value });
  });

  draw();
  setTimeout(() => box.focus(), 0);
  return {
    update(next) {
      p = next;
      draw();
    },
    destroy() {},
  };
}
