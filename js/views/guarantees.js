/* ============================================================
   الضمانات والتأمينات: سجل مستقل + مرتبط بالشحنات
   ============================================================ */

import * as store from '../store.js';
import { GUARANTEE_TYPES, GUARANTEE_STATUSES, BENEFICIARIES, CURRENCIES, GUARANTEE_WARN_DAYS, GUARANTEE_PURPOSES, emptyGuarantee } from '../schema.js';
import { attachmentsBlock, bindAttachments } from '../attach.js';
import { esc, money, plain, fmtDate, todayISO, openSheet, toast, confirmSheet, dayDiff } from '../util.js';

const FILTERS = [
  { key: 'all', label: 'الكل' },
  { key: 'submitted', label: 'مقدم' },
  { key: 'used', label: 'مستخدم' },
  { key: 'returned', label: 'مرتجع' },
  { key: 'expired', label: 'منتهي' },
];

let filter = 'all';

export function isOutstanding(g) {
  return g.status === 'submitted' || g.status === 'used';
}

export function expiryInfo(g) {
  if (!g.expiryDate) return { known: false };
  const left = dayDiff(todayISO(), g.expiryDate);
  return { known: true, daysLeft: left, expired: left < 0, warn: left <= GUARANTEE_WARN_DAYS };
}

export function statusInfo(g) {
  return GUARANTEE_STATUSES.find((s) => s.key === g.status) || GUARANTEE_STATUSES[0];
}

export function typeLabel(g) {
  return g.type === 'أخرى' ? (g.typeOther || 'أخرى') : g.type;
}

export function beneficiaryLabel(g) {
  return g.beneficiary === 'جهة أخرى' ? (g.beneficiaryOther || 'جهة أخرى') : g.beneficiary;
}

export function guaranteesSummary(list) {
  const out = { outstanding: {}, returned: {}, byType: {}, expiring: [], countOut: 0, countAll: list.length };
  for (const g of list) {
    const cur = g.currency || 'EGP';
    const amt = Number(g.amount) || 0;
    if (isOutstanding(g)) {
      out.outstanding[cur] = (out.outstanding[cur] || 0) + amt;
      out.countOut += 1;
      const t = typeLabel(g);
      out.byType[t] = out.byType[t] || {};
      out.byType[t][cur] = (out.byType[t][cur] || 0) + amt;
      const ex = expiryInfo(g);
      if (ex.known && !ex.expired && ex.daysLeft <= GUARANTEE_WARN_DAYS) out.expiring.push(g);
      if (ex.known && ex.expired) out.expiring.push(g);
    } else if (g.status === 'returned') {
      out.returned[cur] = (out.returned[cur] || 0) + amt;
    }
  }
  return out;
}

function moneyByCur(obj) {
  const keys = Object.keys(obj);
  if (!keys.length) return '0';
  return keys.map((c) => money(obj[c], c)).join(' · ');
}

function rowHtml(g) {
  const ex = expiryInfo(g);
  const st = statusInfo(g);
  const f = g.shipmentId ? store.byId(g.shipmentId) : null;
  let expiryBadge = '';
  if (ex.known) {
    if (ex.expired) expiryBadge = `<span class="badge danger">منتهي منذ ${Math.abs(ex.daysLeft)} يوم</span>`;
    else if (ex.warn) expiryBadge = `<span class="badge danger">ينتهي بعد ${ex.daysLeft} يوم</span>`;
    else expiryBadge = `<span class="badge">ينتهي ${esc(fmtDate(ex.expiryDate, false))}</span>`;
  }
  return `<button class="g-row" type="button" data-g="${esc(g.id)}">
    <div class="g-main">
      <div class="g-type">${esc(typeLabel(g))}</div>
      <div class="tiny muted">${esc(beneficiaryLabel(g))}${g.bank ? ' · ' + esc(g.bank) : ''}${g.refNo ? ' · ' + esc(g.refNo) : ''}</div>
      <div class="g-badges">
        <span class="badge ${st.key === 'returned' ? 'ok' : st.key === 'expired' ? '' : 'brand'}">${esc(st.label)}</span>
        ${expiryBadge}
        ${f ? `<a class="badge" href="#/file/${esc(f.id)}">${esc(f.fileNo || 'ملف')}</a>` : ''}
      </div>
    </div>
    <div class="g-amount num">${esc(money(g.amount || 0, g.currency || 'EGP'))}</div>
  </button>`;
}

export default function guarantees() {
  const all = store.state.guarantees;
  const sum = guaranteesSummary(all);
  const list = filter === 'all' ? all : all.filter((g) => g.status === filter);

  const html = `
  <div class="wrap">
    <div class="seg-nav">
      <a class="chip on" href="#/guarantees">الضمانات</a>
      <a class="chip" href="#/settlements">تسويات السماح المؤقت</a>
    </div>
    <section class="section">
      <div class="section-head"><h2 class="section-title">المبلغ المربوط حالياً</h2>
        <span class="tiny muted">${sum.countOut} ضمان ساري</span></div>
      <div class="days-card ${sum.expiring.length ? 'warn' : 'ok'}" style="padding:14px">
        <div class="days-top"><span>إجمالي الضمانات السارية</span><span>${sum.countAll} إجمالي</span></div>
        <div class="days-value"><span class="days-num" style="font-size:26px">${esc(moneyByCur(sum.outstanding))}</span></div>
        <div class="days-sub">${sum.expiring.length ? `${sum.expiring.length} ضمان محتاج متابعة (قرب الانتهاء أو انتهى)` : 'مفيش ضمانات قرب تنتهي'}</div>
      </div>
      <div class="card card-pad" style="margin-top:8px">
        <div class="rep-kv"><span>المرتجع</span><span class="num">${esc(moneyByCur(sum.returned))}</span></div>
        ${Object.entries(sum.byType).map(([t, byCur]) => `<div class="rep-kv"><span>${esc(t)}</span><span class="num">${esc(moneyByCur(byCur))}</span></div>`).join('')}
      </div>
      <div class="footnote">المربوط = الحالة «مقدم» أو «مستخدم». المرتجع والمنتهي مش داخل في المربوط.</div>
    </section>

    <div class="chips">
      ${FILTERS.map((f) => `<button class="chip ${f.key === filter ? 'on' : ''}" type="button" data-gf="${f.key}">${esc(f.label)}</button>`).join('')}
    </div>

    <section class="section">
      ${list.length ? `<div class="list-card">${list.map(rowHtml).join('')}</div>` : `<div class="empty"><div class="empty-title">مفيش ضمانات مسجلة</div><div class="small">سجّل تأمين نقدي أو خطاب ضمان عشان تعرف فلوسك المربوطة</div></div>`}
    </section>
  </div>`;

  return {
    title: 'الضمانات',
    actions: [{ label: 'ضمان جديد', icon: 'plus', onClick: () => guaranteeSheet(null) }],
    html,
    mount(root) {
      root.querySelectorAll('[data-gf]').forEach((b) => {
        b.addEventListener('click', () => {
          filter = b.dataset.gf;
          const view = document.getElementById('view');
          const fresh = guarantees();
          view.innerHTML = fresh.html;
          fresh.mount(view);
        });
      });
      root.querySelectorAll('[data-g]').forEach((b) => {
        b.addEventListener('click', () => guaranteeSheet(b.dataset.g));
      });
    },
  };
}

/* ---------- نموذج الضمان ---------- */
export function guaranteeSheet(id, presetShipmentId) {
  const g = id ? store.state.guarantees.find((x) => x.id === id) : { ...emptyGuarantee(), shipmentId: presetShipmentId || '' };
  if (!g) return;
  const files = store.state.files;
  const body = `
    <div class="field">
      <label class="field-label" for="gType">النوع</label>
      <select class="select" id="gType">
        ${GUARANTEE_TYPES.map((t) => `<option value="${esc(t)}" ${g.type === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
        <option value="أخرى" ${g.type === 'أخرى' ? 'selected' : ''}>أخرى</option>
      </select>
    </div>
    <div class="field" id="gTypeOtherWrap" ${g.type === 'أخرى' ? '' : 'hidden'}>
      <label class="field-label" for="gTypeOther">نوع آخر</label>
      <input class="input" type="text" id="gTypeOther" value="${esc(g.typeOther || '')}" placeholder="اكتب النوع">
    </div>
    <div class="field-row">
      <div class="field">
        <label class="field-label" for="gAmount">المبلغ</label>
        <input class="input" type="number" inputmode="decimal" step="any" id="gAmount" value="${esc(g.amount)}">
      </div>
      <div class="field">
        <label class="field-label" for="gCurrency">العملة</label>
        <select class="select" id="gCurrency">${CURRENCIES.map((c) => `<option value="${c}" ${g.currency === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
      </div>
    </div>
    <div class="field">
      <label class="field-label" for="gBen">الجهة المستفيدة</label>
      <select class="select" id="gBen">
        ${BENEFICIARIES.map((b) => `<option value="${esc(b)}" ${g.beneficiary === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}
      </select>
    </div>
    <div class="field" id="gBenOtherWrap" ${g.beneficiary === 'جهة أخرى' ? '' : 'hidden'}>
      <label class="field-label" for="gBenOther">اسم الجهة</label>
      <input class="input" type="text" id="gBenOther" value="${esc(g.beneficiaryOther || '')}">
    </div>
    <div class="field-row">
      <div class="field">
        <label class="field-label" for="gBank">البنك المصدر</label>
        <input class="input" type="text" id="gBank" value="${esc(g.bank || '')}">
      </div>
      <div class="field">
        <label class="field-label" for="gRef">رقم الخطاب / المرجع</label>
        <input class="input" type="text" id="gRef" value="${esc(g.refNo || '')}">
      </div>
    </div>
    <div class="field-row">
      <div class="field">
        <label class="field-label" for="gIssue">تاريخ الإصدار</label>
        <input class="input" type="date" id="gIssue" value="${esc(g.issueDate || '')}">
      </div>
      <div class="field">
        <label class="field-label" for="gExpiry">تاريخ الانتهاء</label>
        <input class="input" type="date" id="gExpiry" value="${esc(g.expiryDate || '')}">
      </div>
    </div>
    <div class="field">
      <label class="field-label" for="gStatus">الحالة</label>
      <select class="select" id="gStatus">
        ${GUARANTEE_STATUSES.map((s) => `<option value="${s.key}" ${g.status === s.key ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
      </select>
    </div>
    <div class="field">
      <label class="field-label" for="gShip">الشحنة المرتبطة</label>
      <select class="select" id="gShip">
        <option value="">— بدون شحنة —</option>
        ${files.map((f) => `<option value="${esc(f.id)}" ${g.shipmentId === f.id ? 'selected' : ''}>${esc(f.fileNo || 'ملف')} · ${esc(f.supplier || '')}</option>`).join('')}
      </select>
    </div>
    <div class="field">
      <label class="field-label" for="gPurpose">غرض الضمان</label>
      <input class="input" type="text" id="gPurpose" list="purposeList" value="${esc(g.purpose || '')}" placeholder="تسوية سماح مؤقت، معاينة…">
      <datalist id="purposeList">${GUARANTEE_PURPOSES.map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
    </div>
    <div class="field">
      <label class="field-label" for="gDecl">رقم البيان أو ACID المرتبط</label>
      <input class="input" type="text" id="gDecl" value="${esc(g.declRef || '')}">
    </div>
    <div class="field">
      <label class="field-label" for="gOffice">الإدارة الجمركية والمنفذ</label>
      <input class="input" type="text" id="gOffice" value="${esc(g.customsOffice || '')}" placeholder="مصلحة الجمارك — إدارة … / الميناء">
    </div>
    <div class="field-row">
      <div class="field">
        <label class="field-label" for="gRenew">تاريخ التجديد أو التمديد</label>
        <input class="input" type="date" id="gRenew" value="${esc(g.renewalDate || '')}">
      </div>
      <div class="field">
        <label class="field-label" for="gCash">الغطاء النقدي المدفوع</label>
        <input class="input" type="number" inputmode="decimal" step="any" id="gCash" value="${esc(g.cashCover)}">
      </div>
    </div>
    <div class="field">
      <label class="field-label" for="gBranch">فرع البنك</label>
      <input class="input" type="text" id="gBranch" value="${esc(g.bankBranch || '')}">
    </div>
    <div class="field-row">
      <div class="field">
        <label class="field-label" for="gRelease">تاريخ فك الحجز</label>
        <input class="input" type="date" id="gRelease" value="${esc(g.releaseDate || '')}">
      </div>
      <div class="field">
        <label class="field-label" for="gClear">رقم المخالصة</label>
        <input class="input" type="text" id="gClear" value="${esc(g.clearanceNo || '')}">
      </div>
    </div>
    <div class="field">
      <label class="field-label" for="gOwner">مسؤول المتابعة</label>
      <input class="input" type="text" id="gOwner" value="${esc(g.owner || '')}">
    </div>
    <div class="field">
      <label class="field-label" for="gNotes">ملاحظات</label>
      <textarea class="textarea" id="gNotes">${esc(g.notes || '')}</textarea>
    </div>
    ${attachmentsBlock(g.attachments)}`;

  const actions = [
    id ? {
      label: 'حذف', kind: 'ghost', onClick: async () => {
        const ok = await confirmSheet('حذف الضمان؟', 'حذف');
        if (!ok) return false;
        await store.removeGuarantee(id);
        toast('تم الحذف');
        return true;
      },
    } : { label: 'إلغاء', kind: 'ghost', onClick: () => {} },
    {
      label: 'حفظ', kind: 'primary', onClick: async (wrap) => {
        const out = {
          ...g,
          type: wrap.querySelector('#gType').value,
          typeOther: wrap.querySelector('#gTypeOther').value.trim(),
          amount: wrap.querySelector('#gAmount').value === '' ? '' : Number(wrap.querySelector('#gAmount').value),
          currency: wrap.querySelector('#gCurrency').value,
          beneficiary: wrap.querySelector('#gBen').value,
          beneficiaryOther: wrap.querySelector('#gBenOther').value.trim(),
          bank: wrap.querySelector('#gBank').value.trim(),
          refNo: wrap.querySelector('#gRef').value.trim(),
          issueDate: wrap.querySelector('#gIssue').value,
          expiryDate: wrap.querySelector('#gExpiry').value,
          status: wrap.querySelector('#gStatus').value,
          shipmentId: wrap.querySelector('#gShip').value,
          notes: wrap.querySelector('#gNotes').value.trim(),
          purpose: wrap.querySelector('#gPurpose').value.trim(),
          declRef: wrap.querySelector('#gDecl').value.trim(),
          customsOffice: wrap.querySelector('#gOffice').value.trim(),
          renewalDate: wrap.querySelector('#gRenew').value,
          cashCover: wrap.querySelector('#gCash').value === '' ? '' : Number(wrap.querySelector('#gCash').value),
          bankBranch: wrap.querySelector('#gBranch').value.trim(),
          releaseDate: wrap.querySelector('#gRelease').value,
          clearanceNo: wrap.querySelector('#gClear').value.trim(),
          owner: wrap.querySelector('#gOwner').value.trim(),
          attachments: g.attachments || [],
        };
        await store.saveGuarantee(out);
        toast('تم حفظ الضمان');
        return true;
      },
    },
  ];

  const wrap = openSheet({ title: id ? 'تعديل ضمان' : 'ضمان جديد', body, actions });
  const typeSel = wrap.querySelector('#gType');
  const benSel = wrap.querySelector('#gBen');
  bindAttachments(wrap, () => g);
  typeSel.addEventListener('change', () => { wrap.querySelector('#gTypeOtherWrap').hidden = typeSel.value !== 'أخرى'; });
  benSel.addEventListener('change', () => { wrap.querySelector('#gBenOtherWrap').hidden = benSel.value !== 'جهة أخرى'; });
  return wrap;
}
