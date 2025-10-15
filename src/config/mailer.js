const nodemailer = require('nodemailer');

const {
  SMTP_HOST,
  SMTP_PORT,
  EMAIL_USER,
  EMAIL_PASS,
  SMTP_FROM,
  SMTP_CA_FILE,
  SMTP_STRICT_TLS = 'false',
} = process.env;

const tlsOptions = {};
if (SMTP_CA_FILE) {
  tlsOptions.ca = fs.readFileSync(path.resolve(SMTP_CA_FILE));
}
// Solo si explícitamente desactivas validación (no recomendado en prod)
if (SMTP_STRICT_TLS === 'false') {
  tlsOptions.rejectUnauthorized = false;
}

if (!SMTP_HOST || !SMTP_PORT || !EMAIL_USER || !EMAIL_PASS || !SMTP_FROM) {
  console.warn('[mailer] Variables SMTP incompletas. Configura .env');
}


const mailer = nodemailer.createTransport({
  host: SMTP_HOST,
  port: Number(SMTP_PORT || 587),
  secure: String(SMTP_PORT) === '465',
  auth: { user: EMAIL_USER, pass: EMAIL_PASS },
  pool: true,
  tls: tlsOptions,
  requireTLS: true,
  maxConnections: 5,
  maxMessages: 100,
});

async function sendMail(opts) {
  const mail = {
    from: SMTP_FROM,
    to: opts.to || undefined,
    bcc: opts.bcc || undefined,
    cc: opts.cc || undefined,
    subject: opts.subject,
    html: opts.html || undefined,
    text: opts.text || undefined,
  };
  return mailer.sendMail(mail);
}

module.exports = { mailer, sendMail };
