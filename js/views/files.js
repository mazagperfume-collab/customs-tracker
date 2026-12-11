/* ============================================================
   قائمة الملفات + بحث وتصفية
   ============================================================ */

import * as store from '../store.js';
import { freeDaysInfo, missingDocs, stageInfo, isActive, releaseLabel } from '../calc.js';
import { fileRow } from './home.js';
import { APP, RELEASE_TYPES } from '../schema.js';
import { esc } from '../util.js';

const FILTERS = [
  { key: 'all', label: 'الكل', test: () => true },
  { key: 'critical', label: '3 أيام أو أقل', test: (f) => { const d = freeDaysInfo(f); return d.known && d.daysLeft <= APP.warnDays; } },
  { key: 'docs', label: 'وثائق ناقصة', test: (f) => missingDocs(f).length > 0 && isActive(f) },
  { key: 'stuck', label: 'متوقف', test: (f) => stageInfo(f).stuck || f.onHold },
  { key: 'open', label: 'مفتوح', test: (f) => isActive(f) },
  { key: 'done', label: 'تم التسليم', test: (f) => stageInfo(f).done },
];

let filter = 'all';
let query = '';
let release = '';

export default function files() {
  const all = store.sorted();
  const test = (FILTERS.find((f) => f.key === filter) || FILTERS[0]).test;
  const q = query.trim().toLowerCase();
  const list = all.filter((f) => {
    if (!test(f)) return false;
    if (release && releaseLabel(f) !== release) return false;
    if (!q) return true;
    const hay = [f.fileNo, f.supplier, f.officeName, f.officeContact, f.ownerName, f.poNo, f.blNo, f.acidNo, f.goodsDesc, f.port, f.hsCode, f.declNo, f.importerName,
      ...(f.invoiceLines || []).flatMap((l) => [l.desc, l.material, l.form, l.machine, l.brand, l.partNo, l.origin, l.supplier])]
      .filter(Boolean).join(' ').toLowerCase();
    return hay.includes(q);
  });

  const html = `
  <div class="search">
    <input id="q" type="search" placeholder="ابحث برقم الملف، العميل، البوليصة، ACID…" value="${esc(query)}" autocomplete="off">
  </div>
  <div class="release-filter">
    <select class="select" id="releaseFilter">
      <option value="">كل أنواع الإفراج</option>
      ${RELEASE_TYPES.map((r) => `<option value="${esc(r)}" ${release === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}
    </select>
  </div>
  <div class="chips">
    ${FILTERS.map((f) => `<button class="chip ${f.key === filter ? 'on' : ''}" type="button" data-filter="${f.key}">${esc(f.label)}</button>`).join('')}
  </div>
  <div class="wrap" style="padding-top:0">
    ${list.length ? list.map(fileRow).join('') : `
      <div class="empty">
        <div class="empty-title">مفيش نتائج</div>
        <div class="small">جرّب بحث أو تصفية تانية</div>
        <a class="btn primary" href="#/new">ملف جديد</a>
      </div>`}
    <div class="footnote">${all.length} ملف محفوظ على الجهاز</div>
  </div>`;

  return {
    title: 'الملفات',
    actions: [{ label: 'ملف جديد', icon: 'plus', onClick: () => (location.hash = '#/new') }],
    html,
    mount(root) {
      const input = root.querySelector('#q');
      input.addEventListener('input', () => {
        query = input.value;
        const pos = input.selectionStart;
        const y = window.scrollY;
        const view = document.getElementById('view');
        const fresh = files();
        view.innerHTML = fresh.html;
        fresh.mount(view);
        const again = view.querySelector('#q');
        again.focus();
        again.setSelectionRange(pos, pos);
        window.scrollTo(0, y);
      });
      const relSel = root.querySelector('#releaseFilter');
      if (relSel) relSel.addEventListener('change', () => {
        release = relSel.value;
        const view = document.getElementById('view');
        const fresh = files();
        view.innerHTML = fresh.html;
        fresh.mount(view);
      });
      root.querySelectorAll('[data-filter]').forEach((b) => {
        b.addEventListener('click', () => {
          filter = b.dataset.filter;
          const view = document.getElementById('view');
          const fresh = files();
          view.innerHTML = fresh.html;
          fresh.mount(view);
        });
      });
    },
  };
}
