/* Utilidades comunes RC: fetch wrapper, SSE, toasts, formateo, mini-gráficos
   - Sin dependencias externas
   - Diseñado para uso tanto en residente como en admin
*/

// --- Fetch helper con manejo de errores básicos ---
export async function apiGet(url) {
  const r = await fetch(url, { credentials: 'include' });
  if (!r.ok) throw new Error(`GET ${url} -> ${r.status}`);
  return r.json();
}
export async function apiPost(url, body = {}) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body)
  });
  if (!r.ok) throw new Error(`POST ${url} -> ${r.status}`);
  return r.json();
}
export async function apiPut(url, body = {}) {
  const r = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body)
  });
  if (!r.ok) throw new Error(`PUT ${url} -> ${r.status}`);
  return r.json();
}

// --- Toasts ---
export function toast(msg, type = 'info') {
  const wrap = document.getElementById('rc-toasts');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = `toast ${type === 'critica' ? 'toast--critica' : type === 'advertencia' ? 'toast--advertencia' : ''}`;
  el.innerHTML = `<div style="font-weight:700;margin-bottom:.25rem">${type === 'critica' ? 'Crítica' : type === 'advertencia' ? 'Advertencia' : 'Notificación'}</div><div>${msg}</div>`;
  wrap.appendChild(el);
  setTimeout(()=>{ el.style.opacity='0'; el.style.transform='translateY(8px)'; }, 3800);
  setTimeout(()=>{ el.remove(); }, 4500);
}

// --- Formateadores ---
export const fmt = {
  num(v){ return Number(v).toLocaleString('es-BO', { maximumFractionDigits: 2 }); },
  pct(v){ return `${(Number(v)*100).toFixed(1)}%`; },
  ago(sec){
    if (sec<60) return `hace ${sec}s`;
    const m = Math.floor(sec/60);
    return `hace ${m}m`;
  }
};

// --- Sparkline (SVG simple) ---
export function renderSparkline(container, points = [], color = '#60a5fa') {
  container.innerHTML = '';
  const w = container.clientWidth || container.parentElement.clientWidth || 240;
  const h = 40;
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('width', w); svg.setAttribute('height', h);
  if (!points.length){ container.appendChild(svg); return; }

  const xs = points.map((_,i)=> i/(points.length-1));
  const min = Math.min(...points), max = Math.max(...points);
  const ys = points.map(v => 1 - (v-min)/Math.max(1e-6,(max-min)));
  const path = xs.map((x,i)=> `${i===0?'M':'L'} ${x*w} ${ys[i]*h}`).join(' ');

  const p = document.createElementNS(svg.namespaceURI,'path');
  p.setAttribute('d', path);
  p.setAttribute('fill', 'none');
  p.setAttribute('stroke', color);
  p.setAttribute('stroke-width', '2');
  svg.appendChild(p);
  container.appendChild(svg);
}

// --- LineChart (Canvas 2D, multi-serie, leyenda interactiva y tooltip) ---
export class LineChart {
  constructor(canvas, { onHover } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.series = []; // [{name,color,visible,data:[{x:Date,y:number,unit}]}]
    this.onHover = onHover;
    this.margin = { t: 20, r: 16, b: 28, l: 42 };
    this._bind();
  }
  _bind(){
    this.canvas.addEventListener('mousemove', (e)=> this._hover(e));
    window.addEventListener('resize', ()=> this.draw());
  }
  setSeries(series){
    this.series = series.map(s=> ({ ...s, visible: s.visible ?? true }));
    this.draw();
  }
  toggle(name, on){
    const s = this.series.find(x=> x.name===name);
    if (s){ s.visible = on; this.draw(); }
  }
  _bounds(){
    const all = this.series.filter(s=> s.visible).flatMap(s=> s.data);
    if (!all.length) return null;
    const minX = Math.min(...all.map(d=> +new Date(d.x)));
    const maxX = Math.max(...all.map(d=> +new Date(d.x)));
    const minY = Math.min(...all.map(d=> d.y));
    const maxY = Math.max(...all.map(d=> d.y));
    return { minX, maxX, minY, maxY: maxY===minY? minY+1 : maxY };
  }
  _scale(v, a, b, A, B){ return A + (v-a)*(B-A)/(b-a); }
  draw(){
    const { canvas, ctx } = this;
    const dpr = Math.max(1, window.devicePixelRatio||1);
    const cssW = canvas.clientWidth || canvas.parentElement.clientWidth; const cssH = canvas.height;
    canvas.width = cssW * dpr; canvas.height = cssH * dpr; ctx.scale(dpr,dpr);
    ctx.clearRect(0,0,cssW,cssH);
    const bounds = this._bounds();
    if (!bounds) return;
    const { t,r,b,l } = this.margin;
    const w = cssW - l - r, h = cssH - t - b;
    // Ejes
    ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(l, t); ctx.lineTo(l, t+h); ctx.lineTo(l+w, t+h); ctx.stroke();

    // Ticks Y
    const steps = 4;
    ctx.fillStyle = '#98a2b3'; ctx.font = '12px system-ui';
    for (let i=0;i<=steps;i++){
      const y = t + h - (i/steps)*h;
      ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.beginPath(); ctx.moveTo(l, y); ctx.lineTo(l+w, y); ctx.stroke();
      const val = bounds.minY + (i/steps)*(bounds.maxY-bounds.minY);
      ctx.fillText(val.toFixed(1), 6, y+4);
    }

    // Series
    for (const s of this.series){
      if (!s.visible) continue;
      ctx.strokeStyle = s.color; ctx.lineWidth = 2;
      ctx.beginPath();
      s.data.forEach((d,i)=>{
        const x = this._scale(+new Date(d.x), bounds.minX, bounds.maxX, l, l+w);
        const y = this._scale(d.y, bounds.minY, bounds.maxY, t+h, t);
        if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
      });
      ctx.stroke();
    }
    this._lastBounds = { bounds, l,t,w,h, cssW, cssH };
  }
  _hover(evt){
    if (!this._lastBounds || this.series.length===0) { this.onHover?.(null); return; }

    const canvasRect = this.canvas.getBoundingClientRect();
    const panel = this.canvas.closest('.rc-panel') || this.canvas.parentElement;
    const panelRect = panel.getBoundingClientRect();

    // Posición del cursor relativa al CANVAS
    const cx = evt.clientX - canvasRect.left;
    const cy = evt.clientY - canvasRect.top;

    const { bounds, l, t, w, h } = this._lastBounds;
    // Fuera del área de gráfico => ocultar tooltip
    if (cx<l || cx>l+w || cy<t || cy>t+h){ this.onHover?.(null); return; }

    // Timestamp objetivo según X
    const tsAll = this.series.filter(s=> s.visible).flatMap(s=> s.data.map(d=> +new Date(d.x)));
    if (!tsAll.length){ this.onHover?.(null); return; }
    const targetTs = bounds.minX + ((cx - l)/(w))*(bounds.maxX - bounds.minX);

    let closest = tsAll[0]; let dist = Math.abs(tsAll[0]-targetTs);
    for (const v of tsAll){ const dd = Math.abs(v-targetTs); if (dd<dist){ dist=dd; closest=v; } }

    const rows = [];
    for (const s of this.series){
      if (!s.visible) continue;
      let nearest = null, nd = Infinity;
      for (const d of s.data){
        const vx = +new Date(d.x); const ddd = Math.abs(vx - closest);
        if (ddd<nd){ nd = ddd; nearest = d; }
      }
      if (nearest) rows.push({ name: s.name, color: s.color, x: nearest.x, y: nearest.y, unit: nearest.unit });
    }

    // Coordenadas relativas AL PANEL (contenedor del tooltip)
    const xInPanel = evt.clientX - panelRect.left;
    const yInPanel = evt.clientY - panelRect.top;

    this.onHover?.({ x: xInPanel, y: yInPanel, rows, panelWidth: panelRect.width });
  }
}

// --- Leyenda interactiva (helper) ---
export function mountLegend(container, series, onToggle){
  container.innerHTML = '';
  series.forEach(s=>{
    const btn = document.createElement('button');
    btn.textContent = s.name;
    btn.dataset.name = s.name;
    btn.addEventListener('click', ()=>{
      const off = btn.classList.toggle('is-off');
      onToggle(s.name, !off);
    });
    container.appendChild(btn);
  });
}

// --- SSE connector ---
export function connectSSE(onEvent){
  const es = new EventSource('/rc/stream', { withCredentials: true });
  es.addEventListener('message', (ev)=> {
    try { const data = JSON.parse(ev.data); onEvent?.(data); } catch(_){}
  });
  es.addEventListener('ping', ()=>{}); // latido
  es.onerror = ()=>{ /* opcional: reconectar con backoff si Nginx corta */ };
  return es;
}
