/* ============================================================
   الحالة + الحفظ + الترقية + النسخ الاحتياطي
   ============================================================ */

import * as db from './db.js';
import { uid, todayISO, num } from './util.js';
import { emptyShipment, emptyCosts, DOCS, STAGES, GROUPS, APP, COST_LINES } from './schema.js';
import { invoiceLinesTotal } from './calc.js';

export const state = { files: [], ready: false, error: '' };

const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  listeners.forEach((fn) => fn());
}

/* ---------- ترقية السجلات القديمة ----------
   نسخة 1 كانت تحفظ التكاليف كأرقام مباشرة على الملف (duty, vat, ...).
   الترقية تنقلها إلى costs[key] = {amount, label} وتضيف الحقول الجديدة،
   فلا تضيع أي بيانات محفوظة على الجهاز. تعمل عند كل تحميل وحفظ (idempotent).
*/
function normalizeCosts(raw) {
  const costs = emptyCosts();
  const rawCosts = raw && raw.costs;
  if (rawCosts && typeof rawCosts === 'object' && !Array.isArray(rawCosts)) {
    for (const k of Object.keys(costs)) {
      if (rawCosts[k] === undefined || rawCosts[k] === null) continue;
      const v = rawCosts[k];
      if (typeof v === 'object') costs[k] = { amount: num(v.amount), label: v.label || '' };
      else costs[k] = { amount: num(v), label: '' };
    }
  }
  /* الأرقام القديمة على مستوى الملف */
  for (const line of COST_LINES) {
    const legacy = raw ? raw[line.key] : undefined;
    if (legacy === undefined || legacy === null || legacy === '') continue;
    if (costs[line.key] && costs[line.key].amount) continue;
    costs[line.key] = { amount: num(legacy), label: costs[line.key] ? costs[line.key].label : '' };
  }
  return costs;
}

function normalizeLine(l) {
  return {
    id: l.id || uid(),
    desc: l.desc || '',
    qty: l.qty === '' || l.qty === undefined ? '' : num(l.qty),
    unit: l.unit === '' || l.unit === undefined ? '' : num(l.unit),
    currency: l.currency || '',
    hs: l.hs || '',
  };
}

function normalize(raw) {
  const base = emptyShipment();
  const s = { ...base, ...(raw || {}) };

  s.docs = { ...base.docs };
  if (raw && raw.docs) {
    for (const d of DOCS) s.docs[d.key] = { done: false, date: '', note: '', ...(raw.docs[d.key] || {}) };
  }
  s.stages = { ...base.stages };
  if (raw && raw.stages) for (const st of STAGES) s.stages[st.key] = raw.stages[st.key] || '';

  for (const g of GROUPS) {
    for (const f of g.fields || []) {
      if (s[f.key] === undefined || s[f.key] === null) s[f.key] = f.def !== undefined ? f.def : '';
    }
  }

  s.costs = normalizeCosts(raw);
  /* لا نكرر الأرقام القديمة على مستوى الملف */
  for (const line of COST_LINES) delete s[line.key];

  s.invoiceLines = Array.isArray(raw && raw.invoiceLines) ? raw.invoiceLines.map(normalizeLine) : [];
  s.customCosts = Array.isArray(raw && raw.customCosts)
    ? raw.customCosts.map((c) => ({ id: c.id || uid(), label: c.label || '', amount: num(c.amount), group: c.group || 'office' }))
    : [];
  s.outstanding = Array.isArray(raw && raw.outstanding)
    ? raw.outstanding.map((o) => ({ id: o.id || uid(), text: o.text || '', done: !!o.done }))
    : [];
  s.log = Array.isArray(raw && raw.log) ? raw.log : [];

  if (s.invoiceLines.length) s.invoiceValue = invoiceLinesTotal(s);
  s.schemaVersion = APP.schemaVersion;
  return s;
}

export async function init() {
  try {
    if (!db.isSupported()) throw new Error('no-indexeddb');
    const rows = await db.all();
    state.files = rows.map(normalize);
    state.ready = true;
  } catch (err) {
    state.error = err && err.message ? err.message : 'storage';
    state.ready = true;
  }
  emit();
}

export function addLog(file, text) {
  if (!file) return;
  if (!Array.isArray(file.log)) file.log = [];
  file.log.unshift({ ts: new Date().toISOString(), text });
  if (file.log.length > 80) file.log.length = 80;
}

export function byId(id) {
  return state.files.find((f) => f.id === id) || null;
}

export async function save(data) {
  const now = new Date().toISOString();
  const item = normalize(data);
  if (!item.id) {
    item.id = uid();
    item.createdAt = now;
  }
  item.updatedAt = now;
  const i = state.files.findIndex((f) => f.id === item.id);
  if (i >= 0) state.files[i] = item;
  else state.files.unshift(item);
  await db.put(item);
  emit();
  return item;
}

export async function remove(id) {
  state.files = state.files.filter((f) => f.id !== id);
  await db.del(id);
  emit();
}

export async function removeAll() {
  state.files = [];
  await db.clear();
  emit();
}

export function sorted() {
  return [...state.files].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

/* ---------- نسخ احتياطي ---------- */
export function exportPayload() {
  return { app: 'takhlees', version: APP.schemaVersion, exportedAt: new Date().toISOString(), files: state.files };
}

export function exportFileName() {
  return `takhlees-backup-${todayISO()}.json`;
}

export async function importPayload(payload) {
  if (!payload || !Array.isArray(payload.files)) throw new Error('bad-file');
  const items = payload.files.map((f) => {
    const s = normalize(f);
    if (!s.id) s.id = uid();
    return s;
  });
  for (const item of items) {
    const i = state.files.findIndex((f) => f.id === item.id);
    if (i >= 0) state.files[i] = item;
    else state.files.unshift(item);
    await db.put(item);
  }
  emit();
  return items.length;
}

/* ---------- ملفات تجريبية ---------- */
export async function seedDemo() {
  const today = new Date();
  const back = (n) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const costs = (obj) => {
    const c = emptyCosts();
    for (const k of Object.keys(obj)) c[k] = { amount: obj[k], label: '' };
    return c;
  };

  const a = emptyShipment();
  Object.assign(a, {
    fileNo: '2026/145',
    acidNo: '20261234567890123',
    acidDate: back(40),
    declNo: '4711/2026',
    client: 'شركة النيل للتجارة',
    importerTrn: '512345678',
    supplier: 'Shenzhen Sunlight Co.',
    originCountry: 'الصين',
    port: 'الإسكندرية',
    customsOffice: 'الإسكندرية',
    releaseType: 'إفراج نهائي',
    arrivalDate: back(5),
    arrivalNoticeDate: back(7),
    freeDays: 7,
    blNo: 'MAEU7741209',
    blType: 'بوليصة بحرية B/L',
    mode: 'حاوية كاملة FCL',
    vessel: 'MAERSK SEALAND',
    containerNo: 'MSKU1234567',
    containerSize: '40 قدم',
    packageType: 'كراتين',
    packages: 420,
    grossWeight: 9800,
    netWeight: 9200,
    incoterm: 'CIF',
    goodsDesc: 'أدوات منزلية بلاستيكية',
    hsCode: '3924.10.00',
    invoiceValue: 24500,
    currency: 'USD',
    exchangeRate: 48.5,
    freight: 1800,
    brokerName: 'مكتب النور للتخليص',
    dutyPayer: 'على المستورد',
  });
  a.costs = costs({ duty: 61250, tableTax: 4800, vat: 42875, devFee: 6125, customsServices: 1200, inspectionFee: 750, groundRent: 3400, portFees: 4300, handling: 2800, transport: 6500, clearanceFee: 9500, bankFees: 1500 });
  a.invoiceLines = [
    { id: 'l1', desc: 'أطقم أدوات مطبخ ستانلس', qty: 300, unit: 65, currency: 'USD', hs: '7323.93.00' },
    { id: 'l2', desc: 'علب تخزين بلاستيك', qty: 120, unit: 50, currency: 'USD', hs: '3924.10.00' },
  ];
  a.stages.docs = back(12);
  a.stages.acid = back(10);
  a.stages.manifest = back(6);
  a.stages.declaration = back(3);
  for (const k of ['invoice', 'packing', 'bl', 'origin', 'acid', 'manifest', 'arrival', 'importerDocs', 'authorization']) {
    a.docs[k] = { done: true, date: back(6), note: '' };
  }
  a.outstanding = [{ id: 'o1', text: 'استلام شهادة المطابقة من GOEIC', done: false }];

  const b = emptyShipment();
  Object.assign(b, {
    fileNo: '2026/146',
    client: 'مصنع الدلتا للأغذية',
    supplier: 'Bunge Asia Pte',
    originCountry: 'ماليزيا',
    port: 'الدخيلة',
    customsOffice: 'الدخيلة',
    releaseType: 'إفراج نهائي',
    arrivalDate: back(1),
    freeDays: 5,
    blNo: 'COSU8820014',
    mode: 'حاوية كاملة FCL',
    containerNo: 'TGHU7654321',
    containerSize: '40 قدم HQ',
    goodsDesc: 'زيت نخيل خام',
    hsCode: '1511.10.00',
    invoiceValue: 88000,
    currency: 'USD',
    exchangeRate: 48.5,
    freight: 3400,
    clearanceFee: 12000,
  });
  b.costs = costs({ duty: 0, clearanceFee: 12000 });
  b.stages.docs = back(8);
  b.stages.acid = back(7);
  for (const k of ['invoice', 'packing', 'bl', 'origin', 'acid', 'health']) b.docs[k] = { done: true, date: back(7), note: '' };

  const c = emptyShipment();
  Object.assign(c, {
    fileNo: '2026/147',
    client: 'الشركة المصرية للأدوية',
    supplier: 'Novartis Pharma AG',
    originCountry: 'سويسرا',
    port: 'مطار القاهرة',
    customsOffice: 'مطار القاهرة',
    releaseType: 'إفراج مؤقت / سماح مؤقت',
    arrivalDate: back(2),
    freeDays: 3,
    blNo: '020-44118822',
    blType: 'بوليصة جوية AWB',
    mode: 'شحنة جوية',
    goodsDesc: 'أمبولات دوائية',
    hsCode: '3004.90.00',
    invoiceValue: 15600,
    currency: 'EUR',
    exchangeRate: 52.8,
    freight: 900,
    clearanceFee: 7000,
  });
  c.costs = costs({ duty: 0, clearanceFee: 7000, fineDeclaration: 2500 });
  c.stages.docs = back(9);
  c.stages.acid = back(8);
  c.stages.manifest = back(4);
  c.stages.declaration = back(2);
  c.onHold = true;
  c.holdReason = 'في انتظار موافقة وزارة الصحة';
  for (const k of ['invoice', 'packing', 'bl', 'acid', 'arrival']) c.docs[k] = { done: true, date: back(4), note: '' };
  c.outstanding = [{ id: 'o2', text: 'موافقة وزارة الصحة على الأصناف', done: false }, { id: 'o3', text: 'سداد فرق التثمين', done: true }];

  for (const s of [a, b, c]) await save(s);
  return 3;
}

export const APP_NAME = APP.name;
