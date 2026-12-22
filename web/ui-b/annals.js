// Annals layer: a chronological title reel with decoded crossfades, subtle drift and engraved
// reliefs, plus small presentation hooks for the HUD.
// Presentation only: reads the published UI snapshot and visible DOM, never issues game commands.
// All motion is skipped when the system asks for reduced motion; hidden menus/windows stop every timer.
import {ERA_RELIEFS, RELIEF_VIEWBOX} from '/ui-b/ui-b-ages2-art.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const $ = id => document.getElementById(id);
const ART = '/assets/ui/annals/';
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
// Early plates progress through mineral pigment, fired clay, illuminated tempera and Renaissance
// oil. The first plate matches the static Ancient cover in index.html; loading a saved world must
// not jump this independent title reel to a different age. Film media remain as static texture.
const SLIDES = [
  {src: ART + 'menu-ancient-period-v2.webp', era: 0, name: '远古时代', latin: 'ANCIENT ERA', year: '公元前 4000 年', motto: 'THE FIRST FIRES', medium: 'mineral', cue: 'stone'},
  {src: ART + 'menu-classical-period-v2.webp', era: 1, name: '古典时代', latin: 'CLASSICAL ERA', year: '公元前 500 年', motto: 'AN AGE OF EMPIRES', medium: 'terracotta', cue: 'stone'},
  {src: ART + 'menu-medieval-period-v2.webp', era: 2, name: '中古时代', latin: 'MEDIEVAL ERA', year: '公元 1100 年', motto: 'CASTLES AND CATHEDRALS', medium: 'tempera', cue: 'brush'},
  {src: ART + 'menu-renaissance-period-v2.webp', era: 3, name: '文艺复兴', latin: 'RENAISSANCE', year: '公元 1500 年', motto: 'THE AGE OF DISCOVERY', medium: 'oil', cue: 'brush'},
  {src: ART + 'menu-photo-industrial.webp', era: 4, name: '工业时代', latin: 'INDUSTRIAL ERA', year: '公元 1880 年', motto: 'STEAM AND IRON', medium: 'albumen', cue: 'flash'},
  {src: ART + 'menu-photo-modern.webp', era: 5, name: '现代', latin: 'MODERN ERA', year: '公元 1942 年', motto: 'STEEL AND SKYLINES', medium: 'silver', cue: 'heavy'},
  {src: ART + 'menu-photo-atomic.webp', era: 6, name: '原子能时代', latin: 'ATOMIC ERA', year: '公元 1969 年', motto: 'THE SPACE RACE', medium: 'kodachrome', cue: 'slr'},
  {src: ART + 'menu-photo-information-v2.webp', era: 7, name: '信息时代', latin: 'INFORMATION ERA', year: '公元 2001 年', motto: 'THE WIRED WORLD', medium: 'digicam', stamp: "'01 6 18", cue: 'digicam'},
  {src: ART + 'menu-photo-future-v2.webp', era: 8, name: '未来时代', latin: 'FUTURE ERA', year: '公元 2080 年', motto: 'BEYOND THE CRADLE', medium: 'digital', cue: 'phone'}
];
const PHOTO = new Set(['albumen', 'silver', 'kodachrome', 'digicam', 'digital']);
const HOLD = 9000, FADE = 1250, LOAD_RETRY = 12000;

// Medium overlay above the plate: film grain, plate scratches, light leak and the orange digicam date stamp.
function medium(menu, s) {
  let el = menu.querySelector('.an-medium');
  if (!el) {
    el = document.createElement('div'); el.className = 'an-medium'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<i class="an-grain"></i><i class="an-scratch"></i><i class="an-leak"></i><b class="an-stamp"></b>';
    menu.querySelector('.menu-vignette')?.before(el);
  }
  menu.dataset.medium = s.medium || 'oil';
  el.querySelector('.an-stamp').textContent = s.stamp || '';
}

const audible = () => !!(window.desktopGame || navigator.userActivation?.hasBeenActive);

function letters(text, cls) {
  return [...text].map((ch, i) => `<span class="${cls}" style="--i:${i}">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
}

// Title entrance: the crest turns in, the title letters un-blur one by one,
// a gilt hairline draws outward and the menu items settle; a struck bronze chime accompanies it. The chime
// only plays once audio may start (desktop shell, or after the first gesture) so it never unlocks audio early.
function titleLettering(menu) {
  const title = menu.querySelector('.menu-content h1');
  if (!title || title.dataset.locale === document.documentElement.lang) return;
  const english = document.documentElement.lang === 'en';
  title.dataset.locale = document.documentElement.lang;
  const wordmark = english ? 'Unwritten World' : '诸文明';
  const sub = document.createElement('span');
  sub.textContent = english ? 'Hex Epochs' : '六角纪元';
  title.replaceChildren(...[...wordmark].map((letter, index) => {
    const glyph = document.createElement('b');
    glyph.className = 'an-t';
    glyph.style.setProperty('--i', english ? index / 5 : index);
    glyph.textContent = letter === ' ' ? '\u00a0' : letter;
    return glyph;
  }), sub);
}
function intro(menu) {
  titleLettering(menu);
  if (reduced.matches) return;
  menu.classList.remove('an-intro'); void menu.offsetWidth; menu.classList.add('an-intro');
  const classTimer = setTimeout(() => menu.classList.remove('an-intro'), 4200);
  let soundTimer, once;
  const removeFirstGesture = () => {if(once){removeEventListener('pointerdown', once, true); removeEventListener('keydown', once, true); once = null;}};
  const chime = () => {if (!menu.hidden && !document.hidden && !reduced.matches) window.__civ?.audio?.feedback?.('intro');};
  if (audible()) soundTimer = setTimeout(chime, 120);
  else {
    const shownAt = performance.now();
    once = () => {removeFirstGesture(); if (performance.now() - shownAt < 12000) soundTimer = setTimeout(chime, 60);};
    addEventListener('pointerdown', once, true); addEventListener('keydown', once, true);
  }
  return () => {clearTimeout(classTimer); clearTimeout(soundTimer); removeFirstGesture(); menu.classList.remove('an-intro');};
}

function reel() {
  const menu = $('start-menu'), box = menu?.querySelector('.an-reel'), chron = menu?.querySelector('.an-chron');
  if (!menu || !box || box.dataset.ready) return;
  box.dataset.ready = '1';
  const slides = SLIDES.map(s => ({...s, el: null, ok: null, pending: null, retryAt: 0}));
  // Boot and the live reel share one image/layer: no frame, crop or decode swap.
  slides[0].el = box.querySelector('.an-slide.on');
  let index = 0, timer = 0, active = false, revision = 0;
  let fade = null, line = null, veil = null, cancelIntro = null;
  const loading = $('menu-loading');
  const canRun = () => !menu.hidden && loading?.hidden !== false && !document.hidden && !reduced.matches;
  const pips = chron?.querySelector('.an-chron-pips');
  const caption = (s, animate) => {
    if (!chron) return;
    chron.classList.remove('an-swap'); void chron.offsetWidth;
    chron.querySelector('.an-chron-k').textContent = 'ANNO · ' + (ROMAN[s.era] || '');
    const captionTitle = chron.querySelector('.an-chron-t');
    captionTitle.translate = false;
    const english = document.documentElement.lang === 'en';
    captionTitle.innerHTML = letters(english ? s.latin : s.name, 'an-ch');
    chron.querySelector('.an-chron-s').textContent = s.year + ' · ' + s.motto;
    if (pips) {
      if (pips.children.length !== slides.length) pips.innerHTML = slides.map(() => '<li></li>').join('');
      [...pips.children].forEach((li, i) => li.classList.toggle('on', i === slides.indexOf(s)));
    }
    if (animate) chron.classList.add('an-swap');
    medium(menu, s);
  };
  window.addEventListener('hex:language', () => caption(slides[index], false));
  const figure = s => {
    if (s.el) return s.el;
    const f = document.createElement('figure');
    f.className = 'an-slide';
    f.style.setProperty('--ox', (35 + Math.random() * 40).toFixed(0) + '%');
    f.style.setProperty('--oy', (35 + Math.random() * 30).toFixed(0) + '%');
    const img = new Image(); img.alt = ''; img.decoding = 'async'; img.draggable = false;
    f.append(img); box.append(f); s.el = f; return f;
  };
  const load = s => {
    if (s.ok === true || s.retryAt > performance.now()) return Promise.resolve(s.ok === true);
    if (s.pending) return s.pending;
    const img = figure(s).querySelector('img');
    if (s.ok === false) img.removeAttribute('src'); // Re-select the source after a transient request failure.
    if (!img.getAttribute('src')) img.src = s.src;
    s.pending = img.decode().then(() => (s.ok = true), () => {s.retryAt = performance.now() + LOAD_RETRY; return (s.ok = false);})
      .finally(() => {s.pending = null;});
    return s.pending;
  };
  const nextIndex = () => {
    const now = performance.now();
    for (let k = 1; k < slides.length; k++) {const i = (index + k) % slides.length; if (slides[i].retryAt <= now) return i;}
    return index;
  };
  const sketch = era => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'an-sketch'); svg.setAttribute('viewBox', RELIEF_VIEWBOX); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
    svg.innerHTML = ERA_RELIEFS[era] || ERA_RELIEFS[0];
    svg.querySelectorAll('path,circle,ellipse,line,polyline,polygon,rect').forEach(p => p.setAttribute('pathLength', '1'));
    menu.querySelector('.menu-vignette')?.before(svg);
    return svg;
  };
  const show = () => {
    const s = slides[index], f = figure(s);
    void load(s);
    f.classList.add('on');
    caption(s, false);
  };
  const prime = () => {
    const next = slides[nextIndex()];
    if (next === slides[index]) return;
    void load(next);
    if (audible()) window.__civ?.audio?.prime?.(next.cue);
  };
  const schedule = ms => {clearTimeout(timer); timer = setTimeout(advance, ms);};
  async function advance() {
    timer = 0;
    if (!active || !canRun()) return;
    const target = nextIndex();
    if (target === index) {void load(slides[index]); schedule(LOAD_RETRY); return;}
    const token = revision;
    const to = slides[target], ok = await load(to);
    if (token !== revision || !canRun()) return;
    if (!ok) {schedule(400); return;}
    // Keep the decoded outgoing image completely opaque until the incoming one
    // has reached full opacity, including at the Future → Ancient wrap.
    const from = slides[index], f = figure(to);
    if (!PHOTO.has(to.medium)) {line = sketch(to.era); line.classList.add('draw');}
    if (audible()) window.__civ?.audio?.cue?.(to.cue);
    menu.classList.add('an-turning');
    f.classList.add('on', 'in');
    fade = f.animate([{opacity: 0}, {opacity: 1}], {duration: FADE, easing: 'ease-in-out', fill: 'both'});
    try {await fade.finished;} catch {return;} // Leaving the menu cancels the animation.
    if (token !== revision || !canRun()) return;
    from.el?.classList.remove('on');
    f.classList.remove('in');
    fade.cancel(); fade = null;
    line?.remove(); line = null;
    menu.classList.remove('an-turning');
    index = target;
    caption(to, true);
    prime();
    schedule(HOLD);
  }
  function stop() {
    revision++;
    clearTimeout(timer); timer = 0;
    fade?.cancel(); fade = null;
    line?.remove(); line = null;
    menu.classList.remove('an-turning');
    for (let i = 0; i < slides.length; i++) {
      slides[i].el?.classList.remove('in');
      if (i !== index) slides[i].el?.classList.remove('on');
    }
  }
  let shown = !menu.hidden;
  // Leaving the title screen, the committed painting dissolves into the map.
  const curtain = () => {
    const slide = slides[index];
    if (slide.ok !== true || document.hidden || reduced.matches) return;
    veil?.remove();
    const overlay = veil = document.createElement('div');
    overlay.className = 'an-curtain'; overlay.setAttribute('aria-hidden', 'true');
    overlay.style.backgroundImage = `url("${slide.src}")`;
    document.body.append(overlay);
    if (audible()) setTimeout(() => {if (overlay.isConnected) window.__civ?.audio?.feedback?.('curtain');}, 90);
    setTimeout(() => {overlay.remove(); if (veil === overlay) veil = null;}, 1100);
  };
  const sync = () => {
    if (menu.hidden && shown) curtain();
    if (menu.hidden || document.hidden || reduced.matches) {cancelIntro?.(); cancelIntro = null;}
    if (document.hidden || reduced.matches) {veil?.remove(); veil = null;}
    if (!menu.hidden && !shown) {
      veil?.remove(); veil = null;
      // Returning to the title resumes its music. The bass hit, drum and
      // chimes belong only to the first opening, before play begins.
      titleLettering(menu);
    }
    shown = !menu.hidden;
    menu.classList.toggle('an-still', reduced.matches);
    const running = canRun();
    if (active === running) return;
    active = running;
    if (!active) stop();
    else {prime(); schedule(HOLD);}
  };
  show();
  if (!menu.hidden && !document.hidden) cancelIntro = intro(menu);
  const observer = new MutationObserver(sync);
  observer.observe(menu, {attributes: true, attributeFilter: ['hidden']});
  if (loading) observer.observe(loading, {attributes: true, attributeFilter: ['hidden']});
  document.addEventListener('visibilitychange', sync);
  addEventListener('online', () => {
    for(const slide of slides) if(slide.ok === false) slide.retryAt = 0;
    if(active&&!fade&&timer){void load(slides[index]); prime();}
  });
  reduced.addEventListener?.('change', sync);
  sync();
}

/* ---------------- HUD hooks: the viewer's age keys the era emblems used by CSS ---------------- */
function onRendered(event) {
  const s = event.detail, g = s?.game;
  if (!g) return;
  const id = s.view >= 0 ? s.view : s.selectedPlayer, p = g.players?.find(x => x.id === id) || g.players?.[0];
  const era = String(Math.max(0, Math.min(8, Number(p?.era) || 0)));
  if (document.documentElement.dataset.anEra !== era) document.documentElement.dataset.anEra = era;
}

function start() {
  const menu = document.getElementById('start-menu');
  if (menu) {
    titleLettering(menu);
    window.addEventListener('hex:language', () => titleLettering(menu));
  }
  reel();
  window.addEventListener('hex:rendered', onRendered);
  if (window.__hexUiState) onRendered({detail: window.__hexUiState});
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
else start();
