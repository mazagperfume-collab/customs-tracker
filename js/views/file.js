/* ============================================================
   تفاصيل الملف: الأيام، المراحل، المستندات، الفاتورة، التكاليف
   ============================================================ */

import * as store from '../store.js';
import { APP, STAGES, DOCS, GROUPS, COST_GROUPS, fieldByKey, CURRENCIES } from '../schema.js';
import {
  freeDaysInfo, stageInfo, missingDocs, docsDone, groupTotals, costsTotal, finesTotal, feesTotal,
  cifValue, statusLabel, acidInfo, invoiceTotal, lineTotal, hasInvoiceLines, releaseLabel, costRows,
} from '../calc.js';
import { esc, money, plain, fmtDate, todayISO, openSheet, toast, confirmSheet, dayUnitLeft, dayUnitLate, daysPhrase, num, uid } from '../util.js';

function daysCard(f) {
  const fd = freeDaysInfo(f);
  if (!fd.known) {
    return `<div class="days-card">
      <div class="days-top"><span>الأيام في الميناء</span><span>غير محدد</span></div>
      <div class="days-value"><span class="days-num">—</span></div>
      <div class="days-sub">حدّد تاريخ الوصول والأيام المجانية لحساب المتبقي</div>
    </div>`;
  }
  const cls = fd.daysLeft < 0 || fd.daysLeft <= APP.warnDays ? (fd.daysLeft < 0 ? 'crit' : 'warn') : 'ok';
  const pct = Math.max(0, Math.min(100, (fd.used / fd.free) * 100));
  const big = fd.daysLeft < 0 ? fd.late : fd.daysLeft;
  const unit = fd.daysLeft < 0 ? dayUnitLate(fd.late) : fd.daysLeft === 0 ? 'آخر يوم مجاني' : dayUnitLeft(fd.daysLeft);
  return `<div class="days-card ${cls}">
    <div class="days-top"><span>الأيام المجانية في ${esc(f.port || 'الميناء')}</span><span>${daysPhrase(fd.free)}</span></div>
    <div class="days-value"><span class="days-num">${big}</span><span class="days-unit">${unit}</span></div>
    <div class="days-sub">${fd.daysLeft < 0
      ? `الأرضيات شغالة من ${daysPhrase(Math.abs(fd.daysLeft))} — لازم إفراج فورًا`
      : fd.daysLeft <= APP.warnDays
        ? `تحذير: باقي ${daysPhrase(fd.daysLeft)} وتبدأ الأرضيات`
        : `بدأت ${daysPhrase(fd.used)} من أصل ${daysPhrase(fd.free)}`}</div>
    <div class="days-bar"><i style="width:${pct}%"></i></div>
  </div>`;
}

function stageList(f) {
  const st = stageInfo(f);
  return `<div class="list-card stage-list">${STAGES.map((s, i) => {
    const date = f.stages[s.key] || '';
    const done = !!date;
    const isCurrent = st.idx === i;
    const late = isCurrent && st.stuck;
    return `<button class="stage ${done ? 'done' : ''} ${isCurrent ? 'current' : ''} ${late ? 'overdue' : ''}" type="button" data-stage="${s.key}">
      <span class="stage-dot">${done ? '<svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>' : i + 1}</span>
      <span class="stage-main">
        <span class="stage-label">${esc(s.label)}</span>
        <span class="stage-date">${done ? esc(fmtDate(date)) : (isCurrent ? 'المرحلة الحالية' : 'لسه')}${late ? ` · متوقف ${daysPhrase(st.sinceCurrent)}` : ''}</span>
      </span>
    </button>`;
  }).join('')}</div>`;
}

function docList(f) {
  return `<div class="list-card">${DOCS.map((d) => {
    const row = f.docs[d.key] || {};
    return `<button class="doc-row ${row.done ? 'done' : ''}" type="button" data-doc="${d.key}">
      <span class="check"><svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg></span>
      <span class="doc-main">
        <span class="doc-label">${esc(d.label)}</span>
        <span class="doc-hint">${esc(d.hint || '')}</span>
      </span>
      <span class="doc-date ${row.date ? 'set' : ''}">${row.date ? esc(fmtDate(row.date, false)) : '—'}</span>
    </button>`;
  }).join('')}</div>`;
}

function outstandingList(f) {
  const items = Array.isArray(f.outstanding) ? f.outstanding : [];
  if (!items.length) return '';
  return `<section class="section">
    <div class="section-head"><h2 class="section-title">معلقات الملف</h2><span class="tiny muted">${items.filter((o) => !o.done).length} مفتوح</span></div>
    <div class="list-card">${items.map((o) => `
      <button class="doc-row ${o.done ? 'done' : ''}" type="button" data-out="${esc(o.id)}">
        <span class="check"><svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg></span>
        <span class="doc-main"><span class="doc-label">${esc(o.text)}</span></span>
      </button>`).join('')}</div>
  </section>`;
}

function invoiceSection(f) {
  if (!hasInvoiceLines(f)) {
    return `<section class="section">
      <div class="section-head"><h2 class="section-title">أصناف الفاتورة</h2><a class="section-link" href="#/edit/${esc(f.id)}">إضافة</a></div>
      <div class="card card-pad small muted">مفيش أصناف مسجلة. قيمة الفاتورة المدخلة: ${esc(money(f.invoiceValue || 0, f.currency || ''))}</div>
    </section>`;
  }
  const cur = f.currency || '';
  const total = invoiceTotal(f);
  const rate = num(f.exchangeRate);
  return `<section class="section">
    <div class="section-head"><h2 class="section-title">أصناف الفاتورة</h2><span class="tiny muted">${f.invoiceLines.length} صنف</span></div>
    <div class="list-card">
      ${f.invoiceLines.map((l) => `
        <div class="inv-line">
          <div class="inv-line-main">
            <div class="inv-line-desc">${esc(l.desc || 'صنف')}</div>
            <div class="tiny muted">${esc(plain(l.qty))} × ${esc(plain(l.unit))}${l.currency ? ' ' + esc(l.currency) : ''}${l.hs ? ' · HS ' + esc(l.hs) : ''}</div>
          </div>
          <div class="inv-line-total num">${esc(plain(lineTotal(l)))}</div>
        </div>`).join('')}
      <div class="total-row"><span>إجمالي الفاتورة</span><span class="num">${esc(money(total, cur))}</span></div>
      ${rate ? `<div class="total-row sub"><span>بالجنيه (سعر الصرف ${esc(plain(rate))})</span><span class="num">${esc(money(total * rate, APP.currency))}</span></div>` : ''}
    </div>
  </section>`;
}

function costsSection(f) {
  const rows = costRows(f);
  const totals = groupTotals(f);
  const blocks = COST_GROUPS.map((g) => {
    const lines = rows.filter((r) => r.group === g.key && r.amount);
    const isFines = !!g.fines;
    return `<div class="cost-block-view ${isFines ? 'fines' : ''}">
      <div class="cost-block-head"><span>${esc(g.label)}</span><span class="num">${esc(plain(totals[g.key] || 0))}</span></div>
      ${lines.length
        ? lines.map((r) => `<div class="cost-row"><span class="k">${esc(r.label)}</span><span class="v">${esc(plain(r.amount))}</span></div>`).join('')
        : `<div class="cost-row empty"><span class="k">لا يوجد بنود مسجلة</span><span class="v">0</span></div>`}
    </div>`;
  }).join('');

  return `<section class="section">
    <div class="section-head"><h2 class="section-title">التكاليف</h2><a class="section-link" href="#/edit/${esc(f.id)}">تعديل</a></div>
    <div class="list-card">
      ${blocks}
      <div class="total-row sub"><span>الرسوم والمصروفات</span><span class="num">${esc(money(feesTotal(f), APP.currency))}</span></div>
      <div class="total-row sub fines-row"><span>الغرامات والجزاءات</span><span class="num">${esc(money(finesTotal(f), APP.currency))}</span></div>
      <div class="cost-total"><span>الإجمالي</span><span class="v">${esc(money(costsTotal(f), APP.currency))}</span></div>
    </div>
    <div class="footnote">${f.costsPaid ? 'التكاليف محصلة من العميل.' : 'التكاليف لسه غير محصلة.'}${num(f.exchangeRate) ? ` — سعر الصرف المستخدم ${esc(plain(f.exchangeRate))}.` : ''}</div>
  </section>`;
}

function fmtVal(field, v) {
  if (v === '' || v === null || v === undefined) return '';
  if (field.type === 'date') return fmtDate(v);
  if (field.type === 'number') return `${plain(v)}${field.unit ? ' ' + field.unit : ''}`;
  return String(v);
}

function dataSections(f) {
  const out = [];
  for (const g of GROUPS) {
    if (g.custom || g.key === 'notes') continue;
    const rows = [];
    for (const fld of g.fields || []) {
      const v = f[fld.key];
      if (v === '' || v === null || v === undefined) continue;
      const isMoney = fld.type === 'number' && ['invoiceValue', 'freight'].includes(fld.key);
      const text = isMoney ? money(v, f.currency || '') : fmtVal(fld, v);
      rows.push(`<div class="kv-row"><div class="kv-k">${esc(fld.label)}</div><div class="kv-v ${isMoney || fld.type === 'number' ? 'mono' : ''}">${esc(text)}</div></div>`);
    }
    if (g.key === 'file') {
      const ai = acidInfo(f);
      if (ai.known) {
        rows.push(`<div class="kv-row"><div class="kv-k">صلاحية ACID</div><div class="kv-v ${ai.warn ? '' : 'mono'}" style="${ai.warn ? 'color:#b3261e' : ''}">${esc(fmtDate(ai.expiry))}${ai.warn ? ` · باقي ${esc(daysPhrase(Math.max(0, ai.daysLeft)))}` : ''}</div></div>`);
      }
    }
    if (g.key === 'goods' && (invoiceTotal(f) || num(f.freight))) {
      rows.push(`<div class="kv-row"><div class="kv-k">القيمة التقديرية CIF</div><div class="kv-v mono">${esc(money(cifValue(f), f.currency || ''))}</div></div>`);
    }
    if (rows.length) {
      out.push(`<section class="section">
        <div class="section-head"><h2 class="section-title">${esc(g.label)}</h2></div>
        <div class="list-card kv">${rows.join('')}</div>
      </section>`);
    }
  }
  return out.join('');
}

export default function fileView({ param }) {
  const f = store.byId(param);
  if (!f) {
    return {
      title: 'ملف غير موجود',
      html: `<div class="wrap"><div class="empty"><div class="empty-title">الملف مش موجود</div>
        <a class="btn primary" href="#/files">رجوع للملفات</a></div></div>`,
    };
  }
  const st = stageInfo(f);
  const label = statusLabel(f);
  const miss = missingDocs(f);
  const done = docsDone(f);
  const rel = releaseLabel(f);

  const html = `
  <div class="wrap">
    <div class="card card-pad" style="margin-bottom:10px">
      <div style="display:flex;align-items:center;gap:8px">
        <div style="flex:1;min-width:0">
          <div class="file-no" style="font-size:18px">${esc(f.fileNo || 'بدون رقم')}</div>
          <div class="small muted">${esc(f.client || 'بدون عميل')}${f.supplier ? ' · ' + esc(f.supplier) : ''}</div>
        </div>
        <span class="badge ${label.key === 'done' ? 'ok' : label.key === 'hold' ? 'danger' : 'brand'}">${esc(label.label)}</span>
      </div>
      ${rel ? `<div class="badge" style="margin-top:8px">${esc(rel)}</div>` : ''}
      ${f.onHold && f.holdReason ? `<div class="badge danger" style="margin-top:8px">${esc(f.holdReason)}</div>` : ''}
    </div>

    ${daysCard(f)}

    <section class="section" style="margin-top:14px">
      <div class="section-head"><h2 class="section-title">المراحل</h2><span class="tiny muted">${st.progress}%</span></div>
      ${stageList(f)}
      <div class="footnote">اضغط على أي مرحلة لتسجيل تاريخها أو تعديله.</div>
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title">المستندات</h2><span class="tiny ${miss.length ? 'muted' : ''}">${done}/${DOCS.length}</span></div>
      ${miss.length ? `<div class="badge warn" style="margin-bottom:8px">ناقص: ${miss.slice(0, 3).map((d) => esc(d.label)).join(' · ')}${miss.length > 3 ? ` +${miss.length - 3}` : ''}</div>` : `<div class="badge ok" style="margin-bottom:8px">كل المستندات مكتملة</div>`}
      ${docList(f)}
      <div class="footnote">اضغط على المستند لتأكيده بتاريخ اليوم، أو لفتح التاريخ والملاحظة.</div>
    </section>

    ${outstandingList(f)}
    ${invoiceSection(f)}
    ${costsSection(f)}
    ${dataSections(f)}

    ${f.log && f.log.length ? `<section class="section">
      <div class="section-head"><h2 class="section-title">سجل الحركة</h2><span class="tiny muted">${f.log.length}</span></div>
      <div class="list-card">
        ${f.log.slice(0, 20).map((l) => `<div class="kv-row"><div class="kv-k" style="flex:0 0 38%">${esc(fmtDate((l.ts || '').slice(0, 10), false))}</div><div class="kv-v" style="font-weight:500">${esc(l.text)}</div></div>`).join('')}
      </div>
    </section>` : ''}

    ${f.notes ? `<section class="section">
      <div class="section-head"><h2 class="section-title">ملاحظات</h2></div>
      <div class="list-card card-pad" style="white-space:pre-wrap;font-size:13px">${esc(f.notes)}</div>
    </section>` : ''}

    <section class="section">
      <div class="btn-row">
        <a class="btn primary" href="#/edit/${esc(f.id)}">تعديل الملف</a>
        <button class="btn ghost" type="button" id="delBtn">حذف</button>
      </div>
    </section>
  </div>`;

  return {
    title: f.fileNo || 'ملف',
    actions: [{ label: 'تعديل', icon: 'edit', onClick: () => (location.hash = `#/edit/${f.id}`) }],
    html,
    mount(root) {
      root.querySelectorAll('[data-stage]').forEach((btn) => {
        btn.addEventListener('click', () => stageSheet(f.id, btn.dataset.stage));
      });
      root.querySelectorAll('[data-doc]').forEach((btn) => {
        btn.addEventListener('click', () => docTap(f.id, btn.dataset.doc));
      });
      root.querySelectorAll('[data-out]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const s = store.byId(f.id);
          const item = (s.outstanding || []).find((o) => o.id === btn.dataset.out);
          if (!item) return;
          item.done = !item.done;
          store.addLog(s, `${item.done ? 'تم' : 'إعادة فتح'}: ${item.text}`);
          await store.save(s);
          toast(item.done ? 'تم إقفال البند' : 'تم إعادة فتح البند');
        });
      });
      const del = root.querySelector('#delBtn');
      del.addEventListener('click', async () => {
        const ok = await confirmSheet(`حذف الملف ${f.fileNo || ''}؟ لا يمكن الرجوع.`, 'حذف');
        if (ok) {
          await store.remove(f.id);
          toast('تم حذف الملف');
          location.hash = '#/files';
        }
      });
    },
  };
}

/* ---------- تسجيل تاريخ مرحلة ---------- */
function stageSheet(fileId, stageKey) {
  const f = store.byId(fileId);
  const stage = STAGES.find((s) => s.key === stageKey);
  const current = f.stages[stageKey] || '';
  const body = `
    <div class="field">
      <label class="field-label" for="stageDate">تاريخ ${esc(stage.label)}</label>
      <input class="input" type="date" id="stageDate" value="${esc(current || todayISO())}">
    </div>
    <div class="small muted">سجّل التاريخ لما المرحلة تتحقق فعلاً. مسح التاريخ يرجّع المرحلة لغير مكتملة.</div>`;
  openSheet({
    title: stage.label,
    body,
    actions: [
      current ? {
        label: 'مسح التاريخ', kind: 'ghost', onClick: async () => {
          const s = store.byId(fileId);
          s.stages[stageKey] = '';
          store.addLog(s, `مسح تاريخ: ${stage.label}`);
          await store.save(s);
          toast('تم مسح التاريخ');
        },
      } : { label: 'إلغاء', kind: 'ghost', onClick: () => {} },
      {
        label: 'حفظ', kind: 'primary', onClick: (wrap) => {
          const v = wrap.querySelector('#stageDate').value;
          const s = store.byId(fileId);
          s.stages[stageKey] = v;
          store.addLog(s, `تم تسجيل ${stage.label} بتاريخ ${fmtDate(v)}`);
          store.save(s);
          toast('تم تسجيل ' + stage.short);
        },
      },
    ],
  });
}

/* ---------- المستندات ---------- */
function docTap(fileId, docKey) {
  const f = store.byId(fileId);
  const doc = DOCS.find((d) => d.key === docKey);
  const row = f.docs[docKey] || { done: false, date: '', note: '' };
  if (!row.done) {
    const s = store.byId(fileId);
    s.docs[docKey] = { ...row, done: true, date: todayISO() };
    store.addLog(s, `تم استلام ${doc.label}`);
    store.save(s);
    toast(`تم تأكيد: ${doc.label}`);
    return;
  }
  const body = `
    <div class="field">
      <label class="field-label" for="docDate">تاريخ الاستلام</label>
      <input class="input" type="date" id="docDate" value="${esc(row.date || todayISO())}">
    </div>
    <div class="field">
      <label class="field-label" for="docNote">ملاحظة</label>
      <input class="input" type="text" id="docNote" value="${esc(row.note || '')}" placeholder="رقم المستند، الجهة، أي ملاحظة">
    </div>
    <div class="small muted">${esc(doc.hint || '')}</div>`;
  openSheet({
    title: doc.label,
    body,
    actions: [
      {
        label: 'إلغاء التأكيد', kind: 'ghost', onClick: () => {
          const s = store.byId(fileId);
          s.docs[docKey] = { done: false, date: '', note: row.note || '' };
          store.addLog(s, `إلغاء تأكيد ${doc.label}`);
          store.save(s);
          toast('تم إلغاء التأكيد');
        },
      },
      {
        label: 'حفظ', kind: 'primary', onClick: (wrap) => {
          const s = store.byId(fileId);
          s.docs[docKey] = {
            done: true,
            date: wrap.querySelector('#docDate').value,
            note: wrap.querySelector('#docNote').value.trim(),
          };
          store.addLog(s, `تم استلام ${doc.label}`);
          store.save(s);
          toast('تم الحفظ');
        },
      },
    ],
  });
}
