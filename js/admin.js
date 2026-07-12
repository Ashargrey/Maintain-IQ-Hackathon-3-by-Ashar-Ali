/* ============================================================
   MaintainQR — admin.js
   Powers admin.html
   ============================================================ */

let currentSession = null;

function initAdminDashboard() {
  currentSession = Session.requireRole('admin');
  if (!currentSession) return;
  renderUserChip('#userChip');

  initTabs();
  renderStats();
  renderProducts();
  renderReports();
  renderLogs();

  document.getElementById('addProductForm').addEventListener('submit', handleAddProduct);
  document.getElementById('reportFilter').addEventListener('change', renderReports);
  document.getElementById('reportSearch').addEventListener('input', renderReports);
  document.getElementById('productSearch').addEventListener('input', renderProducts);
}

/* ---------------- Tabs ---------------- */

function initTabs() {
  document.querySelectorAll('.dash-tabs button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.dash-tabs button').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.dash-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
      playSound('click');
    });
  });
}

/* ---------------- Stats / analytics ---------------- */

function renderStats() {
  const stats = ReportStore.stats();
  const productCount = ProductStore.all().length;
  document.getElementById('statAssets').textContent = productCount;
  document.getElementById('statPending').textContent = stats.pending;
  document.getElementById('statProgress').textContent = stats.inProgress;
  document.getElementById('statDone').textContent = stats.completed;
  drawChart(stats);
}

function drawChart(stats) {
  const canvas = document.getElementById('statusChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width = canvas.clientWidth * 2;
  const h = canvas.height = canvas.clientHeight * 2;
  ctx.clearRect(0, 0, w, h);
  const data = [
    { label: 'Pending', value: stats.pending, color: getComputedStyle(document.documentElement).getPropertyValue('--danger').trim() },
    { label: 'In Progress', value: stats.inProgress, color: getComputedStyle(document.documentElement).getPropertyValue('--progress').trim() },
    { label: 'Completed', value: stats.completed, color: getComputedStyle(document.documentElement).getPropertyValue('--success').trim() }
  ];
  const max = Math.max(1, ...data.map(d => d.value));
  const barW = w / (data.length * 2);
  const gap = barW;
  let x = gap / 2;
  ctx.font = '24px IBM Plex Mono, monospace';
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-dim').trim();
  data.forEach(d => {
    const barH = (h - 90) * (d.value / max);
    ctx.fillStyle = d.color;
    ctx.fillRect(x, h - 60 - barH, barW, barH);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text').trim();
    ctx.textAlign = 'center';
    ctx.fillText(String(d.value), x + barW / 2, h - 68 - barH);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-dim').trim();
    ctx.font = '20px Inter, sans-serif';
    ctx.fillText(d.label, x + barW / 2, h - 24);
    ctx.font = '24px IBM Plex Mono, monospace';
    x += barW + gap;
  });
}

/* ---------------- Products ---------------- */

function handleAddProduct(e) {
  e.preventDefault();
  const name = document.getElementById('pName').value.trim();
  const category = document.getElementById('pCategory').value.trim();
  const company = document.getElementById('pCompany').value.trim();
  const purchaseDate = document.getElementById('pDate').value;
  const price = document.getElementById('pPrice').value;
  const description = document.getElementById('pDesc').value.trim();

  if (!name || !category) {
    toast('Asset name and category are required.', 'error');
    return;
  }

  const product = ProductStore.create({ name, category, company, purchaseDate, price, description });
  e.target.reset();
  toast(`"${product.name}" registered with a new QR tag.`, 'success');
  renderProducts();
  renderStats();
  renderLogs();
  openQrModal(product.id);
}

function renderProducts() {
  const q = (document.getElementById('productSearch').value || '').toLowerCase();
  const products = ProductStore.all().filter(p =>
    !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || (p.company || '').toLowerCase().includes(q)
  );
  const host = document.getElementById('productGrid');

  if (products.length === 0) {
    host.innerHTML = `<div class="empty-state"><div class="empty-state__icon">📦</div>No assets match. Register one above to generate its first QR tag.</div>`;
    return;
  }

  host.innerHTML = products.map(p => `
    <div class="tag-card product-card">
      <div class="product-card__head">
        <div>
          <div class="product-card__cat">${escapeHtml(p.category)}</div>
          <h4>${escapeHtml(p.name)}</h4>
        </div>
        <div class="qr-thumb" id="thumb-${p.id}"></div>
      </div>
      <div class="meta-row"><span>Company</span><span>${escapeHtml(p.company || '—')}</span></div>
      <div class="meta-row"><span>Purchased</span><span>${formatDate(p.purchaseDate)}</span></div>
      <div class="meta-row"><span>Price</span><span>${money(p.price || 0)}</span></div>
      <div class="product-card__actions">
        <button class="btn btn--outline btn--sm" onclick="openQrModal('${p.id}')">View QR</button>
        <a class="btn btn--ghost btn--sm" href="user.html?product=${p.id}" target="_blank">Preview page</a>
        <button class="btn btn--ghost btn--sm" onclick="removeProduct('${p.id}')" title="Remove asset">🗑</button>
      </div>
    </div>
  `).join('');

  products.forEach(p => renderQrInto(`thumb-${p.id}`, ProductStore.productUrl(p.id), 100));
}

function removeProduct(id) {
  if (!confirm('Remove this asset and its QR tag? Existing reports stay in history.')) return;
  ProductStore.remove(id);
  renderProducts();
  renderStats();
  toast('Asset removed.', 'info');
}

/* ---------------- QR rendering (qrcode.js) ---------------- */

function renderQrInto(elId, text, size) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.innerHTML = '';
  new QRCode(el, { text, width: size, height: size, colorDark: '#12161A', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
}

let modalProductId = null;

function openQrModal(productId) {
  const p = ProductStore.findById(productId);
  if (!p) return;
  modalProductId = productId;
  document.getElementById('modalTitle').textContent = p.name + ' — QR Tag';
  document.getElementById('modalUrl').textContent = ProductStore.productUrl(productId);
  document.getElementById('qrModalTarget').innerHTML = '';
  renderQrInto('qrModalTarget', ProductStore.productUrl(productId), 220);
  document.getElementById('qrModal').removeAttribute('hidden');
}

function closeQrModal() {
  document.getElementById('qrModal').setAttribute('hidden', '');
}

function printQrTag() {
  const p = ProductStore.findById(modalProductId);
  if (!p) return;
  const qrImg = document.querySelector('#qrModalTarget img, #qrModalTarget canvas');
  const dataUrl = qrImg.tagName === 'CANVAS' ? qrImg.toDataURL() : qrImg.src;
  const win = window.open('', '_blank', 'width=420,height=560');
  win.document.write(`
    <html><head><title>${escapeHtml(p.name)} — QR Tag</title>
    <style>
      body{font-family:Arial,sans-serif;text-align:center;padding:30px;color:#111}
      h2{margin-bottom:4px}
      .tag{border:2px dashed #999;border-radius:12px;padding:24px;display:inline-block}
      img{width:220px;height:220px;margin:14px 0}
      table{margin:0 auto;font-size:13px;text-align:left}
      td{padding:3px 8px}
    </style></head>
    <body>
      <div class="tag">
        <h2>${escapeHtml(p.name)}</h2>
        <div>${escapeHtml(p.category)} · ${escapeHtml(p.company || '')}</div>
        <img src="${dataUrl}" />
        <table>
          <tr><td><b>Purchased</b></td><td>${formatDate(p.purchaseDate)}</td></tr>
          <tr><td><b>Price</b></td><td>${money(p.price || 0)}</td></tr>
          <tr><td><b>Asset ID</b></td><td>${p.id}</td></tr>
        </table>
        <p style="font-size:12px;color:#666">Scan to view details &amp; report an issue</p>
      </div>
      <script>window.onload = () => window.print();</script>
    </body></html>
  `);
  win.document.close();
}

/* ---------------- Reports ---------------- */

function renderReports() {
  const filter = document.getElementById('reportFilter').value;
  const q = (document.getElementById('reportSearch').value || '').toLowerCase();
  let reports = ReportStore.all().slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  if (filter !== 'all') reports = reports.filter(r => r.status === filter);
  if (q) {
    reports = reports.filter(r => {
      const p = ProductStore.findById(r.productId);
      return r.userName.toLowerCase().includes(q) ||
             (p && p.name.toLowerCase().includes(q)) ||
             (r.technicianName || '').toLowerCase().includes(q);
    });
  }

  const host = document.getElementById('reportsTableWrap');
  if (reports.length === 0) {
    host.innerHTML = `<div class="empty-state"><div class="empty-state__icon">🗂️</div>No reports match this view.</div>`;
    return;
  }

  host.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr>
          <th>Asset</th><th>Reported by</th><th>Issue</th><th>Technician</th><th>Status</th><th>Updated</th>
        </tr></thead>
        <tbody>
          ${reports.map(r => {
            const p = ProductStore.findById(r.productId);
            return `<tr>
              <td>${escapeHtml(p ? p.name : 'Deleted asset')}</td>
              <td>${escapeHtml(r.userName)}</td>
              <td style="white-space:normal;max-width:260px">${escapeHtml(r.issueDescription)}</td>
              <td>${escapeHtml(r.technicianName || '—')}</td>
              <td>${statusBadge(r.status)}</td>
              <td>${formatDateTime(r.updatedAt)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
}

/* ---------------- Activity log ---------------- */

function renderLogs() {
  const host = document.getElementById('logList');
  const logs = Logs.all().slice(0, 30);
  if (logs.length === 0) {
    host.innerHTML = `<div class="empty-state text-sm">No activity yet.</div>`;
    return;
  }
  host.innerHTML = logs.map(l => `
    <div class="log-item">
      <div class="log-item__dot"></div>
      <div>
        <div>${escapeHtml(l.message)}</div>
        <div class="log-item__time">${formatDateTime(l.at)}</div>
      </div>
    </div>
  `).join('');
}

