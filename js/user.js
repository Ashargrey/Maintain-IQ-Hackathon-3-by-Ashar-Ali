/* ============================================================
   MaintainQR — user.js
   Powers user.html — doubles as the scanned product-detail page
   (when a ?product= query param is present) and the logged-in
   user's landing dashboard for tracking reports.
   ============================================================ */

let userSession = null;

function initUserPage() {
  userSession = Session.requireRole('user');
  if (!userSession) return;
  renderUserChip('#userChip');

  const params = new URLSearchParams(window.location.search);
  const productId = params.get('product');

  if (productId) {
    showProductView(productId);
  } else {
    showDashboardView();
  }
}

/* ---------------- Product detail + report form (scanned view) ---------------- */

function showProductView(productId) {
  document.getElementById('productView').style.display = 'block';
  document.getElementById('dashboardView').style.display = 'none';

  const product = ProductStore.findById(productId);
  if (!product) {
    document.getElementById('productView').innerHTML = `
      <div class="empty-state"><div class="empty-state__icon">⚠️</div>This QR tag doesn't match any registered asset.</div>
      <div class="text-center mt-16"><a href="user.html" class="btn btn--outline">Go to my dashboard</a></div>`;
    return;
  }

  document.getElementById('pdName').textContent = product.name;
  document.getElementById('pdCategory').textContent = product.category;
  document.getElementById('pdCompany').textContent = product.company || '—';
  document.getElementById('pdDate').textContent = formatDate(product.purchaseDate);
  document.getElementById('pdPrice').textContent = money(product.price || 0);
  document.getElementById('pdDesc').textContent = product.description || 'No additional notes.';
  renderQrInto('pdQr', ProductStore.productUrl(product.id), 150);

  document.getElementById('reportForm').addEventListener('submit', (e) => handleReportSubmit(e, product));
  renderProductReportHistory(product.id);
}

function handleReportSubmit(e, product) {
  e.preventDefault();
  const issueDescription = document.getElementById('issueText').value.trim();
  if (issueDescription.length < 8) {
    toast('Describe the issue in a bit more detail.', 'error');
    return;
  }
  const report = ReportStore.create({
    productId: product.id,
    userName: userSession.name,
    userEmail: userSession.email,
    issueDescription
  });

  Notify.send('new_report', {
    to_email: userSession.email, to_name: userSession.name,
    message: `Your report for ${product.name} was received and is now pending a technician.`
  });

  document.getElementById('issueText').value = '';
  toast('Report submitted. You can track it below.', 'success');
  renderProductReportHistory(product.id);
}

function renderProductReportHistory(productId) {
  const mine = ReportStore.byProduct(productId).filter(r => r.userEmail === userSession.email)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const host = document.getElementById('pdReportHistory');
  if (mine.length === 0) {
    host.innerHTML = `<p class="text-dim text-sm">You haven't reported an issue with this asset yet.</p>`;
    return;
  }
  host.innerHTML = mine.map(r => `
    <div class="tag-card report-item">
      <div class="report-item__head">
        <span class="report-item__id">#${r.id.slice(-6).toUpperCase()}</span>
        ${statusBadge(r.status)}
      </div>
      <div class="report-item__desc">${escapeHtml(r.issueDescription)}</div>
      <div class="report-item__foot"><span>Submitted ${formatDateTime(r.createdAt)}</span><span>${r.technicianName ? 'Technician: ' + escapeHtml(r.technicianName) : ''}</span></div>
      ${r.notes ? `<div class="report-item__notes"><b>Update:</b> ${escapeHtml(r.notes)}</div>` : ''}
    </div>
  `).join('');
}

/* ---------------- Logged-in landing dashboard ---------------- */

function showDashboardView() {
  document.getElementById('productView').style.display = 'none';
  document.getElementById('dashboardView').style.display = 'block';
  renderMyReports();
  document.getElementById('myReportsFilter').addEventListener('change', renderMyReports);
}

function renderMyReports() {
  const filter = document.getElementById('myReportsFilter').value;
  let reports = ReportStore.byUser(userSession.email);
  if (filter !== 'all') reports = reports.filter(r => r.status === filter);
  reports.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const host = document.getElementById('myReportsList');
  if (reports.length === 0) {
    host.innerHTML = `<div class="empty-state"><div class="empty-state__icon">📷</div>No reports yet. Scan an asset's QR tag to get started.</div>`;
    return;
  }
  host.innerHTML = reports.map(r => {
    const p = ProductStore.findById(r.productId);
    return `
      <div class="tag-card report-item">
        <div class="report-item__head">
          <span class="report-item__id">${escapeHtml(p ? p.name : 'Deleted asset')}</span>
          ${statusBadge(r.status)}
        </div>
        <div class="report-item__desc">${escapeHtml(r.issueDescription)}</div>
        <div class="report-item__foot"><span>Submitted ${formatDateTime(r.createdAt)}</span>${p ? `<a href="user.html?product=${p.id}" class="text-sm" style="color:var(--accent)">View asset →</a>` : ''}</div>
        ${r.notes ? `<div class="report-item__notes"><b>Update:</b> ${escapeHtml(r.notes)}</div>` : ''}
      </div>`;
  }).join('');
}
