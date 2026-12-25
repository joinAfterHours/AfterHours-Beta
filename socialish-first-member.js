(() => {
  'use strict';

  const displayModes = ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay']
    .map(mode => matchMedia('(display-mode: ' + mode + ')'));
  const installedKey = 'socialish-installed';
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const embedded = /FBAN|FBAV|FB_IAB|FB4A|Instagram|Threads|TikTok|Bytedance|musical_ly|Snapchat|\bLine\/|MicroMessenger|Pinterest|LinkedInApp|GSA\/|DuckDuckGo.*(?:iPhone|iPad)/i.test(ua) ||
    (android && /; wv\)|Version\/4\.0.*Chrome/i.test(ua)) ||
    (ios && !/Safari\/|CriOS\/|FxiOS\/|EdgiOS\/|OPiOS\/|Version\//i.test(ua));
  let installRequest;
  let prompting = false;
  let installed = false;
  try { installed = localStorage.getItem(installedKey) === '1'; } catch {}

  function isInstalled() {
    return installed || navigator.standalone === true || displayModes.some(mode => mode.matches);
  }

  function rememberInstalled(value) {
    installed = value;
    try {
      if (value) localStorage.setItem(installedKey, '1');
      else localStorage.removeItem(installedKey);
    } catch {}
    sync();
  }

  function sync() {
    const hide = isInstalled();
    document.querySelectorAll('[data-si-install], [data-si-install-nudge]').forEach(control => {
      control.hidden = hide;
    });
    if (hide) document.querySelector('.siInstallGuide[open]')?.close();
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installRequest = event;
    rememberInstalled(false);
  });

  window.addEventListener('appinstalled', () => {
    installRequest = null;
    rememberInstalled(true);
  });

  displayModes.forEach(mode => mode.addEventListener?.('change', sync));
  window.addEventListener('storage', event => {
    if (event.key !== installedKey) return;
    installed = event.newValue === '1';
    sync();
  });
  window.addEventListener('pageshow', sync);

  function showGuide() {
    if (document.querySelector('.siInstallGuide[open]') || isInstalled()) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'siInstallGuide';
    dialog.setAttribute('aria-labelledby', 'siInstallTitle');
    dialog.innerHTML = '<img src="/socialish-home-icon.png?v=matte" width="44" height="44" alt="">' +
      '<h2 id="siInstallTitle">install the app.</h2><p data-browser-guide></p>' +
      '<p data-install-steps></p><form method="dialog"><button autofocus>close.</button></form>';

    const browser = ios ? 'Safari' : android ? 'Chrome' : 'Chrome or Edge';
    const guide = dialog.querySelector('[data-browser-guide]');
    const steps = dialog.querySelector('[data-install-steps]');
    guide.textContent = embedded
      ? 'Open this page in ' + browser + ' using this app’s menu. If that option is missing, copy the link and paste it into ' + browser + '.'
      : 'Open this page in ' + browser + '.';
    steps.textContent = ios
      ? 'Share → Add to Home Screen → Add.'
      : android
      ? 'Open Chrome’s menu, then tap Install app or Add to Home screen.'
      : 'Choose Install in the address bar or browser menu when available.';
    if (ios) {
      const note = document.createElement('small');
      note.textContent = 'If you see Open as Web App, leave it on.';
      steps.after(note);
    }
    dialog.addEventListener('close', () => dialog.remove(), {once: true});
    document.body.append(dialog);
    dialog.showModal();
  }

  document.addEventListener('click', async event => {
    if (!event.target.closest?.('[data-si-install]') || isInstalled() || prompting) return;
    if (embedded || !installRequest) {
      showGuide();
      return;
    }
    const pending = installRequest;
    installRequest = null;
    prompting = true;
    try {
      const result = await pending.prompt();
      const choice = result?.outcome ? result : await pending.userChoice;
      if (choice?.outcome === 'accepted') rememberInstalled(true);
    } catch {
      showGuide();
    } finally {
      prompting = false;
    }
  });

  const app = document.getElementById('app');
  if (app) new MutationObserver(sync).observe(app, {childList: true, subtree: true});
  sync();
})();
