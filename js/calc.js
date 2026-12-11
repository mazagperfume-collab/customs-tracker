/* ============================================================
   حسابات الملف: الأيام المتاحة، المرحلة الحالية، التكاليف
   ============================================================ */

import { APP, STAGES, DOCS, COST_KEYS } from './schema.js';
import { num, daysSince, dayDiff } from './util.js';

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
    list.push({ kind: 'late', sev: 0, label: `تأخير ${fd.late} يوم`, detail: `غرامة الأرضيات شغالة في ${s.port || 'الميناء'}` });
  } else if (fd.known && fd.daysLeft <= APP.warnDays) {
    list.push({ kind: 'days', sev: 1, label: fd.daysLeft === 0 ? 'آخر يوم مجاني' : `متبقي ${fd.daysLeft} يوم`, detail: `الأيام المجانية تخلص ${s.port || 'الميناء'}` });
  }
  const miss = missingDocs(s);
  if (miss.length && !st.done) {
    list.push({ kind: 'docs', sev: 2, label: `${miss.length} مستند ناقص`, detail: miss.slice(0, 3).map((d) => d.label).join(' · ') });
  }
  if (st.stuck) {
    list.push({ kind: 'stuck', sev: 2, label: `متوقف عند ${st.current.short}`, detail: `${st.sinceCurrent} يوم بدون حركة` });
  }
  return list.sort((a, b) => a.sev - b.sev);
}

export function isActive(s) {
  return !stageInfo(s).done;
}
