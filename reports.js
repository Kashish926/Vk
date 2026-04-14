// reports.js — Reports dashboard with real backend data
document.addEventListener('DOMContentLoaded', () => {
  const API_BASE = 'http://localhost:5000';

  const logoutBtn       = document.getElementById('logout-btn');
  const generateBtn     = document.getElementById('generate-report');
  const exportBtn       = document.getElementById('export-report');
  const searchInput     = document.getElementById('search-input');
  const prevPageBtn     = document.getElementById('prev-page');
  const nextPageBtn     = document.getElementById('next-page');

  let applications        = [];
  let filteredApplications = [];
  let currentPage         = 1;
  const itemsPerPage      = 25;
  let mainChart, departmentChart, routeChart;

  // ── Auth check ─────────────────────────────────────────────
  if (!localStorage.getItem('adminLoggedIn')) {
    window.location.href = 'admin.html';
    return;
  }

  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('adminLoggedIn');
    window.location.href = 'admin.html';
  });

  // ── Init ───────────────────────────────────────────────────
  initializeCharts();
  loadReportData();

  generateBtn.addEventListener('click', loadReportData);
  exportBtn.addEventListener('click', exportToPDF);
  searchInput.addEventListener('input', (e) => filterTable(e.target.value));
  prevPageBtn.addEventListener('click', () => { if (currentPage > 1) { currentPage--; renderTable(); } });
  nextPageBtn.addEventListener('click', () => {
    const max = Math.ceil(filteredApplications.length / itemsPerPage);
    if (currentPage < max) { currentPage++; renderTable(); }
  });

  // ── Initialize Chart.js charts ────────────────────────────
  function initializeCharts() {
    const mainCtx = document.getElementById('main-chart').getContext('2d');
    const deptCtx = document.getElementById('department-chart').getContext('2d');
    const routeCtx = document.getElementById('route-chart').getContext('2d');

    mainChart = new Chart(mainCtx, {
      type: 'line',
      data: { labels: [], datasets: [{ label: 'Applications', data: [], borderColor: '#1f4b93', backgroundColor: 'rgba(31,75,147,0.1)', tension: 0.4, fill: true }] },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });

    departmentChart = new Chart(deptCtx, {
      type: 'doughnut',
      data: { labels: [], datasets: [{ data: [], backgroundColor: ['#FF6384','#36A2EB','#FFCE56','#4BC0C0','#9966FF','#FF9F40','#C9CBCF'] }] },
      options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
    });

    routeChart = new Chart(routeCtx, {
      type: 'bar',
      data: { labels: [], datasets: [{ label: 'Applications', data: [], backgroundColor: '#1f4b93' }] },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });
  }

  // ── Load data from backend ─────────────────────────────────
  async function loadReportData() {
    const reportType   = document.getElementById('report-type').value;
    const timePeriod   = document.getElementById('time-period').value;
    const statusFilter = document.getElementById('status-filter').value;

    try {
      // FIX: correct endpoint is /reports/data with query params
      const url = `${API_BASE}/reports/data?type=${reportType}&period=${timePeriod}&status=${statusFilter}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('Server error');
      const result = await response.json();

      applications         = result.applications || [];
      filteredApplications = [...applications];

      updateMetrics(result.metrics || {});
      updateCharts(result.charts  || {});
      currentPage = 1;
      renderTable();

    } catch (e) {
      console.warn('Backend not reachable, using demo data', e);
      // Demo fallback data
      applications = [
        { id:1, student_name:'Rajesh Kumar',  enrollment:'23012021001', dept:'Computer Science',      route_title:'Ahmedabad - Ganpat University',   fee:35000, status:'approved', created_at:'2026-03-20' },
        { id:2, student_name:'Priya Patel',   enrollment:'23012021002', dept:'Information Technology', route_title:'Gandhinagar - Ganpat University', fee:28000, status:'pending',  created_at:'2026-03-25' },
        { id:3, student_name:'Arjun Patel',   enrollment:'23012021003', dept:'Mechanical',             route_title:'Mehsana - Ganpat University',     fee:12000, status:'rejected', created_at:'2026-03-22' },
        { id:4, student_name:'Neha Gupta',    enrollment:'23012021004', dept:'Mechanical',             route_title:'Palanpur - Ganpat University',    fee:18000, status:'approved', created_at:'2026-04-01' },
        { id:5, student_name:'Vikas Singh',   enrollment:'23012021005', dept:'Civil Engineering',      route_title:'Patan - Ganpat University',       fee:15000, status:'approved', created_at:'2026-04-02' },
      ];
      filteredApplications = [...applications];

      const metrics = {
        total:    applications.length,
        approved: applications.filter(a => a.status === 'approved').length,
        revenue:  applications.filter(a => a.status === 'approved').reduce((s, a) => s + a.fee, 0),
        growth:   12
      };
      updateMetrics(metrics);
      updateCharts(generateLocalChartData(applications));
      currentPage = 1;
      renderTable();
    }
  }

  // ── Generate chart data locally (fallback) ─────────────────
  function generateLocalChartData(apps) {
    const dateMap = {}, deptMap = {}, routeMap = {};
    apps.forEach(a => {
      const d = new Date(a.created_at).toLocaleDateString();
      dateMap[d]  = (dateMap[d]  || 0) + 1;
      deptMap[a.dept  || 'Unknown'] = (deptMap[a.dept  || 'Unknown'] || 0) + 1;
      const rk = (a.route_title || 'Unknown').slice(0, 20);
      routeMap[rk] = (routeMap[rk] || 0) + 1;
    });
    const labels = Object.keys(dateMap).sort();
    return {
      main:       { title: 'Applications Over Time', labels, data: labels.map(l => dateMap[l]) },
      department: { labels: Object.keys(deptMap),  data: Object.values(deptMap)  },
      route:      { labels: Object.keys(routeMap), data: Object.values(routeMap) }
    };
  }

  // ── Update metric cards ────────────────────────────────────
  function updateMetrics(m) {
    document.getElementById('total-applications').textContent = m.total    || 0;
    document.getElementById('approved-count').textContent     = m.approved || 0;
    document.getElementById('total-revenue').textContent      = `₹${(m.revenue || 0).toLocaleString()}`;
    document.getElementById('growth-rate').textContent        = `${m.growth  || 0}%`;
  }

  // ── Update charts ──────────────────────────────────────────
  function updateCharts(charts) {
    if (charts.main) {
      document.getElementById('chart-title').textContent = charts.main.title || 'Applications Overview';
      mainChart.data.labels                   = charts.main.labels || [];
      mainChart.data.datasets[0].data         = charts.main.data   || [];
      mainChart.update();
    }
    if (charts.department) {
      departmentChart.data.labels             = charts.department.labels || [];
      departmentChart.data.datasets[0].data   = charts.department.data   || [];
      departmentChart.update();
    }
    if (charts.route) {
      routeChart.data.labels                  = charts.route.labels || [];
      routeChart.data.datasets[0].data        = charts.route.data   || [];
      routeChart.update();
    }
  }

  // ── Render table ───────────────────────────────────────────
  function renderTable() {
    const tbody = document.getElementById('report-tbody');
    tbody.innerHTML = '';

    const start    = (currentPage - 1) * itemsPerPage;
    const pageData = filteredApplications.slice(start, start + itemsPerPage);

    if (pageData.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#888;padding:24px;">No records found.</td></tr>';
    } else {
      pageData.forEach(app => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${new Date(app.created_at).toLocaleDateString()}</td>
          <td>${app.id}</td>
          <td>${app.student_name}</td>
          <td>${app.dept || '—'}</td>
          <td>${app.route_title || '—'}</td>
          <td>₹${(app.fee || 0).toLocaleString()}</td>
          <td><span class="status-badge status-${app.status}">${app.status.charAt(0).toUpperCase() + app.status.slice(1)}</span></td>
        `;
        tbody.appendChild(tr);
      });
    }
    updatePagination();
  }

  // ── Pagination ─────────────────────────────────────────────
  function updatePagination() {
    const maxPages = Math.ceil(filteredApplications.length / itemsPerPage) || 1;
    document.getElementById('page-info').textContent   = `Page ${currentPage} of ${maxPages}`;
    document.getElementById('table-info').textContent  = `Showing ${filteredApplications.length} entries`;
    prevPageBtn.disabled = currentPage === 1;
    nextPageBtn.disabled = currentPage === maxPages;
  }

  // ── Search / filter ────────────────────────────────────────
  function filterTable(term) {
    const q = term.toLowerCase();
    filteredApplications = applications.filter(app =>
      (app.student_name  || '').toLowerCase().includes(q) ||
      (app.enrollment    || '').toLowerCase().includes(q) ||
      (app.dept          || '').toLowerCase().includes(q) ||
      (app.route_title   || '').toLowerCase().includes(q)
    );
    currentPage = 1;
    renderTable();
  }

  // ── Export ─────────────────────────────────────────────────
  function exportToPDF() {
    alert('PDF export: integrate jsPDF or html2pdf.js for production use.');
  }
});