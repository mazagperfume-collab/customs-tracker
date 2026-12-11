/* ============================================================
   تثبيت التطبيق على الشاشة الرئيسية
   ============================================================ */

let deferred = null;
let installed = false;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e;
  document.dispatchEvent(new CustomEvent('installable'));
});

window.addEventListener('appinstalled', () => {
  installed = true;
  deferred = null;
});

export function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true ||
    installed
  );
}

export function canPrompt() {
  return !!deferred;
}

export function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export async function promptInstall() {
  if (!deferred) return false;
  deferred.prompt();
  const choice = await deferred.userChoice;
  deferred = null;
  return choice && choice.outcome === 'accepted';
}
