// Install and offline support. Does nothing when opened from disk or embedded in another page.
{
  const hosted = location.protocol.startsWith('http') && self === top && 'serviceWorker' in navigator;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const btn = document.getElementById('install'), tip = document.getElementById('installTip');
  if (hosted) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear saved progress
    let ask = null;
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; btn.hidden = false; });
    addEventListener('appinstalled', () => { btn.hidden = true; tip.close(); });
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios && !standalone) btn.hidden = false; // iOS has no install prompt, so show the steps
    btn.onclick = async () => { if (!ask) return tip.showModal(); ask.prompt(); if ((await ask.userChoice).outcome === 'accepted') btn.hidden = true; ask = null; };
  }
}
