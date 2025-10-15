// Utilidades UI simples: toast, format, escape
export const toastEl = (() => {
  const t = document.createElement('div');
  t.className = 'toast';
  document.body.appendChild(t);
  return t;
})();

export function toast(msg, ms = 2200) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  setTimeout(() => toastEl.classList.remove('show'), ms);
}

export function escapeHTML(s='') {
  return s.replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
}

export function fmtDate(iso){
  try { return new Date(iso).toLocaleString(); } catch { return iso; }
}

//CALENDARIO
import { CI } from './api.js';

export function startOfMonth(d){ return new Date(d.getFullYear(), d.getMonth(), 1); }
export function endOfMonth(d){ return new Date(d.getFullYear(), d.getMonth()+1, 0, 23,59,59,999); }
export function toISODate(d){ return d.toISOString().slice(0,10); }

export function renderMonthGrid(container, year, month, events) {
  container.innerHTML = '';
  const first = new Date(year, month, 1);
  const last = new Date(year, month+1, 0);
  const start = new Date(first); start.setDate(first.getDate() - ((first.getDay()+6)%7)); // lunes
  const end = new Date(last); end.setDate(last.getDate() + (6 - ((last.getDay()+6)%7)));

  const days = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate()+1)) days.push(new Date(d));

  const grid = document.createElement('div'); grid.className = 'cal-grid';

  const dayNames = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  for (const dayName of dayNames) {
    const headerCell = document.createElement('div');
    headerCell.className = 'cal-header-cell';
    headerCell.textContent = dayName;
    grid.appendChild(headerCell);
  }

  for (const day of days) {
    const cell = document.createElement('div'); cell.className = 'cal-cell';
    const isOther = day.getMonth() !== month;
    if (isOther) cell.style.opacity = .45;
    const dISO = day.toISOString().slice(0,10);
    cell.innerHTML = `<div class="d">${day.getDate()}</div>`;
    cell.dataset.date = dISO;

    // click en día vacío → crear
    cell.addEventListener('click', (ev)=>{
      // Evita que el click en un evento burbujee como click de día
      if (ev.target.closest('.event-pill')) return;
      container.dispatchEvent(new CustomEvent('day:click', { detail: { date: dISO } }));
    });

    // eventos del día
    const todays = events.filter(e => e.occ_start.slice(0,10) === dISO);
    for (const ev of todays) {
      const pill = document.createElement('div');
      pill.className = 'event-pill';
      pill.innerHTML = `<span class="badge-type ${ev.tipo}">${ev.tipo}</span> ${escapeHTML(ev.titulo)}`;
      pill.title = `${ev.titulo}\n${fmtDate(ev.occ_start)}${ev.occ_end ? ' - ' + fmtDate(ev.occ_end) : ''}\n${ev.location || ''}`;
      pill.dataset.eventId = ev.id;
      pill.addEventListener('click', (e) => {
        e.stopPropagation();
        container.dispatchEvent(new CustomEvent('event:click', { detail: ev }));
      });
      cell.appendChild(pill);
    }
    grid.appendChild(cell);
  }
  container.appendChild(grid);
}


export async function loadAndRender(container, scope, cursorDate, filters = {}) {
  const from = startOfMonth(cursorDate);
  const to = endOfMonth(cursorDate);
  const { data } = await CI.listEventos({
    from: from.toISOString(),
    to: to.toISOString(),
    scope,
    ...filters
  });
  renderMonthGrid(container, cursorDate.getFullYear(), cursorDate.getMonth(), data || []);
  return data || [];
}