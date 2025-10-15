/**
 * Helper de API: centraliza fetch + manejo de errores.
 * Ajusta BASE según tu app (si sirves /api desde el mismo host, queda "/api/ci")
 */
const BASE = '/api/ci';

/**
 * Helper universal para llamadas API REST con fetch.
 * Envía cookies de sesión por defecto (credentials: 'include').
 */
export async function api(
  path,
  { method = 'GET', body, headers, withAuth = true } = {}
) {
  const options = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(headers || {})
    },
  };

  if (body) options.body = JSON.stringify(body);

  // 👇 Esto garantiza que siempre se envíen cookies de sesión
  if (withAuth) options.credentials = 'include';

  const res = await fetch(`${BASE}${path}`, options);

  let payload = null;
  try {
    payload = await res.json();
  } catch {
    // si no hay body JSON, ignorar
  }

  if (!res.ok || (payload && payload.ok === false)) {
    const err = new Error(payload?.message || `Error ${res.status}`);
    err.status = res.status;
    throw err;
  }

  return payload;
}

// Endpoints de dominio (ajusta a tus rutas reales):
export const CI = {
  // Anuncios
  listAnuncios: () => api('/anuncios'),
  createAnuncio: (data) => api('/anuncios', { method: 'POST', body: data }),
  updateAnuncio: (id, data) => api(`/anuncios/${id}`, { method: 'PUT', body: data }),
  deleteAnuncio: (id) => api(`/anuncios/${id}`, { method: 'DELETE' }),

  // Correos
  sendCorreo: (data) => api('/correos', { method: 'POST', body: data }),
  
  // Buzón
  listQuejas: () => api('/quejas'),
  listMisQuejas: () => api('/quejas/mias'),
  createQueja: (data) => api('/quejas', { method: 'POST', body: data }),
  responderQueja: (id, respuesta) => api(`/quejas/${id}/responder`, {method: 'POST', body: { respuesta }}),
  listRespuestas: (id) => api(`/quejas/${id}/respuestas`),
  
  // Votaciones
  listVotaciones: () => api('/votaciones'),
  createVotacion: (data) => api('/votaciones', { method: 'POST', body: data }),
  votar: (votacionId, opcionId, voterToken) => api(`/votaciones/${votacionId}/votar`, { method: 'POST', body: { opcionId, voterToken } }),
  deleteVotacion: (id) => api(`/votaciones/${id}`, { method: 'DELETE' }),
  publishVotacion: (id, published) => api(`/votaciones/${id}/publish`, { method: 'PUT', body: { published } }),
  
  // Chat
  listMensajes: () => api('/chat'),
  sendMensaje: (data) => api('/chat', { method: 'POST', body: data }),

  // Calendario
  listEventos: (params={}) => {
    const usp = new URLSearchParams(params).toString();
    return api(`/calendario/events${usp ? `?${usp}` : ''}`);
  },
  createEvento: (data) => api('/calendario/events', { method:'POST', body:data }),
  updateEvento: (id, data) => api(`/calendario/events/${id}`, { method:'PUT', body:data }),
  deleteEvento: (id) => api(`/calendario/events/${id}`, { method:'DELETE' }),
  rsvpEvento: (id, status, deviceToken) => api(`/calendario/events/${id}/rsvp`, { method:'POST', body:{ status, deviceToken } })
};
