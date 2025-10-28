import { apiGet, apiPost, toast, fmt, renderSparkline, LineChart, mountLegend, connectSSE } from './rc_utils.js';

(async function main(){
  // Estado UI
  const $cards = document.getElementById('rc-realtime-cards');
  const $servicio = document.getElementById('rc-servicio');
  const $rango = document.getElementById('rc-rango');
  const $refresh = document.getElementById('rc-refresh');
  const $legend = document.getElementById('rc-legend');
  const $tooltip = document.getElementById('rc-chart-tooltip');
  const $bellCount = document.getElementById('rc-bell-count');
  const $alertsList = document.getElementById('rc-alerts-list');
  const $alertsCount = document.getElementById('rc-alerts-count');
  const $lastUpdate = document.getElementById('rc-last-update');

  // Gráfico principal
  const chart = new LineChart(document.getElementById('rc-main-chart'), {
    onHover: (payload)=>{
      if (!payload){ $tooltip.hidden = true; return; }
      const { x, y, rows, panelWidth } = payload;

      // Contenido
      $tooltip.innerHTML = rows.map(r=> `
        <div>
          <span style="display:inline-block;width:10px;height:10px;background:${r.color};border-radius:2px;margin-right:6px"></span>
          ${r.name}: <strong>${fmt.num(r.y)}</strong> ${r.unit||''}
        </div>
      `).join('');

      // Posicionamiento (por defecto a la derecha, centrado verticalmente)
      let left = x;           // el CSS añade translate(12px, -50%)
      let top  = y;

      // Evitar desbordar por la derecha
      // (medimos tras poner contenido para obtener offsetWidth real)
      $tooltip.style.left = '0px';
      $tooltip.style.top  = '-9999px';
      $tooltip.hidden = false;
      const tw = $tooltip.offsetWidth;

      if (left + 12 + tw > panelWidth) {
        // Si no entra a la derecha, colócalo a la izquierda del cursor
        // invertimos la traducción: -12px hacia la izquierda
        $tooltip.style.transform = 'translate(-12px, -50%)';
        left = x;
      } else {
        // usar la transform por defecto (derecha)
        $tooltip.style.transform = 'translate(12px, -50%)';
      }

      // Posición final
      $tooltip.style.left = `${left}px`;
      $tooltip.style.top  = `${top}px`;
      $tooltip.hidden = false;
    }
  });

  // Mapa servicio->icono y color
  const icon = { agua:'💧', luz:'⚡', gas:'🔥' };
  const color = { agua:'#60a5fa', luz:'#f59e0b', gas:'#22c55e', promDep:'#a78bfa', promEd:'#ef4444' };

  // Render tarjetas
  function renderCards(current, series){
    $cards.innerHTML = '';
    const grouped = { agua:[], luz:[], gas:[] };
    for (const p of series) grouped[p.servicio]?.push(Number(p.valor));

    current.forEach(c=>{
      const el = document.createElement('article');
      el.className = 'rc-card rc-card--metric rc-card--pulse';
      el.dataset.servicio = c.servicio;
      el.innerHTML = `
        <div class="rc-card__icon">${icon[c.servicio]||'?'}</div>
        <div class="rc-card__value">${fmt.num(c.valor)} <small>${c.unidad}</small></div>
        <div class="rc-card__meta">
          <span class="muted">por hora</span>
          <span class="muted">•</span>
          <span class="muted">Actualizado ${fmt.ago(c.secondsAgo)}</span>
        </div>
        <div class="rc-card__spark"><div class="spark"></div></div>
      `;
      $cards.appendChild(el);
      // sparkline
      const sp = el.querySelector('.spark');
      renderSparkline(sp, grouped[c.servicio]||[], color[c.servicio]);

      // flash si hubo cambio significativo (heurística simple)
      if (c.secondsAgo < 6) { el.classList.add('rc-card--flash'); setTimeout(()=>el.classList.remove('rc-card--flash'), 950); }
    });
  }

  // Render gráfico principal
  function renderMainGraph(data, filtroServicio){
    // data: { serieDepto, serieDeptoProm, serieEdificioProm }
    const mapUnit = {};
    const sA = data.serieDepto.map(d=> ({ x: d.fecha, y: Number(d.valor), unit: (mapUnit[d.servicio]=d.unidad) }));
    const sB = data.serieDeptoProm.map(d=> ({ x: d.fecha_hora, y: Number(d.valor_prom), unit: mapUnit[d.servicio]||d.unidad }));
    const sC = data.serieEdificioProm.map(d=> ({ x: d.fecha_hora, y: Number(d.valor_prom), unit: mapUnit[d.servicio]||d.unidad }));

    const series = [];
    if (filtroServicio==='todos') {
      series.push({ name: 'Consumo (Dpto)', color: color.agua, data: sA });
      series.push({ name: 'Promedio Dpto', color: color.promDep, data: sB });
      series.push({ name: 'Promedio Edificio', color: color.promEd, data: sC });
    } else {
      // Filtrar por servicio si se desea (ya filtrado del backend, pero por seguridad)
      const f = (arr)=>arr.filter(i=> true);
      series.push({ name: 'Consumo (Dpto)', color: color[filtroServicio], data: f(sA) });
      series.push({ name: 'Promedio Dpto', color: color.promDep, data: f(sB) });
      series.push({ name: 'Promedio Edificio', color: color.promEd, data: f(sC) });
    }
    chart.setSeries(series);
    mountLegend($legend, series, (name, on)=> chart.toggle(name, on));
  }

  // Alertas
  function renderAlerts(list, unread){
    $alertsList.innerHTML = '';
    $alertsCount.textContent = unread;
    document.getElementById('rc-bell-count').textContent = unread;

    list.forEach(a=>{
      const row = document.createElement('div');
      row.className = `rc-alert rc-alert--${a.severidad}`;
      row.innerHTML = `
        <div>
          <div><strong>${a.severidad.toUpperCase()}</strong> ${a.servicio?`• ${a.servicio}`:''}</div>
          <div>${a.mensaje}</div>
          <div class="meta">${new Date(a.fecha).toLocaleString()} • Estado: ${a.estado}</div>
        </div>
        <div class="actions">
          <button class="rc-btn rc-btn--ghost" data-act="read" data-id="${a.id}">Marcar como leída</button>
          <button class="rc-btn rc-btn--ghost" data-act="view" data-id="${a.id}">Ver detalles</button>
        </div>
      `;
      $alertsList.appendChild(row);
    });

    $alertsList.addEventListener('click', async (e)=>{
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      const id = b.dataset.id;
      if (b.dataset.act==='read'){
        await apiPost(`/rc/residente/alertas/${id}/read`);
        // refrescar alertas
        loadAlerts();
      } else {
        toast('Detalle de alerta (placeholder)', 'info');
      }
    }, { once: true });
  }

  // Eficiencia (comparación simple: último punto vs promedio edificio)
  function computeEfficiency(mainData){
    const lastDept = [...mainData.serieDepto].pop();
    const lastEd = [...mainData.serieEdificioProm].pop();
    if (!lastDept || !lastEd) return { status:'normal', pct: 1, tip:'—' };

    const dept = Number(lastDept.valor);
    const ed = Number(lastEd.valor_prom || 1);
    const ratio = dept / ed; // >1 peor

    let status = 'normal';
    if (ratio <= 0.85) status = 'eficiente';
    else if (ratio >= 1.25) status = 'ineficiente';

    // tips por servicio con mayor consumo reciente
    const servicioMayor = lastDept.servicio;
    const tips = {
      agua: 'Revisa fugas en grifos y duchas, usa aireadores.',
      luz: 'Apaga luces innecesarias y considera focos LED.',
      gas: 'Verifica sellos y evita fugas; optimiza tiempos de cocción.'
    };
    return { status, pct: ratio, tip: tips[servicioMayor] || '—' };
  }

  function renderEfficiency(info){
    const set = (id,on)=> document.getElementById(id).classList.toggle('on', on);
    set('dot-green', info.status==='eficiente');
    set('dot-yellow', info.status==='normal');
    set('dot-red', info.status==='ineficiente');
    document.getElementById('rc-eff-status').textContent =
      info.status==='eficiente'?'Eficiente':info.status==='ineficiente'?'Ineficiente':'Normal';
    document.getElementById('rc-eff-pct').textContent = `${(info.pct*100).toFixed(0)}%`;
    document.getElementById('rc-eff-tip').textContent = `Tip: ${info.tip}`;
  }

  // Cargas
  async function loadCards(){
    const data = await apiGet('/rc/residente/cards');
    renderCards(data.current, data.spark);
    $lastUpdate.textContent = new Date().toLocaleString();
  }
  async function loadGraph(){
    const data = await apiGet(`/rc/residente/grafico?servicio=${$servicio.value}&rango=${$rango.value}`);
    renderMainGraph(data, $servicio.value);
    renderEfficiency(computeEfficiency(data));
  }
  async function loadAlerts(){
    const data = await apiGet('/rc/residente/alertas?limit=20');
    renderAlerts(data.items, data.unread);
  }

  // Eventos UI
  $refresh.addEventListener('click', ()=> { loadGraph(); loadCards(); });
  // Auto-actualización tarjetas cada 5s
  setInterval(loadCards, 5000);

  // SSE tiempo real
  connectSSE((ev)=>{
    if (ev.type==='consumo:nuevo'){
      // actualiza tarjetas con animación suave
      loadCards();
    }
    if (ev.type==='alert:nueva'){
      toast(`${ev.servicio?.toUpperCase()||'Servicio'} • ${ev.severidad==='critica'?'Crítica':'Advertencia'}: ${fmt.num(ev.total)} ${ev.unidad}`, ev.severidad);
      loadAlerts();
    }
  });

  // Primera carga
  document.body.classList.add('is-loading');
  await Promise.all([loadCards(), loadGraph(), loadAlerts()]);
  document.body.classList.remove('is-loading');
})();
