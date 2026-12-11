/* ============================================================
   التوجيه والهيكل العام
   ============================================================ */

import * as store from './store.js';
import home from './views/home.js';
import files from './views/files.js';
import fileView from './views/file.js';
import formView from './views/form.js';
import settings from './views/settings.js';
import reports from './views/reports.js';
import guarantees from './views/guarantees.js';
import settlements from './views/settlements.js';
import settlementCase from './views/settlement.js';
import { esc } from './util.js';

const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="M13.5 6.5 17.5 10.5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  save: '<path d="M5 13l4 4L19 7"/>',
};

const ROUTES = {
  home: { view: home, tab: 'home' },
  files: { view: files, tab: 'files' },
  new: { view: formView, tab: 'new' },
  file: { view: fileView, tab: 'files' },
  edit: { view: formView, tab: 'files' },
  reports: { view: reports, tab: 'reports' },
  guarantees: { view: guarantees, tab: 'guarantees' },
  settlements: { view: settlements, tab: 'guarantees' },
  settlement: { view: settlementCase, tab: 'guarantees' },
  settings: { view: settings, tab: 'settings' },
};

const viewEl = document.getElementById('view');
const titleEl = document.getElementById('appTitle');
const actionsEl = document.getElementById('appActions');
const backEl = document.getElementById('backBtn');
const tabbar = document.getElementById('tabbar');

let current = { name: 'home', param: '', render: null };
let scrollPositions = {};

function parseHash() {
  const raw = (location.hash || '#/home').replace(/^#\/?/, '');
  const [name, param] = raw.split('/');
  return { name: ROUTES[name] ? name : 'home', param: param ? decodeURIComponent(param) : '' };
}

function setActiveTab(tab) {
  tabbar.querySelectorAll('.tab').forEach((el) => {
    el.classList.toggle('active', el.dataset.tab === tab);
  });
}

function renderActions(actions) {
  actionsEl.innerHTML = '';
  (actions || []).forEach((a) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'icon-btn';
    b.setAttribute('aria-label', a.label);
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[a.icon] || ''}</svg>`;
    b.addEventListener('click', (e) => {
      e.preventDefault();
      a.onClick();
    });
    actionsEl.appendChild(b);
  });
}

export function navigate(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

function render() {
  const { name, param } = parseHash();
  const route = ROUTES[name];
  const prev = current;
  if (prev.render) scrollPositions[prev.name + '/' + prev.param] = window.scrollY;

  let result;
  try {
    result = route.view({ param, name });
  } catch (err) {
    console.error(err);
    result = { title: 'خطأ', html: `<div class="wrap"><div class="empty"><div class="empty-title">حصل خطأ في العرض</div><div class="small">${esc(err.message)}</div></div></div>` };
  }
  current = { name, param, render: result.mount };

  titleEl.textContent = result.title || 'تخليص';
  backEl.hidden = !(name === 'file' || name === 'edit' || name === 'new' || name === 'settlement');
  renderActions(result.actions);
  viewEl.innerHTML = result.html;
  if (result.mount) result.mount(viewEl);
  setActiveTab(route.tab);
  document.title = (result.title && result.title !== 'تخليص') ? `${result.title} — تخليص` : 'تخليص — متابعة التخليص الجمركي';

  const key = name + '/' + param;
  const y = scrollPositions[key];
  if (y) window.scrollTo(0, y);
  else window.scrollTo(0, 0);
}

backEl.addEventListener('click', () => {
  if (history.length > 1) history.back();
  else location.hash = '#/home';
});

window.addEventListener('hashchange', render);

store.subscribe(() => {
  const { name } = current;
  if (name === 'new') return;
  render();
});

function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  const reg = () => navigator.serviceWorker.register('./sw.js').catch(() => {});
  if (document.readyState === 'complete') reg();
  else window.addEventListener('load', reg);
}

registerSW();

(async function boot() {
  await store.init();
  if (!location.hash) location.hash = '#/home';
  render();
  registerSW();
})();
