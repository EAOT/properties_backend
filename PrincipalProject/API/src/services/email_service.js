const nodemailer = require('nodemailer');

const {
  SMTP_HOST,
  SMTP_PORT,
  SMTP_USER,
  SMTP_PASS,
  MAIL_FROM,
} = process.env;

const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: Number(SMTP_PORT || 587),
  secure: Number(SMTP_PORT) === 465,
  auth: {
    user: SMTP_USER,
    pass: SMTP_PASS,
  },
});

async function sendPaymentConfirmationEmail({ to, propertyName }) {
  if (!to) return;

  const subject = 'Confirmación de pago';
  const text = propertyName
    ? `Hola! Tu pago para visitar "${propertyName}" fue validado correctamente.`
    : 'Hola! Tu pago fue validado correctamente.';

  await transporter.sendMail({
    from: MAIL_FROM || SMTP_USER,
    to,
    subject,
    text,
  });
}

module.exports = {
  sendPaymentConfirmationEmail,
};
