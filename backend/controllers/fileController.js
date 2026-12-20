const db = require('../config/db');
const path = require('path');
const fs = require('fs');
const { encryptBufferWithPasskey, decryptBufferWithPasskey } = require('../utils/encrypt');
const { addPdfWatermark, addImageWatermark } = require('../utils/watermark');
const { createHmacSignature } = require('../utils/sign');
const logger = require('../utils/logger');
const storageService = require('../services/storageService');
const locationService = require('../services/locationService');
const otpService = require('../services/otpService');

// Upload
exports.uploadFile = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const passkey = req.body && req.body.passkey;
    if (typeof passkey !== 'string' || passkey.length < 8) return res.status(400).json({ error: 'Passkey must be at least 8 characters long' });
    const ownerId = req.user.id;
    const filename = req.file.filename;
    const originalname = req.file.originalname;
    
    console.log(`Starting upload for file: ${originalname} (${req.file.size} bytes)`);
    
    // Get current storage mode
    const storageMode = await storageService.getStorageMode();
    
    // Read file buffer
    const fileBuffer = fs.readFileSync(req.file.path);
    console.log(`Read file buffer: ${fileBuffer.length} bytes`);
    
    // Create temporary file for watermarking and encryption
    const tempPath = path.join(__dirname, '../uploads', 'temp-' + filename);
    fs.writeFileSync(tempPath, fileBuffer);
    console.log(`Created temp file at: ${tempPath}`);

    // add visible watermark for PDFs/images with uploader email
    const lower = originalname.toLowerCase();
    const t0 = process.hrtime.bigint();
    let watermarkTime = 0n;
    let watermarkApplied = false;
    try {
      if (lower.endsWith('.pdf')) {
        console.log('Adding PDF watermark...');
        watermarkApplied = await addPdfWatermark(tempPath, req.user.email);
        console.log(watermarkApplied ? 'PDF watermark added successfully' : 'PDF watermark was not applied');
      } else if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
        console.log(`Adding image watermark for ${lower}...`);
        watermarkApplied = await addImageWatermark(tempPath, req.user.email);
        console.log(watermarkApplied ? 'Image watermark added successfully' : 'Image watermark was not applied');
      }
    } catch (watermarkErr) {
      console.warn('Watermarking failed but continuing upload:', watermarkErr.message);
    }
    watermarkTime = process.hrtime.bigint() - t0;

    // Read possibly-watermarked buffer
    const toEncryptBuffer = fs.readFileSync(tempPath);
    console.log(`Read buffer for encryption: ${toEncryptBuffer.length} bytes`);

    // Encrypt with user passkey (measure time)
    const t1 = process.hrtime.bigint();
    const encryptedBuffer = encryptBufferWithPasskey(toEncryptBuffer, passkey);
    const encryptTime = process.hrtime.bigint() - t1;
    console.log(`Encrypted buffer: ${encryptedBuffer.length} bytes`);
    
    // Create digital signature (.sig) alongside encrypted file (measure)
    const t2 = process.hrtime.bigint();
    const signatureHex = createHmacSignature(encryptedBuffer, passkey);
    const signatureBuffer = Buffer.from(signatureHex, 'utf8');
    const signTime = process.hrtime.bigint() - t2;
    console.log(`Created signature: ${signatureHex.substring(0, 16)}...`);
    
    // Clean up temporary file
    fs.unlinkSync(tempPath);
    console.log('Cleaned up temp file');
    
    try {
      fs.unlinkSync(req.file.path);
    } catch (e) {
      console.warn('Could not delete original upload file:', e.message);
    }

    // Upload to storage service (local or Azure) (measure)
    const t3 = process.hrtime.bigint();
    console.log('Uploading encrypted file to storage...');
    const uploadResult = await storageService.uploadFile(encryptedBuffer, filename, originalname);
    console.log('Uploaded encrypted file successfully');
    
    // Upload signature as separate file
    console.log('Uploading signature file to storage...');
    await storageService.uploadFile(signatureBuffer, filename + '.sig', filename + '.sig');
    console.log('Uploaded signature file successfully');
    
    const storageTime = process.hrtime.bigint() - t3;

    const [result] = await db.query('INSERT INTO files (owner_id, filename, originalname, storage_mode, file_size_bytes, signature_hash, signature_algorithm, watermark_applied, watermark_email, encryption_algorithm) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', 
      [ownerId, filename, originalname, storageMode, encryptedBuffer.length, signatureHex, 'hmac-sha256', watermarkApplied, watermarkApplied ? req.user.email : null, 'aes-256-gcm']);
    console.log(`Inserted file record with ID: ${result.insertId}`);

    // Record digital signature in document_signatures table
    try {
      await db.query('INSERT INTO document_signatures (file_id, signature_hash, signature_algorithm) VALUES (?, ?, ?)', 
        [result.insertId, signatureHex, 'hmac-sha256']);
      console.log('Recorded document signature');
    } catch (e) {
      console.warn('Failed to record signature', e);
    }

    // Record watermark in document_watermarks table if successfully applied
    if (watermarkApplied) {
      try {
        await db.query('INSERT INTO document_watermarks (file_id, watermark_email, watermark_type) VALUES (?, ?, ?)', 
          [result.insertId, req.user.email, 'visible']);
        console.log('Recorded document watermark');
      } catch (e) {
        console.warn('Failed to record watermark', e);
      }
    }

    // Record evaluation metrics to evaluation_results table (ms)
    try {
      const fileId = result.insertId;
      const toMs = (ns) => Number(ns) / 1e6;
      await db.query('INSERT INTO evaluation_results (file_id, metric_key, metric_value, meta) VALUES (?, ?, ?, ?), (?, ?, ?, ?), (?, ?, ?, ?), (?, ?, ?, ?)', [
        fileId, 'watermark_ms', toMs(watermarkTime), JSON.stringify({ originalname }),
        fileId, 'encrypt_ms', toMs(encryptTime), JSON.stringify({ algorithm: 'aes-256-gcm' }),
        fileId, 'sign_ms', toMs(signTime), JSON.stringify({ algo: 'hmac-sha256' }),
        fileId, 'storage_ms', toMs(storageTime), JSON.stringify({ storage: uploadResult.storage || 'unknown' })
      ]);
      console.log('Recorded evaluation metrics');
    } catch (e) {
      console.warn('Failed to record evaluation metrics', e);
    }

    // log
    logger.logAction(req.user.email, 'upload', result.insertId, 'success', req);

    res.json({ 
      message: `File uploaded, encrypted, signed, and stored to ${storageMode}`, 
      fileId: result.insertId, 
      filename, 
      originalname,
      storage: storageMode
    });
  } catch (err) {
    console.error('Upload error:', err);
    logger.logAction(req.user.email, 'upload', null, 'failed', req);
    res.status(500).json({ error: 'File upload failed', details: err.message });
  }
};

// List files for owner
exports.listUserFiles = async (req, res) => {
  try {
    const ownerId = req.user.id;
    const [rows] = await db.query('SELECT id, filename, originalname, uploaded_at FROM files WHERE owner_id = ?', [ownerId]);
    res.json(rows);
  } catch (err) {
    console.error('List files error:', err);
    res.status(500).json({ error: 'Failed to list files' });
  }
};

// Download file (owner or granted)
exports.downloadFile = async (req, res) => {
  try {
    const fileId = req.params.id;
    const userId = req.user.id;

    const [rows] = await db.query('SELECT * FROM files WHERE id = ?', [fileId]);
    if (!rows.length) return res.status(404).json({ error: 'File not found' });
    const file = rows[0];

    // permission: owner or access middleware has set req.accessRole
    if (Number(file.owner_id) !== Number(userId) && !req.accessRole) {
      return res.status(403).json({
        error: 'Not authorized to download this file',
        reason: req.accessDenialReason || 'No access rule found'
      });
    }

    // Require OTP for non-owner accesses
    if (Number(file.owner_id) !== Number(userId)) {
      const otpCode = req.query.otp || null;
      if (!otpCode) return res.status(400).json({ error: 'OTP required' });
      const ok = otpService.consumeOtp(fileId, req.user.email, otpCode);
      if (!ok.ok) return res.status(400).json({ error: ok.reason || 'OTP verification failed' });
    }

    return res.status(400).json({
      error: 'This document requires its passkey. Use the secure passkey download endpoint.'
    });
  } catch (err) {
    console.error('Download error:', err);
    logger.logAction(req.user.email, 'download', req.params.id, 'failed', req);
    res.status(500).json({ error: 'File download failed' });
  }
};

// View file inline (owner or granted) - requires passkey to decrypt
exports.viewFile = async (req, res) => {
  try {
    const fileId = req.params.id;
    const userId = req.user.id;
    const passkey = req.body && req.body.passkey;
    const role = req.accessRole;
    if (!passkey) return res.status(400).json({ error: 'Passkey is required' });

    const [rows] = await db.query('SELECT * FROM files WHERE id = ?', [fileId]);
    if (!rows.length) return res.status(404).json({ error: 'File not found' });
    const file = rows[0];

    if (Number(file.owner_id) !== Number(userId) && !role) {
      return res.status(403).json({
        error: 'Not authorized to view this file',
        reason: req.accessDenialReason || 'No access rule found'
      });
    }
    if (Number(file.owner_id) !== Number(userId)) {
      // role must allow viewing
      if (!(role === 'read' || role === 'download' || role === 'share' || role === 'write')) {
        return res.status(403).json({ error: 'View not permitted' });
      }
      // require OTP
      const otpCode = req.body && req.body.otp;
      if (!otpCode) return res.status(400).json({ error: 'OTP required' });
      const ok = otpService.consumeOtp(fileId, req.user.email, otpCode);
      if (!ok.ok) return res.status(400).json({ error: ok.reason || 'OTP verification failed' });
    }

    const fileExists = await storageService.fileExists(file.filename);
    if (!fileExists) return res.status(404).json({ error: 'File not found in storage' });

    const fileData = await storageService.downloadFile(file.filename);

    // Decrypt in memory with passkey
    let decrypted;
    try {
      decrypted = decryptBufferWithPasskey(fileData.buffer, passkey);
    } catch (e) {
      return res.status(400).json({ error: 'Invalid passkey or corrupted file' });
    }

    // Content-Type
    const ext = path.extname(file.originalname).toLowerCase();
    let contentType = 'application/octet-stream';
    if (ext === '.pdf') contentType = 'application/pdf';
    else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
    else if (ext === '.png') contentType = 'image/png';
    else if (ext === '.gif') contentType = 'image/gif';
    else if (ext === '.txt') contentType = 'text/plain; charset=utf-8';

    res.setHeader('Content-Type', contentType);
    // Ensure inline rendering in browsers
    res.setHeader('Content-Disposition', `inline; filename="${file.originalname}"`);
    res.send(decrypted);

    logger.logAction(req.user.email, 'view', fileId, 'success', req);
  } catch (err) {
    console.error('View error:', err);
    logger.logAction(req.user.email, 'view', req.params.id, 'failed', req);
    res.status(500).json({ error: 'File view failed' });
  }
};

// Download decrypted file (requires role download/share) and passkey
exports.downloadFileWithPasskey = async (req, res) => {
  try {
    const fileId = req.params.id;
    const userId = req.user.id;
    const passkey = req.body && req.body.passkey;
    const role = req.accessRole;
    if (!passkey) return res.status(400).json({ error: 'Passkey is required' });

    const [rows] = await db.query('SELECT * FROM files WHERE id = ?', [fileId]);
    if (!rows.length) return res.status(404).json({ error: 'File not found' });
    const file = rows[0];

    if (Number(file.owner_id) !== Number(userId) && !role) {
      return res.status(403).json({
        error: 'Not authorized to download this file',
        reason: req.accessDenialReason || 'No access rule found'
      });
    }
    if (Number(file.owner_id) !== Number(userId)) {
      if (!(role === 'download' || role === 'share' || role === 'write')) {
        return res.status(403).json({ error: 'Download not permitted' });
      }
      // require OTP
      const otpCode = req.body && req.body.otp;
      if (!otpCode) return res.status(400).json({ error: 'OTP required' });
      const ok = otpService.consumeOtp(fileId, req.user.email, otpCode);
      if (!ok.ok) return res.status(400).json({ error: ok.reason || 'OTP verification failed' });
    }

    const fileExists = await storageService.fileExists(file.filename);
    if (!fileExists) return res.status(404).json({ error: 'File not found in storage' });

    const fileData = await storageService.downloadFile(file.filename);
    let decrypted;
    try {
      decrypted = decryptBufferWithPasskey(fileData.buffer, passkey);
    } catch (e) {
      return res.status(400).json({ error: 'Invalid passkey or corrupted file' });
    }

    const ext = path.extname(file.originalname).toLowerCase();
    let contentType = 'application/octet-stream';
    if (ext === '.pdf') contentType = 'application/pdf';
    else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
    else if (ext === '.png') contentType = 'image/png';
    else if (ext === '.doc' || ext === '.docx') contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    else if (ext === '.txt') contentType = 'text/plain';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.originalname}"`);
    res.send(decrypted);

    logger.logAction(req.user.email, 'download', fileId, 'success', req);
  } catch (err) {
    console.error('Download (passkey) error:', err);
    logger.logAction(req.user.email, 'download', req.params.id, 'failed', req);
    res.status(500).json({ error: 'File download failed' });
  }
};

// Delete file
exports.deleteFile = async (req, res) => {
  try {
    const fileId = req.params.id;
    const userId = req.user.id;
    const [rows] = await db.query('SELECT * FROM files WHERE id = ?', [fileId]);
    if (!rows.length) return res.status(404).json({ error: 'File not found' });
    const file = rows[0];
    if (Number(file.owner_id) !== Number(userId)) return res.status(403).json({ error: 'Not authorized to delete' });

    // Delete file from storage service
    await storageService.deleteFile(file.filename);
    // The detached signature is stored as a companion object.
    try { await storageService.deleteFile(file.filename + '.sig'); } catch (signatureDeleteError) {
      console.warn('Could not delete signature object:', signatureDeleteError.message);
    }
    
    // Delete from database
    await db.query('DELETE FROM files WHERE id = ?', [fileId]);
    logger.logAction(req.user.email, 'delete', fileId, 'success', req);
    res.json({ message: 'File deleted successfully' });
  } catch (err) {
    console.error('Delete error', err);
    logger.logAction(req.user.email, 'delete', req.params.id, 'failed', req);
    res.status(500).json({ error: 'Failed to delete file' });
  }
};
