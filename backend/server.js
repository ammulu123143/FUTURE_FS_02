require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { dbQuery } = require('./database');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_crm_key';

// Middleware
app.use(cors());
app.use(express.json());

// Public route: Webhook or Form Integration to create lead
app.post('/api/leads', async (req, res) => {
  const { name, email, phone, source, message, status } = req.body;

  if (!name || !email || !source) {
    return res.status(400).json({ error: 'Name, email, and source are required fields' });
  }

  try {
    const result = await dbQuery.run(
      'INSERT INTO leads (name, email, phone, source, message, status) VALUES (?, ?, ?, ?, ?, ?)',
      [name, email, phone || null, source, message || null, status || 'new']
    );
    res.status(201).json({ message: 'Lead submitted successfully', leadId: result.id });
  } catch (err) {
    console.error('Error creating lead:', err.message);
    res.status(500).json({ error: 'Database error while saving lead' });
  }
});

// Admin login route
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    const user = await dbQuery.get('SELECT * FROM users WHERE username = ?', [username]);
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const isMatch = bcrypt.compareSync(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({ token, username: user.username, role: user.role });
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Authentication middleware for CRM routes
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// CRM Dashboard Stats
app.get('/api/crm/stats', authenticateToken, async (req, res) => {
  try {
    const stats = await dbQuery.all(`
      SELECT 
        COUNT(*) as total,
        SUM(case when status = 'new' then 1 else 0 end) as newCount,
        SUM(case when status = 'contacted' then 1 else 0 end) as contactedCount,
        SUM(case when status = 'converted' then 1 else 0 end) as convertedCount
      FROM leads
    `);
    
    const sources = await dbQuery.all(`
      SELECT source, COUNT(*) as count 
      FROM leads 
      GROUP BY source
    `);

    res.json({
      summary: stats[0] || { total: 0, newCount: 0, contactedCount: 0, convertedCount: 0 },
      sources
    });
  } catch (err) {
    console.error('Error fetching stats:', err.message);
    res.status(500).json({ error: 'Failed to retrieve stats' });
  }
});

// Admin Route: Get leads with filtering/search
app.get('/api/leads', authenticateToken, async (req, res) => {
  const { status, source, search } = req.query;

  let query = 'SELECT * FROM leads WHERE 1=1';
  const params = [];

  if (status) {
    query += ' AND status = ?';
    params.push(status);
  }

  if (source) {
    query += ' AND source = ?';
    params.push(source);
  }

  if (search) {
    query += ' AND (name LIKE ? OR email LIKE ? OR message LIKE ?)';
    const searchParam = `%${search}%`;
    params.push(searchParam, searchParam, searchParam);
  }

  query += ' ORDER BY created_at DESC';

  try {
    const leads = await dbQuery.all(query, params);
    res.json(leads);
  } catch (err) {
    console.error('Error fetching leads:', err.message);
    res.status(500).json({ error: 'Database error' });
  }
});

// Admin Route: Get specific lead and its notes
app.get('/api/leads/:id', authenticateToken, async (req, res) => {
  const leadId = req.params.id;

  try {
    const lead = await dbQuery.get('SELECT * FROM leads WHERE id = ?', [leadId]);
    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    const notes = await dbQuery.all('SELECT * FROM notes WHERE lead_id = ? ORDER BY created_at DESC', [leadId]);
    res.json({ ...lead, notes });
  } catch (err) {
    console.error('Error fetching lead details:', err.message);
    res.status(500).json({ error: 'Database error' });
  }
});

// Admin Route: Update Lead Status
app.put('/api/leads/:id/status', authenticateToken, async (req, res) => {
  const leadId = req.params.id;
  const { status } = req.body;

  if (!['new', 'contacted', 'converted'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status value' });
  }

  try {
    const result = await dbQuery.run(
      'UPDATE leads SET status = ? WHERE id = ?',
      [status, leadId]
    );

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    // Auto-create a system note when status is updated
    await dbQuery.run(
      'INSERT INTO notes (lead_id, content) VALUES (?, ?)',
      [leadId, `System: Status updated to "${status}"`]
    );

    res.json({ message: 'Lead status updated successfully' });
  } catch (err) {
    console.error('Error updating status:', err.message);
    res.status(500).json({ error: 'Database error' });
  }
});

// Admin Route: Add note to a lead
app.post('/api/leads/:id/notes', authenticateToken, async (req, res) => {
  const leadId = req.params.id;
  const { content } = req.body;

  if (!content || content.trim() === '') {
    return res.status(400).json({ error: 'Note content cannot be empty' });
  }

  try {
    // Check if lead exists
    const lead = await dbQuery.get('SELECT id FROM leads WHERE id = ?', [leadId]);
    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    const result = await dbQuery.run(
      'INSERT INTO notes (lead_id, content) VALUES (?, ?)',
      [leadId, content]
    );

    const newNote = await dbQuery.get('SELECT * FROM notes WHERE id = ?', [result.id]);
    res.status(201).json(newNote);
  } catch (err) {
    console.error('Error creating note:', err.message);
    res.status(500).json({ error: 'Database error' });
  }
});

// Admin Route: Delete a lead
app.delete('/api/leads/:id', authenticateToken, async (req, res) => {
  const leadId = req.params.id;

  try {
    const result = await dbQuery.run('DELETE FROM leads WHERE id = ?', [leadId]);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Lead not found' });
    }
    res.json({ message: 'Lead deleted successfully' });
  } catch (err) {
    console.error('Error deleting lead:', err.message);
    res.status(500).json({ error: 'Database error' });
  }
});

app.listen(PORT, () => {
  console.log(`CRM Backend server running on http://localhost:${PORT}`);
});

