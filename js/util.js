/* ============================================================
   أدوات مشتركة: تنسيق، تواريخ، نوافذ، تنبيهات
   ============================================================ */

export function esc(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function money(n, cur = 'EGP') {
  const v = num(n);
  const s = v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return `${s} ${cur}`;
}

export function plain(n) {
  return num(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/* ---------- التواريخ (بدون وقت، بتوقيت الجهاز) ---------- */
export function todayISO() {
  const d = new Date();
  return isoOf(d);
}

export function isoOf(d) {
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function parseISO(s) {
  if (!s || typeof s !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

export function fmtDate(s, withYear = true) {
  const d = parseISO(s);
  if (!d) return '';
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return withYear ? `${base} ${d.getFullYear()}` : base;
}

export function dayDiff(fromISO, toISO) {
  const a = parseISO(fromISO);
  const b = parseISO(toISO);
  if (!a || !b) return null;
  return Math.round((b - a) / 86400000);
}

/* عدد الأيام منذ تاريخ (موجب = ماضٍ) */
export function daysSince(s) {
  const d = dayDiff(s, todayISO());
  return d === null ? null : d;
}

/* ---------- نوافذ من أسفل ---------- */
let sheetOpen = null;

export function openSheet({ title, body, actions = [], onClose }) {
  const root = document.getElementById('sheetRoot');
  closeSheet(true);
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `
    <div class="sheet-backdrop"></div>
    <div class="sheet" role="dialog" aria-modal="true">
      <div class="sheet-head">
        <h2 class="sheet-title">${esc(title || '')}</h2>
        <button class="icon-btn sheet-close" type="button" aria-label="إغلاق">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </div>
      <div class="sheet-body"></div>
      <div class="sheet-actions"></div>
    </div>`;
  const bodyEl = wrap.querySelector('.sheet-body');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else if (body) bodyEl.appendChild(body);
  const actEl = wrap.querySelector('.sheet-actions');
  if (!actions.length) actEl.remove();
  actions.forEach((a) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `btn ${a.kind || 'ghost'}`;
    b.textContent = a.label;
    b.addEventListener('click', () => {
      const r = a.onClick ? a.onClick(wrap) : undefined;
      if (r !== false) closeSheet();
    });
    actEl.appendChild(b);
  });
  wrap.querySelector('.sheet-backdrop').addEventListener('click', () => closeSheet());
  wrap.querySelector('.sheet-close').addEventListener('click', () => closeSheet());
  root.appendChild(wrap);
  document.body.classList.add('no-scroll');
  requestAnimationFrame(() => wrap.classList.add('in'));
  sheetOpen = { wrap, onClose };
  return wrap;
}

export function closeSheet(silent) {
  const root = document.getElementById('sheetRoot');
  if (!root) return;
  const el = root.querySelector('.sheet-wrap');
  if (!el) return;
  el.classList.remove('in');
  const cur = sheetOpen;
  sheetOpen = null;
  setTimeout(() => {
    el.remove();
    if (!root.querySelector('.sheet-wrap')) document.body.classList.remove('no-scroll');
    if (!silent && cur && cur.onClose) cur.onClose();
  }, 160);
}

export function toast(msg, kind = 'ok') {
  const root = document.getElementById('toastRoot');
  root.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => {
    el.classList.remove('in');
    setTimeout(() => el.remove(), 200);
  }, 2200);
}

export function daysPhrase(n) {
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومين';
  if (n >= 3 && n <= 10) return `${n} أيام`;
  return `${n} يوم`;
}

export function dayUnitLeft(n) {
  if (n === 1) return 'يوم متبقي';
  if (n === 2) return 'يومان متبقيان';
  if (n >= 3 && n <= 10) return 'أيام متبقية';
  return 'يوم متبقي';
}

export function dayUnitLate(n) {
  if (n === 1) return 'يوم تأخير';
  if (n === 2) return 'يومَي تأخير';
  if (n >= 3 && n <= 10) return 'أيام تأخير';
  return 'يوم تأخير';
}

export function docsPhrase(n) {
  if (n === 1) return 'مستند ناقص';
  if (n === 2) return 'مستندين ناقصين';
  if (n >= 3 && n <= 10) return 'مستندات ناقصة';
  return 'مستند ناقص';
}

export function confirmSheet(message, confirmLabel = 'تأكيد') {
  return new Promise((resolve) => {
    let done = false;
    openSheet({
      title: 'تأكيد',
      body: `<p class="confirm-text">${esc(message)}</p>`,
      actions: [
        { label: 'إلغاء', kind: 'ghost', onClick: () => { done = true; resolve(false); } },
        { label: confirmLabel, kind: 'danger', onClick: () => { done = true; resolve(true); } },
      ],
      onClose: () => { if (!done) resolve(false); },
    });
  });
}
