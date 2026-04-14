// dashboard.js — reads application data from backend and renders the pass card
document.addEventListener('DOMContentLoaded', async () => {
  const API_BASE = 'http://localhost:5000';
  const APP_KEY  = 'guni_app_data_v1';
  const USER_KEY = 'guni_user';

  // ── Load logged-in user ────────────────────────────────────
  let guni_user = null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (raw) guni_user = JSON.parse(raw);
  } catch (e) { /* ignore */ }

  if (!guni_user) {
    window.location.href = 'digipass.html';
    return;
  }

  // ── Fetch application from backend ────────────────────────
  let app_data = null;

  try {
    // FIX: correct endpoint is /admin/applications (returns all apps)
    const response = await fetch(`${API_BASE}/admin/applications`);
    if (response.ok) {
      const apps = await response.json();
      // Find the latest application for this user
      if (Array.isArray(apps)) {
        app_data = apps.find(a => a.enrollment === guni_user.enrollment) || null;
      }
    }
  } catch (e) {
    console.warn('Backend not reachable, falling back to localStorage', e);
  }

  // Fallback to localStorage (set by applypass.js after payment)
  if (!app_data) {
    try {
      const raw = localStorage.getItem(APP_KEY);
      if (raw) app_data = JSON.parse(raw);
    } catch (e) { /* ignore */ }
  }

  // ── Merge user + application data ─────────────────────────
  // FIX: backend uses snake_case (pass_id, route_title, valid_till)
  //      localStorage uses camelCase (passId, routeTitle, validTill)
  //      Handle both here.
  const passId    = app_data?.pass_id    || app_data?.passId    || `BP-${new Date().getFullYear()}-${Math.floor(Math.random() * 900000 + 100000)}`;
  const routeTitle = app_data?.route_title || app_data?.routeTitle || 'Not Applied Yet';
  const issueDate  = app_data?.issued_date || app_data?.issueDate
    ? formatDate(app_data?.issued_date || app_data?.issueDate)
    : new Date().toLocaleDateString();
  const validTill  = app_data?.valid_till  || app_data?.validTill
    ? formatDate(app_data?.valid_till  || app_data?.validTill)
    : new Date(new Date().getFullYear() + 1, new Date().getMonth(), new Date().getDate()).toLocaleDateString();

  function formatDate(d) {
    if (!d) return '—';
    try { return new Date(d + (d.includes('T') ? '' : 'T00:00:00')).toLocaleDateString(); }
    catch (e) { return d; }
  }

  const data = {
    fullname:   guni_user.name       || app_data?.fullname   || 'Student',
    enrollment: guni_user.enrollment || app_data?.enrollment || '—',
    department: guni_user.dept       || app_data?.department || app_data?.dept || '—',
    mobile:     guni_user.mobile     || app_data?.mobile     || '—',
    email:      guni_user.email      || app_data?.email      || '—',
    routeTitle, passId, issueDate, validTill
  };

  // ── Populate Pass Card ─────────────────────────────────────
  document.getElementById('pass-name').textContent       = data.fullname;
  document.getElementById('pass-enrollment').textContent = data.enrollment;
  document.getElementById('pass-dept').textContent       = data.department;
  document.getElementById('pass-id-large').textContent   = data.passId;
  document.getElementById('pass-valid-large').textContent = data.validTill;
  document.getElementById('pass-route-large').textContent = `Route: ${data.routeTitle}`;
  document.getElementById('pass-issue-large').textContent = data.issueDate;

  // ── Populate Info Panel ────────────────────────────────────
  document.getElementById('info-name').textContent       = data.fullname;
  document.getElementById('info-enrollment').textContent = data.enrollment;
  document.getElementById('info-route').textContent      = `Route: ${data.routeTitle}`;
  document.getElementById('info-valid').textContent      = `${data.issueDate} — ${data.validTill}`;
  document.getElementById('info-mobile').textContent     = data.mobile;
  document.getElementById('info-email').textContent      = data.email;

  // ── Generate QR Code ──────────────────────────────────────
  const qrPlaceholder = document.getElementById('pass-qr-code');
  qrPlaceholder.innerHTML = '';

  if (typeof QRCode !== 'undefined') {
    QRCode.toDataURL(data.passId, { width: 100, height: 100, errorCorrectionLevel: 'H' }, (err, dataUrl) => {
      if (err) {
        qrPlaceholder.textContent = 'QR';
      } else {
        const img = document.createElement('img');
        img.src = dataUrl;
        img.style.cssText = 'width:100%;height:100%;object-fit:contain;';
        qrPlaceholder.appendChild(img);
      }
    });
  } else {
    qrPlaceholder.textContent = data.passId;
  }

  // ── Button actions ─────────────────────────────────────────
  document.querySelector('.btn-download').addEventListener('click', () => {
    alert(`Downloading pass: ${data.passId}\nRoute: ${data.routeTitle}\nValid till: ${data.validTill}`);
  });

  document.querySelector('.btn-share').addEventListener('click', () => {
    if (navigator.share) {
      navigator.share({ title: 'GUNI DigiPass', text: `Pass ID: ${data.passId} | Route: ${data.routeTitle}` });
    } else {
      navigator.clipboard.writeText(`GUNI DigiPass\nPass ID: ${data.passId}\nRoute: ${data.routeTitle}\nValid till: ${data.validTill}`)
        .then(() => alert('Pass details copied to clipboard!'))
        .catch(() => alert(`Pass ID: ${data.passId}`));
    }
  });
});