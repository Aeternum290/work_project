function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;')
    .replaceAll('"','&quot;')
    .replaceAll("'","&#039;");
}

function tplAnuncio({ titulo, texto }) {
  return `
  <div style="font-family:system-ui,Segoe UI,Roboto,Arial,sans-serif;max-width:640px;margin:auto;">
    <h2 style="color:#0b5cff;margin-bottom:8px;">Nuevo anuncio</h2>
    <h3 style="margin:8px 0 12px 0;">${escapeHtml(titulo)}</h3>
    <div style="background:#f7f9ff;border:1px solid #dfe8ff;border-radius:8px;padding:14px;white-space:pre-wrap;">
      ${escapeHtml(texto || '')}
    </div>
    <p style="color:#667; font-size:12px;margin-top:18px">
      Este mensaje fue enviado por el sistema de Comunicación Interna del condominio.
    </p>
  </div>`;
}

function tplCorreoLibre({ asunto, mensaje }) {
  return `
  <div style="font-family:system-ui,Segoe UI,Roboto,Arial,sans-serif;max-width:640px;margin:auto;">
    <h2 style="color:#0b5cff;margin-bottom:8px;">${escapeHtml(asunto)}</h2>
    <div style="background:#f7f9ff;border:1px solid #dfe8ff;border-radius:8px;padding:14px;white-space:pre-wrap;">
      ${escapeHtml(mensaje || '')}
    </div>
    <p style="color:#667; font-size:12px;margin-top:18px">
      Este mensaje fue enviado por el administrador del condominio.
    </p>
  </div>`;
}

module.exports = { tplAnuncio, tplCorreoLibre, escapeHtml };
