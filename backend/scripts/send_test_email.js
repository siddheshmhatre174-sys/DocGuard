require('dotenv').config();
const mailer = require('../utils/mailer');

(async () => {
  try {
    const ok = await mailer.sendMail(process.env.SMTP_USER, 'DocGuard test email', 'This is a test from DocGuard SMTP setup.');
    console.log('sendMail returned:', ok);
    process.exit(0);
  } catch (e) {
    console.error('send test email error', e);
    process.exit(1);
  }
})();