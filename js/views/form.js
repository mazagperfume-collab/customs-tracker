/* ============================================================
   نموذج إضافة / تعديل ملف
   ============================================================ */

import * as store from '../store.js';
import { GROUPS, emptyShipment, STAGES, DOCS } from '../schema.js';
import { esc, toast } from '../util.js';

function fieldHtml(f, value) {
  const id = `f_${f.key}`;
  const v = value === undefined || value === null ? '' : value;
  if (f.type === 'select') {
    const opts = (f.options || []).map((o) => `<option value="${esc(o)}" ${String(v) === String(o) ? 'selected' : ''}>${esc(o)}</option>`).join('');
    return `<div class="field">
      <label class="field-label" for="${id}">${esc(f.label)}${f.req ? ' <span class="req">*</span>' : ''}</label>
      <select class="select" id="${id}" name="${f.key}"><option value="">— اختر —</option>${opts}</select>
    </div>`;
  }
  if (f.type === 'textarea') {
    return `<div class="field">
      <label class="field-label" for="${id}">${esc(f.label)}${f.req ? ' <span class="req">*</span>' : ''}</label>
      <textarea class="textarea" id="${id}" name="${f.key}" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea>
    </div>`;
  }
  if (f.type === 'switch') {
    return `<div class="switch-row">
      <span class="field-label" style="margin:0">${esc(f.label)}</span>
      <label class="switch"><input type="checkbox" id="${id}" name="${f.key}" ${v ? 'checked' : ''}><i></i></label>
    </div>`;
  }
  const inputType = f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : 'text';
  const extra = f.type === 'number' ? ' inputmode="decimal" step="any"' : '';
  return `<div class="field">
    <label class="field-label" for="${id}">${esc(f.label)}${f.unit ? ` <span class="unit">(${esc(f.unit)})</span>` : ''}${f.req ? ' <span class="req">*</span>' : ''}</label>
    <input class="input" type="${inputType}" id="${id}" name="${f.key}" value="${esc(v)}" placeholder="${esc(f.ph || '')}"${extra}>
  </div>`;
}

export default function formView({ param, name }) {
  const editing = name === 'edit' && param;
  const f = editing ? store.byId(param) : emptyShipment();
  if (editing && !f) {
    return { title: 'خطأ', html: `<div class="wrap"><div class="empty"><div class="empty-title">الملف مش موجود</div></div></div>` };
  }
  const data = editing ? JSON.parse(JSON.stringify(f)) : f;

  const groups = GROUPS.map((g) => `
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
      ${g.fields.map((fld) => fieldHtml(fld, data[fld.key])).join('')}
    </div>`).join('');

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
      root.querySelector('#cancelBtn').addEventListener('click', () => {
        if (editing) location.hash = `#/file/${f.id}`;
        else location.hash = '#/home';
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const out = { ...data };
        for (const g of GROUPS) {
          for (const fld of g.fields) {
            const el = form.querySelector(`[name="${fld.key}"]`);
            if (!el) continue;
            if (fld.type === 'switch') out[fld.key] = el.checked;
            else if (fld.type === 'number') out[fld.key] = el.value === '' ? '' : Number(el.value);
            else out[fld.key] = el.value.trim();
          }
        }
        out.onHold = onHold.checked;
        out.holdReason = (root.querySelector('#f_holdReason') || {}).value || '';

        const errEl = root.querySelector('#formError');
        const missing = [];
        for (const g of GROUPS) for (const fld of g.fields) {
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
