/* ============================================================
   MaintainQR — technician.js
   Powers technician.html
   ============================================================ */

let techSession = null;

function initTechnicianDashboard() {
  techSession = Session.requireRole('technician');
  if (!techSession) return;
  renderUserChip('#userChip');
  initTechTabs();
  renderTechStats();
  renderIncoming();
  renderMine();
  document.getElementById('incomingSearch').addEventListener('input', renderIncoming);
  document.getElementById('mineFilter').addEventListener('change', renderMine);
}

function initTechTabs() {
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

function renderTechStats() {
  const mine = ReportStore.byTechnician(techSession.id);
  const incoming = ReportStore.all().filter(r => r.status === STATUS.PENDING);
  document.getElementById('statIncoming').textContent = incoming.length;
  document.getElementById('statMineProgress').textContent = mine.filter(r => r.status === STATUS.IN_PROGRESS).length;
  document.getElementById('statMineDone').textContent = mine.filter(r => r.status === STATUS.COMPLETED).length;
}

/* ---------------- Incoming (unassigned, Pending) requests ---------------- */

function renderIncoming() {
  const q = (document.getElementById('incomingSearch').value || '').toLowerCase();
  let reports = ReportStore.all().filter(r => r.status === STATUS.PENDING);
  if (q) {
    reports = reports.filter(r => {
      const p = ProductStore.findById(r.productId);
      return r.userName.toLowerCase().includes(q) || (p && p.name.toLowerCase().includes(q));
    });
  }
  reports.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

  const host = document.getElementById('incomingList');
  if (reports.length === 0) {
    host.innerHTML = `<div class="empty-state"><div class="empty-state__icon">✅</div>No incoming requests right now.</div>`;
    return;
  }
  host.innerHTML = reports.map(r => reportCard(r, 'incoming')).join('');
}

/* ---------------- My assigned requests ---------------- */

function renderMine() {
  const filter = document.getElementById('mineFilter').value;
  let reports = ReportStore.byTechnician(techSession.id);
  if (filter !== 'all') reports = reports.filter(r => r.status === filter);
  reports.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

  const host = document.getElementById('mineList');
  if (reports.length === 0) {
    host.innerHTML = `<div class="empty-state"><div class="empty-state__icon">🛠️</div>Nothing assigned to you yet. Pick up a request from Incoming.</div>`;
    return;
  }
  host.innerHTML = reports.map(r => reportCard(r, 'mine')).join('');
}

function reportCard(r, context) {
  const p = ProductStore.findById(r.productId);
  const isDone = r.status === STATUS.COMPLETED;
  return `
    <div class="tag-card report-item">
      <div class="report-item__head">
        <div>
          <div class="report-item__id">#${r.id.slice(-6).toUpperCase()} · ${escapeHtml(p ? p.name : 'Deleted asset')}</div>
        </div>
        ${statusBadge(r.status)}
      </div>
      <div class="report-item__desc">${escapeHtml(r.issueDescription)}</div>
      <div class="report-item__foot">
        <span>Reported by <b>${escapeHtml(r.userName)}</b> · ${formatDateTime(r.createdAt)}</span>
        <span>${r.technicianName ? 'Assigned to ' + escapeHtml(r.technicianName) : ''}</span>
      </div>
      ${r.notes ? `<div class="report-item__notes"><b>Notes:</b> ${escapeHtml(r.notes)}</div>` : ''}
      <div class="report-item__actions">
        ${context === 'incoming' ? `<button class="btn btn--primary btn--sm" onclick="pickupReport('${r.id}')">Pick up &amp; start</button>` : ''}
        ${context === 'mine' && !isDone ? `<button class="btn btn--outline btn--sm" onclick="openNoteModal('${r.id}')">Add note / complete</button>` : ''}
      </div>
    </div>`;
}

/* ---------------- Actions ---------------- */

function pickupReport(id) {
  ReportStore.assignTechnician(id, techSession.id, techSession.name);
  const r = ReportStore.findById(id);
  const p = ProductStore.findById(r.productId);
  Notify.send('status_update', {
    to_email: r.userEmail, to_name: r.userName,
    message: `${techSession.name} has picked up your report for ${p ? p.name : 'your asset'} and is now working on it.`
  });
  toast('Request assigned to you.', 'success');
  renderIncoming(); renderMine(); renderTechStats();
}

let noteModalReportId = null;

function openNoteModal(id) {
  noteModalReportId = id;
  const r = ReportStore.findById(id);
  document.getElementById('noteText').value = r.notes || '';
  document.getElementById('noteModal').removeAttribute('hidden');
}

function closeNoteModal() {
  document.getElementById('noteModal').setAttribute('hidden', '');
}

function saveNoteOnly() {
  const notes = document.getElementById('noteText').value.trim();
  ReportStore.updateStatus(noteModalReportId, STATUS.IN_PROGRESS, { notes });
  toast('Note saved.', 'info');
  closeNoteModal();
  renderMine();
}

function markCompleted() {
  const notes = document.getElementById('noteText').value.trim();
  if (!notes) {
    toast('Add a short resolution note before marking complete.', 'error');
    return;
  }
  const r = ReportStore.updateStatus(noteModalReportId, STATUS.COMPLETED, { notes });
  const p = ProductStore.findById(r.productId);
  Notify.send('completed', {
    to_email: r.userEmail, to_name: r.userName,
    message: `Your report for ${p ? p.name : 'your asset'} has been resolved: ${notes}`
  });
  toast('Marked complete. User has been notified.', 'success');
  closeNoteModal();
  renderMine(); renderTechStats();
}
