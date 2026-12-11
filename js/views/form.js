/* ============================================================
   نموذج إضافة / تعديل ملف
   ============================================================ */

import * as store from '../store.js';
import { GROUPS, emptyShipment, COST_GROUPS, CURRENCIES, UOMS, MATERIALS, MATERIAL_FORMS, PACK_TYPES, MACHINES, costLine } from '../schema.js';
import { esc, toast, money, plain, num, uid } from '../util.js';
import { lineTotal } from '../calc.js';

function fieldHtml(f, value, data) {
  const id = `f_${f.key}`;
  const v = value === undefined || value === null ? '' : value;
  const hidden = f.showIf && String(data[f.showIf.key] || '') !== String(f.showIf.value) ? ' hidden' : '';
  const attrs = f.showIf ? ` data-showif="${f.showIf.key}" data-showval="${esc(f.showIf.value)}"` : '';
  if (f.type === 'select') {
    const opts = (f.options || []).map((o) => `<option value="${esc(o)}" ${String(v) === String(o) ? 'selected' : ''}>${esc(o)}</option>`).join('');
    return `<div class="field"${hidden}${attrs}>
      <label class="field-label" for="${id}">${esc(f.label)}${f.req ? ' <span class="req">*</span>' : ''}</label>
      <select class="select" id="${id}" name="${f.key}"><option value="">— اختر —</option>${opts}</select>
    </div>`;
  }
  if (f.type === 'textarea') {
    return `<div class="field"${hidden}${attrs}>
      <label class="field-label" for="${id}">${esc(f.label)}${f.req ? ' <span class="req">*</span>' : ''}</label>
      <textarea class="textarea" id="${id}" name="${f.key}" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea>
    </div>`;
  }
  if (f.type === 'switch') {
    return `<div class="switch-row"${hidden}${attrs}>
      <span class="field-label" style="margin:0">${esc(f.label)}</span>
      <label class="switch"><input type="checkbox" id="${id}" name="${f.key}" ${v ? 'checked' : ''}><i></i></label>
    </div>`;
  }
  const inputType = f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : 'text';
  const extra = f.type === 'number' ? ' inputmode="decimal" step="any"' : '';
  return `<div class="field"${hidden}${attrs}>
    <label class="field-label" for="${id}">${esc(f.label)}${f.unit ? ` <span class="unit">(${esc(f.unit)})</span>` : ''}${f.req ? ' <span class="req">*</span>' : ''}</label>
    <input class="input" type="${inputType}" id="${id}" name="${f.key}" value="${esc(v)}" placeholder="${esc(f.ph || '')}"${extra}${f.list ? ` list="${f.list}"` : ''}>
    ${f.hint ? `<div class="tiny muted" style="margin-top:3px">${esc(f.hint)}</div>` : ''}
  </div>`;
}

/* ---------- أصناف الفاتورة ---------- */
function invoiceRow(l) {
  const type = l.type === 'spare' ? 'spare' : 'material';
  return `<div class="inv-row" data-id="${esc(l.id)}" data-type="${type}">
    <div class="inv-head">
      <input class="input inv-desc" type="text" placeholder="اسم الصنف أو القطعة" value="${esc(l.desc || '')}">
      <button class="btn ghost btn-sm inv-del" type="button">حذف</button>
    </div>
    <div class="inv-type">
      <button type="button" class="chip ${type === 'material' ? 'on' : ''}" data-set="material">مادة خام</button>
      <button type="button" class="chip ${type === 'spare' ? 'on' : ''}" data-set="spare">قطعة غيار</button>
    </div>
    <div class="inv-grid mat-only" ${type === 'material' ? '' : 'hidden'}>
      <input class="input inv-material" type="text" list="matList" placeholder="المادة (PVC، PPR…)" value="${esc(l.material || '')}">
      <input class="input inv-form" type="text" list="formList" placeholder="الشكل (حبيبات، مواسير…)" value="${esc(l.form || '')}">
    </div>
    <div class="inv-grid spare-only" ${type === 'spare' ? '' : 'hidden'}>
      <input class="input inv-machine" type="text" list="machineList" placeholder="نوع الماكينة" value="${esc(l.machine || '')}">
      <input class="input inv-brand" type="text" placeholder="ماركة وموديل الماكينة" value="${esc(l.brand || '')}">
      <input class="input inv-partno" type="text" placeholder="رقم القطعة (كتالوج)" value="${esc(l.partNo || '')}">
    </div>
    <div class="inv-grid">
      <input class="input inv-qty" type="number" inputmode="decimal" step="any" placeholder="الكمية" value="${esc(l.qty)}">
      <input class="input inv-uom" type="text" list="uomList" placeholder="الوحدة" value="${esc(l.uom || '')}">
      <input class="input inv-unit" type="number" inputmode="decimal" step="any" placeholder="سعر الوحدة" value="${esc(l.unit)}">
      <select class="select inv-cur">${['', ...CURRENCIES].map((c) => `<option value="${c}" ${l.currency === c ? 'selected' : ''}>${c || 'العملة'}</option>`).join('')}</select>
    </div>
    <button class="inv-more" type="button">تفاصيل أكتر</button>
    <div class="inv-extra" ${l.size || l.pn || l.weight || l.packages || l.code || l.hs || l.origin || l.spec || l.packType ? '' : 'hidden'}>
      <div class="inv-grid mat-only" ${type === 'material' ? '' : 'hidden'}>
        <input class="input inv-size" type="text" placeholder="المقاس mm" value="${esc(l.size || '')}">
        <input class="input inv-pn" type="text" placeholder="الضغط PN/bar" value="${esc(l.pn || '')}">
        <input class="input inv-packtype" type="text" list="packList" placeholder="نوع التغليف" value="${esc(l.packType || '')}">
      </div>
      <input class="input inv-spec mat-only" type="text" placeholder="مواصفات / درجة" value="${esc(l.spec || '')}" style="margin-top:6px" ${type === 'material' ? '' : 'hidden'}>
      <div class="inv-grid" style="margin-top:6px">
        <input class="input inv-weight" type="number" inputmode="decimal" step="any" placeholder="الوزن كجم" value="${esc(l.weight)}">
        <input class="input inv-packages" type="number" inputmode="decimal" step="any" placeholder="عدد الطرود" value="${esc(l.packages)}">
        <input class="input inv-code" type="text" placeholder="كود الصنف" value="${esc(l.code || '')}">
        <input class="input inv-hs" type="text" placeholder="HS" value="${esc(l.hs || '')}">
        <input class="input inv-origin" type="text" placeholder="بلد المنشأ" value="${esc(l.origin || '')}">
        <input class="input inv-supplier" type="text" placeholder="المورد (لو مختلف)" value="${esc(l.supplier || '')}">
      </div>
    </div>
    <div class="inv-foot"><span class="inv-line-total num">0</span><span class="tiny muted inv-line-meta"></span></div>
  </div>`;
}

/* دليل الأطراف: أسماء محفوظة من الملفات السابقة */
export function partyDirectory(kind) {
  const map = new Map();
  const nk = kind === 'line' ? 'lineName' : 'fwdName';
  const ck = kind === 'line' ? 'lineContact' : 'fwdContact';
  const pk = kind === 'line' ? 'linePhone' : 'fwdPhone';
  for (const f of store.state.files) {
    const name = f[nk];
    if (!name) continue;
    if (!map.has(name)) map.set(name, { contact: f[ck] || '', phone: f[pk] || '' });
  }
  return map;
}

function partyLists() {
  const line = partyDirectory('line');
  const fwd = partyDirectory('fwd');
  return `<datalist id="lineList">${[...line.keys()].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
  <datalist id="fwdList">${[...fwd.keys()].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`;
}

function datalists() {
  const units = new Set(UOMS);
  const mats = new Set(MATERIALS);
  const forms = new Set(MATERIAL_FORMS);
  const packs = new Set(PACK_TYPES);
  for (const f of store.state.files) {
    for (const l of f.invoiceLines || []) {
      if (l.uom) units.add(l.uom);
      if (l.material) mats.add(l.material);
      if (l.form) forms.add(l.form);
      if (l.packType) packs.add(l.packType);
    }
  }
  const dl = (id, set) => `<datalist id="${id}">${[...set].map((v) => `<option value="${esc(v)}">`).join('')}</datalist>`;
  return dl('uomList', units) + dl('matList', mats) + dl('formList', forms) + dl('packList', packs) + dl('machineList', new Set(MACHINES));
}

function invoiceBlock(data) {
  return `<div class="fgroup">
    <div class="fgroup-title">الأصناف والمواد <span class="tiny muted">— سطر لكل صنف. الأساسي بس مطلوب، والباقي من «تفاصيل أكتر»</span></div>
    ${datalists()}
    <div id="invRows">${(data.invoiceLines || []).map(invoiceRow).join('')}</div>
    <button class="btn ghost btn-sm" type="button" id="addInvLine">+ صنف</button>
    <div class="total-row" style="margin-top:8px"><span>إجمالي الأصناف</span><span class="num" id="invTotal">0</span></div>
  </div>`;
}

/* ---------- التكاليف ---------- */
function costRowHtml(line, entry, carrier) {
  const amount = entry && typeof entry === 'object' ? entry.amount : entry;
  const label = entry && typeof entry === 'object' && entry.label ? entry.label : '';
  const party = entry && typeof entry === 'object' ? entry.party || '' : '';
  const partyName = entry && typeof entry === 'object' ? entry.partyName || '' : '';
  return `<div class="cost-edit ${carrier ? 'carrier' : ''}" data-cost="${esc(line.key)}">
    <input class="input cost-label" type="text" value="${esc(label)}" placeholder="${esc(line.label)}">
    <input class="input cost-amount num" type="number" inputmode="decimal" step="any" placeholder="0" value="${amount ? esc(amount) : ''}">
    ${carrier ? `<div class="cost-party">
      <select class="select cost-party-kind">
        <option value="">الطرف</option>
        <option value="line" ${party === 'line' ? 'selected' : ''}>الخط الملاحي</option>
        <option value="fwd" ${party === 'fwd' ? 'selected' : ''}>وكيل الشحن</option>
      </select>
      <input class="input cost-party-name" type="text" list="partyList" placeholder="اسم الطرف" value="${esc(partyName)}">
    </div>` : ''}
  </div>`;
}

function customCostRow(c) {
  return `<div class="cost-edit custom" data-custom="${esc(c.id)}">
    <input class="input custom-label" type="text" value="${esc(c.label || '')}" placeholder="بند إضافي">
    <input class="input custom-amount num" type="number" inputmode="decimal" step="any" placeholder="0" value="${c.amount ? esc(c.amount) : ''}">
    <select class="select custom-group">${COST_GROUPS.map((g) => `<option value="${g.key}" ${c.group === g.key ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}</select>
    <button class="btn ghost btn-sm custom-del" type="button">حذف</button>
  </div>`;
}

function costsBlock(data) {
  const groups = COST_GROUPS.map((g) => `
    <div class="cost-block" data-group="${g.key}">
      <div class="cost-block-head"><span>${esc(g.label)}</span><span class="num cost-group-total">0</span></div>
      ${g.lines.map((l) => costRowHtml(l, data.costs ? data.costs[l.key] : null, g.carrier)).join('')}
    </div>`).join('');
  return `<div class="fgroup">
    <div class="fgroup-title">التكاليف <span class="tiny muted">— كل بند له اسم ومبلغ</span></div>
    ${groups}
    <datalist id="partyList">${[...partyDirectory('line').keys(), ...partyDirectory('fwd').keys()].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    <div class="cost-block">
      <div class="cost-block-head"><span>بنود إضافية</span><span class="num cost-group-total" data-custom-total>0</span></div>
      <div id="customCosts">${(data.customCosts || []).map(customCostRow).join('')}</div>
      <button class="btn ghost btn-sm" type="button" id="addCustomCost">+ بند إضافي</button>
    </div>
    <div class="total-row grand"><span>الإجمالي</span><span class="num" id="grandTotal">0</span></div>
  </div>`;
}

/* ---------- معلقات الملف ---------- */
function outstandingRow(o) {
  return `<div class="out-row" data-id="${esc(o.id)}">
    <label class="switch small-switch"><input type="checkbox" class="out-done" ${o.done ? 'checked' : ''}><i></i></label>
    <input class="input out-text" type="text" value="${esc(o.text || '')}" placeholder="مثال: استلام شهادة المطابقة">
    <button class="btn ghost btn-sm out-del" type="button">حذف</button>
  </div>`;
}

function outstandingBlock(data) {
  return `<div class="fgroup">
    <div class="fgroup-title">معلقات الملف <span class="tiny muted">— أي حاجة لسه واقفة</span></div>
    <div id="outRows">${(data.outstanding || []).map(outstandingRow).join('')}</div>
    <button class="btn ghost btn-sm" type="button" id="addOutRow">+ بند معلق</button>
  </div>`;
}

export default function formView({ param, name }) {
  const editing = name === 'edit' && param;
  const src = editing ? store.byId(param) : emptyShipment();
  if (editing && !src) {
    return { title: 'خطأ', html: `<div class="wrap"><div class="empty"><div class="empty-title">الملف مش موجود</div></div></div>` };
  }
  const data = JSON.parse(JSON.stringify(src));

  const groups = GROUPS.map((g) => {
    if (g.custom === 'invoice') return invoiceBlock(data);
    if (g.custom === 'costs') return costsBlock(data);
    if (g.custom === 'outstanding') return outstandingBlock(data);
    return `
    <div class="fgroup">
      <div class="fgroup-title">${esc(g.label)}</div>
      ${g.key === 'file' ? `
        <div class="switch-row" style="padding-top:0">
          <div><div class="field-label" style="margin:0">الملف متوقف</div><div class="tiny muted">أوقف المتابعة بسبب مشكلة</div></div>
          <label class="switch"><input type="checkbox" id="f_onHold" ${data.onHold ? 'checked' : ''}><i></i></label>
        </div>
        <div class="field" id="holdWrap" ${data.onHold ? '' : 'hidden'}>
          <label class="field-label" for="f_holdReason">سبب التوقف</label>
          <input class="input" type="text" id="f_holdReason" value="${esc(data.holdReason || '')}" placeholder="مثال: في انتظار موافقة الجهة الرقابية">
        </div>` : ''}
      ${g.key === 'parties' ? partyLists() : ''}
      ${(g.fields || []).map((fld) => fieldHtml(fld, data[fld.key], data)).join('')}
    </div>`;
  }).join('');

  const html = `
  <form class="form" id="fileForm" novalidate>
    ${groups}
    <div class="form-error" id="formError" hidden></div>
    <div class="btn-row" style="margin:6px 0 18px">
      <button class="btn ghost" type="button" id="cancelBtn">إلغاء</button>
      <button class="btn primary" type="submit">${editing ? 'حفظ التعديلات' : 'حفظ الملف'}</button>
    </div>
    <div class="footnote">البيانات بتتحفظ على الجهاز فقط. المستندات والمراحل تتفعّل من صفحة الملف بعد الحفظ.</div>
  </form>`;

  return {
    title: editing ? 'تعديل ملف' : 'ملف جديد',
    html,
    mount(root) {
      const form = root.querySelector('#fileForm');
      const onHold = root.querySelector('#f_onHold');
      const holdWrap = root.querySelector('#holdWrap');
      onHold.addEventListener('change', () => { holdWrap.hidden = !onHold.checked; });

      /* تعبئة بيانات الطرف من الدليل */
      const fillParty = (kind) => {
        const dir = partyDirectory(kind);
        const nk = kind === 'line' ? 'lineName' : 'fwdName';
        const ck = kind === 'line' ? 'lineContact' : 'fwdContact';
        const pk = kind === 'line' ? 'linePhone' : 'fwdPhone';
        const nameEl = form.querySelector(`[name="${nk}"]`);
        const cEl = form.querySelector(`[name="${ck}"]`);
        const pEl = form.querySelector(`[name="${pk}"]`);
        if (!nameEl || !cEl || !pEl) return;
        const apply = () => {
          const hit = dir.get(nameEl.value.trim());
          if (!hit) return;
          if (!cEl.value) cEl.value = hit.contact;
          if (!pEl.value) pEl.value = hit.phone;
        };
        nameEl.addEventListener('change', apply);
        nameEl.addEventListener('blur', apply);
      };
      fillParty('line');
      fillParty('fwd');

      /* حقول شرطية */
      root.querySelectorAll('[data-showif]').forEach((el) => {
        const key = el.dataset.showif;
        const val = el.dataset.showval;
        const ctrl = form.querySelector(`[name="${key}"]`);
        if (!ctrl) return;
        const sync = () => { el.hidden = String(ctrl.value) !== String(val); };
        ctrl.addEventListener('change', sync);
        sync();
      });

      /* أصناف الفاتورة */
      const invRows = root.querySelector('#invRows');
      const recalcInvoice = () => {
        let total = 0;
        invRows.querySelectorAll('.inv-row').forEach((row) => {
          const t = num(row.querySelector('.inv-qty').value) * num(row.querySelector('.inv-unit').value);
          total += t;
          row.querySelector('.inv-line-total').textContent = t ? plain(t) : '—';
          const w = num(row.querySelector('.inv-weight').value);
          const pk = num(row.querySelector('.inv-packages').value);
          const meta = [w ? `${plain(w)} كجم` : '', pk ? `${plain(pk)} طرد` : ''].filter(Boolean).join(' · ');
          row.querySelector('.inv-line-meta').textContent = meta;
        });
        root.querySelector('#invTotal').textContent = plain(total);
      };
      const bindInvRow = (row) => {
        row.querySelectorAll('input,select').forEach((i) => i.addEventListener('input', recalcInvoice));
        row.querySelector('.inv-del').addEventListener('click', () => { row.remove(); recalcInvoice(); });
        row.querySelector('.inv-more').addEventListener('click', () => {
          const extra = row.querySelector('.inv-extra');
          extra.hidden = !extra.hidden;
        });
        row.querySelectorAll('.inv-type .chip').forEach((chip) => {
          chip.addEventListener('click', () => {
            const t = chip.dataset.set;
            row.dataset.type = t;
            row.querySelectorAll('.inv-type .chip').forEach((c) => c.classList.toggle('on', c.dataset.set === t));
            row.querySelectorAll('.mat-only').forEach((el) => { el.hidden = t !== 'material'; });
            row.querySelectorAll('.spare-only').forEach((el) => { el.hidden = t !== 'spare'; });
          });
        });
      };
      invRows.querySelectorAll('.inv-row').forEach(bindInvRow);
      root.querySelector('#addInvLine').addEventListener('click', () => {
        const wrap = document.createElement('div');
        wrap.innerHTML = invoiceRow({ id: uid(), type: 'material', desc: '', material: '', form: '', qty: '', uom: '', unit: '', currency: data.currency || '', hs: '', origin: '', supplier: '', size: '', pn: '', spec: '', code: '', weight: '', packages: '', packType: '', machine: '', brand: '', partNo: '' });
        const row = wrap.firstElementChild;
        invRows.appendChild(row);
        bindInvRow(row);
        recalcInvoice();
        row.querySelector('.inv-desc').focus();
      });
      recalcInvoice();

      /* التكاليف */
      const recalcCosts = () => {
        let grand = 0;
        const byGroup = {};
        root.querySelectorAll('.cost-block').forEach((block) => {
          const gk = block.dataset.group;
          let sum = 0;
          block.querySelectorAll('.cost-edit').forEach((row) => {
            sum += num(row.querySelector('.cost-amount, .custom-amount').value);
          });
          if (gk) {
            byGroup[gk] = sum;
            const t = block.querySelector('.cost-group-total');
            if (t) t.textContent = plain(sum);
          }
          grand += sum;
        });
        root.querySelectorAll('[data-custom-total]').forEach((el) => {
          const block = el.closest('.cost-block');
          let sum = 0;
          block.querySelectorAll('.custom-amount').forEach((i) => { sum += num(i.value); });
          el.textContent = plain(sum);
        });
        root.querySelector('#grandTotal').textContent = plain(grand) + ' جنيه';
      };
      root.querySelectorAll('.cost-edit input, .cost-edit select').forEach((i) => i.addEventListener('input', recalcCosts));
      const customWrap = root.querySelector('#customCosts');
      const bindCustom = (row) => {
        row.querySelectorAll('input,select').forEach((i) => i.addEventListener('input', recalcCosts));
        row.querySelector('.custom-del').addEventListener('click', () => { row.remove(); recalcCosts(); });
      };
      customWrap.querySelectorAll('.cost-edit').forEach(bindCustom);
      root.querySelector('#addCustomCost').addEventListener('click', () => {
        const wrap = document.createElement('div');
        wrap.innerHTML = customCostRow({ id: uid(), label: '', amount: '', group: 'office' });
        const row = wrap.firstElementChild;
        customWrap.appendChild(row);
        bindCustom(row);
        recalcCosts();
        row.querySelector('.custom-label').focus();
      });
      recalcCosts();

      /* المعلقات */
      const outRows = root.querySelector('#outRows');
      const bindOut = (row) => {
        row.querySelector('.out-del').addEventListener('click', () => row.remove());
      };
      outRows.querySelectorAll('.out-row').forEach(bindOut);
      root.querySelector('#addOutRow').addEventListener('click', () => {
        const wrap = document.createElement('div');
        wrap.innerHTML = outstandingRow({ id: uid(), text: '', done: false });
        const row = wrap.firstElementChild;
        outRows.appendChild(row);
        bindOut(row);
        row.querySelector('.out-text').focus();
      });

      root.querySelector('#cancelBtn').addEventListener('click', () => {
        if (editing) location.hash = `#/file/${src.id}`;
        else location.hash = '#/home';
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const out = { ...data };

        for (const g of GROUPS) {
          for (const fld of g.fields || []) {
            const el = form.querySelector(`[name="${fld.key}"]`);
            if (!el) continue;
            if (fld.type === 'switch') out[fld.key] = el.checked;
            else if (fld.type === 'number') out[fld.key] = el.value === '' ? '' : Number(el.value);
            else out[fld.key] = el.value.trim();
          }
        }
        out.onHold = onHold.checked;
        out.holdReason = (root.querySelector('#f_holdReason') || {}).value || '';

        out.invoiceLines = [...invRows.querySelectorAll('.inv-row')].map((row) => ({
          id: row.dataset.id,
          type: row.dataset.type || 'material',
          machine: row.querySelector('.inv-machine').value.trim(),
          brand: row.querySelector('.inv-brand').value.trim(),
          partNo: row.querySelector('.inv-partno').value.trim(),
          desc: row.querySelector('.inv-desc').value.trim(),
          material: row.querySelector('.inv-material').value.trim(),
          form: row.querySelector('.inv-form').value.trim(),
          size: row.querySelector('.inv-size').value.trim(),
          pn: row.querySelector('.inv-pn').value.trim(),
          spec: row.querySelector('.inv-spec').value.trim(),
          code: row.querySelector('.inv-code').value.trim(),
          weight: row.querySelector('.inv-weight').value === '' ? '' : Number(row.querySelector('.inv-weight').value),
          packages: row.querySelector('.inv-packages').value === '' ? '' : Number(row.querySelector('.inv-packages').value),
          packType: row.querySelector('.inv-packtype').value.trim(),
          qty: row.querySelector('.inv-qty').value === '' ? '' : Number(row.querySelector('.inv-qty').value),
          unit: row.querySelector('.inv-unit').value === '' ? '' : Number(row.querySelector('.inv-unit').value),
          currency: row.querySelector('.inv-cur').value,
          hs: row.querySelector('.inv-hs').value.trim(),
          uom: row.querySelector('.inv-uom').value.trim(),
          origin: row.querySelector('.inv-origin').value.trim(),
          supplier: row.querySelector('.inv-supplier').value.trim(),
        })).filter((l) => l.desc || l.material || l.form || l.qty || l.unit);

        const costs = {};
        root.querySelectorAll('.cost-edit[data-cost]').forEach((row) => {
          const key = row.dataset.cost;
          const kindEl = row.querySelector('.cost-party-kind');
          const nameEl = row.querySelector('.cost-party-name');
          costs[key] = {
            amount: num(row.querySelector('.cost-amount').value),
            label: row.querySelector('.cost-label').value.trim(),
            party: kindEl ? kindEl.value : '',
            partyName: nameEl ? nameEl.value.trim() : '',
          };
        });
        out.costs = costs;
        out.customCosts = [...customWrap.querySelectorAll('.cost-edit')].map((row) => ({
          id: row.dataset.custom,
          label: row.querySelector('.custom-label').value.trim(),
          amount: num(row.querySelector('.custom-amount').value),
          group: row.querySelector('.custom-group').value,
        })).filter((c) => c.label || c.amount);

        out.outstanding = [...outRows.querySelectorAll('.out-row')].map((row) => ({
          id: row.dataset.id,
          text: row.querySelector('.out-text').value.trim(),
          done: row.querySelector('.out-done').checked,
        })).filter((o) => o.text);

        const errEl = root.querySelector('#formError');
        const missing = [];
        for (const g of GROUPS) for (const fld of g.fields || []) {
          if (fld.req && !out[fld.key]) missing.push(fld.label);
        }
        if (missing.length) {
          errEl.hidden = false;
          errEl.textContent = `مطلوب: ${missing.join('، ')}`;
          window.scrollTo(0, 0);
          return;
        }
        if (!editing) {
          out.docs = data.docs;
          out.stages = data.stages;
        }
        if (editing) store.addLog(out, 'تم تعديل بيانات الملف');
        const saved = await store.save(out);
        toast(editing ? 'تم حفظ التعديلات' : 'تم إنشاء الملف');
        location.hash = `#/file/${saved.id}`;
      });
    },
  };
}
