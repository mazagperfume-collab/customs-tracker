/* ============================================================
   حسابات الملف: الأيام، المرحلة، الفاتورة، التكاليف
   ============================================================ */

import { APP, STAGES, DOCS, COST_GROUPS, COST_LINES, costLine } from './schema.js';
import { num, daysSince, dayDiff, daysPhrase, docsPhrase, todayISO } from './util.js';

/* ---------- الأيام في الميناء ---------- */
export function freeDaysInfo(s) {
  const free = s.freeDays === '' || s.freeDays === undefined ? 0 : num(s.freeDays);
  const since = s.arrivalDate ? daysSince(s.arrivalDate) : null;
  if (since === null || !free) {
    return { known: false, daysLeft: null, used: since, free, late: 0, warn: false, critical: false };
  }
  const daysLeft = free - since;
  return {
    known: true,
    daysLeft,
    used: since,
    free,
    late: daysLeft < 0 ? Math.abs(daysLeft) : 0,
    warn: daysLeft <= APP.warnDays,
    critical: daysLeft <= APP.warnDays,
  };
}

/* ---------- صلاحية ACID ---------- */
export function acidInfo(s) {
  if (!s.acidDate) return { known: false };
  const d = parseDateAddMonths(s.acidDate, APP.acidMonths);
  const left = dayDiff(todayISO(), d);
  return { known: true, expiry: d, daysLeft: left, warn: left !== null && left <= APP.acidWarnDays };
}

function parseDateAddMonths(iso, months) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  if (!m) return '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1 + months, Number(m[3]));
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/* ---------- المراحل ---------- */
export function stageInfo(s) {
  let idx = -1;
  STAGES.forEach((st, i) => {
    if (s.stages && s.stages[st.key]) idx = i;
  });
  const current = idx >= 0 ? STAGES[idx] : null;
  const next = idx + 1 < STAGES.length ? STAGES[idx + 1] : null;
  const done = idx === STAGES.length - 1;
  const sinceCurrent = current ? daysSince(s.stages[current.key]) : null;
  const stuck = !!current && !done && sinceCurrent !== null && sinceCurrent >= APP.stuckDays && !s.onHold;
  return { idx, current, next, done, sinceCurrent, stuck, progress: Math.round(((idx + 1) / STAGES.length) * 100) };
}

export function statusLabel(s) {
  if (s.onHold) return { key: 'hold', label: 'متوقف' };
  const st = stageInfo(s);
  if (st.done) return { key: 'done', label: 'تم التسليم' };
  if (!st.current) return { key: 'new', label: 'جديد' };
  return { key: 'open', label: st.current.short };
}

export function releaseLabel(s) {
  if (!s.releaseType) return '';
  if (s.releaseType === 'أخرى') return s.releaseTypeOther || 'أخرى';
  return s.releaseType;
}

/* ---------- المستندات ---------- */
export function missingDocs(s) {
  const out = [];
  for (const d of DOCS) {
    const row = (s.docs && s.docs[d.key]) || {};
    if (!row.done) out.push(d);
  }
  return out;
}

export function docsDone(s) {
  return DOCS.length - missingDocs(s).length;
}

/* ---------- الفاتورة ---------- */
export function lineTotal(l) {
  return num(l.qty) * num(l.unit);
}

export function invoiceLinesTotal(s) {
  const lines = Array.isArray(s.invoiceLines) ? s.invoiceLines : [];
  return lines.reduce((sum, l) => sum + lineTotal(l), 0);
}

export function hasInvoiceLines(s) {
  return Array.isArray(s.invoiceLines) && s.invoiceLines.length > 0;
}

/* المورد وبلد المنشأ لكل سطر — السطر يغلب بيانات الشحنة */
export function lineSupplier(s, l) {
  return (l && l.supplier) || s.supplier || '';
}

export function lineOrigin(s, l) {
  return (l && l.origin) || s.originCountry || '';
}

export function distinctOrigins(s) {
  const set = new Set();
  for (const l of Array.isArray(s.invoiceLines) ? s.invoiceLines : []) {
    const o = lineOrigin(s, l);
    if (o) set.add(o);
  }
  if (!set.size && s.originCountry) set.add(s.originCountry);
  return [...set];
}

export function distinctSuppliers(s) {
  const set = new Set();
  for (const l of Array.isArray(s.invoiceLines) ? s.invoiceLines : []) {
    const v = lineSupplier(s, l);
    if (v) set.add(v);
  }
  if (!set.size && s.supplier) set.add(s.supplier);
  return [...set];
}

export function invoiceWeight(s) {
  const lines = Array.isArray(s.invoiceLines) ? s.invoiceLines : [];
  return lines.reduce((sum, l) => sum + num(l.weight), 0);
}

export function invoicePackages(s) {
  const lines = Array.isArray(s.invoiceLines) ? s.invoiceLines : [];
  return lines.reduce((sum, l) => sum + num(l.packages), 0);
}

export function invoiceTotal(s) {
  return hasInvoiceLines(s) ? invoiceLinesTotal(s) : num(s.invoiceValue);
}

/* ---------- التكاليف ---------- */
function amountOf(entry) {
  if (entry === null || entry === undefined) return 0;
  if (typeof entry === 'number') return entry;
  return num(entry.amount);
}

export function costAmount(s, key) {
  return s.costs ? amountOf(s.costs[key]) : 0;
}

export function costLabel(s, key) {
  const saved = s.costs && s.costs[key] && typeof s.costs[key] === 'object' ? s.costs[key].label : '';
  if (saved) return saved;
  const line = costLine(key);
  return line ? line.label : key;
}

/* كل بنود التكاليف بما فيها البنود الحرة */
function entryOf(s, key) {
  const e = s.costs ? s.costs[key] : null;
  if (!e || typeof e !== 'object') return { amount: 0, label: '', party: '', partyName: '' };
  return { amount: num(e.amount), label: e.label || '', party: e.party || '', partyName: e.partyName || '' };
}

export function costRows(s) {
  const rows = [];
  for (const g of COST_GROUPS) {
    for (const l of g.lines) {
      const e = entryOf(s, l.key);
      rows.push({ key: l.key, label: e.label || l.label, amount: e.amount, group: g.key, custom: false, party: e.party, partyName: e.partyName });
    }
  }
  for (const c of Array.isArray(s.customCosts) ? s.customCosts : []) {
    rows.push({ key: c.id, label: c.label || 'بند إضافي', amount: num(c.amount), group: c.group || 'office', custom: true, party: c.party || '', partyName: c.partyName || '' });
  }
  return rows;
}

/* اسم الطرف المسؤول عن بند تكلفة (الخط أو الوكيل) */
export function carrierPartyName(s, row) {
  if (!row || row.group !== 'carrier') return '';
  const kind = row.party === 'fwd' ? 'fwd' : 'line';
  return row.partyName || (kind === 'fwd' ? s.fwdName : s.lineName) || '';
}

/* إجمالي رسوم الخط والوكيل، مقسّمة بالطرف */
export function carrierByParty(s) {
  const out = {};
  for (const r of costRows(s)) {
    if (r.group !== 'carrier' || !r.amount) continue;
    const name = carrierPartyName(s, r) || 'غير محدد';
    out[name] = (out[name] || 0) + r.amount;
  }
  return out;
}

export function carrierTotal(s) {
  return groupTotals(s).carrier || 0;
}

export function groupTotals(s) {
  const totals = {};
  for (const g of COST_GROUPS) totals[g.key] = 0;
  for (const r of costRows(s)) {
    if (totals[r.group] === undefined) totals[r.group] = 0;
    totals[r.group] += r.amount;
  }
  return totals;
}

export function costsTotal(s) {
  return Object.values(groupTotals(s)).reduce((a, b) => a + b, 0);
}

export function finesTotal(s) {
  return groupTotals(s).fines || 0;
}

export function feesTotal(s) {
  return costsTotal(s) - finesTotal(s);
}

/* القيمة التقديرية CIF = الفاتورة + النولون + التأمين */
export function cifValue(s) {
  return invoiceTotal(s) + num(s.freight) + costAmount(s, 'insurance');
}

/* ---------- متابعة مكتب التخليص ---------- */
export function openFollowups(s) {
  return (Array.isArray(s.followups) ? s.followups : []).filter((f) => f.state === 'waiting');
}

export function overdueFollowups(s) {
  const t = todayISO();
  return openFollowups(s).filter((f) => f.chaseDate && f.chaseDate <= t);
}

export function lastFollowup(s) {
  const list = Array.isArray(s.followups) ? s.followups : [];
  if (!list.length) return null;
  return [...list].sort((a, b) => String(b.askedAt || '').localeCompare(String(a.askedAt || '')))[0];
}

/* ---------- ما يحتاج انتباه ---------- */
export function outstandingOpen(s) {
  return (Array.isArray(s.outstanding) ? s.outstanding : []).filter((o) => !o.done);
}

export function issues(s) {
  const list = [];
  const fd = freeDaysInfo(s);
  const st = stageInfo(s);
  if (s.onHold) list.push({ kind: 'hold', sev: 0, label: 'متوقف', detail: s.holdReason || 'الملف متوقف' });
  if (fd.known && fd.daysLeft < 0) {
    list.push({ kind: 'late', sev: 0, label: `تأخير ${daysPhrase(fd.late)}`, detail: `غرامة الأرضيات شغالة في ${s.port || 'الميناء'}` });
  } else if (fd.known && fd.daysLeft <= APP.warnDays) {
    list.push({ kind: 'days', sev: 1, label: fd.daysLeft === 0 ? 'آخر يوم مجاني' : `متبقي ${daysPhrase(fd.daysLeft)}`, detail: `الأيام المجانية تخلص في ${s.port || 'الميناء'}` });
  }
  const miss = missingDocs(s);
  if (miss.length && !st.done) {
    list.push({ kind: 'docs', sev: 2, label: `${miss.length} ${docsPhrase(miss.length)}`, detail: miss.slice(0, 3).map((d) => d.label).join(' · ') });
  }
  const ai = acidInfo(s);
  if (ai.known && ai.warn && !st.done) {
    list.push({ kind: 'acid', sev: 2, label: 'ACID قرب ينتهي', detail: `صلاحية ACID تنتهي بعد ${daysPhrase(Math.max(0, ai.daysLeft))}` });
  }
  if (st.stuck) {
    list.push({ kind: 'stuck', sev: 2, label: `متوقف عند مرحلة ${st.current.short}`, detail: `${daysPhrase(st.sinceCurrent)} بدون حركة` });
  }
  const overdue = overdueFollowups(s);
  if (overdue.length) {
    const f0 = overdue[0];
    const late = dayDiff(f0.chaseDate, todayISO());
    list.push({
      kind: 'followup',
      sev: 1,
      label: `مكتب التخليص متأخر ${late > 0 ? daysPhrase(late) : ''}`.trim(),
      detail: f0.asked || 'سؤال بانتظار رد',
    });
  } else if (openFollowups(s).length) {
    const f0 = openFollowups(s)[0];
    list.push({
      kind: 'followup',
      sev: 2,
      label: 'بانتظار رد مكتب التخليص',
      detail: f0.asked || 'سؤال مفتوح',
    });
  }
  const open = outstandingOpen(s);
  if (open.length) {
    list.push({ kind: 'outstanding', sev: 2, label: `${open.length} ${open.length === 1 ? 'بند معلق' : 'بنود معلقة'}`, detail: open.slice(0, 3).map((o) => o.text).join(' · ') });
  }
  return list.sort((a, b) => a.sev - b.sev);
}

export function isActive(s) {
  return !stageInfo(s).done;
}

/* ============================================================
   حساب تسوية السماح المؤقت (مؤكد من صاحب العمل)
   المستهلك = الكمية المصدرة × (نسبة الاستخدام ÷ 100)
   المتبقي  = المستورد − المستهلك
   مثال: مستورد 10 طن، مصدر 10 طن، نسبة 90% => مستهلك 9 طن، متبقي 1 طن
   ============================================================ */
export function consumedFor(certQty, ratioPercent) {
  const q = num(certQty);
  const r = num(ratioPercent);
  if (!q || !r) return 0;
  return (q * r) / 100;
}

export function materialSettlement(s, material) {
  const imported = num(material.importedQty);
  let exported = 0;
  let consumed = 0;
  let used = 0;
  for (const c of Array.isArray(s.certificates) ? s.certificates : []) {
    const lines = Array.isArray(c.lines) && c.lines.length ? c.lines : (c.materialId ? [{ materialId: c.materialId, qty: c.qty, ratio: '' }] : []);
    let hit = false;
    for (const l of lines) {
      if (l.materialId !== material.id) continue;
      const ratio = l.ratio === '' || l.ratio === undefined ? material.ratio : l.ratio;
      exported += num(l.qty);
      consumed += consumedFor(l.qty, ratio);
      hit = true;
    }
    if (hit) used += 1;
  }
  const remaining = imported - consumed;
  const percent = imported ? (consumed / imported) * 100 : 0;
  return {
    imported, exported, consumed, used, remaining, percent,
    settled: imported > 0 && remaining <= 0,
    short: remaining > 0,
  };
}

export function settlementCalc(s) {
  const materials = (Array.isArray(s.materials) ? s.materials : []).map((m) => ({ material: m, ...materialSettlement(s, m) }));
  const ready = materials.length > 0 && materials.every((m) => m.settled);
  return { materials, ready };
}
