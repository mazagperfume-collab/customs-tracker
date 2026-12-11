/* ============================================================
   تسويات ضمانات السماح المؤقت
   ============================================================ */

import * as store from '../store.js';
import { SETTLEMENT_STATES, SETTLEMENT_OPEN, SETTLEMENT_DEFAULT_CHECKS, emptySettlement, CURRENCIES } from '../schema.js';
import { esc, money, plain, fmtDate, todayISO, openSheet, toast, confirmSheet, dayDiff, uid } from '../util.js';

export function settlementEnd(s) {
  if (s.endDate) return s.endDate;
  if (!s.permitDate || !s.durationDays) return '';
  const d = new Date(s.permitDate + 'T00:00:00');
  d.setDate(d.getDate() + Number(s.durationDays));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function settlementDeadline(s) {
  const end = settlementEnd(s);
  if (!end) return { known: false };
  const left = dayDiff(todayISO(), end);
  return { known: true, end, daysLeft: left, expired: left < 0, warn: left <= 15 };
}

export function settlementState(s) {
  return SETTLEMENT_STATES.find((x) => x.key === s.state) || SETTLEMENT_STATES[0];
}

export function isOpenSettlement(s) {
  return SETTLEMENT_OPEN.includes(s.state);
}

export function settlementGuarantee(s) {
  return s.guaranteeId ? store.guaranteeById(s.guaranteeId) : null;
}

export function settlementsSummary(list) {
  const out = { open: 0, closed: 0, tied: {}, released: {}, dueSoon: 0, byState: {} };
  for (const s of list) {
    out.byState[s.state] = (out.byState[s.state] || 0) + 1;
    const g = settlementGuarantee(s);
    const cur = (g && g.currency) || 'EGP';
    const amt = g ? Number(g.amount) || 0 : 0;
    if (isOpenSettlement(s)) {
      out.open += 1;
      if (amt) out.tied[cur] = (out.tied[cur] || 0) + amt;
      const dl = settlementDeadline(s);
      if (dl.known && (dl.expired || dl.daysLeft <= 30)) out.dueSoon += 1;
    } else {
      out.closed += 1;
      const refund = Number(s.refundAmount) || 0;
      if (refund) out.released[cur] = (out.released[cur] || 0) + refund;
    }
  }
  return out;
}

function moneyByCur(obj) {
  const keys = Object.keys(obj);
  if (!keys.length) return '0';
  return keys.map((c) => money(obj[c], c)).join(' · ');
}

function row(s) {
  const f = s.shipmentId ? store.byId(s.shipmentId) : null;
  const g = settlementGuarantee(s);
  const st = settlementState(s);
  const dl = settlementDeadline(s);
  const openItems = (s.outstanding || []).filter((o) => !o.done).length;
  const badge = dl.known && isOpenSettlement(s)
    ? dl.expired
      ? `<span class="badge danger">انتهى السماح منذ ${Math.abs(dl.daysLeft)} يوم</span>`
      : dl.warn
        ? `<span class="badge danger">باقي ${dl.daysLeft} يوم</span>`
        : `<span class="badge">ينتهي ${esc(fmtDate(dl.end, false))}</span>`
    : '';
  return `<button class="g-row" type="button" data-s="${esc(s.id)}">
    <div class="g-main">
      <div class="g-type">${f ? esc(f.fileNo || 'ملف') : 'بدون شحنة'}${f && f.supplier ? ' · ' + esc(f.supplier) : ''}</div>
      <div class="tiny muted">سماح ${esc(s.permitNo || '—')}${s.permitDate ? ' · ' + esc(fmtDate(s.permitDate)) : ''}${g ? ' · ' + esc(g.type) + ' ' + esc(money(g.amount || 0, g.currency || 'EGP')) : ''}</div>
      <div class="g-badges">
        <span class="badge ${st.key === 'settled' ? 'ok' : st.key === 'rejected' ? 'danger' : 'brand'}">${esc(st.label)}</span>
        ${badge}
        ${openItems ? `<span class="badge warn">${openItems} بند مفتوح</span>` : ''}
      </div>
    </div>
    <div class="g-amount num">${s.refundAmount ? esc(money(s.refundAmount, (g && g.currency) || 'EGP')) : ''}</div>
  </button>`;
}

export default function settlements() {
  const all = store.state.settlements;
  const sum = settlementsSummary(all);
  const open = all.filter(isOpenSettlement);
  const closed = all.filter((s) => !isOpenSettlement(s));

  const html = `
  <div class="wrap">
    <div class="seg-nav">
      <a class="chip" href="#/guarantees">الضمانات</a>
      <a class="chip on" href="#/settlements">تسويات السماح المؤقت</a>
    </div>

    <section class="section">
      <div class="days-card ${sum.dueSoon ? 'warn' : 'ok'}" style="padding:14px">
        <div class="days-top"><span>حالات السماح المؤقت المفتوحة</span><span>${sum.open} حالة</span></div>
        <div class="days-value"><span class="days-num" style="font-size:26px">${esc(moneyByCur(sum.tied))}</span></div>
        <div class="days-sub">${sum.dueSoon ? `${sum.dueSoon} حالة قرب ميعادها أو عدّت` : 'مفيش حالات قرب ميعادها'}</div>
      </div>
      <div class="card card-pad" style="margin-top:8px">
        <div class="rep-kv"><span>تم إرجاعه / فكه</span><span class="num">${esc(moneyByCur(sum.released))}</span></div>
        <div class="rep-kv"><span>حالات مغلقة</span><span class="num">${sum.closed}</span></div>
      </div>
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title">مفتوحة</h2><span class="tiny muted">${open.length}</span></div>
      ${open.length ? `<div class="list-card">${open.map(row).join('')}</div>` : `<div class="card card-pad small muted">مفيش حالات مفتوحة.</div>`}
    </section>

    ${closed.length ? `<section class="section">
      <div class="section-head"><h2 class="section-title">مغلقة</h2><span class="tiny muted">${closed.length}</span></div>
      <div class="list-card">${closed.map(row).join('')}</div>
    </section>` : ''}
  </div>`;

  return {
    title: 'تسويات السماح',
    actions: [{ label: 'حالة جديدة', icon: 'plus', onClick: () => settlementSheet(null) }],
    html,
    mount(root) {
      root.querySelectorAll('[data-s]').forEach((b) => {
        b.addEventListener('click', () => { location.hash = `#/settlement/${b.dataset.s}`; });
      });
    },
  };
}

/* ---------- نموذج الحالة ---------- */
export function settlementSheet(id, presetShipmentId) {
  const s = id ? store.state.settlements.find((x) => x.id === id) : { ...emptySettlement(), shipmentId: presetShipmentId || '' };
  if (!s) return;
  const files = store.state.files;
  const guarantees = store.state.guarantees;
  const checks = (s.outstanding && s.outstanding.length ? s.outstanding : SETTLEMENT_DEFAULT_CHECKS.map((t) => ({ id: uid(), text: t, done: false })));

  const body = `
    <div class="field">
      <label class="field-label" for="sShip">الشحنة</label>
      <select class="select" id="sShip">
        <option value="">— اختر شحنة —</option>
        ${files.map((f) => `<option value="${esc(f.id)}" ${s.shipmentId === f.id ? 'selected' : ''}>${esc(f.fileNo || 'ملف')} · ${esc(f.supplier || '')}</option>`).join('')}
      </select>
    </div>
    <div class="field-row">
      <div class="field">
        <label class="field-label" for="sPermit">رقم السماح المؤقت</label>
        <input class="input" type="text" id="sPermit" value="${esc(s.permitNo || '')}">
      </div>
      <div class="field">
        <label class="field-label" for="sPermitDate">تاريخ السماح</label>
        <input class="input" type="date" id="sPermitDate" value="${esc(s.permitDate || '')}">
      </div>
    </div>
    <div class="field-row">
      <div class="field">
        <label class="field-label" for="sDuration">مدة السماح (يوم)</label>
        <input class="input" type="number" inputmode="numeric" id="sDuration" value="${esc(s.durationDays)}">
      </div>
      <div class="field">
        <label class="field-label" for="sEnd">ينتهي في</label>
        <input class="input" type="date" id="sEnd" value="${esc(settlementEnd(s))}">
      </div>
    </div>
    <div class="field">
      <label class="field-label" for="sGuarantee">الضمان / التأمين</label>
      <select class="select" id="sGuarantee">
        <option value="">— بدون —</option>
        ${guarantees.map((g) => `<option value="${esc(g.id)}" ${s.guaranteeId === g.id ? 'selected' : ''}>${esc(g.type)} · ${esc(money(g.amount || 0, g.currency || 'EGP'))} · ${esc(g.refNo || '')}</option>`).join('')}
      </select>
    </div>
    <div class="field">
      <label class="field-label" for="sState">الحالة</label>
      <select class="select" id="sState">
        ${SETTLEMENT_STATES.map((x) => `<option value="${x.key}" ${s.state === x.key ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}
      </select>
    </div>
    <div class="fgroup-title" style="margin-top:6px">المطلوب قبل التسوية</div>
    <div id="checkRows">
      ${checks.map((c) => `<div class="out-row" data-id="${esc(c.id)}">
        <label class="switch small-switch"><input type="checkbox" class="chk-done" ${c.done ? 'checked' : ''}><i></i></label>
        <input class="input chk-text" type="text" value="${esc(c.text || '')}">
        <button class="btn ghost btn-sm chk-del" type="button">حذف</button>
      </div>`).join('')}
    </div>
    <button class="btn ghost btn-sm" type="button" id="addCheck">+ بند</button>
    <div class="field-row" style="margin-top:10px">
      <div class="field">
        <label class="field-label" for="sRefund">المبلغ المرتجع / المفكوك</label>
        <input class="input" type="number" inputmode="decimal" step="any" id="sRefund" value="${esc(s.refundAmount)}">
      </div>
      <div class="field">
        <label class="field-label" for="sRefundDate">تاريخ الإرجاع</label>
        <input class="input" type="date" id="sRefundDate" value="${esc(s.refundDate || '')}">
      </div>
    </div>
    <div class="field">
      <label class="field-label" for="sNotes">ملاحظات</label>
      <textarea class="textarea" id="sNotes">${esc(s.notes || '')}</textarea>
    </div>`;

  const actions = [
    id ? {
      label: 'حذف', kind: 'ghost', onClick: async () => {
        const ok = await confirmSheet('حذف حالة التسوية؟', 'حذف');
        if (!ok) return false;
        await store.removeSettlement(id);
        toast('تم الحذف');
        return true;
      },
    } : { label: 'إلغاء', kind: 'ghost', onClick: () => {} },
    {
      label: 'حفظ', kind: 'primary', onClick: async (wrap) => {
        const outstanding = [...wrap.querySelectorAll('.out-row')].map((r) => ({
          id: r.dataset.id,
          text: r.querySelector('.chk-text').value.trim(),
          done: r.querySelector('.chk-done').checked,
        })).filter((o) => o.text);
        const out = {
          ...s,
          shipmentId: wrap.querySelector('#sShip').value,
          permitNo: wrap.querySelector('#sPermit').value.trim(),
          permitDate: wrap.querySelector('#sPermitDate').value,
          durationDays: wrap.querySelector('#sDuration').value === '' ? '' : Number(wrap.querySelector('#sDuration').value),
          endDate: wrap.querySelector('#sEnd').value,
          guaranteeId: wrap.querySelector('#sGuarantee').value,
          state: wrap.querySelector('#sState').value,
          outstanding,
          refundAmount: wrap.querySelector('#sRefund').value === '' ? '' : Number(wrap.querySelector('#sRefund').value),
          refundDate: wrap.querySelector('#sRefundDate').value,
          notes: wrap.querySelector('#sNotes').value.trim(),
        };
        if (!out.shipmentId) { toast('اختر الشحنة', 'error'); return false; }
        await store.saveSettlement(out);
        toast('تم حفظ الحالة');
        return true;
      },
    },
  ];

  const wrap = openSheet({ title: id ? 'تعديل حالة تسوية' : 'حالة تسوية جديدة', body, actions });

  const recompute = () => {
    const p = wrap.querySelector('#sPermitDate').value;
    const d = Number(wrap.querySelector('#sDuration').value) || 0;
    if (!p || !d) return;
    const dt = new Date(p + 'T00:00:00');
    dt.setDate(dt.getDate() + d);
    wrap.querySelector('#sEnd').value = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };
  wrap.querySelector('#sPermitDate').addEventListener('change', recompute);
  wrap.querySelector('#sDuration').addEventListener('input', recompute);

  const rows = wrap.querySelector('#checkRows');
  const bindRow = (r) => {
    r.querySelector('.chk-del').addEventListener('click', () => r.remove());
  };
  rows.querySelectorAll('.out-row').forEach(bindRow);
  wrap.querySelector('#addCheck').addEventListener('click', () => {
    const div = document.createElement('div');
    div.className = 'out-row';
    div.dataset.id = uid();
    div.innerHTML = `<label class="switch small-switch"><input type="checkbox" class="chk-done"><i></i></label>
      <input class="input chk-text" type="text" placeholder="بند مطلوب">
      <button class="btn ghost btn-sm chk-del" type="button">حذف</button>`;
    rows.appendChild(div);
    bindRow(div);
    div.querySelector('.chk-text').focus();
  });
  return wrap;
}
