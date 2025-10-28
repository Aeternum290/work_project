import { apiGet, apiPost, apiPut, toast, fmt, LineChart, mountLegend, connectSSE } from './rc_utils.js';

(function admin(){
  // Navegación SPA
  const navBtns = [...document.querySelectorAll('.rc-nav__item')];
  const views = [...document.querySelectorAll('.view')];
  navBtns.forEach(b=> b.addEventListener('click', ()=>{
    navBtns.forEach(x=> x.classList.toggle('is-active', x===b));
    views.forEach(v=> v.classList.toggle('is-active', v.id === 'view-' + b.dataset.view));
  }));

  // --- DASHBOARD ---
  const $kpis = document.getElementById('rc-kpis');
  const $heatmap = document.getElementById('rc-heatmap');
  const $table = document.getElementById('rc-table').querySelector('tbody');
  const $page = document.getElementById('rc-table-page');
  const $size = document.getElementById('rc-table-size');
  const $sort = document.getElementById('rc-table-sort');
  const $refresh = document.getElementById('rc-table-refresh');
  const $pagination = document.getElementById('rc-pagination');

  async function loadKPIs(){
    const d = await apiGet('/rc/admin/kpis');
    $kpis.innerHTML = `
      <div class="rc-cards">
        <article class="rc-card"><div class="muted">Consumo Total Actual</div><div class="rc-card__value">${fmt.num(d.consumoTotalActual)} <small>u.</small></div></article>
        <article class="rc-card"><div class="muted">Departamentos</div><div class="rc-card__value">${d.departamentos.activos}/${d.departamentos.total}</div></article>
        <article class="rc-card"><div class="muted">Alertas Activas</div><div class="rc-card__value">C: ${d.alertas.criticas} • A: ${d.alertas.advertencias}</div></article>
        <article class="rc-card"><div class="muted">Ahorro Mensual</div><div class="rc-card__value">${fmt.num(d.ahorroMensual)} <small>u.</small></div></article>
      </div>
    `;
  }

  function levelFrom(agua,luz,gas){
    const total = (Number(agua)||0)+(Number(luz)||0)+(Number(gas)||0);
    if (total < 2) return 'low';
    if (total < 5) return 'mid';
    return 'high';
  }

  async function loadHeatmap(){
    const list = await apiGet('/rc/admin/heatmap');
    $heatmap.innerHTML = '';
    list.forEach(item=>{
      const lvl = levelFrom(item.servicios.agua, item.servicios.luz, item.servicios.gas);
      const cell = document.createElement('div');
      cell.className = 'rc-cell';
      cell.dataset.level = lvl;
      cell.textContent = item.numero;
      cell.title = `Agua: ${fmt.num(item.servicios.agua||0)} • Luz: ${fmt.num(item.servicios.luz||0)} • Gas: ${fmt.num(item.servicios.gas||0)}`;
      cell.insertAdjacentHTML('beforeend', `<span class="sub">${lvl}</span>`);
      cell.addEventListener('click', ()=> openDeptoModal(item.numero));
      $heatmap.appendChild(cell);
    });
  }

  async function loadTable(){
    const page = Number($page.value||1), size = Number($size.value||20), sort = $sort.value;
    const data = await apiGet(`/rc/admin/tabla?page=${page}&size=${size}&sort=${encodeURIComponent(sort)}`);
    $table.innerHTML = '';
    data.items.forEach(row=>{
      const tr = document.createElement('tr');
      if (row.severidad==='critica') tr.classList.add('alert');
      tr.innerHTML = `
        <td>${row.numero}</td>
        <td>${fmt.num(row.agua||0)}</td>
        <td>${fmt.num(row.luz||0)}</td>
        <td>${fmt.num(row.gas||0)}</td>
        <td>${row.severidad||'—'} ${row.estado_alerta?`(${row.estado_alerta})`:''}</td>
        <td>
          <button class="rc-btn rc-btn--ghost" data-act="ver" data-num="${row.numero}">Ver</button>
          <button class="rc-btn rc-btn--ghost" data-act="notificar" data-num="${row.numero}">Notificar</button>
        </td>
      `;
      $table.appendChild(tr);
    });
    // paginación simple
    const totalPages = Math.max(1, Math.ceil(data.total / data.size));
    $pagination.textContent = `Página ${data.page} de ${totalPages}`;
  }

  document.getElementById('rc-table').addEventListener('click', (e)=>{
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    if (b.dataset.act==='ver') openDeptoModal(b.dataset.num);
    if (b.dataset.act==='notificar') toast(`Notificado residente del Depto ${b.dataset.num}`,'info');
  });
  $refresh.addEventListener('click', loadTable);

  // Modal depto
  const $modal = document.getElementById('rc-modal-depto');
  let chartDepto = null;

  function openDeptoModal(numero){
    document.getElementById('mdl-depto-num').textContent = numero;

    // UI del modal (cards + filtros + gráfico + alertas)
    const body = document.getElementById('mdl-body');
    body.innerHTML = `
      <div class="rc-cards" id="mdl-cards" style="margin-bottom: .5rem"></div>

      <div class="rc-section rc-filters" style="padding: .25rem 0 .5rem 0">
        <div>
          <label>Servicio</label>
          <select id="mdl-servicio">
            <option value="todos">Todos</option>
            <option value="agua">Agua</option>
            <option value="luz">Luz</option>
            <option value="gas">Gas</option>
          </select>
        </div>
        <div>
          <label>Rango</label>
          <select id="mdl-rango">
            <option value="hoy">Hoy</option>
            <option value="semana">Última semana</option>
            <option value="mes">Último mes</option>
          </select>
        </div>
        <button id="mdl-refresh" class="rc-btn">Actualizar</button>
      </div>

      <div class="rc-panel">
        <div class="rc-panel__header">
          <h3 style="margin:0">Consumo vs Promedios (Depto ${numero})</h3>
          <div class="rc-legend" id="mdl-legend"></div>
        </div>
        <canvas id="mdl-chart" height="220" class="rc-chart"></canvas>
        <div class="rc-chart__tooltip" id="mdl-tooltip" hidden></div>
      </div>

      <div class="rc-section" style="padding-top:.75rem">
        <h3 style="margin:.25rem 0">Alertas</h3>
        <div id="mdl-alerts" class="rc-alerts__list rc-alerts__list--admin"></div>
      </div>
    `;

    // Instanciar chart del modal
    chartDepto = new LineChart(document.getElementById('mdl-chart'), {
      onHover: (p)=>{
        const tip = document.getElementById('mdl-tooltip');
        if (!p){ tip.hidden = true; return; }
        const { x, y, rows, panelWidth } = p;

        tip.innerHTML = rows.map(r=> `
          <div>
            <span style="display:inline-block;width:10px;height:10px;background:${r.color};border-radius:2px;margin-right:6px"></span>
            ${r.name}: <strong>${(r.y||0).toLocaleString('es-BO',{maximumFractionDigits:2})}</strong> ${r.unit||''}
          </div>
        `).join('');

        // Medir ancho y evitar overflow
        tip.style.left='0px'; tip.style.top='-9999px'; tip.hidden=false;
        const tw = tip.offsetWidth;
        if (x + 12 + tw > panelWidth) tip.style.transform = 'translate(-12px, -50%)';
        else tip.style.transform = 'translate(12px, -50%)';

        tip.style.left = `${x}px`;
        tip.style.top  = `${y}px`;
        tip.hidden = false;
      }
    });

    // Eventos filtros
    document.getElementById('mdl-refresh').addEventListener('click', ()=> {
      loadDeptoGrafico(numero);
    });

    // Cargar todo
    $modal.showModal();
    Promise.all([
      loadDeptoCards(numero),
      loadDeptoGrafico(numero),
      loadDeptoAlertas(numero)
    ]);
  }

  async function loadDeptoCards(numero){
    const wrap = document.getElementById('mdl-cards');
    wrap.innerHTML = '';
    const { current, series } = await apiGet(`/rc/admin/departamento/${encodeURIComponent(numero)}/cards`);

    const icon = { agua:'💧', luz:'⚡', gas:'🔥' };
    const color = { agua:'#60a5fa', luz:'#f59e0b', gas:'#22c55e' };

    // Agrupar serie para sparkline simple por servicio
    const group = { agua:[], luz:[], gas:[] };
    series.forEach(p=> { if (group[p.servicio]) group[p.servicio].push(Number(p.valor)); });

    current.forEach(c=>{
      const card = document.createElement('article');
      card.className = 'rc-card rc-card--metric';
      card.innerHTML = `
        <div class="rc-card__icon">${icon[c.servicio]||'?'}</div>
        <div class="rc-card__value">${(Number(c.valor)||0).toLocaleString('es-BO',{maximumFractionDigits:2})} <small>${c.unidad}</small></div>
        <div class="rc-card__meta">
          <span class="muted">por hora</span>
          <span class="muted">•</span>
          <span class="muted">${new Date(c.fecha).toLocaleTimeString()}</span>
        </div>
        <div class="rc-card__spark"><div class="spark"></div></div>
      `;
      wrap.appendChild(card);

      // Sparkline inline minimal (misma técnica del utils, pero ligera aquí)
      const container = card.querySelector('.spark');
      // Pequeña línea canvas
      const w = container.clientWidth || 220, h = 40;
      const can = document.createElement('canvas'); can.width=w; can.height=h;
      container.appendChild(can);
      const ctx = can.getContext('2d');
      const pts = group[c.servicio]||[];
      if (pts.length>1){
        const min = Math.min(...pts), max = Math.max(...pts);
        ctx.strokeStyle = color[c.servicio]; ctx.lineWidth = 2; ctx.beginPath();
        pts.forEach((v,i)=>{
          const x = (i/(pts.length-1))*w;
          const y = h - ((v-min)/Math.max(1e-6,(max-min)))*h;
          if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
        });
        ctx.stroke();
      }
    });
  }

  async function loadDeptoGrafico(numero){
    const s = document.getElementById('mdl-servicio').value;
    const r = document.getElementById('mdl-rango').value;
    const data = await apiGet(`/rc/admin/departamento/${encodeURIComponent(numero)}/grafico?servicio=${s}&rango=${r}`);

    const mapUnit = {};
    const sA = data.serieDepto.map(d=> ({ x: d.fecha, y: Number(d.valor), unit: (mapUnit[d.servicio]=d.unidad) }));
    const sB = data.serieDeptoProm.map(d=> ({ x: d.fecha_hora, y: Number(d.valor_prom), unit: mapUnit[d.servicio]||d.unidad }));
    const sC = data.serieEdificioProm.map(d=> ({ x: d.fecha_hora, y: Number(d.valor_prom), unit: mapUnit[d.servicio]||d.unidad }));

    const series = [
      { name:'Consumo (Dpto)', color:'#60a5fa', data: sA },
      { name:'Promedio Dpto',  color:'#a78bfa', data: sB },
      { name:'Promedio Edif.', color:'#ef4444', data: sC }
    ];

    chartDepto.setSeries(series);
    const legend = document.getElementById('mdl-legend');
    legend.innerHTML = '';
    series.forEach(sr=>{
      const btn = document.createElement('button');
      btn.textContent = sr.name;
      btn.addEventListener('click', ()=>{
        const off = btn.classList.toggle('is-off');
        chartDepto.toggle(sr.name, !off);
      });
      legend.appendChild(btn);
    });
  }

  async function loadDeptoAlertas(numero){
    const cont = document.getElementById('mdl-alerts');
    cont.innerHTML = '';
    const { items } = await apiGet(`/rc/admin/departamento/${encodeURIComponent(numero)}/alertas?limit=30`);
    items.forEach(a=>{
      const el = document.createElement('div');
      el.className = `rc-alert rc-alert--${a.severidad}`;
      el.innerHTML = `
        <div>
          <div><strong>${a.severidad.toUpperCase()}</strong> ${a.servicio?`• ${a.servicio}`:''}</div>
          <div>${a.mensaje}</div>
          <div class="meta">${new Date(a.fecha).toLocaleString()} • Estado: ${a.estado}</div>
        </div>
        <div class="actions">
          <button class="rc-btn rc-btn--ghost" data-mdl-act="resolver" data-id="${a.id}">Resolver</button>
          <button class="rc-btn rc-btn--ghost" data-mdl-act="silenciar" data-id="${a.id}">Silenciar</button>
          <button class="rc-btn rc-btn--ghost" data-mdl-act="leer" data-id="${a.id}">Marcar leída</button>
        </div>
      `;
      cont.appendChild(el);
    });

    cont.addEventListener('click', async (e)=>{
      const b = e.target.closest('button[data-mdl-act]');
      if (!b) return;
      await apiPost(`/rc/admin/alertas/${b.dataset.id}/${b.dataset.mdlAct}`);
      await loadDeptoAlertas(numero);
    }, { once: true });
  }

  // --- ALERTAS ---
  const $tabs = [...document.querySelectorAll('.rc-tab')];
  const $adminAlerts = document.getElementById('rc-admin-alerts');
  let currentTipo = 'todas';

  $tabs.forEach(t=> t.addEventListener('click', async ()=>{
    $tabs.forEach(x=> x.classList.toggle('is-active', x===t));
    currentTipo = t.dataset.tipo;
    await loadAdminAlerts();
  }));

  async function loadAdminAlerts(){
    const rows = await apiGet(`/rc/admin/alertas?tipo=${currentTipo}&limit=100`);
    $adminAlerts.innerHTML = '';
    rows.forEach(a=>{
      const row = document.createElement('div');
      row.className = `rc-alert rc-alert--${a.severidad}`;
      row.innerHTML = `
        <div>
          <div><strong>${a.severidad.toUpperCase()}</strong> • ${a.servicio||'—'} • Depto ${a.numero||'—'}</div>
          <div>${a.mensaje}</div>
          <div class="meta">${new Date(a.fecha).toLocaleString()} • Estado: ${a.estado}</div>
        </div>
        <div class="actions">
          <button class="rc-btn rc-btn--ghost" data-action="resolver" data-id="${a.id}">Resolver</button>
          <button class="rc-btn rc-btn--ghost" data-action="silenciar" data-id="${a.id}">Silenciar</button>
          <button class="rc-btn rc-btn--ghost" data-action="leer" data-id="${a.id}">Marcar leída</button>
        </div>
      `;
      $adminAlerts.appendChild(row);
    });
  }

  $adminAlerts.addEventListener('click', async (e)=>{
    const b = e.target.closest('button[data-action]');
    if (!b) return;
    await apiPost(`/rc/admin/alertas/${b.dataset.id}/${b.dataset.action}`);
    await loadAdminAlerts();
  });

  // --- REPORTES (tendencias edificio) ---
  const chartAdmin = new LineChart(document.getElementById('rc-main-chart-admin'), {
    onHover: (payload)=>{
      const tip = document.getElementById('rc-chart-tooltip-admin');
      if (!payload){ tip.hidden=true; return; }
      const { x, y, rows, panelWidth } = payload;

      tip.innerHTML = rows.map(r=> `
        <div>
          <span style="display:inline-block;width:10px;height:10px;background:${r.color};border-radius:2px;margin-right:6px"></span>
          ${r.name}: <strong>${fmt.num(r.y)}</strong> ${r.unit||''}
        </div>
      `).join('');

      // Medimos ancho real y evitamos overflow a la derecha
      tip.style.left = '0px';
      tip.style.top  = '-9999px';
      tip.hidden = false;
      const tw = tip.offsetWidth;

      if (x + 12 + tw > panelWidth) {
        tip.style.transform = 'translate(-12px, -50%)'; // a la izquierda
      } else {
        tip.style.transform = 'translate(12px, -50%)';  // a la derecha
      }

      tip.style.left = `${x}px`;
      tip.style.top  = `${y}px`;
      tip.hidden = false;
    }
  });
  const $repServicio = document.getElementById('rep-servicio');
  const $repRango = document.getElementById('rep-rango');
  const $repRefresh = document.getElementById('rep-refresh');

  async function loadTendencias(){
    const s = $repServicio.value, r = $repRango.value;
    const data = await apiGet(`/rc/admin/tendencias?servicio=${s}&rango=${r}`);
    const s1 = (data.serieEdificio||[]).map(d=> ({ x: d.fecha, y: Number(d.valor_total), unit: d.unidad }));
    const s2 = (data.serieEdificioPrev||[]).map(d=> ({ x: d.fecha, y: Number(d.valor_total), unit: d.unidad }));
    const series = [
      { name:'Edificio (actual)', color:'#60a5fa', data: s1 },
      { name:'Periodo anterior', color:'#a78bfa', data: s2 }
    ];
    chartAdmin.setSeries(series);
    mountLegend(document.getElementById('rc-legend-admin'), series, (name,on)=> chartAdmin.toggle(name,on));
  }
  $repRefresh.addEventListener('click', loadTendencias);
  document.getElementById('rep-export-json').addEventListener('click', ()=> {
    const url = `/rc/admin/export?format=json&servicio=${$repServicio.value}`;
    window.open(url,'_blank');
  });
  document.getElementById('rep-export-csv').addEventListener('click', ()=> {
    const url = `/rc/admin/export?format=csv&servicio=${$repServicio.value}`;
    window.open(url,'_blank');
  });

  // --- CONFIG (umbrales) ---
  async function loadUmbrales(){
    const rows = await apiGet('/rc/admin/config/umbrales');
    const wrap = document.getElementById('rc-umbrales');
    wrap.innerHTML = rows.map(u=> `
      <form class="rc-umbr" data-servicio="${u.servicio}" data-periodo="${u.periodo}">
        <div><strong>${u.servicio.toUpperCase()}</strong> • ${u.periodo}</div>
        <label>Advertencia <input type="number" step="0.01" value="${u.advertencia}"></label>
        <label>Crítico <input type="number" step="0.01" value="${u.critico}"></label>
        <button class="rc-btn rc-btn--ghost" type="submit">Guardar</button>
      </form>
    `).join('');
    wrap.querySelectorAll('form.rc-umbr').forEach(f=>{
      f.addEventListener('submit', async (e)=>{
        e.preventDefault();
        const [advEl, criEl] = f.querySelectorAll('input');
        await apiPut('/rc/admin/config/umbrales', {
          servicio: f.dataset.servicio,
          periodo: f.dataset.periodo,
          advertencia: Number(advEl.value),
          critico: Number(criEl.value)
        });
        toast('Umbral actualizado','info');
      });
    });
  }

  // SSE tiempo real (alertas y cambios)
  connectSSE((ev)=>{
    if (ev.type==='consumo:nuevo'){ loadHeatmap(); loadTable(); }
    if (ev.type==='alert:nueva'){
      const bell = document.getElementById('rc-bell-admin-count');
      bell.textContent = String(Number(bell.textContent||'0') + 1);
      toast(`Depto ${ev.departamentoNumero} • ${ev.servicio?.toUpperCase()} • ${ev.severidad==='critica'?'Crítica':'Advertencia'}`, ev.severidad);
      if (document.getElementById('view-alertas').classList.contains('is-active')) loadAdminAlerts();
    }
    if (ev.type==='alert:update'){ loadAdminAlerts(); }
    if (ev.type==='umbrales:update'){ loadUmbrales(); }
  });

  // Cargas iniciales
  Promise.all([loadKPIs(), loadHeatmap(), loadTable(), loadAdminAlerts(), loadTendencias(), loadUmbrales()]);
})();
