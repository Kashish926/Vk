// Admin dashboard functionality
document.addEventListener('DOMContentLoaded', () => {
  const API_BASE = 'http://localhost:5000';

  const adminLoginForm = document.getElementById('admin-login-form');
  const adminLoginCard = document.getElementById('admin-login');
  const adminDashboard = document.getElementById('admin-dashboard');
  const logoutBtn = document.getElementById('logout-btn');
  const applicationsTbody = document.getElementById('applications-tbody');
  const statusFilter = document.getElementById('status-filter');
  const applicationModal = document.getElementById('application-modal');
  const modalBody = document.getElementById('modal-body');
  const approveBtn = document.getElementById('approve-btn');
  const rejectBtn = document.getElementById('reject-btn');
  const closeModal = document.getElementById('close-modal');
  const modalClose = document.querySelector('.modal-close');

  let currentApplicationId = null;
  let applications = [];

  // Check if admin is logged in
  const isLoggedIn = localStorage.getItem('adminLoggedIn');
  if (isLoggedIn) {
    showDashboard();
  }

  // Admin login
  adminLoginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('admin-username').value;
    const password = document.getElementById('admin-password').value;

    // Simple admin credentials (in production, use proper authentication)
    if (username === 'admin' && password === 'admin123') {
      localStorage.setItem('adminLoggedIn', 'true');
      window.location.href = 'homepage.html';
    } else {
      alert('Invalid credentials');
    }
  });

  // Logout
  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('adminLoggedIn');
    showLogin();
  });

  // Show dashboard
  function showDashboard() {
    adminLoginCard.style.display = 'none';
    adminDashboard.style.display = 'block';
    loadApplications();
    loadAuditLogs();
  }

  // Show login
  function showLogin() {
    adminLoginCard.style.display = 'block';
    adminDashboard.style.display = 'none';
  }

  // Load applications - fake data
  async function loadApplications() {
    // Fake applications data
    applications = [
      {
        id: 1,
        student_name: 'Rajesh kumar',
        enrollment: '23012021001',
        mobile: '9876543210',
        email: 'rajesh@guni.ac.in',
        aadhaar: '123456789012',
        dept: 'Computer Engineering',
        route_title: 'Ahmedabad - Ganpat University',
        fee: 35000,
        status: 'approved',
        created_at: '2026-03-20T10:00:00Z'
      },
      {
        id: 2,
        student_name: 'Priya Patel',
        enrollment: '23012021002',
        mobile: '9876543211',
        email: 'priya@guni.ac.in',
        aadhaar: '123456789013',
        dept: 'Information Technology',
        route_title: 'Gandhinagar - Ganpat University',
        fee: 28000,
        status: 'pending',
        created_at: '2026-03-25T14:30:00Z'
      },
      {
        id: 3,
        student_name: 'Arjun patel',
        enrollment: '23012021003',
        mobile: '9876543212',
        email: 'arjun@guni.ac.in',
        aadhaar: '123456789014',
        dept: 'Mechanical',
        route_title: 'Mehsana - Ganpat University',
        fee: 12000,
        status: 'rejected',
        created_at: '2026-03-22T09:15:00Z'
      }
    ];
    renderApplications();
    updateStats();
  }

  // Load audit logs
  async function loadAuditLogs() {
    try {
      const response = await fetch(`${API_BASE}/admin/audit_logs`);
      if (!response.ok) throw new Error('Server error');
      const logs = await response.json();
      renderAuditLogs(logs);
    } catch (e) {
      console.warn('Backend not reachable for audit logs', e);
      // Demo logs
      const demoLogs = [
        { name: 'Rajesh Kumar', enrollment: '23012021001', action: 'login', details: 'Mobile: 9876543210', timestamp: '2026-04-10T10:00:00Z' },
        { name: 'Priya Sharma', enrollment: '23012021002', action: 'register', details: 'Enrollment: 23012021002, Mobile: 9876543211', timestamp: '2026-04-10T09:30:00Z' },
        { name: 'Rajesh Kumar', enrollment: '23012021001', action: 'apply_pass', details: 'Pass ID: BP-2026-123456, Fee: 35000, Route: Ahmedabad - Ganpat University', timestamp: '2026-04-10T11:00:00Z' },
      ];
      renderAuditLogs(demoLogs);
    }
  }

  // Render audit logs table
  function renderAuditLogs(logs) {
    const tbody = document.getElementById('audit-tbody');
    tbody.innerHTML = '';

    logs.forEach(log => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${log.name || 'Unknown'} (${log.enrollment || '—'})</td>
        <td>${log.action}</td>
        <td>${log.details}</td>
        <td>${new Date(log.timestamp).toLocaleString()}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  // Render applications table
  function renderApplications(filter = 'all') {
    applicationsTbody.innerHTML = '';

    const filteredApps = filter === 'all' ?
      applications :
      applications.filter(app => app.status === filter);

    filteredApps.forEach(app => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${app.id}</td>
        <td>${app.student_name}</td>
        <td>${app.enrollment}</td>
        <td>${app.route_title}</td>
        <td><span class="status-badge status-${app.status}">${app.status.charAt(0).toUpperCase() + app.status.slice(1)}</span></td>
        <td>${new Date(app.created_at).toLocaleDateString()}</td>
        <td>
          <button class="action-btn view-btn" data-id="${app.id}">View</button>
          ${app.status === 'pending' ? `
            <button class="action-btn approve-btn" data-id="${app.id}">Approve</button>
            <button class="action-btn reject-btn" data-id="${app.id}">Reject</button>
          ` : ''}
        </td>
      `;
      applicationsTbody.appendChild(tr);
    });

    // Add event listeners
    document.querySelectorAll('.view-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const appId = e.target.dataset.id;
        showApplicationDetails(appId);
      });
    });

    document.querySelectorAll('.approve-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const appId = e.target.dataset.id;
        updateApplicationStatus(appId, 'approved');
      });
    });

    document.querySelectorAll('.reject-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const appId = e.target.dataset.id;
        updateApplicationStatus(appId, 'rejected');
      });
    });
  }

  // Update stats
  function updateStats() {
    const total = applications.length;
    const approved = applications.filter(app => app.status === 'approved').length;
    const pending = applications.filter(app => app.status === 'pending').length;
    const rejected = applications.filter(app => app.status === 'rejected').length;

    document.getElementById('total-applications').textContent = total;
    document.getElementById('approved-applications').textContent = approved;
    document.getElementById('pending-applications').textContent = pending;
    document.getElementById('rejected-applications').textContent = rejected;
  }

  // Status filter
  statusFilter.addEventListener('change', (e) => {
    renderApplications(e.target.value);
  });

  // Show application details
  function showApplicationDetails(appId) {
    const app = applications.find(a => a.id == appId);
    if (!app) return;

    currentApplicationId = appId;
    modalBody.innerHTML = `
      <div class="detail-grid">
        <div class="detail-item">
          <strong>Application ID:</strong> ${app.id}
        </div>
        <div class="detail-item">
          <strong>Student Name:</strong> ${app.student_name}
        </div>
        <div class="detail-item">
          <strong>Enrollment:</strong> ${app.enrollment}
        </div>
        <div class="detail-item">
          <strong>Mobile:</strong> ${app.mobile}
        </div>
        <div class="detail-item">
          <strong>Email:</strong> ${app.email}
        </div>
        <div class="detail-item">
          <strong>Aadhaar:</strong> ${app.aadhaar}
        </div>
        <div class="detail-item">
          <strong>Department:</strong> ${app.dept}
        </div>
        <div class="detail-item">
          <strong>Route:</strong> ${app.route_title}
        </div>
        <div class="detail-item">
          <strong>Fee:</strong> ₹${app.fee.toLocaleString()}
        </div>
        <div class="detail-item">
          <strong>Status:</strong> <span class="status-badge status-${app.status}">${app.status.charAt(0).toUpperCase() + app.status.slice(1)}</span>
        </div>
        <div class="detail-item">
          <strong>Applied Date:</strong> ${new Date(app.created_at).toLocaleDateString()}
        </div>
      </div>
    `;

    applicationModal.style.display = 'block';
  }

  // Update application status - fake
  async function updateApplicationStatus(appId, status) {
    // Fake update - just update local data
    const app = applications.find(a => a.id == appId);
    if (app) {
      app.status = status;
    }
    renderApplications(statusFilter.value);
    updateStats();
    applicationModal.style.display = 'none';
    alert(`Application ${status} successfully!`);
  }

  // Modal close events
  closeModal.addEventListener('click', () => {
    applicationModal.style.display = 'none';
  });

  modalClose.addEventListener('click', () => {
    applicationModal.style.display = 'none';
  });

  approveBtn.addEventListener('click', () => {
    if (currentApplicationId) {
      updateApplicationStatus(currentApplicationId, 'approved');
    }
  });

  rejectBtn.addEventListener('click', () => {
    if (currentApplicationId) {
      updateApplicationStatus(currentApplicationId, 'rejected');
    }
  });

  // Close modal when clicking outside
  window.addEventListener('click', (e) => {
    if (e.target === applicationModal) {
      applicationModal.style.display = 'none';
    }
  });
});