(() => {
  document.addEventListener("DOMContentLoaded", () => {
    const $$ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

    // Loader overlay
    const overlay = $$("#loaderOverlay");
    function showLoader(){ overlay?.classList.remove("d-none"); }
    function hideLoader(){ overlay?.classList.add("d-none"); }

    // ------ Toasts (Bootstrap o fallback) ------
    const successEl = $$("#toastSuccess");
    const errorEl   = $$("#toastError");

    // Si Bootstrap existe, usamos Toast real; sino, creamos un shim sencillo
    let tSuccess, tError;

    function createToast(el, delayMs){
      if (window.bootstrap && window.bootstrap.Toast) {
        return new window.bootstrap.Toast(el, { delay: delayMs });
      }
      // Fallback: añade/remueve clase "show" para simular visibilidad
      return {
        _timer: null,
        show(){
          el.classList.add("show");
          clearTimeout(this._timer);
          this._timer = setTimeout(() => el.classList.remove("show"), delayMs || 2500);
        }
      };
    }

    // Asegura que existan elementos para toasts (por si esta página no los tuviera)
    function ensureToastContainer(){
      let container = document.querySelector(".toast-container");
      if (!container) {
        container = document.createElement("div");
        container.className = "toast-container position-fixed top-0 end-0 p-3";
        document.body.appendChild(container);
      }
      if (!successEl) {
        const d = document.createElement("div");
        d.id = "toastSuccess";
        d.className = "toast align-items-center text-bg-success border-0";
        d.innerHTML = `<div class="d-flex"><div class="toast-body"></div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>`;
        container.appendChild(d);
      }
      if (!errorEl) {
        const d = document.createElement("div");
        d.id = "toastError";
        d.className = "toast align-items-center text-bg-danger border-0 mt-2";
        d.innerHTML = `<div class="d-flex"><div class="toast-body"></div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>`;
        container.appendChild(d);
      }
    }

    ensureToastContainer();
    const _successEl = $$("#toastSuccess");
    const _errorEl   = $$("#toastError");

    tSuccess = createToast(_successEl, 2500);
    tError   = createToast(_errorEl,   3500);

    function toastSuccess(msg){
      $$("#toastSuccess .toast-body").textContent = msg || "OK";
      tSuccess.show();
    }
    function toastError(msg){
      $$("#toastError .toast-body").textContent = msg || "Error";
      tError.show();
    }

    // ------ Fetch helper ------
    async function apiFetch(url, opts = {}) {
      const headers = opts.headers || {};
      const isForm = (opts.body instanceof FormData);
      if (!isForm) headers["Content-Type"] = headers["Content-Type"] || "application/json";
      try {
        showLoader();
        const res = await fetch(url, { credentials: "include", ...opts, headers });
        const ct = res.headers.get("content-type") || "";
        const data = ct.includes("application/json") ? await res.json() : await res.text();

        if (!res.ok) {
          const msg = (data && data.error) ? data.error : (typeof data === "string" ? data : "Error inesperado");
          throw new Error(msg);
        }
        return data;
      } catch (e) {
        toastError(e.message || "Error de red");
        throw e;
      } finally { hideLoader(); }
    }

    // ------ Badges ------
    function badgeEstado(estado) {
      const map = {
        pendiente: "s-en_progreso",
        en_progreso: "s-en_progreso",
        resuelto: "s-cerrado",
        cerrado: "s-cerrado",
        cancelado: "s-abierto"
      };
      const cls = map[estado] || "s-en_progreso";
      return `<span class="badge ${cls} text-uppercase">${estado}</span>`;
    }
    function badgeUrg(urg) {
      const map = { baja: "u-baja", media: "u-media", alta: "u-alta", urgente: "u-critica" };
      return `<span class="badge ${map[urg] || "u-media"} text-uppercase">${urg}</span>`;
    }

    // ------ Time format ------
    function fmtDateTime(iso) {
      if (!iso) return "-";
      const d = new Date(iso);
      return d.toLocaleString();
    }

    // ------ Dropzone/preview ------
    function bindDropZone(zoneEl, inputEl, previewEl, max = 5) {
      if (!zoneEl || !inputEl || !previewEl) return;

      const renderSelected = (files) => {
        const arr = Array.from(files).slice(0, max);
        previewEl.innerHTML = "";

        arr.forEach((f, idx) => {
          const url = URL.createObjectURL(f);
          const fig = document.createElement("figure");
          fig.className = "preview-item position-relative";

          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn btn-sm btn-danger position-absolute";
          btn.style.top = "6px";
          btn.style.right = "6px";
          btn.setAttribute("aria-label", "Quitar imagen");
          btn.textContent = "✕";

          const img = new Image();
          img.src = url;
          img.alt = f.name;

          const cap = document.createElement("figcaption");
          cap.className = "preview-caption";
          cap.textContent = f.name;

          fig.appendChild(img);
          fig.appendChild(cap);
          fig.appendChild(btn);
          previewEl.appendChild(fig);

          // eliminar imagen de la selección
          btn.addEventListener("click", () => {
            const current = Array.from(inputEl.files);
            // elimina por índice *dentro de la vista* (cuida que el índice coincida con current)
            // para ser más robustos, eliminamos por nombre y tamaño
            const filtered = current.filter((file) => !(file.name === f.name && file.size === f.size && file.type === f.type));
            const dt = new DataTransfer();
            filtered.slice(0, max).forEach(ff => dt.items.add(ff));
            inputEl.files = dt.files;
            renderSelected(inputEl.files);
          });
        });
      };

      const onFiles = (files) => {
        const arr = Array.from(files);
        const existing = Array.from(inputEl.files);
        // concatena y limita
        const merged = [...existing, ...arr].slice(0, max);
        const dt = new DataTransfer();
        merged.forEach(f => dt.items.add(f));
        inputEl.files = dt.files;
        renderSelected(inputEl.files);
      };

      zoneEl.addEventListener("dragover", e => { e.preventDefault(); zoneEl.classList.add("border-primary"); });
      zoneEl.addEventListener("dragleave", e => { e.preventDefault(); zoneEl.classList.remove("border-primary"); });
      zoneEl.addEventListener("drop", e => { e.preventDefault(); zoneEl.classList.remove("border-primary"); onFiles(e.dataTransfer.files); });
      inputEl.addEventListener("change", e => renderSelected(e.target.files));
    }

    function renderImages(list, container) {
      container.innerHTML = "";
      (list || []).forEach(i => {
        const url = toImageUrl(i);
        const name = i.original_name || i.name || "imagen";
        const fig = document.createElement("figure");
        fig.className = "preview-item";
        const img = new Image();
        img.src = url;
        img.alt = name;
        fig.appendChild(img);
        const cap = document.createElement("figcaption");
        cap.className = "preview-caption";
        cap.textContent = name;
        fig.appendChild(cap);
        container.appendChild(fig);
      });
    }

    function toImageUrl(i) {
      const raw = (i?.path || i?.url || i || "").toString();
      if (!raw) return "";
      if (raw.startsWith("http") || raw.startsWith("blob:") || raw.startsWith("data:")) return raw;
      if (raw.startsWith("/")) return raw;
      if (raw.includes("public/")) return "/" + raw.replace(/^\//, "");
      return "/public/Tickets_mantenimiento/uploads/" + raw;
    }

    // Exponer utilidades de manera segura
    window.TK = {
      $$, $$$, apiFetch, toastSuccess, toastError, showLoader, hideLoader,
      badgeEstado, badgeUrg, fmtDateTime, bindDropZone, renderImages
    };
  });
})();
