/* ============================================================
   المرفقات: صور وملفات PDF محفوظة على الجهاز
   ============================================================ */

import * as store from '../store.js';
import { esc, toast } from '../util.js';

export function attachmentsBlock(list, label = 'المرفقات') {
  const rows = (list || []).map(attRow).join('');
  return `<div class="fgroup-title" style="margin-top:10px">${esc(label)}</div>
    <div class="att-list" data-attlist>${rows || '<div class="tiny muted">مفيش مرفقات.</div>'}</div>
    <label class="btn ghost btn-sm" style="display:inline-flex;margin-top:6px;cursor:pointer">
      + صورة أو PDF
      <input type="file" accept="image/*,application/pdf" multiple hidden class="att-input">
    </label>`;
}

function attRow(a) {
  const size = a.size ? `${Math.round(a.size / 1024)} ك.ب` : '';
  return `<div class="att-row" data-att="${esc(a.id)}">
    <span class="att-name">${esc(a.name)}${size ? ` <span class="tiny muted">· ${size}</span>` : ''}</span>
    <button class="btn ghost btn-sm att-open" type="button">فتح</button>
    <button class="btn ghost btn-sm att-del" type="button">حذف</button>
  </div>`;
}

export function bindAttachments(scope, getRecord) {
  const listEl = scope.querySelector('[data-attlist]');
  const input = scope.querySelector('.att-input');
  const rec = () => getRecord();
  const refresh = () => {
    if (!listEl) return;
    const list = rec().attachments || [];
    listEl.innerHTML = list.map(attRow).join('') || '<div class="tiny muted">مفيش مرفقات.</div>';
    bindRows();
  };
  const bindRows = () => {
    listEl.querySelectorAll('.att-row').forEach((row) => {
      const id = row.dataset.att;
      row.querySelector('.att-open').addEventListener('click', async () => {
        const url = await store.attachmentUrl(id);
        if (!url) { toast('الملف مش موجود', 'error'); return; }
        window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      });
      row.querySelector('.att-del').addEventListener('click', async () => {
        await store.removeAttachment(id);
        const r = rec();
        r.attachments = (r.attachments || []).filter((a) => a.id !== id);
        refresh();
      });
    });
  };
  if (input) {
    input.addEventListener('change', async () => {
      const files = [...(input.files || [])];
      if (!files.length) return;
      const r = rec();
      if (!Array.isArray(r.attachments)) r.attachments = [];
      for (const f of files) {
        if (f.size > 12 * 1024 * 1024) { toast(`${f.name}: أكبر من 12 ميجا`, 'error'); continue; }
        const meta = await store.saveAttachment(f);
        r.attachments.push(meta);
      }
      input.value = '';
      refresh();
      toast('تم إضافة المرفق');
    });
  }
  bindRows();
}

export function attachmentsView(list) {
  if (!list || !list.length) return '';
  return `<div class="att-list">${list.map((a) => `<button class="att-row" type="button" data-openatt="${esc(a.id)}">
    <span class="att-name">${esc(a.name)}</span><span class="tiny muted">فتح ›</span>
  </button>`).join('')}</div>`;
}

export function bindAttachmentsView(scope) {
  scope.querySelectorAll('[data-openatt]').forEach((b) => {
    b.addEventListener('click', async () => {
      const url = await store.attachmentUrl(b.dataset.openatt);
      if (!url) { toast('الملف مش موجود', 'error'); return; }
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });
  });
}
