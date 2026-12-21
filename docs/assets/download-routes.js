// Shared by / and /downloads/. The static primary link always works without JS.
(() => {
  'use strict';
  const panel = document.querySelector('[data-download-routes]');
  if (!panel) return;
  const main = panel.querySelector('#download-direct-link');
  const cn = panel.querySelector('[data-cn]');
  const github = panel.querySelector('[data-github]');
  const note = panel.querySelector('[data-route-note]');
  const error = panel.querySelector('[data-route-error]');
  const readiness = new URL('../downloads/mirror.json', document.currentScript.src);
  const file = main.download;
  const version = /^MioTranslator-Setup-(v\d+(?:\.\d+){2,3})\.exe$/.exec(file)?.[1];
  if (!version || main.href !== 'https://github.com/CokoIya/MioVRC_Translator/releases/download/' + version + '/' + file) return;
  const mirror = 'https://miovrct-downloads.cn-nb2.rains3.com/releases/' + file;
  const githubUrl = main.href;
  let size = 0;
  let busy = false;

  // No IP lookup on page load, language changes or either direct route.
  async function request(url, timeout, method = 'GET') {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(url, {
        method, signal: controller.signal, cache: 'no-store', credentials: 'omit',
        referrerPolicy: 'no-referrer', redirect: 'error'
      });
      if (res.status !== 200) return null;
      return method === 'HEAD' ? res.headers.get('Content-Length') : await res.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function prepare() {
    // Chrome cannot fetch a neighbouring JSON file from a file:// preview.
    // On the web always honour the live switch, even if the HTML is cached.
    let verified;
    if (location.protocol === 'file:') {
      try { verified = JSON.parse(panel.dataset.downloadRoutes); } catch { return; }
    } else {
      verified = await request(readiness, 2500);
    }
    if (verified?.version !== version || !Number.isSafeInteger(verified.size_bytes)
        || verified.size_bytes <= 0 || !/^[a-f0-9]{64}$/.test(verified.sha256)) return;
    size = verified.size_bytes;
    cn.rel = 'nofollow noreferrer';
    cn.href = mirror;
    cn.download = file;
    cn.removeAttribute('aria-disabled');
    github.href = githubUrl;
    github.download = file;
    github.hidden = false;
    panel.querySelector('[data-pending]').hidden = true;
    note.hidden = false;
    render();
  }

  function render() {
    panel.querySelector('[data-default-label]').hidden = busy || size > 0;
    panel.querySelector('[data-smart-label]').hidden = busy || !size;
    panel.querySelector('[data-busy-label]').hidden = !busy;
    if (busy) {
      main.setAttribute('aria-busy', 'true');
      main.setAttribute('aria-disabled', 'true');
    } else {
      main.removeAttribute('aria-busy');
      main.removeAttribute('aria-disabled');
    }
  }

  // If a regional lookup fails or times out, use GitHub without touching the bucket.
  async function choose(manualChina) {
    if (!manualChina && (await request('https://api.country.is/', 1400))?.country !== 'CN') return githubUrl;
    if (await request(mirror, 1800, 'HEAD') === String(size)) return mirror;
    error.hidden = false;
    note.hidden = true;
    return githubUrl;
  }

  function start(url) {
    const link = document.createElement('a');
    link.href = url;
    link.rel = 'noreferrer';
    link.download = file;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
  }

  async function download(event) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey
        || event.shiftKey || event.altKey) return;
    const source = event.currentTarget;
    if (busy || (source === cn && !size)) {
      event.preventDefault();
      return;
    }
    // While the label still says GitHub, honour that choice without an IP lookup.
    if (source === github || !size) return;
    event.preventDefault();
    busy = true;
    render();
    try {
      error.hidden = true;
      note.hidden = false;
      start(await choose(source === cn));
    } finally {
      setTimeout(() => {
        busy = false;
        render();
      }, 2200);
    }
  }

  for (const link of [main, cn, github]) link.addEventListener('click', download);
  if (window.fetch && window.AbortController) prepare();
})();
