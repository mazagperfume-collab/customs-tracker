/* ============================================================
   الإعدادات: نسخ احتياطي، استيراد، بيانات تجريبية
   ============================================================ */

import * as store from '../store.js';
import { APP, DOCS, STAGES, GROUPS } from '../schema.js';
import { esc, toast, confirmSheet, openSheet } from '../util.js';
import { canPrompt, isStandalone, promptInstall, isIOS } from '../install.js';

export default function settings() {
  const count = store.state.files.length;
  const html = `
  <div class="wrap">
    <section class="section">
      <div class="section-head"><h2 class="section-title">البيانات</h2></div>
      <div class="list-card">
        <button class="row-link" type="button" id="exportBtn">
          <span>تصدير نسخة احتياطية</span><span class="chev">›</span>
        </button>
        <button class="row-link" type="button" id="importBtn">
          <span>استيراد من ملف</span><span class="chev">›</span>
        </button>
        <button class="row-link" type="button" id="demoBtn">
          <span>إضافة ملفات تجريبية</span><span class="chev">›</span>
        </button>
        <button class="row-link" type="button" id="clearBtn" style="color:#b3261e">
          <span>حذف كل الملفات</span><span class="chev">›</span>
        </button>
      </div>
      <div class="footnote">${count} ملف محفوظ على هذا الجهاز. البيانات مش بتترفع على أي سيرفر — التصدير هو طريقتك لنقلها أو الاحتفاظ بنسخة.</div>
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title">التطبيق</h2></div>
      <div class="list-card">
        ${isStandalone() ? `<div class="row-link"><span>مثبّت على الشاشة الرئيسية</span><span class="badge ok">مثبّت</span></div>`
          : `<button class="row-link" type="button" id="installBtn"><span>تثبيت على الشاشة الرئيسية</span><span class="chev">›</span></button>`}
        <div class="row-link"><span>يعمل بدون إنترنت</span><span class="badge ok">نعم</span></div>
        <div class="row-link"><span>الإصدار</span><span class="tiny muted">1.0</span></div>
      </div>
      ${!isStandalone() && isIOS() ? '<div class="footnote">على iPhone: افتح الصفحة في Safari ثم زر المشاركة ← «إضافة إلى الشاشة الرئيسية».</div>' : ''}
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title">بنية الملف</h2></div>
      <div class="list-card">
        <div class="row-link"><span>حقول الملف</span><span class="tiny muted">${GROUPS.reduce((n, g) => n + (g.fields || []).length, 0)}</span></div>
        <div class="row-link"><span>المستندات</span><span class="tiny muted">${DOCS.length}</span></div>
        <div class="row-link"><span>المراحل</span><span class="tiny muted">${STAGES.length}</span></div>
        <div class="row-link"><span>تحذير الأيام</span><span class="tiny muted">${APP.warnDays} أيام أو أقل</span></div>
      </div>
      <div class="footnote">تخليص — أداة متابعة ملفات التخليص الجمركي. كل الحسابات تقديرية وتعتمد على البيانات المسجلة.</div>
    </section>
  </div>
  <input type="file" id="importFile" accept="application/json,.json" hidden>`;

  return {
    title: 'الإعدادات',
    html,
    mount(root) {
      root.querySelector('#exportBtn').addEventListener('click', () => {
        const payload = store.exportPayload();
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = store.exportFileName();
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        toast('تم تصدير نسخة احتياطية');
      });

      const input = root.querySelector('#importFile');
      root.querySelector('#importBtn').addEventListener('click', () => input.click());
      input.addEventListener('change', async () => {
        const file = input.files && input.files[0];
        if (!file) return;
        try {
          const text = await file.text();
          const payload = JSON.parse(text);
          const n = await store.importPayload(payload);
          toast(`تم استيراد ${n} ملف`);
        } catch (err) {
          toast('الملف غير صالح', 'error');
        }
        input.value = '';
      });

      root.querySelector('#demoBtn').addEventListener('click', async () => {
        const n = await store.seedDemo();
        toast(`تمت إضافة ${n} ملفات تجريبية`);
        location.hash = '#/home';
      });

      root.querySelector('#clearBtn').addEventListener('click', async () => {
        const ok = await confirmSheet('حذف كل الملفات من هذا الجهاز؟ صدّر نسخة أولاً لو محتاجها.', 'حذف الكل');
        if (ok) {
          await store.removeAll();
          toast('تم حذف كل الملفات');
        }
      });

      const ib = root.querySelector('#installBtn');
      if (ib) ib.addEventListener('click', async () => {
        if (canPrompt()) {
          const ok = await promptInstall();
          if (ok) toast('تم التثبيت');
        } else if (isIOS()) {
          openSheet({
            title: 'التثبيت على iPhone',
            body: '<p class="confirm-text">افتح الصفحة في Safari، اضغط زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية».</p>',
            actions: [{ label: 'تمام', kind: 'primary', onClick: () => {} }],
          });
        } else {
          openSheet({
            title: 'التثبيت',
            body: '<p class="confirm-text">من قائمة المتصفح (⋮) اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</p>',
            actions: [{ label: 'تمام', kind: 'primary', onClick: () => {} }],
          });
        }
      });
    },
  };
}
