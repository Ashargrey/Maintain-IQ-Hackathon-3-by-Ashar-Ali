/* ============================================================
   MaintainQR — storage.js
   Single source of truth for all LocalStorage reads/writes.
   Every other module talks to data through this file only.
   ============================================================ */

const DB = {
  USERS: 'mqr_users',
  PRODUCTS: 'mqr_products',
  REPORTS: 'mqr_reports',
  SESSION: 'mqr_session',
  SETTINGS: 'mqr_settings',
  LOGS: 'mqr_logs',
  SEEDED: 'mqr_seeded_v1'
};

function _get(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.error('storage read failed', key, e);
    return fallback;
  }
}

function _set(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function uid(prefix) {
  return (prefix ? prefix + '_' : '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function nowISO() {
  return new Date().toISOString();
}

/* ---------------- Users ---------------- */

const UserStore = {
  all() { return _get(DB.USERS, []); },
  save(list) { _set(DB.USERS, list); },
  findByEmail(email, role) {
    return this.all().find(u => u.email.toLowerCase() === String(email).toLowerCase() && (!role || u.role === role));
  },
  findById(id) {
    return this.all().find(u => u.id === id);
  },
  create({ name, email, password, role }) {
    const users = this.all();
    if (users.some(u => u.email.toLowerCase() === email.toLowerCase() && u.role === role)) {
      throw new Error('An account with this email already exists for this role.');
    }
    const user = { id: uid('usr'), name, email, password, role, createdAt: nowISO() };
    users.push(user);
    this.save(users);
    return user;
  },
  technicians() {
    return this.all().filter(u => u.role === 'technician');
  }
};

/* ---------------- Session ---------------- */

const Session = {
  get() { return _get(DB.SESSION, null); },
  set(user) {
    _set(DB.SESSION, { id: user.id, name: user.name, email: user.email, role: user.role });
  },
  clear() { localStorage.removeItem(DB.SESSION); },
  requireRole(role) {
    const s = this.get();
    if (!s || s.role !== role) {
      window.location.href = 'login.html?role=' + role;
      return null;
    }
    return s;
  }
};

/* ---------------- Products ---------------- */

const ProductStore = {
  all() { return _get(DB.PRODUCTS, []); },
  save(list) { _set(DB.PRODUCTS, list); },
  findById(id) { return this.all().find(p => p.id === id); },
  create({ name, category, company, purchaseDate, price, description }) {
    const products = this.all();
    const product = {
      id: uid('prd'),
      name, category, company, purchaseDate, price, description,
      createdAt: nowISO()
    };
    products.push(product);
    this.save(products);
    Logs.add(`Asset "${name}" registered.`);
    return product;
  },
  remove(id) {
    this.save(this.all().filter(p => p.id !== id));
  },
  productUrl(id) {
    const base = window.location.href.replace(/[^/]*$/, '');
    return base + 'user.html?product=' + id;
  }
};

/* ---------------- Reports ---------------- */

const STATUS = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed'
};

const ReportStore = {
  all() { return _get(DB.REPORTS, []); },
  save(list) { _set(DB.REPORTS, list); },
  findById(id) { return this.all().find(r => r.id === id); },
  byProduct(productId) { return this.all().filter(r => r.productId === productId); },
  byUser(userEmail) { return this.all().filter(r => r.userEmail === userEmail); },
  byTechnician(techId) { return this.all().filter(r => r.technicianId === techId); },
  create({ productId, userName, userEmail, issueDescription }) {
    const reports = this.all();
    const report = {
      id: uid('rep'),
      productId, userName, userEmail, issueDescription,
      status: STATUS.PENDING,
      technicianId: null,
      technicianName: null,
      notes: '',
      createdAt: nowISO(),
      updatedAt: nowISO()
    };
    reports.push(report);
    this.save(reports);
    Logs.add(`New report submitted for asset ${productId} by ${userName}.`);
    return report;
  },
  updateStatus(id, status, extra = {}) {
    const reports = this.all();
    const idx = reports.findIndex(r => r.id === id);
    if (idx === -1) return null;
    reports[idx] = { ...reports[idx], status, ...extra, updatedAt: nowISO() };
    this.save(reports);
    Logs.add(`Report ${id} marked "${status}".`);
    return reports[idx];
  },
  assignTechnician(id, techId, techName) {
    return this.updateStatus(id, STATUS.IN_PROGRESS, { technicianId: techId, technicianName: techName });
  },
  stats() {
    const all = this.all();
    return {
      total: all.length,
      pending: all.filter(r => r.status === STATUS.PENDING).length,
      inProgress: all.filter(r => r.status === STATUS.IN_PROGRESS).length,
      completed: all.filter(r => r.status === STATUS.COMPLETED).length
    };
  }
};

/* ---------------- Activity Logs ---------------- */

const Logs = {
  all() { return _get(DB.LOGS, []); },
  add(message) {
    const logs = this.all();
    logs.unshift({ id: uid('log'), message, at: nowISO() });
    _set(DB.LOGS, logs.slice(0, 200));
  }
};

/* ---------------- Settings (theme, sound) ---------------- */

const Settings = {
  get() { return _get(DB.SETTINGS, { theme: 'dark', sound: true }); },
  set(patch) { _set(DB.SETTINGS, { ...this.get(), ...patch }); }
};

/* ---------------- Seed demo data (first run only) ---------------- */

function seedIfNeeded() {
  if (_get(DB.SEEDED, false)) return;

  if (UserStore.all().length === 0) {
    UserStore.create({ name: 'Ayesha Khan', email: 'admin@maintainqr.test', password: 'Admin@123', role: 'admin' });
    UserStore.create({ name: 'Bilal Ahmed', email: 'tech@maintainqr.test', password: 'Tech@123', role: 'technician' });
    UserStore.create({ name: 'Sara Malik', email: 'user@maintainqr.test', password: 'User@123', role: 'user' });
  }

  if (ProductStore.all().length === 0) {
    const p1 = ProductStore.create({
      name: 'HP LaserJet Pro M404', category: 'Printer', company: 'HP',
      purchaseDate: '2023-02-10', price: '45000', description: 'Second floor admin office printer.'
    });
    const p2 = ProductStore.create({
      name: 'Daikin Split AC 1.5T', category: 'HVAC', company: 'Daikin',
      purchaseDate: '2022-06-01', price: '98000', description: 'Server room cooling unit.'
    });
    ReportStore.create({
      productId: p2.id, userName: 'Sara Malik', userEmail: 'user@maintainqr.test',
      issueDescription: 'AC making rattling noise and not cooling properly.'
    });
  }

  _set(DB.SEEDED, true);
}

seedIfNeeded();
