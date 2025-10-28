// /src/middleware/validate.js
/**
 * Validaciones minimalistas para cuerpos JSON.
 * Evita traer una lib extra; ajusta según tus reglas.
 */
function requireFields(fields = []) {
  return (req, res, next) => {
    for (const f of fields) {
      if (req.body[f] === undefined || req.body[f] === null || req.body[f] === '') {
        return res.status(400).json({ error: `Campo requerido: ${f}` });
      }
    }
    next();
  };
}

function requireISODate(fields = []) {
  return (req, res, next) => {
    for (const f of fields) {
      const v = req.body[f] ?? req.query[f];
      if (!v || Number.isNaN(Date.parse(v))) {
        return res.status(400).json({ error: `Fecha inválida en ${f} (ISO esperado)` });
      }
    }
    next();
  };
}

module.exports = { requireFields, requireISODate };
