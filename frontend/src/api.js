const API_BASE_URL = 'http://localhost:5000/api';

// Check if we can reach the backend. If not, use local storage fallback.
let useFallback = false;

// Mock database initialization for fallback
const INITIAL_MOCK_LEADS = [
  {
    id: 1,
    name: 'Sarah Connor',
    email: 'sarah.connor@cyberdyne.com',
    phone: '+1 (555) 019-2831',
    source: 'Website Contact',
    status: 'converted',
    message: 'Looking to set up an automated security system audit. We need to prevent external system overrides.',
    created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() // 3 days ago
  },
  {
    id: 2,
    name: 'Bruce Wayne',
    email: 'bruce@wayneenterprises.com',
    phone: '+1 (555) 982-1200',
    source: 'Referral',
    status: 'contacted',
    message: 'Need high-grade carbon fiber plating and logistics management software customized for stealth operations.',
    created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() // 1 day ago
  },
  {
    id: 3,
    name: 'Tony Stark',
    email: 'tony@starkindustries.com',
    phone: '+1 (555) 300-3000',
    source: 'Google Search',
    status: 'new',
    message: 'Interested in partnering for clean energy grid management software. Send specs ASAP.',
    created_at: new Date().toISOString()
  }
];

const INITIAL_MOCK_NOTES = [
  { id: 1, lead_id: 1, content: 'System: Status updated to "new"', created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() },
  { id: 2, lead_id: 1, content: 'Emailed Sarah scheduling audit for next Friday.', created_at: new Date(Date.now() - 2.5 * 24 * 60 * 60 * 1000).toISOString() },
  { id: 3, lead_id: 1, content: 'System: Status updated to "contacted"', created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() },
  { id: 4, lead_id: 1, content: 'System: Status updated to "converted"', created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() },
  { id: 5, lead_id: 2, content: 'System: Status updated to "new"', created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() },
  { id: 6, lead_id: 2, content: 'Called Bruce. He prefers meetings at night.', created_at: new Date(Date.now() - 0.8 * 24 * 60 * 60 * 1000).toISOString() },
  { id: 7, lead_id: 2, content: 'System: Status updated to "contacted"', created_at: new Date(Date.now() - 0.7 * 24 * 60 * 60 * 1000).toISOString() },
  { id: 8, lead_id: 3, content: 'System: Status updated to "new"', created_at: new Date().toISOString() }
];

// Helper to initialize local storage if empty
const initLocalStorage = () => {
  if (!localStorage.getItem('crm_leads')) {
    localStorage.setItem('crm_leads', JSON.stringify(INITIAL_MOCK_LEADS));
  }
  if (!localStorage.getItem('crm_notes')) {
    localStorage.setItem('crm_notes', JSON.stringify(INITIAL_MOCK_NOTES));
  }
};

// Check backend server availability
export async function checkBackendStatus() {
  try {
    const res = await fetch(`${API_BASE_URL}/leads`, {
      method: 'GET',
      headers: { 'Authorization': 'Bearer test' } // just to trigger contact
    });
    // If it's a 401 or 403, it means the server is online and active but rejected token
    useFallback = false;
    return true;
  } catch (err) {
    console.warn('Backend server offline. Running CRM in Demo/LocalStorage mode.');
    useFallback = true;
    initLocalStorage();
    return false;
  }
}

// Get JWT token helper
function getHeaders() {
  const token = localStorage.getItem('crm_token');
  return {
    'Content-Type': 'application/json',
    'Authorization': token ? `Bearer ${token}` : ''
  };
}

export const api = {
  isFallback: () => useFallback,

  // Login
  async login(username, password) {
    if (useFallback) {
      if (username === 'admin' && password === 'adminpassword') {
        localStorage.setItem('crm_token', 'mock-jwt-token-12345');
        return { username: 'admin', role: 'admin', token: 'mock-jwt-token-12345' };
      }
      throw new Error('Invalid username or password (use admin / adminpassword)');
    }

    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Authentication failed');
    }
    const data = await res.json();
    localStorage.setItem('crm_token', data.token);
    return data;
  },

  // Submit new lead (public contact form)
  async submitLead(leadData) {
    if (useFallback) {
      const leads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
      const newLead = {
        id: Date.now(),
        ...leadData,
        status: 'new',
        created_at: new Date().toISOString()
      };
      leads.unshift(newLead);
      localStorage.setItem('crm_leads', JSON.stringify(leads));

      // Auto-add system note for creation
      const notes = JSON.parse(localStorage.getItem('crm_notes') || '[]');
      notes.push({
        id: Date.now() + 1,
        lead_id: newLead.id,
        content: 'System: Lead created via Contact Form submission',
        created_at: new Date().toISOString()
      });
      localStorage.setItem('crm_notes', JSON.stringify(notes));

      return { message: 'Lead submitted successfully', leadId: newLead.id };
    }

    const res = await fetch(`${API_BASE_URL}/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(leadData)
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Submission failed');
    }
    return await res.json();
  },

  // Get Stats
  async getStats() {
    if (useFallback) {
      const leads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
      const total = leads.length;
      const newCount = leads.filter(l => l.status === 'new').length;
      const contactedCount = leads.filter(l => l.status === 'contacted').length;
      const convertedCount = leads.filter(l => l.status === 'converted').length;

      // Group by sources
      const sourceMap = {};
      leads.forEach(l => {
        sourceMap[l.source] = (sourceMap[l.source] || 0) + 1;
      });
      const sources = Object.keys(sourceMap).map(k => ({ source: k, count: sourceMap[k] }));

      return {
        summary: { total, newCount, contactedCount, convertedCount },
        sources
      };
    }

    const res = await fetch(`${API_BASE_URL}/crm/stats`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch stats');
    return await res.json();
  },

  // Get all leads with query filters
  async getLeads({ status, source, search } = {}) {
    if (useFallback) {
      let leads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
      if (status) {
        leads = leads.filter(l => l.status === status);
      }
      if (source) {
        leads = leads.filter(l => l.source === source);
      }
      if (search) {
        const query = search.toLowerCase();
        leads = leads.filter(l => 
          l.name.toLowerCase().includes(query) ||
          l.email.toLowerCase().includes(query) ||
          (l.message && l.message.toLowerCase().includes(query))
        );
      }
      return leads;
    }

    const queryParams = new URLSearchParams();
    if (status) queryParams.append('status', status);
    if (source) queryParams.append('source', source);
    if (search) queryParams.append('search', search);

    const res = await fetch(`${API_BASE_URL}/leads?${queryParams.toString()}`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch leads');
    return await res.json();
  },

  // Get detailed single lead with its notes
  async getLeadDetails(id) {
    if (useFallback) {
      const leads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
      const lead = leads.find(l => l.id === Number(id));
      if (!lead) throw new Error('Lead not found');

      const allNotes = JSON.parse(localStorage.getItem('crm_notes') || '[]');
      const notes = allNotes
        .filter(n => n.lead_id === Number(id))
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      return { ...lead, notes };
    }

    const res = await fetch(`${API_BASE_URL}/leads/${id}`, { headers: getHeaders() });
    if (!res.ok) throw new Error('Failed to fetch lead details');
    return await res.json();
  },

  // Update Status
  async updateLeadStatus(id, status) {
    if (useFallback) {
      const leads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
      const leadIndex = leads.findIndex(l => l.id === Number(id));
      if (leadIndex === -1) throw new Error('Lead not found');

      leads[leadIndex].status = status;
      localStorage.setItem('crm_leads', JSON.stringify(leads));

      // Append system note
      const notes = JSON.parse(localStorage.getItem('crm_notes') || '[]');
      notes.push({
        id: Date.now(),
        lead_id: Number(id),
        content: `System: Status updated to "${status}"`,
        created_at: new Date().toISOString()
      });
      localStorage.setItem('crm_notes', JSON.stringify(notes));

      return { message: 'Status updated successfully' };
    }

    const res = await fetch(`${API_BASE_URL}/leads/${id}/status`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ status })
    });
    if (!res.ok) throw new Error('Failed to update status');
    return await res.json();
  },

  // Add Note
  async addLeadNote(id, content) {
    if (useFallback) {
      const notes = JSON.parse(localStorage.getItem('crm_notes') || '[]');
      const newNote = {
        id: Date.now(),
        lead_id: Number(id),
        content,
        created_at: new Date().toISOString()
      };
      notes.push(newNote);
      localStorage.setItem('crm_notes', JSON.stringify(notes));
      return newNote;
    }

    const res = await fetch(`${API_BASE_URL}/leads/${id}/notes`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ content })
    });
    if (!res.ok) throw new Error('Failed to add note');
    return await res.json();
  },

  // Delete lead
  async deleteLead(id) {
    if (useFallback) {
      const leads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
      const filteredLeads = leads.filter(l => l.id !== Number(id));
      localStorage.setItem('crm_leads', JSON.stringify(filteredLeads));

      const notes = JSON.parse(localStorage.getItem('crm_notes') || '[]');
      const filteredNotes = notes.filter(n => n.lead_id !== Number(id));
      localStorage.setItem('crm_notes', JSON.stringify(filteredNotes));

      return { message: 'Lead deleted successfully' };
    }

    const res = await fetch(`${API_BASE_URL}/leads/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (!res.ok) throw new Error('Failed to delete lead');
    return await res.json();
  }
};

