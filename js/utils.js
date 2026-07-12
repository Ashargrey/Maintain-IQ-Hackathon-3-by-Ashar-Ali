/* ============================================================
   MaintainQR — utils.js
   Shared UI helpers used across every page.
   ============================================================ */

/* ---------------- Theme ---------------- */

function applyTheme() {
  const { theme } = Settings.get();
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.querySelector('[data-theme-toggle]');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
}

function toggleTheme() {
  const current = Settings.get().theme;
  Settings.set({ theme: current === 'dark' ? 'light' : 'dark' });
  applyTheme();
  playSound('click');
}

/* ---------------- Sound feedback ---------------- */

let _actx;
function playSound(type) {
  if (!Settings.get().sound) return;
  try {
    _actx = _actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = _actx.createOscillator();
    const g = _actx.createGain();
    o.connect(g); g.connect(_actx.destination);
    const freqs = { click: 620, success: 880, error: 220, notify: 740 };
    o.frequency.value = freqs[type] || 500;
    g.gain.setValueAtTime(0.06, _actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, _actx.currentTime + 0.18);
    o.start();
    o.stop(_actx.currentTime + 0.18);
  } catch (e) { /* audio not available, ignore */ }
}

/* ---------------- Toasts ---------------- */

function toast(message, type = 'info') {
  let host = document.getElementById('toast-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toast-host';
    host.className = 'toast-host';
    document.body.appendChild(host);
  }
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.textContent = message;
  host.appendChild(el);
  playSound(type === 'error' ? 'error' : type === 'success' ? 'success' : 'notify');
  requestAnimationFrame(() => el.classList.add('toast--in'));
  setTimeout(() => {
    el.classList.remove('toast--in');
    setTimeout(() => el.remove(), 300);
  }, 3200);
}

/* ---------------- Status badge helper ---------------- */

function statusBadge(status) {
  const cls = status === 'Completed' ? 'badge--done'
    : status === 'In Progress' ? 'badge--progress'
    : 'badge--pending';
  return `<span class="badge ${cls}">${status}</span>`;
}

function money(v) {
  const n = Number(v);
  return isNaN(n) ? v : 'Rs. ' + n.toLocaleString('en-PK');
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
}

/* ---------------- In-app notifications ----------------
   MaintainQR notifies users, technicians, and admins entirely
   in-app: every workflow event (new report, status change,
   completion) is written to the Activity Log and surfaced as a
   toast to whoever is on screen at the time.
------------------------------------------------------------- */

const Notify = {
  send(kind, params) {
    const subjectMap = {
      new_report: 'New maintenance report submitted',
      status_update: 'Maintenance report status updated',
      completed: 'Maintenance report completed'
    };
    const label = subjectMap[kind] || 'MaintainQR notification';
    Logs.add(`${label} → ${params.to_name || params.to_email || 'recipient'}: ${params.message || ''}`);
  }
};

/* ---------------- Nav / auth guard rendering ---------------- */

function renderUserChip(selector) {
  const el = document.querySelector(selector);
  if (!el) return;
  const s = Session.get();
  if (!s) return;
  el.innerHTML = `
    <div class="user-chip">
      <div class="user-chip__avatar">${escapeHtml(s.name.charAt(0).toUpperCase())}</div>
      <div class="user-chip__meta">
        <span class="user-chip__name">${escapeHtml(s.name)}</span>
        <span class="user-chip__role">${escapeHtml(s.role)}</span>
      </div>
      <button class="btn btn--ghost btn--sm" onclick="doLogout()">Log out</button>
    </div>`;
}

function doLogout() {
  Session.clear();
  window.location.href = 'index.html';
}

document.addEventListener('DOMContentLoaded', applyTheme);
