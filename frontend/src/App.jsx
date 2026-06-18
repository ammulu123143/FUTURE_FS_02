import React, { useState, useEffect } from 'react';
import { api, checkBackendStatus } from './api';

function App() {
  const [activeView, setActiveView] = useState('dashboard'); // 'dashboard' or 'public_form'
  const [backendOnline, setBackendOnline] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  // Auth states
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');

  // CRM Lead states
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState({
    summary: { total: 0, newCount: 0, contactedCount: 0, convertedCount: 0 },
    sources: []
  });
  
  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Add Lead Form States
  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadEmail, setNewLeadEmail] = useState('');
  const [newLeadSource, setNewLeadSource] = useState('LinkedIn');
  const [newLeadStatus, setNewLeadStatus] = useState('new');
  const [newLeadNotes, setNewLeadNotes] = useState('');
  const [inlineFormSuccess, setInlineFormSuccess] = useState('');

  // Public Contact Form States
  const [pubName, setPubName] = useState('');
  const [pubEmail, setPubEmail] = useState('');
  const [pubPhone, setPubPhone] = useState('');
  const [pubMessage, setPubMessage] = useState('');
  const [pubSuccess, setPubSuccess] = useState('');

  // Initial Check
  useEffect(() => {
    async function initApp() {
      const isOnline = await checkBackendStatus();
      setBackendOnline(isOnline);
      setIsLoading(false);

      const savedToken = localStorage.getItem('crm_token');
      if (savedToken) {
        setIsAuthenticated(true);
      }
    }
    initApp();
  }, []);

  // Fetch leads and stats
  useEffect(() => {
    if (isAuthenticated) {
      fetchCRMData();
    }
  }, [isAuthenticated, searchTerm, statusFilter]);

  const fetchCRMData = async () => {
    try {
      const leadsList = await api.getLeads({
        status: statusFilter,
        search: searchTerm
      });
      setLeads(leadsList);

      const statsData = await api.getStats();
      setStats(statsData);
    } catch (err) {
      console.error('Failed to load CRM data:', err);
    }
  };

  // Greeting Message Helper
  const getGreeting = () => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good Morning 🌅';
    if (hr < 17) return 'Good Afternoon 🌤️';
    return 'Good Evening 🌙';
  };

  // Login handler
  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      await api.login(usernameInput, passwordInput);
      setIsAuthenticated(true);
    } catch (err) {
      setAuthError(err.message || 'Invalid credentials');
    }
  };

  // Logout handler
  const handleLogout = () => {
    localStorage.removeItem('crm_token');
    setIsAuthenticated(false);
  };

  // Add lead from Dashboard form
  const handleInlineAddLead = async (e) => {
    e.preventDefault();
    if (!newLeadName.trim() || !newLeadEmail.trim()) return;

    try {
      await api.submitLead({
        name: newLeadName,
        email: newLeadEmail,
        source: newLeadSource,
        status: newLeadStatus,
        message: newLeadNotes
      });

      setNewLeadName('');
      setNewLeadEmail('');
      setNewLeadNotes('');
      setNewLeadSource('LinkedIn');
      setNewLeadStatus('new');
      setInlineFormSuccess('Lead successfully added!');
      setTimeout(() => setInlineFormSuccess(''), 3000);
      
      fetchCRMData();
    } catch (err) {
      alert('Failed to add lead');
    }
  };

  // Public contact form submission
  const handlePublicFormSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.submitLead({
        name: pubName,
        email: pubEmail,
        phone: pubPhone,
        source: 'Website',
        status: 'new',
        message: pubMessage
      });
      setPubSuccess('Inquiry submitted successfully!');
      setPubName('');
      setPubEmail('');
      setPubPhone('');
      setPubMessage('');
      setTimeout(() => setPubSuccess(''), 5000);
    } catch (err) {
      alert('Error submitting form');
    }
  };

  const handleStatusChange = async (leadId, newStatus) => {
    try {
      await api.updateLeadStatus(leadId, newStatus);
      fetchCRMData();
    } catch (err) {
      alert('Failed to update status');
    }
  };

  const handleDeleteLead = async (leadId) => {
    if (!window.confirm('Are you sure you want to delete this lead?')) return;
    try {
      await api.deleteLead(leadId);
      fetchCRMData();
    } catch (err) {
      alert('Failed to delete lead');
    }
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', backgroundColor: '#070d19' }}>
        <p style={{ fontSize: '1.1rem', color: '#94a3b8' }}>Loading Mini CRM...</p>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Top Toggle Bar for switching mock web view and admin view */}
      <div className="top-menu-bar">
        <button 
          className={`top-menu-btn ${activeView === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveView('dashboard')}
        >
          Admin Portal
        </button>
        <button 
          className={`top-menu-btn ${activeView === 'public_form' ? 'active' : ''}`}
          onClick={() => setActiveView('public_form')}
        >
          Mock Contact Form
        </button>
        <div style={{ marginLeft: 'auto', fontSize: '0.8rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', backgroundColor: backendOnline ? '#2a9d8f' : '#ffb703' }}></span>
          {backendOnline ? 'Database Connected' : 'Sandbox Storage Active'}
        </div>
      </div>

      {activeView === 'public_form' ? (
        /* Public Contact Form View */
        <div className="section-panel" style={{ maxWidth: '600px', margin: '3rem auto' }}>
          <h2 className="section-title" style={{ textAlign: 'center', fontSize: '1.4rem' }}>Website Contact Form</h2>
          <p style={{ color: '#64748b', fontSize: '0.85rem', textAlign: 'center', marginBottom: '1.5rem' }}>
            Simulates a public website contact form. Leads submitted here populate the CRM dashboard instantly.
          </p>

          {pubSuccess && <div className="alert-box alert-success">{pubSuccess}</div>}

          <form onSubmit={handlePublicFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <input 
              type="text" 
              className="modern-field" 
              placeholder="Your Name" 
              value={pubName} 
              onChange={e => setPubName(e.target.value)} 
              required 
            />
            <input 
              type="email" 
              className="modern-field" 
              placeholder="Email Address" 
              value={pubEmail} 
              onChange={e => setPubEmail(e.target.value)} 
              required 
            />
            <input 
              type="tel" 
              className="modern-field" 
              placeholder="Phone Number" 
              value={pubPhone} 
              onChange={e => setPubPhone(e.target.value)} 
            />
            <textarea 
              className="modern-field" 
              style={{ minHeight: '100px', resize: 'vertical' }} 
              placeholder="Message description..." 
              value={pubMessage} 
              onChange={e => setPubMessage(e.target.value)} 
              required
            ></textarea>
            <button type="submit" className="btn-m btn-m-primary" style={{ padding: '0.8rem' }}>
              Submit Inquiry
            </button>
          </form>
        </div>
      ) : (
        /* CRM Admin View */
        !isAuthenticated ? (
          /* Secure Auth Form */
          <div className="auth-wrapper">
            <div className="auth-card">
              <div className="auth-header">
                <h1>CRM Login</h1>
                <p style={{ color: '#64748b', fontSize: '0.85rem', marginTop: '0.25rem' }}>Secure CRM Access</p>
              </div>

              {authError && <div className="alert-box alert-error" style={{ textAlign: 'center', padding: '0.5rem', marginBottom: '1rem' }}>{authError}</div>}

              <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <input 
                  type="text" 
                  className="modern-field" 
                  placeholder="admin" 
                  value={usernameInput}
                  onChange={e => setUsernameInput(e.target.value)}
                  required 
                />
                <input 
                  type="password" 
                  className="modern-field" 
                  placeholder="Password" 
                  value={passwordInput}
                  onChange={e => setPasswordInput(e.target.value)}
                  required 
                />
                <button type="submit" className="btn-m btn-login-cyan">
                  Login
                </button>
              </form>

              <div style={{ textAlign: 'center', marginTop: '1.25rem' }}>
                <a href="#" className="create-account-link" onClick={(e) => { e.preventDefault(); alert('Sign up endpoint is not configured in sandbox mode. Please log in with admin/adminpassword.'); }}>New User? Create Account</a>
              </div>
            </div>
          </div>
        ) : (
          /* Main Dashboard matching screenshot layout */
          <>
            {/* Header section matching title and greeting style */}
            <div className="dashboard-header">
              <div className="title-area">
                <h1>Mini CRM Dashboard</h1>
                <div className="greeting-text">Good Afternoon, Admin 👋</div>
                <div className="total-leads-sub">Total Leads: {stats.summary.total}</div>
              </div>
              <button className="btn-logout" onClick={handleLogout}>
                Logout
              </button>
            </div>

            {/* Search Input Container matching search bar in screenshot */}
            <div className="search-container">
              <input 
                type="text" 
                className="search-input-main" 
                placeholder="Search leads by name..." 
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Metrics cards row matching layout and color accents */}
            <div className="stats-cards-row">
              <div className="stat-card-modern">
                <div className="stat-card-label">Total Leads</div>
                <div className="stat-card-value blue">{stats.summary.total}</div>
              </div>
              <div className="stat-card-modern">
                <div className="stat-card-label">New Leads</div>
                <div className="stat-card-value blue">{stats.summary.newCount}</div>
              </div>
              <div className="stat-card-modern">
                <div className="stat-card-label">Contacted</div>
                <div className="stat-card-value yellow">{stats.summary.contactedCount}</div>
              </div>
              <div className="stat-card-modern">
                <div className="stat-card-label">Converted</div>
                <div className="stat-card-value green">{stats.summary.convertedCount}</div>
              </div>
            </div>

            {/* Add New Lead Form matching mockup section */}
            <div className="section-panel">
              <h3 className="section-title">Add New Lead</h3>
              {inlineFormSuccess && <div className="alert-box alert-success" style={{ padding: '0.5rem 1rem', marginBottom: '1rem' }}>{inlineFormSuccess}</div>}
              
              <form onSubmit={handleInlineAddLead} className="lead-form-grid">
                <div className="lead-form-row">
                  <input 
                    type="text" 
                    className="modern-field" 
                    placeholder="Client Name" 
                    value={newLeadName}
                    onChange={e => setNewLeadName(e.target.value)}
                    required 
                  />
                  <input 
                    type="email" 
                    className="modern-field" 
                    placeholder="Client Email" 
                    value={newLeadEmail}
                    onChange={e => setNewLeadEmail(e.target.value)}
                    required 
                  />
                </div>
                <div className="lead-form-row">
                  <select 
                    className="modern-field select-field"
                    value={newLeadSource}
                    onChange={e => setNewLeadSource(e.target.value)}
                  >
                    <option value="Website">Website</option>
                    <option value="LinkedIn">LinkedIn</option>
                    <option value="Referral">Referral</option>
                    <option value="Google Search">Google Search</option>
                    <option value="Cold Outreach">Cold Outreach</option>
                  </select>
                  <select 
                    className="modern-field select-field"
                    value={newLeadStatus}
                    onChange={e => setNewLeadStatus(e.target.value)}
                  >
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="converted">Converted</option>
                  </select>
                </div>
                <div className="lead-form-row full-width">
                  <textarea 
                    className="modern-field notes-textarea"
                    placeholder="Notes..."
                    value={newLeadNotes}
                    onChange={e => setNewLeadNotes(e.target.value)}
                  ></textarea>
                </div>
                <button type="submit" className="btn-add-lead-blue">
                  Add Lead
                </button>
              </form>
            </div>

            {/* Client Leads Section Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h2 className="client-leads-title">Client Leads</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span className="showing-leads-text">Showing {leads.length} {leads.length === 1 ? 'lead' : 'leads'}</span>
                <select 
                  className="status-filter-select" 
                  value={statusFilter} 
                  onChange={e => setStatusFilter(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="converted">Converted</option>
                </select>
              </div>
            </div>

            {/* Leads Card List */}
            <div className="leads-list-container">
              {leads.length === 0 ? (
                <div className="no-leads-placeholder">No leads match the filters.</div>
              ) : (
                leads.map(lead => (
                  <div key={lead.id} className="lead-card-modern">
                    <div className="lead-card-left">
                      <div className="lead-card-name">{lead.name}</div>
                      <div className="lead-card-email">{lead.email}</div>
                      <div className="lead-card-source">Source: {lead.source}</div>
                      <div className="lead-card-message">{lead.message || 'No description notes provided.'}</div>
                      <div className="lead-card-timestamp">
                        Added by Admin - {new Date(lead.created_at).toLocaleString('en-US', { hour12: true })}
                      </div>
                    </div>
                    <div className="lead-card-right">
                      {/* Current status pill */}
                      <span className={`status-badge-top ${lead.status}`}>{lead.status}</span>
                      
                      {/* Status switch buttons */}
                      <div className="status-button-group">
                        <button 
                          onClick={() => handleStatusChange(lead.id, 'new')} 
                          className={`status-btn btn-new ${lead.status === 'new' ? 'active' : ''}`}
                        >
                          New
                        </button>
                        <button 
                          onClick={() => handleStatusChange(lead.id, 'contacted')} 
                          className={`status-btn btn-contacted ${lead.status === 'contacted' ? 'active' : ''}`}
                        >
                          Contacted
                        </button>
                        <button 
                          onClick={() => handleStatusChange(lead.id, 'converted')} 
                          className={`status-btn btn-converted ${lead.status === 'converted' ? 'active' : ''}`}
                        >
                          Converted
                        </button>
                      </div>

                      {/* Delete button */}
                      <button 
                        onClick={() => handleDeleteLead(lead.id)} 
                        className="btn-delete-lead-red"
                      >
                        Delete Lead
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )
      )}
    </div>
  );
}

export default App;
