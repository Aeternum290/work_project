(() => {
  window.addEventListener("DOMContentLoaded", () => {
    const {
      $$, $$$, apiFetch, toastSuccess, toastError,
      badgeEstado, badgeUrg, fmtDateTime, bindDropZone, renderImages
    } = window.TK || {};

    if (!window.TK) {
      console.error("TK utils no disponibles (tk_common.js no se cargó correctamente).");
      return;
    }

    // ------- Controles -------
    const iTitulo = $$("#iTitulo");
    const iDesc   = $$("#iDesc");
    const iCat    = $$("#iCat");
    const iUrg    = $$("#iUrg");
    const iPublic = $$("#iPublic");
    const iFiles  = $$("#iFiles");
    const drop    = $$("#drop");
    const prev    = $$("#prev");
    const btnCrear = $$("#btnCrear");

    const q       = $$("#q");
    const fEstado = $$("#fEstado");
    const fDesde  = $$("#fDesde");
    const fHasta  = $$("#fHasta");
    const btnBuscar  = $$("#btnBuscar");
    const btnLimpiar = $$("#btnLimpiar");
    const tbody   = $$("#tbody");
    const pi      = $$("#pi");
    const prevPage = $$("#prevPage");
    const nextPage = $$("#nextPage");

    // Detalle
    const paneDetalle = $$("#detalle");
    const dId = $$("#dId"), dTit = $$("#dTit"), dEst = $$("#dEst"), dUrg = $$("#dUrg"),
          dCat = $$("#dCat"), dTec = $$("#dTec"), dCre = $$("#dCre"), dAct = $$("#dAct");
    const dFotos = $$("#dFotos"), dHist = $$("#dHist");
    const dCom = $$("#dCom"), iCom = $$("#iCom"), btnCom = $$("#btnCom");

    // Modal públicos
    const pubEstado = $$("#pubEstado");
    const pubCat = $$("#pubCat");
    const pubUrg = $$("#pubUrg");
    const pubDesde = $$("#pubDesde");
    const pubHasta = $$("#pubHasta");
    const btnPubBuscar = $$("#btnPubBuscar");
    const publicList = $$("#publicList");

    // ------- Estado local -------
    let PAGE = 1, SIZE = 8, DATA = [], TOTAL = 0, SEL_ID = null;

    // ------- Init -------
    init();
    async function init(){
      fillCategorias(iCat); fillUrgencias(iUrg);
      fillCategorias(pubCat, true); fillUrgencias(pubUrg, true);
      bindDropZone(drop, iFiles, prev, 5);
      await loadList();

      btnCrear?.addEventListener("click", onCreate);
      btnBuscar?.addEventListener("click", () => { PAGE=1; loadList(); });
      btnLimpiar?.addEventListener("click", () => { q.value=""; fEstado.value=""; fDesde.value=""; fHasta.value=""; PAGE=1; loadList(); });
      prevPage?.addEventListener("click", () => { if (PAGE>1){ PAGE--; renderList(); } });
      nextPage?.addEventListener("click", () => { const max = Math.max(1, Math.ceil(TOTAL/SIZE)); if (PAGE<max){ PAGE++; renderList(); } });

      btnCom?.addEventListener("click", onComment);

      btnPubBuscar?.addEventListener("click", loadPublic);
      document.getElementById("modalPublic")?.addEventListener("shown.bs.modal", loadPublic);
    }

    function fillCategorias(select, withAll = false){
      if (!select) return;
      const cats = ["Electricidad","Plomería","Gas","Estructura","Ascensor","Zonas comunes","Limpieza","Otro"];
      select.innerHTML = (withAll ? `<option value="">Categoría: Todas</option>` : "")
        + cats.map(c => `<option value="${c}">${c}</option>`).join("");
    }
    function fillUrgencias(select, withAll = false){
      if (!select) return;
      const urg = ["baja","media","alta","urgente"];
      select.innerHTML = (withAll ? `<option value="">Urgencia: Todas</option>` : "")
        + urg.map(u => `<option value="${u}">${u[0].toUpperCase()+u.slice(1)}</option>`).join("");
    }

    // ------- Crear ticket -------
    async function onCreate(){
      if (!iTitulo.value.trim() || !iDesc.value.trim() || !iCat.value || !iUrg.value){
        toastError("Completa título, descripción, categoría y urgencia.");
        return;
      }
      const fd = new FormData();
      fd.set("titulo", iTitulo.value.trim());
      fd.set("descripcion", iDesc.value.trim());
      fd.set("categoria", iCat.value);
      fd.set("urgencia", iUrg.value);
      fd.set("isPublic", iPublic.checked ? "1" : "0");
      Array.from(iFiles.files || []).slice(0,5).forEach(f => fd.append("fotos", f));

      try{
        const { ok } = await apiFetch("/api/tk/tickets", { method: "POST", body: fd });
        if (ok) {
          toastSuccess("Ticket creado");
          iTitulo.value=""; iDesc.value=""; iCat.selectedIndex=0; iUrg.selectedIndex=0; iPublic.checked=false;
          prev.innerHTML=""; iFiles.value="";
          PAGE=1; await loadList();
        }
      }catch(_e){}
    }

    // ------- Listado -------
    async function loadList(){
      const params = new URLSearchParams();
      if (fEstado.value) params.set("estado", fEstado.value);
      if (fDesde.value) params.set("desde", fDesde.value);
      if (fHasta.value) params.set("hasta", fHasta.value);
      const data = await apiFetch(`/api/tk/tickets?${params.toString()}`);
      DATA = data.data || [];
      const term = (q.value||"").toLowerCase().trim();
      if (term) DATA = DATA.filter(t => (t.titulo||"").toLowerCase().includes(term) || (t.descripcion||"").toLowerCase().includes(term));
      TOTAL = DATA.length;
      renderList();
    }

    function renderList(){
      if (!tbody) return;
      tbody.innerHTML = "";
      const max = Math.max(1, Math.ceil(TOTAL/SIZE));
      PAGE = Math.min(PAGE, max);
      if (pi) pi.textContent = `${PAGE} / ${max}`;

      const slice = DATA.slice((PAGE-1)*SIZE, (PAGE)*SIZE);
      slice.forEach(t => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${t.id_ticket}</td>
          <td class="text-truncate" style="max-width:320px">${escapeHtml(t.titulo||"-")}</td>
          <td>${badgeUrg(t.urgencia)}</td>
          <td>${badgeEstado(t.estado)}</td>
          <td>${fmtDateTime(t.created_at)}</td>
          <td><button class="btn btn-sm btn-outline-secondary" data-id="${t.id_ticket}">Ver detalles</button></td>
        `;
        tbody.appendChild(tr);
      });

      $$$("button[data-id]", tbody).forEach(btn => {
        btn.addEventListener("click", () => loadDetail(Number(btn.dataset.id)));
      });
    }

    // ------- Detalle -------
    async function loadDetail(id){
      SEL_ID = id;
      const { data } = await apiFetch(`/api/tk/tickets/${id}`);
      const { ticket, images, comments, assignment } = data;

      if (paneDetalle) paneDetalle.hidden = false;
      if (dId)  dId.textContent = ticket.id_ticket;
      if (dTit) dTit.textContent = ticket.titulo || "-";
      if (dEst) dEst.innerHTML = badgeEstado(ticket.estado);
      if (dUrg) dUrg.innerHTML = badgeUrg(ticket.urgencia);
      if (dCat) dCat.textContent = ticket.categoria || "-";
      if (dTec) dTec.textContent = assignment ? `${assignment.tecnico} (${assignment.especialidad||"-"})` : "-";
      if (dCre) dCre.textContent = fmtDateTime(ticket.created_at);
      if (dAct) dAct.textContent = fmtDateTime(ticket.updated_at);

      renderImages((images||[]).map(i => ({ path: i.path, original_name: i.original_name })), dFotos);

      dHist.innerHTML = "";
      const items = [
        { label: "Creado", val: ticket.created_at },
        ticket.updated_at && { label: "Actualizado", val: ticket.updated_at },
        ticket.closed_at && { label: "Cerrado", val: ticket.closed_at }
      ].filter(Boolean);
      items.forEach(it => {
        const div = document.createElement("div");
        div.className = "item";
        div.innerHTML = `<div class="small"><strong>${it.label}:</strong> ${fmtDateTime(it.val)}</div>`;
        dHist.appendChild(div);
      });

      dCom.innerHTML = "";
      (comments||[]).forEach(c => {
        const autor = c.by_admin ? "[ADMIN]" : `${c.nombre||""} ${c.apellido||""}`.trim() || "Usuario";
        const el = document.createElement("div");
        el.className = "p-2 border rounded";
        el.innerHTML = `<div class="small"><strong>${escapeHtml(autor)}</strong> — ${fmtDateTime(c.created_at)}</div>
                        <div>${escapeHtml(c.comment)}</div>`;
        dCom.appendChild(el);
      });
    }

    async function onComment(){
      if (!SEL_ID) return toastError("Primero abre un ticket");
      const val = iCom.value.trim();
      if (!val) return;
      try{
        await apiFetch(`/api/tk/tickets/${SEL_ID}/comments`, {
          method: "POST",
          body: JSON.stringify({ comment: val })
        });
        iCom.value = "";
        toastSuccess("Comentario enviado");
        loadDetail(SEL_ID);
      }catch(_e){}
    }

    // ------- Públicos -------
    async function loadPublic(){
      const p = new URLSearchParams();
      if (pubEstado?.value) p.set("estado", pubEstado.value);
      if (pubCat?.value) p.set("categoria", pubCat.value);
      if (pubUrg?.value) p.set("urgencia", pubUrg.value);
      if (pubDesde?.value) p.set("desde", pubDesde.value);
      if (pubHasta?.value) p.set("hasta", pubHasta.value);
      const { data } = await apiFetch(`/api/tk/tickets/public?${p.toString()}`);
      renderPublic(data||[]);
    }

    function renderPublic(rows){
      if (!publicList) return;
      publicList.innerHTML = "";
      rows.forEach(t => {
        const col = document.createElement("div");
        col.className = "col-12 col-md-6 col-lg-4";
        col.innerHTML = `
          <div class="card h-100" style="background:#111827;border:1px solid rgba(255,255,255,.06)">
            <div class="card-body">
              <div class="d-flex justify-content-between align-items-start">
                <h3 class="h6 me-2 text-truncate" title="${escapeHtml(t.titulo||"-")}">${escapeHtml(t.titulo||"-")}</h3>
                <div>${badgeUrg(t.urgencia)}</div>
              </div>
              <div class="small mt-1">${badgeEstado(t.estado)}</div>
              <div class="small text-secondary-emphasis mt-1">Por: ${escapeHtml((t.nombre||"")+" "+(t.apellido||""))}</div>
              <div class="small text-secondary-emphasis">Creado: ${fmtDateTime(t.created_at)}</div>
              <button class="btn btn-sm btn-outline-secondary mt-2" data-id="${t.id_ticket}">Ver detalles</button>
            </div>
          </div>`;
        publicList.appendChild(col);
      });
      $$$("button[data-id]", publicList).forEach(b => {
        b.addEventListener("click", () => {
          loadDetail(Number(b.dataset.id));
          const modalEl = document.getElementById("modalPublic");
          if (window.bootstrap && window.bootstrap.Modal && modalEl) {
            window.bootstrap.Modal.getInstance(modalEl)?.hide();
          } else {
            modalEl?.setAttribute("hidden", "true");
          }
        });
      });
    }

    // ------- util -------
    function escapeHtml(s){ return (s||"").replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':"&quot;","'":"&#039;"}[m])); }
  });
})();
