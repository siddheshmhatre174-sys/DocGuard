// Lightweight mailer wrapper. Falls back to console.log if SMTP not configured.
require('dotenv').config();
let transporter = null;
try {
  const nodemailer = require('nodemailer');
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE } = process.env;
  if (SMTP_HOST && SMTP_PORT && SMTP_USER) {
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT),
      secure: SMTP_SECURE === 'true',
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS
      }
    });
  }
} catch (e) {
  // nodemailer not installed or failed to load
  transporter = null;
}

async function sendMail(to, subject, text, html) {
  if (transporter) {
    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to,
        subject,
        text,
        html
      });
      return true;
    } catch (e) {
      console.warn('Mailer error, falling back to console.log', e.message);
    }
  }
  // Fallback
  console.log('--- Mail fallback ---');
  console.log('To:', to);
  console.log('Subject:', subject);
  console.log('Text:', text);
  if (html) console.log('HTML:', html);
  console.log('---------------------');
  return false;
}

module.exports = { sendMail };
