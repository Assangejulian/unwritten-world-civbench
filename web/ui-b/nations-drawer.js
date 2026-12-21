// The roster presents the existing view/control bridges. Opening or dismissing it never
// calls a game action, changes the selected nation, or persists into a future match.
export function mountNationsDrawer(panel, opener) {
  const root = document.documentElement;
  const closeButton = panel.querySelector('[data-close-nations]');
  const map = document.getElementById('map');
  const minimap = document.getElementById('minimap');
  let open = false;
  let dismissedPointer = null;
  function setOpen(next, focus) {
    open = next;
    panel.hidden = !next;
    root.classList.toggle('b4-roster-open', next);
    opener.setAttribute('aria-expanded', String(next));
    if (next) {
      // Keep both the roster shortcut and the rankings control accessible above the drawer.
      const rankBottom = document.getElementById('civ-rankings-btn')?.getBoundingClientRect().bottom || 0;
      const gap = Math.ceil(Math.max(opener.getBoundingClientRect().bottom, rankBottom) - panel.parentNode.getBoundingClientRect().top);
      panel.style.setProperty('--nations-top', Math.max(8, gap + 8) + 'px');
    }
    focus?.focus({preventScroll:true});
  }
  setOpen(false);
  opener.onclick = () => setOpen(!open, open ? opener : closeButton);
  closeButton.onclick = () => setOpen(false, opener);

  function stop(e) { e.preventDefault(); e.stopImmediatePropagation(); }
  // Map selection / orders happen on pointerup, not on click. Consume the *same*
  // gesture through its compatibility click. A fresh press always clears the guard.
  window.addEventListener('pointerdown', e => {
    dismissedPointer = null;
    if (!open || panel.contains(e.target) || opener.contains(e.target)) return;
    if (e.target === map || e.target === minimap) {
      dismissedPointer = e.pointerId;
      stop(e);
      setOpen(false, map);
    } else setOpen(false); // Other HUD controls remain directly usable.
  }, true);
  for (const type of ['pointerup','pointercancel','click','auxclick','contextmenu']) {
    window.addEventListener(type, e => {
      if (dismissedPointer === null || (e.target !== map && e.target !== minimap)) return;
      if (e.pointerId != null && e.pointerId !== dismissedPointer) return;
      stop(e);
      // Chromium can dispatch contextmenu after auxclick for the same right press.
      if (type === 'pointercancel') dismissedPointer = null;
    }, true);
  }
  document.addEventListener('keydown', e => {
    if (!open) return;
    if (e.key === 'Escape') { stop(e); setOpen(false, opener); }
    // Let Tab traverse normal controls instead of the game's "hide HUD" shortcut.
    else if (panel.contains(e.target) && ['Tab','Enter',' ','Home','End','ArrowDown','ArrowUp'].includes(e.key))
      e.stopPropagation();
  }, true);
  // Do not trap keyboard users. Once focus has left the drawer, the map is clear.
  document.addEventListener('focusin', e => {
    if (open && !panel.contains(e.target) && !opener.contains(e.target)) setOpen(false);
  });
  document.addEventListener('hex:open-panel', () => { if (open) setOpen(false); });
  window.addEventListener('resize', () => { if(open) setOpen(true); });
}
