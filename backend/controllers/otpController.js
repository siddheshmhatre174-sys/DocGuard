const db = require('../config/db');
const otpService = require('../services/otpService');
const mailer = require('../utils/mailer');
const logger = require('../utils/logger');

exports.requestOtp = async (req, res) => {
  try {
    const fileId = req.params.id;
    const userEmail = req.user.email;
    const passkey = req.body && req.body.passkey;

    // Passkey is now required for OTP request
    // Validation should have been done via validateAccessForOtp endpoint first
    // But we do a quick check here too for security
    if (!passkey) {
      return res.status(400).json({ error: 'Passkey is required. Please validate access first.' });
    }

    // Ensure file exists and user has an access rule (or is owner)
    const [files] = await db.query('SELECT * FROM files WHERE id = ?', [fileId]);
    if (!files.length) return res.status(404).json({ error: 'File not found' });
    const file = files[0];
    if (file.owner_id === req.user.id) {
      return res.status(400).json({ error: 'Owner does not require OTP' });
    }

    const [rules] = await db.query('SELECT * FROM access_rules WHERE file_id = ? AND user_email = ?', [fileId, userEmail]);
    if (!rules.length) return res.status(403).json({ error: 'No access rule found for user' });

    // Quick passkey validation (full validation should be done via validateAccessForOtp)
    const storageService = require('../services/storageService');
    const { decryptBufferWithPasskey } = require('../utils/encrypt');
    try {
      const fileData = await storageService.downloadFile(file.filename);
      decryptBufferWithPasskey(fileData.buffer, passkey);
    } catch (decryptError) {
      return res.status(400).json({ error: 'Invalid passkey. Please verify your passkey before requesting OTP.' });
    }

    // Generate OTP only if all validations pass
    const code = otpService.generateOtp(fileId, userEmail);

    // Send via mail (best-effort)
    const subject = `Your access OTP for file ${file.originalname}`;
    const text = `Your one-time code is: ${code}. It expires in 5 minutes.`;
    const mailSent = await mailer.sendMail(userEmail, subject, text);

    logger.logAction(userEmail, 'otp_request', fileId, mailSent ? 'sent' : 'fallback');
    // If mail wasn't sent and OTP_DEBUG is enabled, return the code in the response for development convenience
    if (!mailSent && process.env.OTP_DEBUG === 'true') {
      return res.json({ message: 'OTP sent (fallback)', dev_otp: code });
    }
    res.json({ message: 'OTP sent (if email configured)'});
  } catch (err) {
    console.error('requestOtp error', err);
    res.status(500).json({ error: 'Failed to request OTP' });
  }
};

exports.verifyOtp = async (req, res) => {
  try {
    const fileId = req.params.id;
    const userEmail = req.user.email;
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: 'OTP code required' });
    const ok = otpService.consumeOtp(fileId, userEmail, code);
    if (!ok.ok) return res.status(400).json({ error: ok.reason || 'Invalid OTP' });
    logger.logAction(userEmail, 'otp_verify', fileId, 'success');
    res.json({ message: 'OTP verified' });
  } catch (err) {
    console.error('verifyOtp error', err);
    res.status(500).json({ error: 'Failed to verify OTP' });
  }
};

module.exports = exports;
