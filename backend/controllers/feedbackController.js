const db = require('../config/db');

exports.createFeedback = async (req, res) => {
  try {
    const email = String(req.body.email || req.user?.email || '').trim().toLowerCase();
    const message = String(req.body.message || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'A valid email address is required.' });
    if (message.length < 5 || message.length > 5000) return res.status(400).json({ error: 'Feedback must be between 5 and 5000 characters.' });
    const [result] = await db.execute('INSERT INTO feedback (email, message) VALUES (?, ?)', [email, message]);
    res.status(201).json({ message: 'Feedback submitted successfully.', id: result.insertId });
  } catch (error) {
    console.error('Create feedback error:', error.message);
    res.status(500).json({ error: 'Failed to submit feedback.' });
  }
};

exports.getFeedback = async (_req, res) => {
  try {
    const [rows] = await db.query('SELECT id, email, message, reply, status, created_at FROM feedback ORDER BY created_at DESC');
    res.json({ feedbacks: rows });
  } catch (error) {
    console.error('Get feedback error:', error.message);
    res.status(500).json({ error: 'Failed to fetch feedback.' });
  }
};

exports.replyFeedback = async (req, res) => {
  try {
    const message = String(req.body.message || '').trim();
    if (!message || message.length > 5000) return res.status(400).json({ error: 'A reply between 1 and 5000 characters is required.' });
    const [result] = await db.execute("UPDATE feedback SET reply = ?, status = 'replied', replied_at = NOW() WHERE id = ?", [message, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Feedback not found.' });
    res.json({ message: 'Reply saved successfully.' });
  } catch (error) {
    console.error('Reply feedback error:', error.message);
    res.status(500).json({ error: 'Failed to save reply.' });
  }
};
