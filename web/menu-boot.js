try {
  const app = document.getElementById('app');
  const menu = document.getElementById('start-menu');
  const q = new URLSearchParams(location.search);
  if (q.has('access') || sessionStorage.getItem('hex-civ-access')) {
    app?.classList.remove('menu-open');
    if (menu) menu.hidden = true;
  } else if (menu) {
    window.__earlyMenuAction = null;
    const onEarlyClick = event => {
      if (window.__appBooted) { menu.removeEventListener('click', onEarlyClick, true); return; }
      const btn = event.target?.closest?.('.menu-actions button');
      if (!btn || btn.disabled) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (btn.id === 'menu-exit' && window.desktopGame?.quit) {
        void window.desktopGame.quit();
        return;
      }
      window.__earlyMenuAction = btn.id;
      const loading = document.getElementById('menu-loading');
      if (loading) loading.hidden = false;
    };
    menu.addEventListener('click', onEarlyClick, true);
  }
} catch {}
