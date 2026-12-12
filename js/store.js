/* ============================================================
   الحالة + الحفظ + الترقية + النسخ الاحتياطي
   ============================================================ */

import * as db from './db.js';
import { uid, todayISO, num } from './util.js';
import { emptyShipment, emptyCosts, emptyGuarantee, emptySettlement, DOCS, STAGES, GROUPS, APP, COST_LINES, GUARANTEE_TYPES, GUARANTEE_STATUSES, BENEFICIARIES, SETTLEMENT_STATES, SETTLEMENT_DEFAULT_CHECKS } from './schema.js';
import { invoiceLinesTotal } from './calc.js';

export const state = { files: [], guarantees: [], settlements: [], ready: false, error: '' };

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
      if (typeof v === 'object') costs[k] = { amount: num(v.amount), label: v.label || '', party: v.party || '', partyName: v.partyName || '' };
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

function normalizeFollowup(f) {
  return {
    id: f.id || uid(),
    asked: f.asked || '',
    askedAt: f.askedAt || '',
    chaseDate: f.chaseDate || '',
    answer: f.answer || '',
    answeredAt: f.answeredAt || '',
    state: f.state || 'waiting',
  };
}

function normalizeLine(l) {
  return {
    id: l.id || uid(),
    desc: l.desc || '',
    qty: l.qty === '' || l.qty === undefined ? '' : num(l.qty),
    unit: l.unit === '' || l.unit === undefined ? '' : num(l.unit),
    currency: l.currency || '',
    hs: l.hs || '',
    uom: l.uom || '',
    code: l.code || '',
    cat: l.cat || '',
    origin: l.origin || '',
    material: l.material || '',
    form: l.form || '',
    size: l.size || '',
    pn: l.pn || '',
    spec: l.spec || '',
    weight: l.weight === '' || l.weight === undefined ? '' : num(l.weight),
    packages: l.packages === '' || l.packages === undefined ? '' : num(l.packages),
    packType: l.packType || '',
    type: l.type === 'spare' ? 'spare' : 'material',
    machine: l.machine || '',
    brand: l.brand || '',
    partNo: l.partNo || '',
    supplier: l.supplier || '',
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
  s.followups = Array.isArray(raw && raw.followups) ? raw.followups.map(normalizeFollowup) : [];
  /* ترقية: العميل القديم كان المستورد — نحفظ الاسم في حقل المستورد */
  if (raw && raw.client && !s.importerName) s.importerName = raw.client;
  if (raw && raw.shippingLine && !s.lineName) s.lineName = raw.shippingLine;
  if (raw && raw.shippingAgent && !s.fwdName) s.fwdName = raw.shippingAgent;
  delete s.shippingLine;
  delete s.shippingAgent;
  delete s.client;
  delete s.brokerName;
  s.customCosts = Array.isArray(raw && raw.customCosts)
    ? raw.customCosts.map((c) => ({ id: c.id || uid(), label: c.label || '', amount: num(c.amount), group: c.group || 'office', party: c.party || '', partyName: c.partyName || '' }))
    : [];
  s.outstanding = Array.isArray(raw && raw.outstanding)
    ? raw.outstanding.map((o) => ({ id: o.id || uid(), text: o.text || '', done: !!o.done }))
    : [];
  s.log = Array.isArray(raw && raw.log) ? raw.log : [];

  if (s.invoiceLines.length) s.invoiceValue = invoiceLinesTotal(s);
  s.schemaVersion = APP.schemaVersion;
  return s;
}

function normalizeGuarantee(raw) {
  const base = emptyGuarantee();
  const g = { ...base, ...(raw || {}) };
  g.amount = g.amount === '' || g.amount === undefined ? '' : num(g.amount);
  if (!GUARANTEE_TYPES.includes(g.type) && g.type !== 'أخرى') g.type = GUARANTEE_TYPES[0];
  if (!GUARANTEE_STATUSES.some((s) => s.key === g.status)) g.status = 'submitted';
  if (!BENEFICIARIES.includes(g.beneficiary)) g.beneficiary = 'جهة أخرى';
  return g;
}

function normalizeSettlement(raw) {
  const base = emptySettlement();
  const s = { ...base, ...(raw || {}) };
  s.durationDays = s.durationDays === '' || s.durationDays === undefined ? '' : num(s.durationDays);
  s.refundAmount = s.refundAmount === '' || s.refundAmount === undefined ? '' : num(s.refundAmount);
  if (!SETTLEMENT_STATES.some((x) => x.key === s.state)) s.state = 'permit';
  s.outstanding = Array.isArray(s.outstanding) ? s.outstanding.map((o) => ({ id: o.id || uid(), text: o.text || '', done: !!o.done })) : [];
  s.attachments = Array.isArray(s.attachments) ? s.attachments.filter((a) => a && a.id) : [];
  s.materials = Array.isArray(s.materials) ? s.materials.map((m) => ({
    id: m.id || uid(), name: m.name || '', unit: m.unit || 'كيلو',
    importedQty: m.importedQty === '' || m.importedQty === undefined ? '' : num(m.importedQty),
    ratio: m.ratio === '' || m.ratio === undefined ? '' : num(m.ratio),
  })) : [];
  s.certificates = Array.isArray(s.certificates) ? s.certificates.map((c) => {
    const mats = Array.isArray(c.lines) && c.lines.length
      ? c.lines.map((l) => ({ id: l.id || uid(), materialId: l.materialId || '', qty: l.qty === '' || l.qty === undefined ? '' : num(l.qty), ratio: l.ratio === '' || l.ratio === undefined ? '' : num(l.ratio) }))
      : (c.materialId ? [{ id: uid(), materialId: c.materialId, qty: c.qty === '' || c.qty === undefined ? '' : num(c.qty), ratio: '' }] : []);
    return {
      id: c.id || uid(), no: c.no || '', date: c.date || '', product: c.product || '',
      qty: c.qty === '' || c.qty === undefined ? '' : num(c.qty), unit: c.unit || '',
      declNo: c.declNo || '', declDate: c.declDate || '', port: c.port || '', dest: c.dest || '',
      certType: c.certType || '', productCode: c.productCode || '', tradeName: c.tradeName || '',
      netWeight: c.netWeight === '' || c.netWeight === undefined ? '' : num(c.netWeight),
      grossWeight: c.grossWeight === '' || c.grossWeight === undefined ? '' : num(c.grossWeight),
      packages: c.packages === '' || c.packages === undefined ? '' : num(c.packages),
      finalReleaseDate: c.finalReleaseDate || '', icaNo: c.icaNo || '', icaDate: c.icaDate || '',
      attachments: Array.isArray(c.attachments) ? c.attachments.filter((a) => a && a.id) : [],
      materialId: c.materialId || '',
      lines: mats,
    };
  }) : [];

  return s;
}

export async function init() {
  try {
    if (!db.isSupported()) throw new Error('no-indexeddb');
    const rows = await db.all('files');
    state.files = rows.map(normalize);
    try {
      const gs = await db.all('guarantees');
      state.guarantees = gs.map(normalizeGuarantee);
    } catch (e) {
      state.guarantees = [];
    }
    try {
      const ss = await db.all('settlements');
      state.settlements = ss.map(normalizeSettlement);
    } catch (e) {
      state.settlements = [];
    }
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
  state.guarantees = [];
  state.settlements = [];
  await db.clear('files');
  try { await db.clear('guarantees'); } catch (e) {}
  try { await db.clear('settlements'); } catch (e) {}
  emit();
}

/* ---------- المرفقات (على الجهاز) ---------- */
export async function saveAttachment(file, extra = {}) {
  const id = uid();
  const meta = { id, name: file.name || 'مرفق', type: file.type || '', size: file.size || 0, at: new Date().toISOString(), ...extra };
  await db.put({ id, meta, blob: file }, 'attachments');
  return meta;
}

export async function attachmentUrl(id) {
  const rows = await db.all('attachments');
  const rec = rows.find((a) => a.id === id);
  if (!rec || !rec.blob) return '';
  return URL.createObjectURL(rec.blob);
}

export async function removeAttachment(id) {
  await db.del(id, 'attachments');
}

/* ---------- التسويات ---------- */
export async function saveSettlement(data) {
  const now = new Date().toISOString();
  const item = normalizeSettlement(data);
  if (!item.id) {
    item.id = uid();
    item.createdAt = now;
  }
  item.updatedAt = now;
  const i = state.settlements.findIndex((x) => x.id === item.id);
  if (i >= 0) state.settlements[i] = item;
  else state.settlements.unshift(item);
  await db.put(item, 'settlements');
  emit();
  return item;
}

export async function removeSettlement(id) {
  state.settlements = state.settlements.filter((x) => x.id !== id);
  await db.del(id, 'settlements');
  emit();
}

export function settlementFor(shipmentId) {
  return state.settlements.find((s) => s.shipmentId === shipmentId) || null;
}

export function guaranteeById(id) {
  return state.guarantees.find((g) => g.id === id) || null;
}

/* ---------- الضمانات ---------- */
export async function saveGuarantee(data) {
  const now = new Date().toISOString();
  const item = normalizeGuarantee(data);
  if (!item.id) {
    item.id = uid();
    item.createdAt = now;
  }
  item.updatedAt = now;
  const i = state.guarantees.findIndex((g) => g.id === item.id);
  if (i >= 0) state.guarantees[i] = item;
  else state.guarantees.unshift(item);
  await db.put(item, 'guarantees');
  emit();
  return item;
}

export async function removeGuarantee(id) {
  state.guarantees = state.guarantees.filter((g) => g.id !== id);
  await db.del(id, 'guarantees');
  emit();
}

export function guaranteesFor(shipmentId) {
  return state.guarantees.filter((g) => g.shipmentId === shipmentId);
}

export function sorted() {
  return [...state.files].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

/* ---------- نسخ احتياطي ---------- */
export function exportPayload() {
  return {
    app: 'takhlees',
    version: APP.schemaVersion,
    exportedAt: new Date().toISOString(),
    files: state.files,
    guarantees: state.guarantees,
    settlements: state.settlements,
  };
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
  if (Array.isArray(payload.settlements)) {
    for (const raw of payload.settlements) {
      const s = normalizeSettlement(raw);
      if (!s.id) s.id = uid();
      const i = state.settlements.findIndex((x) => x.id === s.id);
      if (i >= 0) state.settlements[i] = s;
      else state.settlements.unshift(s);
      await db.put(s, 'settlements');
    }
  }
  if (Array.isArray(payload.guarantees)) {
    for (const raw of payload.guarantees) {
      const g = normalizeGuarantee(raw);
      if (!g.id) g.id = uid();
      const i = state.guarantees.findIndex((x) => x.id === g.id);
      if (i >= 0) state.guarantees[i] = g;
      else state.guarantees.unshift(g);
      await db.put(g, 'guarantees');
    }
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
    poNo: 'PO-2026-118',
    acidNo: '20261234567890123',
    acidDate: back(40),
    declNo: '4711/2026',
    importerName: 'شركتنا للصناعات الغذائية',
    supplier: 'European Raw Materials GmbH',
    originCountry: 'سويسرا',
    port: 'الإسكندرية',
    customsOffice: 'الإسكندرية',
    releaseType: 'إفراج نهائي',
    officeName: 'مكتب النور للتخليص',
    officeContact: 'م. أحمد سامي',
    officePhone: '01001234567',
    ownerName: 'محمود',
    arrivalDate: back(5),
    arrivalNoticeDate: back(7),
    freeDays: 7,
    blNo: 'MAEU7741209',
    blType: 'بوليصة بحرية B/L',
    mode: 'حاوية كاملة FCL',
    vessel: 'MAERSK SEALAND',
    lineName: 'Maersk Egypt',
    lineContact: 'أ. طارق منصور',
    linePhone: '0223456789',
    fwdName: 'Nile Freight Forwarding',
    fwdContact: 'أ. داليا حسن',
    fwdPhone: '01009876543',
    containerNo: 'MSKU1234567',
    containerSize: '40 قدم',
    packageType: 'براميل',
    packages: 24,
    grossWeight: 9800,
    netWeight: 9200,
    incoterm: 'CIF',
    goodsDesc: 'مواد خام صناعية',
    hsCode: '3302.90.00',
    currency: 'USD',
    exchangeRate: 48.5,
    freight: 1800,
    dutyPayer: 'على المكتب ثم التحصيل',
  });
  a.costs = costs({ duty: 61250, tableTax: 4800, vat: 42875, devFee: 6125, customsServices: 1200, inspectionFee: 750, groundRent: 3400, portFees: 4300, handling: 2800, transport: 6500, clearanceFee: 9500, bankFees: 1500 });
  a.invoiceLines = [
    { id: 'l1', desc: 'حبيبات PVC', material: 'PVC', form: 'حبيبات', spec: 'درجة أنابيب K67', qty: 20000, uom: 'كيلو', unit: 0.95, currency: 'USD', hs: '3904.10.00', origin: 'الصين', weight: 20000, packages: 800, packType: 'شكارة 25 كجم' },
    { id: 'l2', desc: 'مواسير PPR', material: 'PPR', form: 'مواسير', size: '25', pn: 'PN20', qty: 1200, uom: 'متر', unit: 1.4, currency: 'USD', hs: '3917.22.00', origin: 'تركيا', supplier: 'Petkim Pipes AŞ', weight: 2100, packages: 40, packType: 'لفّة' },
    { id: 'l3', desc: 'وصلات CPVC', material: 'CPVC', form: 'وصلات', size: '32', pn: 'PN16', qty: 3000, uom: 'قطعة', unit: 0.55, currency: 'USD', hs: '3917.40.00', origin: 'الهند', weight: 450, packages: 30, packType: 'كرتونة' },
    { id: 'l6', type: 'spare', desc: 'سكرو طارد 65 مم', machine: 'سحب مواسير', brand: 'Battenfeld 65-30', partNo: 'BAT-SCR-65', qty: 2, uom: 'قطعة', unit: 3800, currency: 'USD', hs: '8477.90.00', origin: 'النمسا', weight: 120, packages: 2 },
  ];
  a.costs.freightCharges = { amount: 1800, label: '', party: 'line', partyName: 'Maersk Egypt' };
  a.costs.thc = { amount: 2200, label: '', party: 'line', partyName: 'Maersk Egypt' };
  a.costs.detention = { amount: 900, label: '', party: 'fwd', partyName: 'Nile Freight Forwarding' };
  a.stages.docs = back(12);
  a.stages.acid = back(10);
  a.stages.manifest = back(6);
  a.stages.declaration = back(3);
  for (const k of ['invoice', 'packing', 'bl', 'origin', 'acid', 'manifest', 'arrival', 'importerDocs', 'authorization']) {
    a.docs[k] = { done: true, date: back(6), note: '' };
  }
  a.followups = [
    { id: 'f1', asked: 'محتاج موقف البيان وموعد المعاينة', askedAt: back(4), chaseDate: back(1), answer: '', answeredAt: '', state: 'waiting' },
    { id: 'f2', asked: 'هل شهادة المطابقة وصلت؟', askedAt: back(6), chaseDate: back(5), answer: 'تحت الإصدار، يومين', answeredAt: back(5), state: 'answered' },
  ];
  a.outstanding = [{ id: 'o1', text: 'استلام شهادة المطابقة من GOEIC', done: false }];

  const b = emptyShipment();
  Object.assign(b, {
    fileNo: '2026/146',
    poNo: 'PO-2026-121',
    importerName: 'شركتنا للصناعات الغذائية',
    supplier: 'Asia Polymers Pte',
    originCountry: 'ماليزيا',
    port: 'الدخيلة',
    customsOffice: 'الدخيلة',
    releaseType: 'إفراج نهائي',
    officeName: 'مكتب الدلتا الجمركي',
    officeContact: 'أ. هشام فتحي',
    officePhone: '01112223334',
    ownerName: 'سارة',
    arrivalDate: back(1),
    freeDays: 5,
    blNo: 'COSU8820014',
    mode: 'حاوية كاملة FCL',
    containerNo: 'TGHU7654321',
    containerSize: '40 قدم HQ',
    goodsDesc: 'مادة خام صناعية',
    hsCode: '1511.10.00',
    lineName: 'CMA CGM Egypt',
    lineContact: 'أ. عمرو زكي',
    linePhone: '0227778899',
    fwdName: 'Delta Cargo Services',
    fwdContact: 'أ. سامح رشاد',
    fwdPhone: '01223334445',
    currency: 'USD',
    exchangeRate: 48.5,
    freight: 3400,
    dutyPayer: 'على الشركة',
  });
  b.costs = costs({ clearanceFee: 12000 });
  b.costs.freightCharges = { amount: 3400, label: '', party: 'line', partyName: 'CMA CGM Egypt' };
  b.invoiceLines = [{ id: 'l4', desc: 'حبيبات PE', material: 'PE', form: 'حبيبات', spec: 'HDPE درجة حقن', qty: 24000, uom: 'كيلو', unit: 1.05, currency: 'USD', hs: '3901.20.00', origin: 'السعودية', weight: 24000, packages: 960, packType: 'شكارة 25 كجم' }];
  b.stages.docs = back(8);
  b.stages.acid = back(7);
  for (const k of ['invoice', 'packing', 'bl', 'origin', 'acid', 'health']) b.docs[k] = { done: true, date: back(7), note: '' };
  b.followups = [{ id: 'f3', asked: 'إيه موقف ACID؟', askedAt: back(7), chaseDate: back(6), answer: 'تم الإصدار', answeredAt: back(6), state: 'closed' }];

  const c = emptyShipment();
  Object.assign(c, {
    fileNo: '2026/147',
    poNo: 'PO-2026-124',
    importerName: 'شركتنا للصناعات الغذائية',
    supplier: 'Italia Packaging SpA',
    originCountry: 'سويسرا',
    port: 'مطار القاهرة',
    customsOffice: 'مطار القاهرة',
    releaseType: 'إفراج مؤقت / سماح مؤقت',
    officeName: 'مكتب النور للتخليص',
    officeContact: 'م. أحمد سامي',
    officePhone: '01001234567',
    ownerName: 'محمود',
    arrivalDate: back(2),
    freeDays: 3,
    blNo: '020-44118822',
    blType: 'بوليصة جوية AWB',
    mode: 'شحنة جوية',
    goodsDesc: 'مواد تعبئة',
    hsCode: '3923.30.00',
    currency: 'EUR',
    exchangeRate: 52.8,
    freight: 900,
  });
  c.costs = costs({ clearanceFee: 7000, fineDeclaration: 2500 });
  c.invoiceLines = [{ id: 'l5', desc: 'Micro duct', material: 'Micro duct', form: 'لفّة', size: '12', qty: 5000, uom: 'متر', unit: 0.32, currency: 'EUR', hs: '3917.39.00', origin: 'إيطاليا', weight: 320, packages: 25, packType: 'لفّة' }];
  c.stages.docs = back(9);
  c.stages.acid = back(8);
  c.stages.manifest = back(4);
  c.stages.declaration = back(2);
  c.onHold = true;
  c.holdReason = 'في انتظار موافقة الجهة الرقابية';
  for (const k of ['invoice', 'packing', 'bl', 'acid', 'arrival']) c.docs[k] = { done: true, date: back(4), note: '' };
  c.followups = [
    { id: 'f4', asked: 'موافقة الجهة الرقابية وصلت ولا لسه؟', askedAt: back(3), chaseDate: back(2), answer: '', answeredAt: '', state: 'waiting' },
  ];
  c.outstanding = [{ id: 'o2', text: 'موافقة الجهة الرقابية على الأصناف', done: false }, { id: 'o3', text: 'سداد فرق التثمين', done: true }];

  for (const s of [a, b, c]) await save(s);

  const soon = (() => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 12);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();
  const saved = state.files.filter((x) => x.fileNo === '2026/145' || x.fileNo === '2026/146');
  const fa = saved.find((x) => x.fileNo === '2026/145');
  const fb = saved.find((x) => x.fileNo === '2026/146');
  await saveGuarantee({ type: 'ضمان جمركي', amount: 150000, currency: 'EGP', beneficiary: 'مصلحة الجمارك', bank: 'البنك الأهلي المصري', refNo: 'LG-2026-4471', issueDate: back(60), expiryDate: soon, status: 'used', shipmentId: fa ? fa.id : '', notes: 'ضمان معاينة الشحنة' });
  await saveGuarantee({ type: 'تأمين نقدي', amount: 25000, currency: 'EGP', beneficiary: 'الميناء', bank: '', refNo: 'DEP-9912', issueDate: back(20), expiryDate: back(2), status: 'returned', shipmentId: fa ? fa.id : '', notes: 'اترد بعد الإفراج' });
  await saveGuarantee({ type: 'خطاب ضمان ابتدائي', amount: 18000, currency: 'USD', beneficiary: 'الهيئة', bank: 'بنك مصر', refNo: 'LG-2026-5510', issueDate: back(90), expiryDate: soon, status: 'submitted', shipmentId: fb ? fb.id : '', notes: 'يغطي أكثر من شحنة' });
  const temp = state.files.find((x) => x.fileNo === '2026/147');
  const g1 = state.guarantees.find((g) => g.refNo === 'LG-2026-4471');
  if (temp) {
    const matId = 'mat-pvc';
    await saveSettlement({
      shipmentId: temp.id,
      permitNo: 'TP-2026-88',
      permitDate: back(30),
      durationDays: 60,
      guaranteeId: g1 ? g1.id : '',
      state: 'ready',
      ratioDirection: 'multiply',
      materials: [{ id: matId, name: 'PVC', unit: 'كيلو', importedQty: 10000, ratio: 85 }],
      certificates: [
        { id: 'cert-1', no: 'EXP-2026-11', date: back(20), product: 'مواسير 25 مم', qty: 4000, unit: 'كيلو', materialId: matId },
        { id: 'cert-2', no: 'EXP-2026-12', date: back(8), product: 'وصلات 32 مم', qty: 3500, unit: 'كيلو', materialId: matId },
      ],
      outstanding: SETTLEMENT_DEFAULT_CHECKS.map((t, i) => ({ id: 'c' + i, text: t, done: i === 0 })),
      notes: 'محتاج مخالصة الجمارك قبل التسوية',
    });
  }
  const other = state.files.find((x) => x.fileNo === '2026/146');
  if (other) {
    await saveSettlement({
      shipmentId: other.id,
      permitNo: 'TP-2026-74',
      permitDate: back(140),
      durationDays: 120,
      state: 'settled',
      outstanding: SETTLEMENT_DEFAULT_CHECKS.map((t, i) => ({ id: 'd' + i, text: t, done: true })),
      refundAmount: 25000,
      refundDate: back(10),
      notes: 'اتسوت واترد التأمين النقدي',
    });
  }
  return 3;
}

export const APP_NAME = APP.name;
