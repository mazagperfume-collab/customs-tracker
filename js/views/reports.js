/* ============================================================
   التقارير: التكاليف لكل مكتب تخليص + تصفية + تصدير
   ============================================================ */

import * as store from '../store.js';
import { APP, PORTS, RELEASE_TYPES } from '../schema.js';
import { groupTotals, statusLabel, stageInfo, distinctSuppliers, distinctOrigins, releaseLabel, isActive, costRows } from '../calc.js';
import { esc, money, plain, fmtDate, todayISO, toast } from '../util.js';
import { guaranteesSummary } from './guarantees.js';
import { settlementsSummary } from './settlements.js';

const F = { from: '', to: '', office: '', supplier: '', text: '', port: '', release: '', status: '', sort: 'total', line: '', fwd: '', groupBy: 'office', showFilters: false };
const GROUP_LABELS = { office: 'مكتب التخليص', line: 'الخط الملاحي', fwd: 'وكيل الشحن' };
const GROUP_KEYS = { office: 'officeName', line: 'lineName', fwd: 'fwdName' };
let openOffices = new Set();

function fileDate(f) {
  return f.arrivalDate || (f.createdAt || '').slice(0, 10) || '';
}

function matches(f) {
  const d = fileDate(f);
  if (F.from && d && d < F.from) return false;
  if (F.to && d && d > F.to) return false;
  if (F.from && !d) return false;
  if (F.office && (f.officeName || '') !== F.office) return false;
  if (F.line && (f.lineName || '') !== F.line) return false;
  if (F.fwd && (f.fwdName || '') !== F.fwd) return false;
  if (F.supplier && !distinctSuppliers(f).includes(F.supplier)) return false;
  if (F.port && (f.port || '') !== F.port) return false;
  if (F.release && releaseLabel(f) !== F.release) return false;
  if (F.status === 'open' && !isActive(f)) return false;
  if (F.status === 'done' && !stageInfo(f).done) return false;
  if (F.status === 'hold' && !f.onHold) return false;
  if (F.text) {
    const q = F.text.trim().toLowerCase();
    const hay = (f.invoiceLines || []).map((l) => [l.desc, l.material, l.form, l.machine, l.brand, l.partNo].filter(Boolean).join(' ')).join(' ').toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

/* تجميع حسب الخط أو الوكيل: الإجمالي هو رسوم ذلك الطرف فقط */
function aggregateParty(files, kind) {
  const map = new Map();
  for (const f of files) {
    const parts = {};
    for (const r of costRows(f)) {
      if (r.group !== 'carrier' || !r.amount) continue;
      const isFwd = r.party === 'fwd';
      if (kind === 'line' && isFwd) continue;
      if (kind === 'fwd' && !isFwd) continue;
      const name = r.partyName || (isFwd ? f.fwdName : f.lineName) || 'غير محدد';
      parts[name] = (parts[name] || 0) + r.amount;
    }
    const own = kind === 'line' ? f.lineName : f.fwdName;
    if (own && parts[own] === undefined) parts[own] = 0;
    for (const [name, amt] of Object.entries(parts)) {
      const row = map.get(name) || { office: name, count: 0, gov: 0, port: 0, officeFee: 0, carrier: 0, fines: 0, total: 0, files: [] };
      row.count += 1;
      row.carrier += amt;
      row.total += amt;
      row.files.push(f);
      map.set(name, row);
    }
  }
  return [...map.values()];
}

function aggregate(files, keyField) {
  if (keyField === 'lineName' || keyField === 'fwdName') return aggregateParty(files, keyField === 'lineName' ? 'line' : 'fwd');
  const map = new Map();
  for (const f of files) {
    const key = f[keyField] || (keyField === 'officeName' ? 'بدون مكتب' : 'غير محدد');
    const t = groupTotals(f);
    const row = map.get(key) || { office: key, count: 0, gov: 0, port: 0, officeFee: 0, carrier: 0, fines: 0, total: 0, files: [] };
    row.count += 1;
    row.gov += t.gov || 0;
    row.port += t.port || 0;
    row.officeFee += t.office || 0;
    row.carrier += t.carrier || 0;
    row.fines += t.fines || 0;
    row.total += (t.gov || 0) + (t.port || 0) + (t.office || 0) + (t.carrier || 0) + (t.fines || 0);
    row.files.push(f);
    map.set(key, row);
  }
  const rows = [...map.values()];
  if (F.sort === 'count') rows.sort((a, b) => b.count - a.count);
  else if (F.sort === 'name') rows.sort((a, b) => a.office.localeCompare(b.office, 'ar'));
  else rows.sort((a, b) => b.total - a.total);
  return rows;
}

function options(list, value, label) {
  return `<option value="">${label}</option>` + list.map((v) => `<option value="${esc(v)}" ${value === v ? 'selected' : ''}>${esc(v)}</option>`).join('');
}

function activeFilters() {
  return ['from', 'to', 'office', 'supplier', 'text', 'port', 'release', 'status', 'line', 'fwd'].filter((k) => F[k]).length;
}

function csvCell(v) {
  const s = String(v === null || v === undefined ? '' : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function buildCsv(files, offices) {
  const head = ['المكتب', 'الخط الملاحي', 'وكيل الشحن', 'رقم الملف', 'تاريخ الوصول', 'الموردون', 'بلد المنشأ', 'الميناء', 'نوع الإفراج', 'الحالة', 'الرسوم الحكومية', 'الميناء والمناولة', 'أتعاب المكتب', 'الخط والوكيل', 'الغرامات', 'الإجمالي'];
  const rows = [head];
  for (const f of files) {
    const t = groupTotals(f);
    rows.push([
      f.officeName || 'بدون مكتب',
      f.lineName || '',
      f.fwdName || '',
      f.fileNo || '',
      fileDate(f),
      distinctSuppliers(f).join(' / '),
      distinctOrigins(f).join(' / '),
      f.port || '',
      releaseLabel(f),
      statusLabel(f).label,
      t.gov || 0,
      t.port || 0,
      t.office || 0,
      t.carrier || 0,
      t.fines || 0,
      (t.gov || 0) + (t.port || 0) + (t.office || 0) + (t.carrier || 0) + (t.fines || 0),
    ]);
  }
  for (const o of offices) {
    rows.push(['إجمالي ' + o.office, '', '', '', '', '', '', '', '', '', o.gov, o.port, o.officeFee, o.carrier || 0, o.fines, o.total]);
  }
  return '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export default function reports() {
  const all = store.state.files;
  const filtered = all.filter(matches);
  const groupKey = GROUP_KEYS[F.groupBy] || 'officeName';
  const groupLabel = GROUP_LABELS[F.groupBy] || 'مكتب التخليص';
  const offices = aggregate(filtered, groupKey);

  const officesList = [...new Set(all.map((f) => f.officeName || 'بدون مكتب'))].sort();
  const suppliers = [...new Set(all.flatMap((f) => distinctSuppliers(f)))].sort();
  const ports = [...new Set(all.map((f) => f.port).filter(Boolean))];
  const releases = [...new Set(all.map((f) => releaseLabel(f)).filter(Boolean))];
  const lines = [...new Set(all.map((f) => f.lineName).filter(Boolean))].sort();
  const fwds = [...new Set(all.map((f) => f.fwdName).filter(Boolean))].sort();

  const grand = offices.reduce((a, o) => ({
    count: a.count + o.count, gov: a.gov + o.gov, port: a.port + o.port,
    officeFee: a.officeFee + o.officeFee, carrier: a.carrier + o.carrier, fines: a.fines + o.fines, total: a.total + o.total,
  }), { count: 0, gov: 0, port: 0, officeFee: 0, carrier: 0, fines: 0, total: 0 });

  const officeRows = offices.map((o) => {
    const open = openOffices.has(o.office);
    return `<div class="rep-office">
      <button class="rep-row" type="button" data-office="${esc(o.office)}">
        <span class="rep-name">${esc(o.office)}</span>
        <span class="rep-count">${o.count} شحنة</span>
        <span class="rep-total num">${esc(plain(o.total))}</span>
      </button>
      ${open ? `<div class="rep-detail">
        <div class="rep-kv"><span>الرسوم والضرائب الحكومية</span><span class="num">${esc(plain(o.gov))}</span></div>
        <div class="rep-kv"><span>الميناء والمناولة</span><span class="num">${esc(plain(o.port))}</span></div>
        <div class="rep-kv"><span>أتعاب المكتب والمصاريف الأخرى</span><span class="num">${esc(plain(o.officeFee))}</span></div>
        <div class="rep-kv"><span>الخط الملاحي ووكيل الشحن</span><span class="num">${esc(plain(o.carrier || 0))}</span></div>
        <div class="rep-kv fines"><span>الغرامات والجزاءات</span><span class="num">${esc(plain(o.fines))}</span></div>
        <div class="rep-kv total"><span>الإجمالي</span><span class="num">${esc(plain(o.total))}</span></div>
        <div class="rep-files">
          ${o.files.map((f) => `<a class="rep-file" href="#/file/${esc(f.id)}">
            <span>${esc(f.fileNo || 'بدون رقم')}</span>
            <span class="tiny muted">${esc(distinctSuppliers(f).join(' · ') || '')}${f.port ? ' · ' + esc(f.port) : ''}</span>
            <span class="num">${esc(plain((groupTotals(f).gov || 0) + (groupTotals(f).port || 0) + (groupTotals(f).office || 0) + (groupTotals(f).carrier || 0) + (groupTotals(f).fines || 0)))}</span>
          </a>`).join('')}
        </div>
      </div>` : ''}
    </div>`;
  }).join('');

  const html = `
  <div class="wrap">
    <div class="print-only print-head">
      <h1>تقرير تكاليف التخليص</h1>
      <div>${F.from || F.to ? `الفترة: ${esc(F.from || 'البداية')} — ${esc(F.to || 'اليوم')}` : 'كل الفترات'} · ${new Date().toLocaleDateString('ar-EG')}</div>
    </div>

    <section class="section noprint">
      <div class="section-head">
        <button class="filter-toggle" type="button" id="toggleFilters">تصفية ${F.showFilters ? '▲' : '▾'}${activeFilters() ? ' · ' + activeFilters() + ' مفعّل' : ''}</button>
        ${F.showFilters ? `<button class="section-link" type="button" id="clearFilters">مسح</button>` : ''}
      </div>
      <div class="filters" ${F.showFilters ? '' : 'hidden'}>
        <div class="filter-row">
          <div class="field"><label class="field-label">من تاريخ</label>
            <input class="input" type="date" id="rFrom" value="${esc(F.from)}"></div>
          <div class="field"><label class="field-label">إلى تاريخ</label>
            <input class="input" type="date" id="rTo" value="${esc(F.to)}"></div>
        </div>
        <div class="field"><label class="field-label">مكتب التخليص</label>
          <select class="select" id="rOffice">${options(officesList, F.office, 'كل المكاتب')}</select></div>
        <div class="field"><label class="field-label">الخط الملاحي</label>
          <select class="select" id="rLine">${options(lines, F.line, 'كل الخطوط')}</select></div>
        <div class="field"><label class="field-label">وكيل الشحن</label>
          <select class="select" id="rFwd">${options(fwds, F.fwd, 'كل الوكلاء')}</select></div>
        <div class="field"><label class="field-label">المورد</label>
          <select class="select" id="rSupplier">${options(suppliers, F.supplier, 'كل الموردين')}</select></div>
        <div class="field"><label class="field-label">مادة أو ماكينة</label>
          <input class="input" type="text" id="rText" placeholder="PVC، سحب مواسير، رقم قطعة…" value="${esc(F.text)}"></div>
        <div class="filter-row">
          <div class="field"><label class="field-label">الميناء</label>
            <select class="select" id="rPort">${options(ports, F.port, 'كل المواني')}</select></div>
          <div class="field"><label class="field-label">نوع الإفراج</label>
            <select class="select" id="rRelease">${options(releases, F.release, 'كل الأنواع')}</select></div>
        </div>
        <div class="filter-row">
          <div class="field"><label class="field-label">الحالة</label>
            <select class="select" id="rStatus">
              <option value="">الكل</option>
              <option value="open" ${F.status === 'open' ? 'selected' : ''}>مفتوح</option>
              <option value="hold" ${F.status === 'hold' ? 'selected' : ''}>متوقف</option>
              <option value="done" ${F.status === 'done' ? 'selected' : ''}>تم التسليم</option>
            </select></div>
          <div class="field"><label class="field-label">الترتيب</label>
            <select class="select" id="rSort">
              <option value="total" ${F.sort === 'total' ? 'selected' : ''}>الأعلى تكلفة</option>
              <option value="count" ${F.sort === 'count' ? 'selected' : ''}>الأكثر شحنات</option>
              <option value="name" ${F.sort === 'name' ? 'selected' : ''}>اسم المكتب</option>
            </select></div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title">الإجمالي للفترة</h2>
        <span class="tiny muted">${filtered.length} شحنة · ${offices.length} مكتب</span></div>
      <div class="rep-summary">
        <div class="rep-sum"><div class="stat-label">الإجمالي</div><div class="num strong">${esc(plain(grand.total))}</div></div>
        <div class="rep-sum"><div class="stat-label">حكومي</div><div class="num">${esc(plain(grand.gov))}</div></div>
        <div class="rep-sum"><div class="stat-label">ميناء ومناولة</div><div class="num">${esc(plain(grand.port))}</div></div>
        <div class="rep-sum"><div class="stat-label">مكتب وأخرى</div><div class="num">${esc(plain(grand.officeFee))}</div></div>
        <div class="rep-sum"><div class="stat-label">الخط والوكيل</div><div class="num">${esc(plain(grand.carrier))}</div></div>
        <div class="rep-sum"><div class="stat-label">غرامات</div><div class="num" style="color:#b3261e">${esc(plain(grand.fines))}</div></div>
      </div>
      <div class="footnote">كل الأرقام بالجنيه من بنود التكاليف المسجلة في كل ملف: حكومي + ميناء ومناولة + مكتب وأخرى + الخط الملاحي ووكيل الشحن + غرامات. كل بند في مجموعة واحدة فقط، فمفيش احتساب مزدوج.</div>
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title">حسب ${esc(groupLabel)}</h2>
        <div class="seg">
          <button class="chip ${F.groupBy === 'office' ? 'on' : ''}" type="button" data-group="office">المكاتب</button>
          <button class="chip ${F.groupBy === 'line' ? 'on' : ''}" type="button" data-group="line">الخطوط</button>
          <button class="chip ${F.groupBy === 'fwd' ? 'on' : ''}" type="button" data-group="fwd">الوكلاء</button>
        </div></div>
      ${offices.length ? `<div class="list-card">${officeRows}</div>` : `<div class="card card-pad small muted">مفيش شحنات مطابقة للتصفية.</div>`}
      <div class="rep-grand">
        <span>الإجمالي لكل ${esc(groupLabel)}</span>
        <span class="num">${esc(money(grand.total, APP.currency))}</span>
      </div>
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title">الضمانات (منفصلة عن التكاليف)</h2>
        <a class="section-link" href="#/guarantees">السجل</a></div>
      ${(() => {
        const sum = guaranteesSummary(store.state.guarantees || []);
        const out = Object.entries(sum.outstanding).map(([c, v]) => money(v, c)).join(' · ') || '0';
        const ret = Object.entries(sum.returned).map(([c, v]) => money(v, c)).join(' · ') || '0';
        return `<div class="list-card">
          <div class="rep-kv"><span>ضمانات سارية (مقدم / مستخدم)</span><span class="num">${esc(out)}</span></div>
          <div class="rep-kv"><span>مرتجعة</span><span class="num">${esc(ret)}</span></div>
          <div class="rep-kv ${sum.expiring.length ? 'fines' : ''}"><span>تنتهي خلال 30 يوم أو منتهية</span><span class="num">${sum.expiring.length}</span></div>
        </div>
        <div class="footnote">الضمانات مش ضمن إجمالي التكاليف فوق: دي فلوس مربوطة بترجع، مش مصروف.</div>`;
      })()}
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title">تسويات السماح المؤقت (منفصلة عن التكاليف)</h2>
        <a class="section-link" href="#/settlements">الحالات</a></div>
      ${(() => {
        const sum = settlementsSummary(store.state.settlements || []);
        const tied = Object.entries(sum.tied).map(([c, v]) => money(v, c)).join(' · ') || '0';
        const rel = Object.entries(sum.released).map(([c, v]) => money(v, c)).join(' · ') || '0';
        return `<div class="list-card">
          <div class="rep-kv"><span>مربوط في حالات مفتوحة</span><span class="num">${esc(tied)}</span></div>
          <div class="rep-kv"><span>مفرج عنه / مرتجع</span><span class="num">${esc(rel)}</span></div>
          <div class="rep-kv ${sum.dueSoon ? 'fines' : ''}"><span>مستحق خلال 30 يوم</span><span class="num">${sum.dueSoon}</span></div>
        </div>
        <div class="footnote">دي أرصدة ضمانات مش تكاليف؛ مش داخلة في إجمالي التكاليف فوق.</div>`;
      })()}
    </section>

    <section class="section noprint">
      <div class="btn-row">
        <button class="btn primary" type="button" id="csvBtn">تصدير CSV</button>
        <button class="btn ghost" type="button" id="printBtn">طباعة / PDF</button>
      </div>
      <div class="footnote">CSV يفتح في Excel بالعربي، وفيه سطر لكل شحنة وسطر إجمالي لكل مكتب. الطباعة بتطلع نفس التقرير بدون أزرار.</div>
    </section>
  </div>`;

  return {
    title: 'التقارير',
    html,
    mount(root) {
      const rerender = () => {
        const view = document.getElementById('view');
        const fresh = reports();
        view.innerHTML = fresh.html;
        fresh.mount(view);
        window.scrollTo(0, window.scrollY);
      };
      const bind = (id, key, ev = 'change') => {
        const el = root.querySelector(id);
        if (!el) return;
        el.addEventListener(ev, () => { F[key] = el.value; rerender(); });
      };
      bind('#rFrom', 'from'); bind('#rTo', 'to'); bind('#rOffice', 'office');
      bind('#rSupplier', 'supplier'); bind('#rPort', 'port'); bind('#rRelease', 'release');
      bind('#rLine', 'line'); bind('#rFwd', 'fwd');
      bind('#rStatus', 'status'); bind('#rSort', 'sort');
      bind('#rText', 'text', 'input');
      root.querySelector('#toggleFilters').addEventListener('click', () => { F.showFilters = !F.showFilters; rerender(); });
      const cf = root.querySelector('#clearFilters');
      if (cf) cf.addEventListener('click', () => {
        Object.keys(F).forEach((k) => { if (k !== 'showFilters' && k !== 'groupBy') F[k] = k === 'sort' ? 'total' : ''; });
        rerender();
      });
      root.querySelectorAll('[data-group]').forEach((btn) => {
        btn.addEventListener('click', () => { F.groupBy = btn.dataset.group; openOffices.clear(); rerender(); });
      });
      root.querySelectorAll('[data-office]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const name = btn.dataset.office;
          if (openOffices.has(name)) openOffices.delete(name); else openOffices.add(name);
          rerender();
        });
      });
      root.querySelector('#csvBtn').addEventListener('click', () => {
        const csv = buildCsv(filtered, offices);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `takhlees-report-${todayISO()}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        toast('تم تصدير التقرير');
      });
      root.querySelector('#printBtn').addEventListener('click', () => {
        window.print();
      });
    },
  };
}
