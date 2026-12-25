(()=>{
'use strict';
let request, installed = false;
const standalone = matchMedia('(display-mode: standalone)');
const hidden = () => installed || standalone.matches || navigator.standalone === true;
function sync(){
  document.querySelectorAll('[data-si-install]').forEach(button => button.hidden = hidden());
}
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  request = e;
  sync();
});
window.addEventListener('appinstalled', () => {
  installed = true;
  request = null;
  sync();
});
standalone.addEventListener?.('change',sync);
function guide(){
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instructions = ios
    ? 'Open this page in Safari. Tap Share, then Add to Home Screen. Turn on Open as Web App if shown, then tap Add.'
    : /Android/i.test(ua)
    ? 'Open this page in Chrome. Tap ⋮, then Install app or Add to Home screen. Confirm when prompted.'
    : 'In Chrome or Edge, look for Install in the address bar or browser menu. If unavailable, bookmark this page instead.';
  const dialog = document.createElement('dialog');
  dialog.className = 'siInstallGuide';
  dialog.setAttribute('aria-labelledby','siInstallTitle');
  dialog.innerHTML = '<h2 id="siInstallTitle">install the app.</h2><p></p><form method="dialog"><button autofocus type="submit">close</button></form>';
  dialog.querySelector('p').textContent = instructions;
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
}
document.addEventListener('click',async event=>{
  if(!event.target.closest?.('[data-si-install]') || hidden()) return;
  const pending = request;
  if(!pending) return guide();
  request = null;
  try { await pending.prompt(); await pending.userChoice; }
  catch { if(!hidden()) guide(); }
});
new MutationObserver(sync).observe(document.documentElement,{childList:true,subtree:true});
sync();
})();
