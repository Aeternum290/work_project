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
    const q = $$("#q"), fEstado = $$("#fEstado"), fUrg = $$("#fUrg"), fCat = $$("#fCat"), fTec = $$("#fTec");
    const btnBuscar = $$("#btnBuscar"), btnLimpiar = $$("#btnLimpiar");
    const tbody = $$("#tbody"), pi = $$("#pi"), prevPage = $$("#prevPage"), nextPage = $$("#nextPage");

    const noSel = $$("#noSel"), pane = $$("#pane");
    const dId = $$("#dId"), dTit = $$("#dTit"), dEst = $$("#dEst"), dUrg = $$("#dUrg"), dCat = $$("#dCat"),
          dTec = $$("#dTec"), dCre = $$("#dCre"), dAct = $$("#dAct");
    const dFotos = $$("#dFotos"), dHist = $$("#dHist"), dCom = $$("#dCom");

    const iEstado = $$("#iEstado"), btnEstado = $$("#btnEstado"), btnReabrir = $$("#btnReabrir");
    const iTec = $$("#iTec"), iEsp = $$("#iEsp"), iFecha = $$("#iFecha"), iCosto = $$("#iCosto"), btnAsignar = $$("#btnAsignar");

    const dropA = $$("#dropA"), iFilesA = $$("#iFilesA"), prevA = $$("#prevA"), btnFotos = $$("#btnFotos");
    const iReporte = $$("#iReporte"), btnCerrar = $$("#btnCerrar"), btnPdf = $$("#btnPdf");

    const iCom = $$("#iCom"), btnCom = $$("#btnCom");

    // ------- Estado local -------
    let PAGE = 1, SIZE = 10, DATA = [], TOTAL = 0, SEL_ID = null;

    // ------- Init -------
    init();
    async function init(){
      fillCategorias(fCat, true);
      fillUrgencias(fUrg, true);
      bindDropZone(dropA, iFilesA, prevA, 10);
      await loadList();

      btnBuscar?.addEventListener("click", () => { PAGE=1; loadList(); });
      btnLimpiar?.addEventListener("click", () => { q.value=""; fEstado.value=""; fUrg.value=""; fCat.value=""; fTec.value=""; PAGE=1; loadList(); });
      prevPage?.addEventListener("click", () => { if (PAGE>1){ PAGE--; renderList(); } });
      nextPage?.addEventListener("click", () => { const max = Math.max(1, Math.ceil(TOTAL/SIZE)); if (PAGE<max){ PAGE++; renderList(); } });

      btnEstado?.addEventListener("click", onChangeStatus);
      btnReabrir?.addEventListener("click", () => onSetStatus("pendiente"));
      btnAsignar?.addEventListener("click", onAssign);

      btnFotos?.addEventListener("click", onUploadSolution);
      btnCerrar?.addEventListener("click", onCloseTicket);

      btnCom?.addEventListener("click", onComment);
    }

    function fillCategorias(select, withAll = false){
      if (!select) return;
      const cats = ["Electricidad","Plomería","Gas","Estructura","Ascensor","Zonas comunes","Limpieza","Otro"];
      select.innerHTML = (withAll ? `<option value="">Categoría</option>` : "")
        + cats.map(c => `<option value="${c}">${c}</option>`).join("");
    }
    function fillUrgencias(select, withAll = false){
      if (!select) return;
      const urg = ["baja","media","alta","urgente"];
      select.innerHTML = (withAll ? `<option value="">Urgencia</option>` : "")
        + urg.map(u => `<option value="${u}">${u[0].toUpperCase()+u.slice(1)}</option>`).join("");
    }

    // ------- Listado -------
    async function loadList(){
      const p = new URLSearchParams();
      if (fEstado?.value) p.set("estado", fEstado.value);
      if (fCat?.value) p.set("categoria", fCat.value);
      if (fUrg?.value) p.set("urgencia", fUrg.value);
      if (fTec?.value) p.set("tecnico", fTec.value.trim());
      const { data } = await apiFetch(`/api/tk/admin/tickets?${p.toString()}`);
      DATA = data || [];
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
          <td>${escapeHtml(((t.nombre||"") + " " + (t.apellido||"")).trim() || "-")}</td>
          <td>${fmtDateTime(t.created_at)}</td>
          <td><button class="btn btn-sm btn-outline-secondary" data-id="${t.id_ticket}">Ver</button></td>
        `;
        tbody.appendChild(tr);
      });

      $$$("button[data-id]", tbody).forEach(btn => {
        btn.addEventListener("click", () => openDetail(Number(btn.dataset.id)));
      });
    }

    // ------- Detalle -------
    async function openDetail(id){
      SEL_ID = id;
      const { data } = await apiFetch(`/api/tk/tickets/${id}`);
      const { ticket, images, comments, assignment } = data;
      const dSol = $$("#dSol");
      
      if (noSel) noSel.hidden = true;
      if (pane)  pane.hidden  = false;

      if (dId)  dId.textContent = ticket.id_ticket;
      if (dTit) dTit.textContent = ticket.titulo || "-";
      if (dEst) dEst.innerHTML = badgeEstado(ticket.estado);
      if (dUrg) dUrg.innerHTML = badgeUrg(ticket.urgencia);
      if (dCat) dCat.textContent = ticket.categoria || "-";
      if (dSol) dSol.textContent = `${(ticket.nombre||"")} ${(ticket.apellido||"")}`.trim() || "-";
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

      if (iEstado) iEstado.value = ticket.estado;
      if (btnPdf)  btnPdf.href  = `/api/tk/admin/tickets/${SEL_ID}/pdf`;
    }

    // ------- Acciones -------
    async function onChangeStatus(){
      if (!SEL_ID) return toastError("Selecciona un ticket");
      await onSetStatus(iEstado.value);
    }
    async function onSetStatus(est){
      if (!SEL_ID) return;
      try{
        await apiFetch(`/api/tk/admin/tickets/${SEL_ID}/status`, {
          method: "PATCH",
          body: JSON.stringify({ estado: est })
        });
        toastSuccess("Estado actualizado");
        if (iEstado) iEstado.value = est;
        openDetail(SEL_ID);
        loadList();
      }catch(_e){}
    }

    async function onAssign(){
      if (!SEL_ID) return toastError("Selecciona un ticket");
      const payload = {
        tecnico: (iTec?.value||"").trim(),
        especialidad: (iEsp?.value||"").trim() || undefined,
        fecha_envio: iFecha?.value ? new Date(iFecha.value).toISOString() : undefined,
        costo: iCosto?.value ? Number(iCosto.value) : undefined
      };
      if (!payload.tecnico) return toastError("Indica un técnico");
      try{
        await apiFetch(`/api/tk/admin/tickets/${SEL_ID}/assign`, {
          method: "PATCH",
          body: JSON.stringify(payload)
        });
        toastSuccess("Técnico asignado");
        openDetail(SEL_ID);
        loadList();
      }catch(_e){}
    }

    async function onUploadSolution(){
      if (!SEL_ID) return toastError("Selecciona un ticket");
      const fd = new FormData();
      Array.from(iFilesA?.files || []).slice(0,10).forEach(f => fd.append("fotos_solucion", f));
      if (!fd.has("fotos_solucion")) return toastError("Selecciona imágenes");
      try{
        await apiFetch(`/api/tk/admin/tickets/${SEL_ID}/solution-images`, { method: "POST", body: fd });
        toastSuccess("Imágenes subidas");
        if (iFilesA) iFilesA.value = "";
        if (prevA)   prevA.innerHTML = "";
        openDetail(SEL_ID);
      }catch(_e){}
    }

    async function onCloseTicket(){
      if (!SEL_ID) return toastError("Selecciona un ticket");
      try{
        await apiFetch(`/api/tk/admin/tickets/${SEL_ID}/close`, {
          method: "POST",
          body: JSON.stringify({ reporte_final: iReporte?.value || undefined })
        });
        toastSuccess("Ticket cerrado");
        if (iReporte) iReporte.value = "";
        openDetail(SEL_ID);
        loadList();
      }catch(_e){}
    }

    async function onComment(){
      if (!SEL_ID) return toastError("Selecciona un ticket");
      const val = (iCom?.value || "").trim();
      if (!val) return;
      try{
        await apiFetch(`/api/tk/tickets/${SEL_ID}/comments`, {
          method: "POST",
          body: JSON.stringify({ comment: val })
        });
        if (iCom) iCom.value = "";
        toastSuccess("Comentario agregado");
        openDetail(SEL_ID);
      }catch(_e){}
    }

    function escapeHtml(s){ return (s||"").replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':"&quot;","'":"&#039;"}[m])); }
  });
})();
