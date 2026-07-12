/* ============================================================
   MaintainQR — auth.js
   Handles login.html and signup.html forms.
   ============================================================ */

const ROLE_LABEL = { admin: 'Admin', technician: 'Technician', user: 'User' };
const ROLE_DEST = { admin: 'admin.html', technician: 'technician.html', user: 'user.html' };

function getRoleFromQuery(defaultRole) {
  const params = new URLSearchParams(window.location.search);
  const r = params.get('role');
  return ['admin', 'technician', 'user'].includes(r) ? r : (defaultRole || 'user');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function passwordIssues(pw) {
  const issues = [];
  if (pw.length < 6) issues.push('at least 6 characters');
  if (!/[A-Za-z]/.test(pw)) issues.push('a letter');
  if (!/[0-9]/.test(pw)) issues.push('a number');
  return issues;
}

function setFieldError(fieldEl, message) {
  fieldEl.classList.toggle('has-error', !!message);
  const errEl = fieldEl.querySelector('.field-error');
  if (errEl) errEl.textContent = message || '';
}

/* ---------------- Role switch UI (shared by both pages) ---------------- */

function initRoleSwitch(activeRole, onChange) {
  document.querySelectorAll('.role-switch button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.role === activeRole);
    btn.addEventListener('click', () => {
      const role = btn.dataset.role;
      document.querySelectorAll('.role-switch button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      onChange(role);
    });
  });
}

/* ---------------- Login page ---------------- */

function initLoginPage() {
  let role = getRoleFromQuery('user');
  const roleLabelEl = document.getElementById('roleLabel');
  const demoEl = document.getElementById('demoCreds');

  const demoMap = {
    admin: 'admin@maintainqr.test / Admin@123',
    technician: 'tech@maintainqr.test / Tech@123',
    user: 'user@maintainqr.test / User@123'
  };

  function refreshRoleUI() {
    if (roleLabelEl) roleLabelEl.textContent = ROLE_LABEL[role];
    if (demoEl) demoEl.textContent = 'Demo login — ' + demoMap[role];
    document.getElementById('signupLink').href = 'signup.html?role=' + role;
  }
  refreshRoleUI();

  initRoleSwitch(role, (r) => { role = r; refreshRoleUI(); });

  const form = document.getElementById('loginForm');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const emailField = document.getElementById('emailField');
    const pwField = document.getElementById('passwordField');
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    setFieldError(emailField, '');
    setFieldError(pwField, '');

    let ok = true;
    if (!isValidEmail(email)) { setFieldError(emailField, 'Enter a valid email address.'); ok = false; }
    if (!password) { setFieldError(pwField, 'Password is required.'); ok = false; }
    if (!ok) { playSound('error'); return; }

    const user = UserStore.findByEmail(email, role);
    if (!user || user.password !== password) {
      setFieldError(pwField, `No matching ${ROLE_LABEL[role]} account for these credentials.`);
      playSound('error');
      toast('Login failed. Check your credentials and role.', 'error');
      return;
    }

    Session.set(user);
    toast(`Welcome back, ${user.name.split(' ')[0]}.`, 'success');
    showLoader();
    setTimeout(() => { window.location.href = ROLE_DEST[role]; }, 550);
  });
}

/* ---------------- Signup page ---------------- */

function initSignupPage() {
  let role = getRoleFromQuery('user');
  const roleLabelEl = document.getElementById('roleLabel');

  function refreshRoleUI() {
    if (roleLabelEl) roleLabelEl.textContent = ROLE_LABEL[role];
    document.getElementById('loginLink').href = 'login.html?role=' + role;
  }
  refreshRoleUI();
  initRoleSwitch(role, (r) => { role = r; refreshRoleUI(); });

  const form = document.getElementById('signupForm');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameField = document.getElementById('nameField');
    const emailField = document.getElementById('emailField');
    const pwField = document.getElementById('passwordField');
    const confirmField = document.getElementById('confirmField');

    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const confirm = document.getElementById('confirm').value;

    [nameField, emailField, pwField, confirmField].forEach(f => setFieldError(f, ''));
    let ok = true;

    if (name.length < 2) { setFieldError(nameField, 'Enter your full name.'); ok = false; }
    if (!isValidEmail(email)) { setFieldError(emailField, 'Enter a valid email address.'); ok = false; }
    const pwIssues = passwordIssues(password);
    if (pwIssues.length) { setFieldError(pwField, 'Password needs ' + pwIssues.join(', ') + '.'); ok = false; }
    if (confirm !== password) { setFieldError(confirmField, 'Passwords do not match.'); ok = false; }

    if (!ok) { playSound('error'); return; }

    try {
      const user = UserStore.create({ name, email, password, role });
      Session.set(user);
      toast('Account created. Setting up your dashboard…', 'success');
      showLoader();
      setTimeout(() => { window.location.href = ROLE_DEST[role]; }, 600);
    } catch (err) {
      setFieldError(emailField, err.message);
      playSound('error');
    }
  });
}

function showLoader() {
  const overlay = document.createElement('div');
  overlay.className = 'loader-overlay';
  overlay.innerHTML = `<div class="loader-tag"></div><span>PREPARING WORKSPACE…</span>`;
  document.body.appendChild(overlay);
}
