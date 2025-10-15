// ------- utilidades -------
const AFORO = { salon: 60, bbq: 20, reuniones: 12, cancha: 10 };
const NOMBRE = {
    salon: "Salón de eventos",
    bbq: "Área de BBQ",
    reuniones: "Sala de reuniones",
    cancha: "Cancha multiuso",
};

function toMinutes(hhmm) {
    {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
    }
}
function pad(n) {
    {
    return String(n).padStart(2, "0");
    }
}
function addHours(hhmm, hours) {
    {
    const m = toMinutes(hhmm) + hours * 60;
    const H = Math.floor(m / 60),
        M = m % 60;
    return pad(H) + ":" + pad(M);
    }
}
function overlaps(aStart, aEnd, bStart, bEnd) {
    {
    return aStart < bEnd && bStart < aEnd;
    }
}
function hoyISO() {
    {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString().slice(0, 10);
    }
}

// ------- generar opciones de horario -------
const inicioSel = document.getElementById("inicio");
for (let h = 6; h <= 21; h++) {
    {
    // última hora de inicio 21:00 si duración 1h
    const v = pad(h) + ":00";
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = v;
    inicioSel.appendChild(opt);
    }
}
document.getElementById("fecha").min = hoyISO();

// ------- almacenamiento -------
const KEY = "reservas_aeternum";
function load() {
    {
    try {
        {
        return JSON.parse(localStorage.getItem(KEY) || "[]");
        }
    } catch (e) {
        {
        return [];
        }
    }
    }
}
function save(list) {
    {
    localStorage.setItem(KEY, JSON.stringify(list));
    }
}

// ------- demo: reservas semilla si no hay -------
(function seed() {
    {
    const data = load();
    if (data.length === 0) {
        {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        const iso = d.toISOString().slice(0, 10);
        const seed = [
            {
            id: crypto.randomUUID(),
            area: "salon",
            fecha: iso,
            inicio: "18:00",
            fin: "20:00",
            asistentes: 25,
            depto: "5A",
            responsable: "Admin",
            telefono: "",
            notas: "Semilla",
            estado: "aprobada",
            },
            {
            id: crypto.randomUUID(),
            area: "reuniones",
            fecha: iso,
            inicio: "09:00",
            fin: "11:00",
            asistentes: 6,
            depto: "2B",
            responsable: "Admin",
            telefono: "",
            notas: "Semilla",
            estado: "pendiente",
            },
        ];
        save(seed);
        }
    }
    }
})();

// ------- render de tabla -------
const tbody = document.querySelector("#tabla tbody");
function render() {
    {
    const data = load().sort((a, b) =>
        (a.fecha + a.inicio).localeCompare(b.fecha + b.inicio)
    );
    tbody.innerHTML = "";
    for (const r of data) {
        {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${NOMBRE[r.area] || r.area}</td>
            <td>${r.fecha}</td>
            <td>${r.inicio}</td>
            <td>${r.fin}</td>
            <td>${r.asistentes}</td>
            <td>${r.depto}</td>
            <td><span class="status ${r.estado === "aprobada"
            ? "status--aprobada"
            : r.estado === "rechazada"
                ? "status--rechazada"
                : "status--pendiente"
            }}">${r.estado.charAt(0).toUpperCase() + r.estado.slice(1)
            }</span></td>
            <td class="actions no-print">
                <button data-id="${r.id
            }" class="btn-ghost aprobar">Aprobar</button>
                <button data-id="${r.id
            }" class="btn-ghost rechazar">Rechazar</button>
                <button data-id="${r.id
            }" class="btn-ghost eliminar">Eliminar</button>
            </td>`;
        tbody.appendChild(tr);
        }
    }
    }
}
render();

// ------- validación y alta -------
const form = document.getElementById("reservaForm");
const msg = document.getElementById("msg");

form.addEventListener("submit", function (e) {
    {
    e.preventDefault();
    msg.textContent = "";

    const area = document.getElementById("area").value;
    const fecha = document.getElementById("fecha").value;
    const inicio = document.getElementById("inicio").value;
    const dur = parseInt(document.getElementById("duracion").value, 10);
    const asistentes = parseInt(
        document.getElementById("asistentes").value,
        10
    );
    const depto = document.getElementById("departamento").value.trim();
    const responsable = document
        .getElementById("responsable")
        .value.trim();
    const telefono = document.getElementById("telefono").value.trim();
    const notas = document.getElementById("notas").value.trim();

    if (
        !area ||
        !fecha ||
        !inicio ||
        !dur ||
        !asistentes ||
        !depto ||
        !responsable ||
        !telefono
    ) {
        {
        msg.textContent = "Completa todos los campos obligatorios.";
        return;
        }
    }
    if (asistentes > (AFORO[area] || 0)) {
        msg.textContent = `El aforo para ${NOMBRE[area]} es de ${AFORO[area]}.`;
        return;
    }
    const fin = addHours(inicio, dur);
    if (toMinutes(fin) > toMinutes("22:00")) {
        msg.textContent =
        "La reserva debe finalizar a las 22:00 como máximo.";
        return;
    }
    // choque
    const data = load();
    const choques = data.filter(
        (r) =>
        r.area === area &&
        r.fecha === fecha &&
        overlaps(
            toMinutes(inicio),
            toMinutes(fin),
            toMinutes(r.inicio),
            toMinutes(r.fin)
        )
    );
    if (choques.length) {
        msg.textContent =
        "Existe una reserva que se superpone en ese horario.";
        return;
    }

    const nuevo = {
        id: crypto.randomUUID(),
        area,
        fecha,
        inicio,
        fin,
        asistentes,
        depto,
        responsable,
        telefono,
        notas,
        estado: "pendiente",
    };
    data.push(nuevo);
    save(data);
    form.reset();
    msg.textContent = "Reserva registrada en estado pendiente.";
    render();
    }
});

document.getElementById("limpiar").addEventListener("click", () => {
    form.reset();
    msg.textContent = "";
});

// ------- acciones tabla -------
tbody.addEventListener("click", (e) => {
    const id = e.target?.dataset?.id;
    if (!id) return;
    const data = load();
    const idx = data.findIndex((r) => r.id === id);
    if (idx < 0) return;
    if (e.target.classList.contains("eliminar")) {
    if (confirm("¿Eliminar la reserva?")) {
        data.splice(idx, 1);
        save(data);
        render();
    }
    } else if (e.target.classList.contains("aprobar")) {
    data[idx].estado = "aprobada";
    save(data);
    render();
    } else if (e.target.classList.contains("rechazar")) {
    data[idx].estado = "rechazada";
    save(data);
    render();
    }
});

// ------- exportar -------
document.getElementById("exportar").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(load(), null, 2)], {
    type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "reservas.json";
    a.click();
    URL.revokeObjectURL(url);
});

// ------- comprobante (modal + QR demo) -------
(function () {
    // modal skeleton
    const modal = document.createElement("div");
    modal.id = "receiptModal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.style.position = "fixed";
    modal.style.inset = "0";
    modal.style.background = "rgba(0,0,0,.35)";
    modal.style.display = "none";
    modal.style.alignItems = "center";
    modal.style.justifyContent = "center";
    modal.innerHTML = `
    <div id="receiptCard" class="card" style="width:720px; max-width:95vw; padding:1.25rem; border-radius:16px; background:#fff">
        <div style="display:flex; gap:1rem; align-items:center; border-bottom:1px solid #eee; padding-bottom:.75rem; margin-bottom:.75rem">
        <img src="../img/logo.jpeg" alt="Logo del Edificio Aeternum" width="40" height="40" style="border-radius:8px">
        <div>
            <h3 style="margin:0">Comprobante de Reserva</h3>
            <small class="muted">Edificio Aeternum</small>
        </div>
        <button id="closeReceipt" class="btn-ghost no-print" style="margin-left:auto">Cerrar</button>
        </div>
        <div id="receiptBody" class="grid" style="grid-template-columns: 1fr 180px; gap:1rem">
        <div>
            <div style="display:grid; grid-template-columns: 160px 1fr; gap:.5rem; align-items:center">
            <div class="muted">Código</div><div id="r-id"></div>
            <div class="muted">Área</div><div id="r-area"></div>
            <div class="muted">Fecha</div><div id="r-fecha"></div>
            <div class="muted">Horario</div><div id="r-horario"></div>
            <div class="muted">Asistentes</div><div id="r-asist"></div>
            <div class="muted">Departamento</div><div id="r-depto"></div>
            <div class="muted">Responsable</div><div id="r-resp"></div>
            <div class="muted">Teléfono</div><div id="r-tel"></div>
            <div class="muted">Notas</div><div id="r-notas"></div>
            <div class="muted">Estado</div><div id="r-estado"></div>
            </div>
        </div>
        <div style="text-align:center">
            <canvas id="qrCanvas" width="160" height="160" style="border-radius:8px;border:1px solid #eee; background:#fff"></canvas>
            <div class="muted" style="font-size:.75rem; margin-top:.25rem">Código QR (demo)</div>
        </div>
        </div>
        <div class="no-print" style="display:flex; gap:.5rem; justify-content:flex-end; margin-top:1rem">
        <button id="emailSend" class="btn-ghost">Enviar por correo</button>
        <button onclick="window.print()" class="btn">Imprimir</button>
        </div>
    </div>`;
    document.body.appendChild(modal);

    function drawFakeQR(canvas, seedText) {
    // pseudo-QR: genera un patrón en base a un hash simple del seed
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);
    // Fondo
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size, size);
    // Patrón
    function hash(s) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
        }
        return h >>> 0;
    }
    let h = hash(seedText);
    const cells = 29; // como una cuadrícula densa
    const cell = Math.floor(size / cells);
    ctx.fillStyle = "#000";
    for (let y = 0; y < cells; y++) {
        for (let x = 0; x < cells; x++) {
        // regiones de posición tipo QR en 3 esquinas
        const corner =
            (x < 7 && y < 7) ||
            (x > cells - 8 && y < 7) ||
            (x < 7 && y > cells - 8);
        if (corner) {
            // dibuja marco de buscadores
            if (
            x === 1 ||
            x === cells - 7 ||
            x === 1 ||
            y === 1 ||
            y === cells - 7 ||
            y === 1
            ) {
            /*skip*/
            }
            ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
            continue;
        }
        // patrón pseudoaleatorio
        h = (h * 1664525 + 1013904223) >>> 0;
        if (h & 0x10000) {
            ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
        }
        }
    }
    // borde
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, size - 1, size - 1);
    }

    function openReceipt(r) {
    document.getElementById("r-id").textContent = r.id;
    document.getElementById("r-area").textContent =
        NOMBRE[r.area] || r.area;
    document.getElementById("r-fecha").textContent = r.fecha;
    document.getElementById("r-horario").textContent =
        r.inicio + " — " + r.fin;
    document.getElementById("r-asist").textContent = r.asistentes;
    document.getElementById("r-depto").textContent = r.depto;
    document.getElementById("r-resp").textContent = r.responsable;
    document.getElementById("r-tel").textContent = r.telefono;
    document.getElementById("r-notas").textContent = r.notas || "—";
    document.getElementById("r-estado").innerHTML =
        '<span class="status ' +
        (r.estado === "aprobada"
        ? "status--aprobada"
        : r.estado === "rechazada"
            ? "status--rechazada"
            : "status--pendiente") +
        '">' +
        r.estado.charAt(0).toUpperCase() +
        r.estado.slice(1) +
        "</span>";
    const canvas = document.getElementById("qrCanvas");
    const payload = `AET|${r.id.slice(0, 8)}|${r.area}|${r.fecha}|${r.inicio
        }-${r.fin}`;
    drawFakeQR(canvas, payload);
    modal.style.display = "flex";

    document.getElementById("emailSend").onclick = function () {
        const correo = prompt("Ingresa el correo del destinatario:");
        if (!correo) return;
        // Simulación de envío: compone un mailto con el resumen
        const asunto = encodeURIComponent(
        "Comprobante de Reserva - Aeternum"
        );
        const cuerpo = encodeURIComponent(
        `Comprobante de Reserva

    Código: ${r.id}
    Área: ${NOMBRE[r.area] || r.area}
    Fecha: ${r.fecha}
    Horario: ${r.inicio} - ${r.fin}
    Asistentes: ${r.asistentes}
    Departamento: ${r.depto}
    Responsable: ${r.responsable}
    Teléfono: ${r.telefono}
    Notas: ${r.notas || "—"}
    Estado: ${r.estado.toUpperCase()}

    Este es un envío simulado.`
        );
        window.location.href =
        "mailto:" + correo + "?subject=" + asunto + "&body=" + cuerpo;
    };
    }

    document
    .getElementById("closeReceipt")
    .addEventListener("click", () => {
        modal.style.display = "none";
    });
    modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.style.display = "none";
    });

    // añadir botón "Comprobante" en la tabla
    const oldRender = render;
    render = function () {
    oldRender();
    // agrega botones de comprobante a cada fila
    const data = load();
    const rows = document.querySelectorAll("#tabla tbody tr");
    rows.forEach((tr, i) => {
        const actions = tr.querySelector(".actions");
        if (!actions) return;
        const id = data[i]?.id;
        if (!id) return;
        // si ya existe, no duplicar
        if (!actions.querySelector(".comprobante")) {
        const btn = document.createElement("button");
        btn.textContent = "Comprobante";
        btn.className = "btn-ghost comprobante";
        btn.dataset.id = id;
        actions.prepend(btn);
        }
    });
    };

    // handler para abrir comprobante
    tbody.addEventListener("click", (e) => {
    if (e.target && e.target.classList.contains("comprobante")) {
        const id = e.target.dataset.id;
        const data = load();
        const r = data.find((x) => x.id === id);
        if (r) openReceipt(r);
    }
    });
})();