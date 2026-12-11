/* ============================================================
   حسابات الملف: الأيام المتاحة، المرحلة الحالية، التكاليف
   ============================================================ */

import { APP, STAGES, DOCS, COST_KEYS } from './schema.js';
import { num, daysSince, dayDiff, daysPhrase, docsPhrase, todayISO } from './util.js';

/* الأيام المتاحة في الميناء قبل بدء الأرضيات */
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

/* المرحلة الحالية = آخر مرحلة لها تاريخ */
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

/* صلاحية رقم ACID: 6 شهور من الإصدار */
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

export function statusLabel(s) {
  if (s.onHold) return { key: 'hold', label: 'متوقف' };
  const st = stageInfo(s);
  if (st.done) return { key: 'done', label: 'تم التسليم' };
  if (!st.current) return { key: 'new', label: 'جديد' };
  return { key: 'open', label: st.current.short };
}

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

export function costsTotal(s) {
  return COST_KEYS.reduce((sum, k) => sum + num(s[k]), 0);
}

/* القيمة الجمركية التقديرية = الفاتورة + النولون + التأمين */
export function cifValue(s) {
  return num(s.invoiceValue) + num(s.freight) + num(s.insurance);
}

/* ما يحتاج انتباه — مرتب بالأهمية */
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
  return list.sort((a, b) => a.sev - b.sev);
}

export function isActive(s) {
  return !stageInfo(s).done;
}
