/* ============================================================
   حالة تسوية سماح مؤقت: مواد، نسب رقابة صناعية، شهادات صادر
   ============================================================ */

import * as store from '../store.js';
import { SETTLEMENT_STATES, UOMS } from '../schema.js';
import { settlementEnd, settlementDeadline, settlementState, settlementGuarantee } from './settlements.js';
import { settlementCalc, consumedFor } from '../calc.js';
import { esc, money, plain, fmtDate, todayISO, openSheet, toast, confirmSheet, dayDiff, num, uid } from '../util.js';

function ratioLibrary() {
  const map = new Map();
  for (const s of store.state.settlements) {
    for (const m of s.materials || []) {
      if (m.name && m.ratio) map.set(m.name.trim(), m.ratio);
    }
  }
  return map;
}

function materialSheet(caseId, materialId) {
  const s = store.state.settlements.find((x) => x.id === caseId);
  const m = materialId ? (s.materials || []).find((x) => x.id === materialId) : null;
  const lib = ratioLibrary();
  const body = `
    <div class="field">
      <label class="field-label" for="mName">المادة</label>
      <input class="input" type="text" id="mName" list="ratioLib" value="${esc(m ? m.name : '')}" placeholder="PVC، PPR، حبيبات…">
      <datalist id="ratioLib">${[...lib.keys()].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    </div>
    <div class="field-row">
      <div class="field">
        <label class="field-label" for="mQty">الكمية المستوردة</label>
        <input class="input" type="number" inputmode="decimal" step="any" id="mQty" value="${esc(m ? m.importedQty : '')}">
      </div>
      <div class="field">
        <label class="field-label" for="mUnit">الوحدة</label>
        <input class="input" type="text" id="mUnit" list="uomCase" value="${esc(m ? m.unit : 'كيلو')}">
        <datalist id="uomCase">${UOMS.map((u) => `<option value="${esc(u)}">`).join('')}</datalist>
      </div>
    </div>
    <div class="field">
      <label class="field-label" for="mRatio">نسبة الاستخدام %</label>
      <input class="input" type="number" inputmode="decimal" step="any" id="mRatio" value="${esc(m ? m.ratio : '')}" placeholder="٪">
      <div class="tiny muted" id="ratioHint" style="margin-top:3px">نسبة المادة الخام داخل المنتج المصدر، بالنسبة المئوية. النسبة بتتسجل لكل مادة في كل حالة، وقابلة للتعديل في أي وقت.</div>
    </div>`;
  const sheet = openSheet({
    title: materialId ? 'تعديل مادة' : 'إضافة مادة',
    body,
    actions: [
      materialId ? {
        label: 'حذف', kind: 'ghost', onClick: async () => {
          const cur = store.state.settlements.find((x) => x.id === caseId);
          cur.materials = (cur.materials || []).filter((x) => x.id !== materialId);
          cur.certificates = (cur.certificates || []).filter((c) => c.materialId !== materialId);
          await store.saveSettlement(cur);
          toast('تم الحذف');
        },
      } : { label: 'إلغاء', kind: 'ghost', onClick: () => {} },
      {
        label: 'حفظ', kind: 'primary', onClick: async (wrap) => {
          const cur = store.state.settlements.find((x) => x.id === caseId);
          const name = wrap.querySelector('#mName').value.trim();
          if (!name) { toast('اكتب اسم المادة', 'error'); return false; }
          const item = {
            id: materialId || uid(),
            name,
            unit: wrap.querySelector('#mUnit').value.trim() || 'كيلو',
            importedQty: wrap.querySelector('#mQty').value === '' ? '' : Number(wrap.querySelector('#mQty').value),
            ratio: wrap.querySelector('#mRatio').value === '' ? '' : Number(wrap.querySelector('#mRatio').value),
          };
          if (materialId) cur.materials = (cur.materials || []).map((x) => (x.id === materialId ? item : x));
          else cur.materials = [...(cur.materials || []), item];
          await store.saveSettlement(cur);
          toast('تم الحفظ');
          return true;
        },
      },
    ],
  });

  /* اقتراح النسبة من آخر استخدام — قابل للتعديل، مش قاعدة */
  const nameEl = sheet.querySelector('#mName');
  const ratioEl = sheet.querySelector('#mRatio');
  const hintEl = sheet.querySelector('#ratioHint');
  const suggest = () => {
    const key = nameEl.value.trim();
    if (!key) return;
    const last = lib.get(key);
    if (last === undefined) return;
    if (!ratioEl.value) ratioEl.value = last;
    hintEl.innerHTML = `آخر نسبة سجلتها لـ«${esc(key)}» كانت ${esc(plain(last))}% — مقترح قابل للتعديل، ومش قاعدة ثابتة.`;
  };
  nameEl.addEventListener('change', suggest);
  nameEl.addEventListener('blur', suggest);
}

function certSheet(caseId, certId) {
  const s = store.state.settlements.find((x) => x.id === caseId);
  const c = certId ? (s.certificates || []).find((x) => x.id === certId) : null;
  const mats = s.materials || [];
  const body = `
    <div class="field-row">
      <div class="field">
        <label class="field-label" for="cNo">رقم الشهادة</label>
        <input class="input" type="text" id="cNo" value="${esc(c ? c.no : '')}">
      </div>
      <div class="field">
        <label class="field-label" for="cDate">التاريخ</label>
        <input class="input" type="date" id="cDate" value="${esc(c ? c.date : todayISO())}">
      </div>
    </div>
    <div class="field">
      <label class="field-label" for="cProduct">المنتج المصدر</label>
      <input class="input" type="text" id="cProduct" value="${esc(c ? c.product : '')}" placeholder="مواسير 25 مم، وصلات…">
    </div>
    <div class="field">
      <label class="field-label" for="cMat">المادة الخام</label>
      <select class="select" id="cMat">
        <option value="">— اختر —</option>
        ${mats.map((m) => `<option value="${esc(m.id)}" ${c && c.materialId === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}
      </select>
    </div>
    <div class="field-row">
      <div class="field">
        <label class="field-label" for="cQty">الكمية المصدرة</label>
        <input class="input" type="number" inputmode="decimal" step="any" id="cQty" value="${esc(c ? c.qty : '')}">
      </div>
      <div class="field">
        <label class="field-label" for="cUnit">الوحدة</label>
        <input class="input" type="text" id="cUnit" list="uomCase2" value="${esc(c ? c.unit : '')}">
        <datalist id="uomCase2">${UOMS.map((u) => `<option value="${esc(u)}">`).join('')}</datalist>
      </div>
    </div>`;
  openSheet({
    title: certId ? 'تعديل شهادة صادر' : 'شهادة صادر',
    body,
    actions: [
      certId ? {
        label: 'حذف', kind: 'ghost', onClick: async () => {
          const cur = store.state.settlements.find((x) => x.id === caseId);
          cur.certificates = (cur.certificates || []).filter((x) => x.id !== certId);
          await store.saveSettlement(cur);
          toast('تم الحذف');
        },
      } : { label: 'إلغاء', kind: 'ghost', onClick: () => {} },
      {
        label: 'حفظ', kind: 'primary', onClick: async (wrap) => {
          const cur = store.state.settlements.find((x) => x.id === caseId);
          const item = {
            id: certId || uid(),
            no: wrap.querySelector('#cNo').value.trim(),
            date: wrap.querySelector('#cDate').value,
            product: wrap.querySelector('#cProduct').value.trim(),
            materialId: wrap.querySelector('#cMat').value,
            qty: wrap.querySelector('#cQty').value === '' ? '' : Number(wrap.querySelector('#cQty').value),
            unit: wrap.querySelector('#cUnit').value.trim(),
          };
          if (certId) cur.certificates = (cur.certificates || []).map((x) => (x.id === certId ? item : x));
          else cur.certificates = [...(cur.certificates || []), item];
          await store.saveSettlement(cur);
          toast('تم الحفظ');
          return true;
        },
      },
    ],
  });
}

export default function settlementCase({ param }) {
  const s = store.state.settlements.find((x) => x.id === param);
  if (!s) {
    return { title: 'حالة غير موجودة', html: `<div class="wrap"><div class="empty"><div class="empty-title">الحالة مش موجودة</div><a class="btn primary" href="#/settlements">رجوع</a></div></div>` };
  }
  const f = s.shipmentId ? store.byId(s.shipmentId) : null;
  const g = settlementGuarantee(s);
  const dl = settlementDeadline(s);
  const st = settlementState(s);
  const calc = settlementCalc(s);
  const firstMat = (s.materials || [])[0];
  const exampleRatio = firstMat && firstMat.ratio ? firstMat.ratio : 90;

  const matRows = calc.materials.map((r) => {
    const m = r.material;
    return `<div class="mat-card">
      <div class="mat-head">
        <div>
          <div class="strong">${esc(m.name)}</div>
          <div class="tiny muted">النسبة ${esc(plain(m.ratio))} · ${esc(m.unit)}</div>
        </div>
        <button class="btn ghost btn-sm" type="button" data-m="${esc(m.id)}">تعديل</button>
      </div>
      <div class="mat-grid">
        <div><div class="stat-label">مستورد</div><div class="num strong">${esc(plain(r.imported))}</div></div>
        <div><div class="stat-label">مُستهلك</div><div class="num strong">${esc(plain(r.consumed))}</div></div>
        <div><div class="stat-label">متبقي</div><div class="num strong" style="color:${r.settled ? 'var(--ok)' : 'var(--danger)'}">${esc(plain(r.remaining))}</div></div>
        <div><div class="stat-label">نسبة التسوية</div><div class="num strong">${esc(plain(Math.round(r.percent)))}%</div></div>
      </div>
      <div class="progress" style="margin-top:6px"><i style="width:${Math.min(100, Math.max(0, r.percent))}%;background:${r.settled ? 'var(--ok)' : 'var(--brand)'}"></i></div>
      <div class="tiny" style="margin-top:4px;color:${r.settled ? 'var(--ok)' : 'var(--danger)'}">${r.settled ? 'مستوفي بالكامل' : `ناقص ${esc(plain(r.remaining))} ${esc(m.unit)}`}</div>
    </div>`;
  }).join('');

  const certRows = (s.certificates || []).map((c) => {
    const m = (s.materials || []).find((x) => x.id === c.materialId);
    const consumed = m ? consumedFor(c.qty, m.ratio, dir) : 0;
    return `<button class="g-row" type="button" data-c="${esc(c.id)}">
      <div class="g-main">
        <div class="g-type">${esc(c.no || 'شهادة')} ${c.product ? '· ' + esc(c.product) : ''}</div>
        <div class="tiny muted">${c.date ? esc(fmtDate(c.date)) : ''}${m ? ' · ' + esc(m.name) : ''}</div>
        <div class="tiny muted">${esc(plain(c.qty))} ${esc(c.unit || '')} × ${esc(plain(m ? m.ratio : 0))}% = ${esc(plain(consumed))} ${esc(m ? m.unit : '')}</div>
      </div>
      <span class="g-amount num">${esc(plain(consumed))}</span>
    </button>`;
  }).join('');

  const html = `
  <div class="wrap">
    <div class="card card-pad" style="margin-bottom:10px">
      <div style="display:flex;align-items:center;gap:8px">
        <div style="flex:1;min-width:0">
          <div class="file-no" style="font-size:17px">${f ? esc(f.fileNo || 'ملف') : 'بدون شحنة'}</div>
          <div class="small muted">${esc(f ? f.supplier || '' : '')}${s.permitNo ? ' · سماح ' + esc(s.permitNo) : ''}</div>
        </div>
        <span class="badge ${st.key === 'settled' ? 'ok' : st.key === 'rejected' ? 'danger' : 'brand'}">${esc(st.label)}</span>
      </div>
      <div class="tiny" style="margin-top:6px;${dl.known && (dl.expired || dl.warn) ? 'color:#b3261e;font-weight:700' : 'color:var(--ink-3)'}">
        ينتهي ${esc(fmtDate(dl.end) || '—')}${dl.known ? ` · ${dl.expired ? `انتهى منذ ${Math.abs(dl.daysLeft)} يوم` : `باقي ${dl.daysLeft} يوم`}` : ''}
        ${g ? ` · الضمان: ${esc(g.type)} ${esc(money(g.amount || 0, g.currency || 'EGP'))}` : ''}
      </div>
      ${f ? `<a class="btn ghost btn-sm" style="margin-top:8px" href="#/file/${esc(f.id)}">فتح الشحنة</a>` : ''}
    </div>

    <section class="section">
      <div class="section-head"><h2 class="section-title">المواد والنسب</h2>
        <button class="btn ghost btn-sm" type="button" id="addMat">+ مادة</button></div>
      ${matRows || '<div class="card card-pad small muted">ضيف المواد المستوردة والنسبة لكل مادة.</div>'}
      <div class="card card-pad" style="margin-top:8px">
        <div class="field-label" style="margin:0 0 6px">طريقة الحساب</div>
        <div class="small" style="line-height:1.8">
          المستهلك = الكمية المصدرة × نسبة الاستخدام<br>
          المتبقي = المستورد − المستهلك
        </div>
        <div class="example-box">
          <div class="tiny" style="font-weight:700;margin-bottom:2px">المثال المؤكد</div>
          <div class="tiny">مستورد 10 طن · مصدر 10 طن · نسبة 90%<br>
          المستهلك = 10 × 90% = <b>9 طن</b> · المتبقي = 10 − 9 = <b>1 طن</b></div>
        </div>
        <div class="tiny muted" style="margin-top:6px">
          على المادة الأولى في الحالة (نسبة ${esc(plain(exampleRatio))}%): كل 1,000 مستورد بيقابلها ${esc(plain(consumedFor(1000, exampleRatio)))} مستهلك لكل 1,000 مصدر.
        </div>
      </div>
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title">شهادات الصادر</h2>
        <button class="btn ghost btn-sm" type="button" id="addCert">+ شهادة</button></div>
      ${certRows ? `<div class="list-card">${certRows}</div>` : '<div class="card card-pad small muted">ضيف شهادات الصادر المستخدمة في التسوية.</div>'}
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title">الملخص</h2>
        <span class="badge ${calc.ready ? 'ok' : 'warn'}">${calc.ready ? 'جاهز للإغلاق' : 'لسه فيه متبقي'}</span></div>
      <div class="list-card">
        ${calc.materials.map((r) => `<div class="rep-kv"><span>${esc(r.material.name)}</span><span class="num">${esc(plain(r.imported))} مستورد · ${esc(plain(r.consumed))} مُستهلك · ${esc(plain(r.remaining))} متبقي</span></div>`).join('') || '<div class="rep-kv"><span>مفيش مواد</span><span></span></div>'}
        <div class="rep-kv"><span>عدد الشهادات المستخدمة</span><span class="num">${(s.certificates || []).length}</span></div>
      </div>
      <div class="footnote">ده ملخص جاهز للتسليم للجمارك أو الرقابة الصناعية: المستورد، المصدر، المستهلك، المتبقي، والشهادات المستخدمة.</div>
    </section>

    ${(s.outstanding || []).length ? `<section class="section">
      <div class="section-head"><h2 class="section-title">المطلوب قبل التسوية</h2><span class="tiny muted">${(s.outstanding || []).filter((o) => !o.done).length} مفتوح</span></div>
      <div class="list-card">${(s.outstanding || []).map((o) => `<div class="doc-row ${o.done ? 'done' : ''}"><span class="check"><svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg></span><span class="doc-main"><span class="doc-label">${esc(o.text)}</span></span></div>`).join('')}</div>
    </section>` : ''}

    <section class="section">
      <div class="btn-row">
        <button class="btn primary" type="button" id="editCase">تعديل بيانات الحالة</button>
      </div>
    </section>
  </div>`;

  return {
    title: s.permitNo || 'تسوية سماح',
    html,
    mount(root) {
      root.querySelector('#addMat').addEventListener('click', () => materialSheet(s.id, null));
      root.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => materialSheet(s.id, b.dataset.m)));
      root.querySelector('#addCert').addEventListener('click', () => {
        if (!(s.materials || []).length) { toast('ضيف مادة أول', 'error'); return; }
        certSheet(s.id, null);
      });
      root.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => certSheet(s.id, b.dataset.c)));

      root.querySelector('#editCase').addEventListener('click', async () => {
        const mod = await import('./settlements.js');
        mod.settlementSheet(s.id);
      });
    },
  };
}
