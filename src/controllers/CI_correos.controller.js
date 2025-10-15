const { sendMail } = require('../config/mailer.js');
const { tplCorreoLibre } = require('./CI_correo_template.js');

function splitEmails(str = '') {
  return String(str)
    .split(/[,\s;]+/)
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
}
function onlyGmail(emails) {
  return [...new Set(emails.filter(e => e.endsWith('@gmail.com')))];
}

const CorreosController = {
  async send(req, res) {
    try {
      const { para = '', asunto = '', mensaje = '', cc = '' } = req.body;

      if (!asunto.trim() || !mensaje.trim()) {
        return res.status(400).json({ ok: false, message: 'asunto y mensaje son requeridos' });
      }

      const dest = onlyGmail(splitEmails(para));
      if (!dest.length) {
        return res.status(400).json({ ok: false, message: 'Incluye al menos un correo Gmail en "para"' });
      }
      const ccList = onlyGmail(splitEmails(cc));

      const [to, ...bcc] = dest;

      await sendMail({
        to,
        bcc: bcc.length ? bcc : undefined,
        cc: ccList.length ? ccList : undefined,
        subject: asunto.trim(),
        html: tplCorreoLibre({ asunto, mensaje }),
        text: `${asunto}\n\n${mensaje}`,
      });

      res.status(200).json({ ok: true, message: 'Correos enviados' });
    } catch (e) {
      console.error(e);
      res.status(500).json({ ok: false, message: 'Error enviando correo masivo' });
    }
  }
};

module.exports =  CorreosController ;
