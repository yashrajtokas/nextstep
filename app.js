/*
 * NextStep · Job Application Tracker
 * Plain JavaScript, no dependencies. Data lives in the browser's localStorage.
 */
(() => {
  'use strict';

  // ---------- Constants ----------

  const STORAGE_KEY = 'nextstep.applications.v1';
  const PREFS_KEY = 'nextstep.prefs.v1';
  const STATUSES = ['Applied', 'Assessment', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];
  const IN_PROGRESS = new Set(['Applied', 'Assessment', 'Interview']);
  const NO_FOLLOW_UP = new Set(['Rejected', 'Withdrawn']);
  const FIELDS = ['company', 'role', 'status', 'appliedDate', 'location', 'link', 'contact', 'followUpDate', 'notes'];

  // ---------- Helpers ----------

  const $ = (sel, root = document) => root.querySelector(sel);

  const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const uid = () => (window.crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

  const pad = (n) => String(n).padStart(2, '0');

  /** Today's date in the user's own time zone, as YYYY-MM-DD. */
  const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const addDays = (iso, days) => {
    const [y, m, d] = iso.split('-').map(Number);
    const date = new Date(y, m - 1, d + days);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  };

  const isISODate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

  const toLocalDate = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  };

  const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const formatDate = (iso) => (isISODate(iso) ? dateFmt.format(toLocalDate(iso)) : '');

  const daysBetween = (fromISO, toISO) =>
    Math.round((toLocalDate(toISO) - toLocalDate(fromISO)) / 86400000);

  /** Accepts "example.com/job" and turns it into "https://example.com/job". Returns null if invalid. */
  const normaliseUrl = (raw) => {
    const value = String(raw || '').trim();
    if (!value) return '';
    const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
    try {
      const url = new URL(withScheme);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
      if (!url.hostname.includes('.')) return null;
      return url.href;
    } catch {
      return null;
    }
  };

  const safeHref = (raw) => {
    const url = normaliseUrl(raw);
    return url || '';
  };

  // ---------- Storage ----------

  const normalise = (item) => {
    if (!item || typeof item !== 'object') return null;
    const now = new Date().toISOString();
    const clean = {
      id: typeof item.id === 'string' && item.id ? item.id : uid(),
      company: String(item.company || '').trim(),
      role: String(item.role || '').trim(),
      status: STATUSES.includes(item.status) ? item.status : 'Applied',
      appliedDate: isISODate(item.appliedDate) ? item.appliedDate : '',
      location: String(item.location || '').trim(),
      link: safeHref(item.link),
      contact: String(item.contact || '').trim(),
      followUpDate: isISODate(item.followUpDate) ? item.followUpDate : '',
      notes: String(item.notes || ''),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : now,
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : now,
    };
    return clean.company || clean.role ? clean : null;
  };

  let storageOk = true;

  const loadApps = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.applications) ? parsed.applications : [];
      return list.map(normalise).filter(Boolean);
    } catch (err) {
      console.warn('NextStep: could not read saved data', err);
      storageOk = false;
      return [];
    }
  };

  const saveApps = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, applications: state.apps }));
      return true;
    } catch (err) {
      console.warn('NextStep: could not save', err);
      showToast('Could not save. Your browser storage may be full or blocked.');
      return false;
    }
  };

  const loadPrefs = () => {
    try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch { return {}; }
  };
  const savePrefs = () => {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify({ sort: state.sort })); } catch { /* ignore */ }
  };

  // ---------- State ----------

  const prefs = loadPrefs();
  const state = {
    apps: loadApps(),
    query: '',
    status: 'all',
    sort: ['applied-desc', 'applied-asc', 'followup-asc', 'company-asc', 'updated-desc'].includes(prefs.sort) ? prefs.sort : 'applied-desc',
    dueOnly: false,
    editingId: null,
    lastDeleted: null,
  };

  const isDue = (app, today = todayISO()) =>
    Boolean(app.followUpDate) && app.followUpDate <= today && !NO_FOLLOW_UP.has(app.status);

  // ---------- Elements ----------

  const el = {
    list: $('#list'),
    empty: $('#emptyState'),
    noResults: $('#noResults'),
    resultCount: $('#resultCount'),
    search: $('#searchInput'),
    statusFilter: $('#statusFilter'),
    sort: $('#sortSelect'),
    dueOnly: $('#dueOnly'),
    tabs: $('#statusTabs'),
    reminders: $('#reminders'),
    reminderList: $('#reminderList'),
    remindersTitle: $('#remindersTitle'),
    statTotal: $('#statTotal'),
    statActive: $('#statActive'),
    statInterview: $('#statInterview'),
    statOffer: $('#statOffer'),
    exportBtn: $('#exportBtn'),
    exportLabel: $('#exportLabel'),
    formDialog: $('#formDialog'),
    form: $('#appForm'),
    formTitle: $('#formTitle'),
    confirmDialog: $('#confirmDialog'),
    confirmText: $('#confirmText'),
    toast: $('#toast'),
    toastText: $('#toastText'),
    toastAction: $('#toastAction'),
  };

  // Fill the status dropdowns from one list so they never drift apart.
  STATUSES.forEach((s) => {
    el.statusFilter.add(new Option(s, s));
    el.form.elements.status.add(new Option(s, s));
  });
  el.sort.value = state.sort;

  // ---------- Filtering & sorting ----------

  const matchesQuery = (app, q) => {
    if (!q) return true;
    const haystack = [app.company, app.role, app.location, app.notes, app.contact, app.status].join(' ').toLowerCase();
    return q.split(/\s+/).every((word) => haystack.includes(word));
  };

  const compare = {
    'applied-desc': (a, b) => (b.appliedDate || '').localeCompare(a.appliedDate || '') || b.createdAt.localeCompare(a.createdAt),
    'applied-asc': (a, b) => (a.appliedDate || '9999').localeCompare(b.appliedDate || '9999') || a.createdAt.localeCompare(b.createdAt),
    'followup-asc': (a, b) => (a.followUpDate || '9999').localeCompare(b.followUpDate || '9999') || a.company.localeCompare(b.company),
    'company-asc': (a, b) => a.company.localeCompare(b.company, undefined, { sensitivity: 'base' }) || a.role.localeCompare(b.role),
    'updated-desc': (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  };

  const visibleApps = () => {
    const q = state.query.trim().toLowerCase();
    const today = todayISO();
    return state.apps
      .filter((a) => state.status === 'all' || a.status === state.status)
      .filter((a) => !state.dueOnly || isDue(a, today))
      .filter((a) => matchesQuery(a, q))
      .sort(compare[state.sort]);
  };

  const filtersActive = () => Boolean(state.query.trim()) || state.status !== 'all' || state.dueOnly;

  // ---------- Rendering ----------

  const followUpLabel = (app, today) => {
    if (!app.followUpDate) return '';
    const diff = daysBetween(today, app.followUpDate);
    if (NO_FOLLOW_UP.has(app.status)) return formatDate(app.followUpDate);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff < 0) return `${-diff} day${diff === -1 ? '' : 's'} overdue`;
    return formatDate(app.followUpDate);
  };

  const statusOptions = (current) => STATUSES
    .map((s) => `<option value="${s}"${s === current ? ' selected' : ''}>${s}</option>`)
    .join('');

  const rowHtml = (app, today) => {
    const due = isDue(app, today);
    const href = safeHref(app.link);
    const meta = [app.location, app.contact].filter(Boolean).map(escapeHtml).join(' · ');
    const followText = followUpLabel(app, today);
    return `
      <article class="app-row${due ? ' is-due' : ''}" data-id="${escapeHtml(app.id)}">
        <div class="app-title">
          <div class="app-company">
            <span title="${escapeHtml(app.company)}">${escapeHtml(app.company) || '<em>No company</em>'}</span>
            ${href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" aria-label="Open job posting for ${escapeHtml(app.company)}" title="Open job posting"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg></a>` : ''}
          </div>
          <div class="app-role" title="${escapeHtml(app.role)}">${escapeHtml(app.role)}</div>
          ${meta ? `<div class="app-meta">${meta}</div>` : ''}
        </div>
        <div class="cell cell-status">
          <label class="sr-only" for="st-${escapeHtml(app.id)}">Status for ${escapeHtml(app.company)}</label>
          <select class="status-select" id="st-${escapeHtml(app.id)}" data-action="status" data-status="${app.status}">${statusOptions(app.status)}</select>
        </div>
        <div class="cell-dates">
          <div class="cell"><span class="cell-label">Applied</span>${app.appliedDate ? escapeHtml(formatDate(app.appliedDate)) : '<span class="muted">—</span>'}</div>
          <div class="cell"><span class="cell-label">Follow up</span>${followText ? `<span class="followup${due ? ' due' : ''}">${escapeHtml(followText)}</span>` : '<span class="muted">—</span>'}</div>
        </div>
        <div class="cell cell-notes">${app.notes.trim() ? `<p class="app-notes" title="${escapeHtml(app.notes)}">${escapeHtml(app.notes)}</p>` : ''}</div>
        <div class="actions">
          <button type="button" class="icon-btn" data-action="edit" aria-label="Edit ${escapeHtml(app.company)} application" title="Edit">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>
          </button>
          <button type="button" class="icon-btn danger" data-action="delete" aria-label="Delete ${escapeHtml(app.company)} application" title="Delete">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>
          </button>
        </div>
      </article>`;
  };

  const renderStats = () => {
    const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
    state.apps.forEach((a) => { counts[a.status] += 1; });
    el.statTotal.textContent = state.apps.length;
    el.statActive.textContent = state.apps.filter((a) => IN_PROGRESS.has(a.status)).length;
    el.statInterview.textContent = counts.Interview;
    el.statOffer.textContent = counts.Offer;

    const tabs = [['all', 'All', state.apps.length], ...STATUSES.map((s) => [s, s, counts[s]])];
    el.tabs.innerHTML = tabs.map(([value, label, n]) =>
      `<button type="button" class="tab" data-status-tab="${value}" aria-pressed="${state.status === value}">${label} <span class="count">${n}</span></button>`
    ).join('');
    el.tabs.hidden = state.apps.length === 0;
  };

  const renderReminders = () => {
    const today = todayISO();
    const due = state.apps
      .filter((a) => isDue(a, today))
      .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));
    el.reminders.hidden = due.length === 0;
    if (!due.length) { el.reminderList.innerHTML = ''; return; }
    el.remindersTitle.textContent = due.length === 1 ? '1 follow-up due' : `${due.length} follow-ups due`;
    el.reminderList.innerHTML = due.map((a) => `
      <li data-id="${escapeHtml(a.id)}">
        <span><strong>${escapeHtml(a.company)}</strong> · ${escapeHtml(a.role)} · ${escapeHtml(followUpLabel(a, today))}</span>
        <button type="button" class="link-btn" data-action="followed-up">Mark done</button>
        <button type="button" class="link-btn" data-action="edit">Open</button>
      </li>`).join('');
  };

  const render = () => {
    const today = todayISO();
    const items = visibleApps();
    const hasAny = state.apps.length > 0;

    renderStats();
    renderReminders();

    el.empty.hidden = hasAny;
    el.noResults.hidden = !hasAny || items.length > 0;
    document.querySelector('.toolbar').hidden = !hasAny;

    if (items.length) {
      el.list.innerHTML = `
        <div class="app-head desktop-only" aria-hidden="true">
          <span>Company / role</span><span>Status</span><span>Applied</span><span>Follow up</span><span>Notes</span><span></span>
        </div>` + items.map((a) => rowHtml(a, today)).join('');
    } else {
      el.list.innerHTML = '';
    }

    el.resultCount.textContent = hasAny
      ? (filtersActive() ? `Showing ${items.length} of ${state.apps.length}` : `${items.length} application${items.length === 1 ? '' : 's'}`)
      : '';

    el.exportBtn.disabled = items.length === 0;
    el.exportLabel.textContent = filtersActive() && items.length ? `Export ${items.length} (CSV)` : 'Export CSV';
  };

  // ---------- Toast ----------

  let toastTimer = null;
  const showToast = (message, { undo } = {}) => {
    clearTimeout(toastTimer);
    el.toastText.textContent = message;
    el.toastAction.hidden = !undo;
    el.toastAction.onclick = undo ? () => { undo(); hideToast(); } : null;
    el.toast.hidden = false;
    toastTimer = setTimeout(hideToast, undo ? 6000 : 3000);
  };
  const hideToast = () => { el.toast.hidden = true; el.toastAction.onclick = null; };

  // ---------- Form ----------

  const setError = (name, message) => {
    const input = el.form.elements[name];
    const slot = el.form.querySelector(`[data-error-for="${name}"]`);
    if (slot) slot.textContent = message || '';
    if (input) {
      if (message) {
        input.setAttribute('aria-invalid', 'true');
        if (slot) { slot.id = `err-${name}`; input.setAttribute('aria-describedby', slot.id); }
      } else {
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
      }
    }
  };

  const openForm = (id = null) => {
    const app = id ? state.apps.find((a) => a.id === id) : null;
    state.editingId = app ? app.id : null;
    el.form.reset();
    ['company', 'role', 'link'].forEach((n) => setError(n, ''));
    el.formTitle.textContent = app ? 'Edit application' : 'Add application';
    const data = app || { status: 'Applied', appliedDate: todayISO() };
    FIELDS.forEach((name) => {
      const input = el.form.elements[name];
      if (input) input.value = data[name] || (name === 'status' ? 'Applied' : '');
    });
    el.formDialog.showModal();
    el.form.elements.company.focus();
  };

  const readForm = () => {
    const f = el.form.elements;
    return {
      company: f.company.value.trim(),
      role: f.role.value.trim(),
      status: STATUSES.includes(f.status.value) ? f.status.value : 'Applied',
      appliedDate: isISODate(f.appliedDate.value) ? f.appliedDate.value : '',
      location: f.location.value.trim(),
      link: f.link.value.trim(),
      contact: f.contact.value.trim(),
      followUpDate: isISODate(f.followUpDate.value) ? f.followUpDate.value : '',
      notes: f.notes.value.trim(),
    };
  };

  const validate = (data) => {
    let ok = true;
    setError('company', data.company ? '' : 'Please enter the company name.');
    setError('role', data.role ? '' : 'Please enter the role.');
    if (!data.company || !data.role) ok = false;
    if (data.link) {
      const url = normaliseUrl(data.link);
      if (url === null) {
        setError('link', 'Enter a full web address, e.g. https://company.com/careers/123');
        ok = false;
      } else {
        data.link = url;
        setError('link', '');
      }
    } else {
      setError('link', '');
    }
    return ok;
  };

  el.form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = readForm();
    if (!validate(data)) {
      const firstInvalid = el.form.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
      return;
    }
    const now = new Date().toISOString();
    if (state.editingId) {
      const idx = state.apps.findIndex((a) => a.id === state.editingId);
      if (idx !== -1) state.apps[idx] = { ...state.apps[idx], ...data, updatedAt: now };
      showToast('Application updated');
    } else {
      state.apps.push({ id: uid(), ...data, createdAt: now, updatedAt: now });
      showToast('Application added');
    }
    saveApps();
    el.formDialog.close();
    render();
  });

  // Clear an error as soon as the user fixes the field.
  el.form.addEventListener('input', (event) => {
    const name = event.target.name;
    if (['company', 'role', 'link'].includes(name) && event.target.getAttribute('aria-invalid')) setError(name, '');
  });

  document.querySelectorAll('[data-close]').forEach((btn) =>
    btn.addEventListener('click', () => btn.closest('dialog').close()));

  // Close a dialog when the backdrop is clicked.
  [el.formDialog, el.confirmDialog].forEach((dialog) => {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close('cancel');
    });
  });

  // ---------- Actions ----------

  const findApp = (id) => state.apps.find((a) => a.id === id);

  const askDelete = (id) => {
    const app = findApp(id);
    if (!app) return;
    el.confirmText.textContent = `${app.company} · ${app.role} will be removed from this browser.`;
    el.confirmDialog.returnValue = '';
    el.confirmDialog.showModal();
    el.confirmDialog.addEventListener('close', function onClose() {
      el.confirmDialog.removeEventListener('close', onClose);
      if (el.confirmDialog.returnValue !== 'delete') return;
      const index = state.apps.findIndex((a) => a.id === id);
      if (index === -1) return;
      const [removed] = state.apps.splice(index, 1);
      state.lastDeleted = { app: removed, index };
      saveApps();
      render();
      showToast(`Deleted ${removed.company}`, {
        undo: () => {
          if (!state.lastDeleted) return;
          const { app: restored, index: at } = state.lastDeleted;
          state.apps.splice(Math.min(at, state.apps.length), 0, restored);
          state.lastDeleted = null;
          saveApps();
          render();
        },
      });
    });
  };

  const setStatus = (id, status) => {
    const app = findApp(id);
    if (!app || !STATUSES.includes(status) || app.status === status) return;
    app.status = status;
    app.updatedAt = new Date().toISOString();
    saveApps();
    render();
    showToast(`${app.company} moved to ${status}`);
  };

  const markFollowedUp = (id) => {
    const app = findApp(id);
    if (!app) return;
    app.followUpDate = '';
    app.updatedAt = new Date().toISOString();
    saveApps();
    render();
    showToast(`Follow-up for ${app.company} marked done`);
  };

  const handleActionClick = (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const id = button.closest('[data-id]')?.dataset.id;
    if (!id) return;
    if (button.dataset.action === 'edit') openForm(id);
    if (button.dataset.action === 'delete') askDelete(id);
    if (button.dataset.action === 'followed-up') markFollowedUp(id);
  };

  el.list.addEventListener('click', handleActionClick);
  el.reminderList.addEventListener('click', handleActionClick);

  el.list.addEventListener('change', (event) => {
    const select = event.target.closest('select[data-action="status"]');
    if (!select) return;
    setStatus(select.closest('[data-id]').dataset.id, select.value);
  });

  // ---------- CSV export ----------

  const CSV_COLUMNS = [
    ['Company', 'company'], ['Role', 'role'], ['Status', 'status'], ['Date Applied', 'appliedDate'],
    ['Location', 'location'], ['Job Link', 'link'], ['Contact', 'contact'],
    ['Follow-up Date', 'followUpDate'], ['Notes', 'notes'], ['Created', 'createdAt'], ['Last Updated', 'updatedAt'],
  ];

  const csvCell = (value) => {
    let text = String(value ?? '');
    // Stop spreadsheet apps from running cell text as a formula.
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };

  const toCsv = (apps) => {
    const lines = [CSV_COLUMNS.map(([label]) => csvCell(label)).join(',')];
    apps.forEach((app) => lines.push(CSV_COLUMNS.map(([, key]) => csvCell(app[key])).join(',')));
    return lines.join('\r\n');
  };

  const exportCsv = () => {
    const apps = visibleApps();
    if (!apps.length) return;
    // The BOM helps Excel read non-English characters correctly.
    const blob = new Blob(['\uFEFF' + toCsv(apps)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nextstep-applications-${todayISO()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Exported ${apps.length} application${apps.length === 1 ? '' : 's'}`);
  };

  // ---------- Sample data ----------

  const loadSample = () => {
    const t = todayISO();
    const now = new Date().toISOString();
    const sample = [
      { company: 'Northwind Labs', role: 'Associate Product Manager', status: 'Interview', appliedDate: addDays(t, -12), location: 'Remote', link: 'https://example.com/careers/apm', contact: 'Recruiter: Priya (via LinkedIn)', followUpDate: t, notes: 'Round 2 is a product case. Prepare a metrics question.' },
      { company: 'Blue Harbor', role: 'Product Analyst', status: 'Assessment', appliedDate: addDays(t, -6), location: 'Bengaluru', link: 'https://example.com/jobs/analyst', contact: '', followUpDate: addDays(t, 3), notes: 'SQL take-home, due in 3 days.' },
      { company: 'Contoso Foods', role: 'Product Manager, Ops', status: 'Applied', appliedDate: addDays(t, -9), location: 'Gurugram', link: '', contact: 'Referral from a former colleague', followUpDate: addDays(t, -2), notes: '' },
      { company: 'Fabrikam Pay', role: 'APM, Payments', status: 'Rejected', appliedDate: addDays(t, -30), location: 'Delhi NCR', link: '', contact: '', followUpDate: '', notes: 'Feedback: wanted more fintech exposure.' },
      { company: 'Tailspin Travel', role: 'Junior Product Manager', status: 'Offer', appliedDate: addDays(t, -40), location: 'Hybrid', link: 'https://example.com/offer', contact: 'HR team', followUpDate: '', notes: 'Offer letter received. Decide by end of month.' },
    ];
    state.apps = sample.map((s) => ({ id: uid(), ...s, createdAt: now, updatedAt: now }));
    saveApps();
    render();
    showToast('Sample data loaded. Delete the rows any time.');
  };

  // ---------- Wiring ----------

  const clearFilters = () => {
    state.query = '';
    state.status = 'all';
    state.dueOnly = false;
    el.search.value = '';
    el.statusFilter.value = 'all';
    el.dueOnly.checked = false;
    render();
  };

  $('#addBtn').addEventListener('click', () => openForm());
  $('#emptyAddBtn').addEventListener('click', () => openForm());
  $('#sampleBtn').addEventListener('click', loadSample);
  $('#clearFiltersBtn').addEventListener('click', clearFilters);
  el.exportBtn.addEventListener('click', exportCsv);

  el.search.addEventListener('input', () => { state.query = el.search.value; render(); });
  el.statusFilter.addEventListener('change', () => { state.status = el.statusFilter.value; render(); });
  el.sort.addEventListener('change', () => { state.sort = el.sort.value; savePrefs(); render(); });
  el.dueOnly.addEventListener('change', () => { state.dueOnly = el.dueOnly.checked; render(); });

  el.tabs.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-status-tab]');
    if (!tab) return;
    state.status = tab.dataset.statusTab;
    el.statusFilter.value = state.status;
    render();
  });

  // Keyboard shortcuts: "/" focuses search, "n" adds an application.
  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.querySelector('dialog[open]');
    if (typing) return;
    if (event.key === '/') { event.preventDefault(); el.search.focus(); }
    if (event.key.toLowerCase() === 'n') { event.preventDefault(); openForm(); }
  });

  // Keep several open tabs in sync.
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) { state.apps = loadApps(); render(); }
  });

  // Re-check reminders when the page comes back into view (e.g. the next day).
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

  render();

  if (!storageOk) showToast('Saved data could not be read. New changes may not be stored.');

  // Exposed for tests in the browser console; not used by the app itself.
  window.NextStep = Object.freeze({ toCsv, csvCell, normaliseUrl });
})();
