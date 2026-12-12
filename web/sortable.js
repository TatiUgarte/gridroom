// Lista ordenable: arrastrar con mouse o dedo (desde la manija) y botones subir/bajar accesibles.
// También se puede mover con el teclado: foco en la manija + flechas arriba/abajo.

/**
 * @param {HTMLOListElement} el
 * @param {string[]} items
 * @param {(k:string) => string} render HTML de cada fila
 * @param {{locked?:boolean, onChange?:(items:string[])=>void}} [opt]
 */
export function sortable(el, items, render, opt = {}) {
  let list = [...items];
  const draw = (/** @type {number} */ focus = -1, /** @type {string} */ which = '') => {
    el.classList.toggle('locked', Boolean(opt.locked));
    el.innerHTML = list.map((k, i) => opt.locked
      ? `<li><span class="pos">${i + 1}</span><span>${render(k)}</span></li>`
      : `<li data-i="${i}"><button class="grip" type="button" aria-label="Mover posición ${i + 1} (flechas para mover)" data-i="${i}"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="5" cy="4" r="1.4"/><circle cx="11" cy="4" r="1.4"/><circle cx="5" cy="8" r="1.4"/><circle cx="11" cy="8" r="1.4"/><circle cx="5" cy="12" r="1.4"/><circle cx="11" cy="12" r="1.4"/></svg></button><span class="pos">${i + 1}</span><span>${render(k)}</span><button class="mv" type="button" data-d="-1" data-i="${i}" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>↑</button><button class="mv" type="button" data-d="1" data-i="${i}" aria-label="Bajar" ${i === list.length - 1 ? 'disabled' : ''}>↓</button></li>`).join('');
    if (focus >= 0) /** @type {HTMLElement|null} */ (el.querySelector(`li[data-i="${focus}"] ${which}`))?.focus();
  };
  const move = (/** @type {number} */ i, /** @type {number} */ j) => {
    if (j < 0 || j >= list.length || i === j) return;
    const [x] = list.splice(i, 1);
    list.splice(j, 0, x);
    opt.onChange?.(list);
  };
  draw();
  if (opt.locked) return { get: () => list };

  el.addEventListener('click', (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest('.mv');
    if (!(b instanceof HTMLButtonElement)) return;
    const i = Number(b.dataset.i), d = Number(b.dataset.d);
    move(i, i + d);
    const j = Math.max(0, Math.min(list.length - 1, i + d));
    draw(j, j === 0 || j === list.length - 1 ? '.grip' : `.mv[data-d="${d}"]`);
  });
  el.addEventListener('keydown', (e) => {
    const g = /** @type {HTMLElement} */ (e.target).closest('.grip');
    if (!(g instanceof HTMLElement) || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const i = Number(g.dataset.i), j = i + (e.key === 'ArrowUp' ? -1 : 1);
    move(i, j);
    draw(Math.max(0, Math.min(list.length - 1, j)), '.grip');
  });

  // Arrastre con Pointer Events (mouse y touch) desde la manija.
  el.addEventListener('pointerdown', (e) => {
    const g = /** @type {HTMLElement} */ (e.target).closest('.grip');
    if (!(g instanceof HTMLElement)) return;
    const li = /** @type {HTMLLIElement} */ (g.closest('li'));
    const from = Number(li.dataset.i);
    const rows = [...el.children].map((r) => r.getBoundingClientRect());
    const h = rows[0].height;
    const y0 = e.clientY;
    let to = from;
    li.classList.add('drag');
    g.setPointerCapture(e.pointerId);
    const onMove = (/** @type {PointerEvent} */ ev) => {
      const dy = ev.clientY - y0;
      li.style.transform = `translateY(${dy}px)`;
      to = Math.max(0, Math.min(list.length - 1, from + Math.round(dy / h)));
      [...el.children].forEach((r, k) => {
        if (k === from) return;
        const shift = from < to && k > from && k <= to ? -h : from > to && k < from && k >= to ? h : 0;
        /** @type {HTMLElement} */ (r).style.transform = shift ? `translateY(${shift}px)` : '';
        /** @type {HTMLElement} */ (r).style.transition = 'transform .12s';
      });
    };
    const onUp = () => {
      g.removeEventListener('pointermove', onMove);
      g.removeEventListener('pointerup', onUp);
      g.removeEventListener('pointercancel', onUp);
      move(from, to);
      draw(to, '.grip');
    };
    g.addEventListener('pointermove', onMove);
    g.addEventListener('pointerup', onUp);
    g.addEventListener('pointercancel', onUp);
  });

  return { get: () => list, set: (/** @type {string[]} */ l) => { list = [...l]; draw(); } };
}
