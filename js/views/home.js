/* ============================================================
   الرئيسية — ما يحتاج انتباه الآن
   ============================================================ */

import * as store from '../store.js';
import { issues, freeDaysInfo, stageInfo, missingDocs, statusLabel, isActive, costsTotal, releaseLabel, overdueFollowups, openFollowups, distinctOrigins } from '../calc.js';
import { esc, money, daysPhrase, docsPhrase } from '../util.js';
import { APP } from '../schema.js';
import { canPrompt, isStandalone, promptInstall, isIOS } from '../install.js';
import { guaranteesSummary } from './guarantees.js';

function alertRow(item) {
  const f = item.file;
  const cls = item.sev === 0 ? 'sev0' : item.sev === 1 ? 'sev1' : 'sev2';
  const when = f.arrivalDate ? esc(f.port || '') : '';
  return `
    <button class="alert ${cls}" type="button" data-go="#/file/${esc(f.id)}">
      <div class="alert-main">
        <div class="alert-title">${esc(item.label)}</div>
        <div class="alert-sub ellipsis">${esc(f.fileNo || 'بدون رقم')} · ${esc(f.supplier || 'بدون مورد')}</div>
        <div class="alert-sub">${esc(item.detail)}</div>
      </div>
      <span class="alert-end">فتح ›</span>
    </button>`;
}

export default function home() {
  const files = store.state.files;
  const active = files.filter(isActive);
  const all = [];
  for (const f of active) for (const i of issues(f)) all.push({ ...i, file: f });
  all.sort((a, b) => a.sev - b.sev);

  const critical = active.filter((f) => {
    const fd = freeDaysInfo(f);
    return fd.known && fd.daysLeft <= APP.warnDays;
  }).length;
  const missing = active.filter((f) => missingDocs(f).length > 0).length;
  const stuck = active.filter((f) => stageInfo(f).stuck || f.onHold).length;
  const lateOffice = active.filter((f) => overdueFollowups(f).length > 0).length;
  const waitingOffice = active.reduce((n, f) => n + openFollowups(f).length, 0);
  const costs = files.reduce((sum, f) => sum + costsTotal(f), 0);

  const recent = store.sorted().slice(0, 5);

  const html = `
  <div class="wrap">
    ${canPrompt() && !isStandalone() ? `<button class="alert sev2" type="button" id="installBtn" style="align-items:center">
      <div class="alert-main"><div class="alert-title">ثبّت التطبيق على الشاشة الرئيسية</div>
      <div class="alert-sub">يشتغل بدون إنترنت، وبياناتك محفوظة على الجهاز</div></div>
      <span class="alert-end">تثبيت ›</span></button>` : ''}

    <section class="section">
      <div class="section-head">
        <h2 class="section-title">يحتاج انتباهك الآن</h2>
        ${all.length ? `<a class="section-link" href="#/files">كل الملفات</a>` : ''}
      </div>
      ${all.length ? all.slice(0, 8).map(alertRow).join('') : `
        <div class="card card-pad empty">
          <div class="empty-title">مفيش حاجة متأخرة</div>
          <div class="small">${active.length ? 'كل الملفات المفتوحة تحت السيطرة' : 'ابدأ بإضافة أول ملف جمركي'}</div>
          ${active.length ? '' : '<a class="btn primary" href="#/new">ملف جديد</a>'}
        </div>`}
    </section>

    ${(() => {
      const sum = guaranteesSummary(store.state.guarantees || []);
      const tied = Object.entries(sum.outstanding).map(([c, v]) => money(v, c)).join(' · ');
      if (!sum.countAll) return '';
      return `<section class="section">
        <div class="section-head"><h2 class="section-title">الضمانات المربوطة</h2>
          <a class="section-link" href="#/guarantees">السجل</a></div>
        <a class="card card-pad" href="#/guarantees" style="display:flex;justify-content:space-between;align-items:center;text-decoration:none;color:inherit">
          <div><div class="stat-label">${sum.countOut} ضمان ساري</div>
            <div class="strong num" style="font-size:16px">${esc(tied || '0')}</div></div>
          ${sum.expiring.length ? `<span class="badge danger">${sum.expiring.length} محتاج متابعة</span>` : `<span class="badge ok">كله سليم</span>`}
        </a>
      </section>`;
    })()}

    <section class="section">
      <div class="section-head"><h2 class="section-title">نظرة سريعة</h2></div>
      <div class="stat-grid">
        <div class="stat"><div class="stat-label">ملفات مفتوحة</div><div class="stat-value">${active.length}</div></div>
        <div class="stat"><div class="stat-label">3 أيام أو أقل</div><div class="stat-value ${critical ? 'danger' : ''}">${critical}</div></div>
        <div class="stat"><div class="stat-label">وثائق ناقصة</div><div class="stat-value ${missing ? 'warn' : ''}">${missing}</div></div>
        <div class="stat"><div class="stat-label">مكتب متأخر</div><div class="stat-value ${lateOffice ? 'danger' : ''}">${lateOffice}</div></div>
      </div>
      <div class="card card-pad" style="margin-top:8px;display:flex;justify-content:space-between;align-items:center">
        <div><div class="stat-label">${waitingOffice ? `${waitingOffice} متابعة بانتظار رد المكتب · ` : ''}إجمالي التكاليف المسجلة</div>
        <div class="strong num" style="font-size:16px">${esc(money(costs, APP.currency))}</div></div>
        <a class="btn ghost btn-sm" href="#/files">التفاصيل</a>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2 class="section-title">أحدث الملفات</h2>
        <a class="section-link" href="#/files">الكل</a>
      </div>
      ${recent.length ? recent.map(fileRow).join('') : `<div class="card card-pad small muted">لسه مفيش ملفات.</div>`}
    </section>
  </div>`;

  return {
    title: 'تخليص',
    actions: [{ label: 'ملف جديد', icon: 'plus', onClick: () => (location.hash = '#/new') }],
    html,
    mount(root) {
      root.querySelectorAll('[data-go]').forEach((el) => {
        el.addEventListener('click', () => (location.hash = el.dataset.go));
      });
      const ib = root.querySelector('#installBtn');
      if (ib) ib.addEventListener('click', async () => {
        const ok = await promptInstall();
        if (ok) location.reload();
      });
    },
  };
}

export function fileRow(f) {
  const fd = freeDaysInfo(f);
  const st = stageInfo(f);
  const label = statusLabel(f);
  const daysBadge = fd.known
    ? fd.daysLeft < 0
      ? `<span class="badge danger">تأخير ${daysPhrase(fd.late)}</span>`
      : fd.daysLeft <= APP.warnDays
        ? `<span class="badge warn">متبقي ${daysPhrase(fd.daysLeft)}</span>`
        : `<span class="badge">متاح ${daysPhrase(fd.daysLeft)}</span>`
    : '';
  const miss = missingDocs(f).length;
  return `
  <a class="file-row" href="#/file/${esc(f.id)}">
    <div class="file-top">
      <span class="file-no">${esc(f.fileNo || 'بدون رقم')}</span>
      <span class="badge ${label.key === 'done' ? 'ok' : label.key === 'hold' ? 'danger' : 'brand'}">${esc(label.label)}</span>
      <span style="margin-inline-start:auto" class="tiny muted">${esc(f.port || '')}</span>
    </div>
    <div class="file-client">${esc(f.supplier || 'بدون مورد')}${f.officeName ? ' · ' + esc(f.officeName) : ''}</div>
    <div class="file-meta">
      ${releaseLabel(f) ? `<span class="badge">${esc(releaseLabel(f))}</span>` : ''}
      ${distinctOrigins(f).length ? `<span class="badge">${esc(distinctOrigins(f).join(' · '))}</span>` : ''}
      ${daysBadge}
      ${miss ? `<span class="badge warn">${miss} ${docsPhrase(miss)}</span>` : `<span class="badge ok">المستندات كاملة</span>`}
      ${st.stuck ? `<span class="badge danger">متوقف ${daysPhrase(st.sinceCurrent)}</span>` : ''}
    </div>
    <div class="file-progress">
      <div class="progress ${st.done ? 'done' : ''}"><i style="width:${st.progress}%"></i></div>
      <div class="tiny muted" style="margin-top:4px">${st.current ? esc(st.current.label) : 'لم تبدأ المراحل'} · ${st.progress}%</div>
    </div>
  </a>`;
}
