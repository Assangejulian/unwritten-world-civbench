// Annals layer: the cinematic title reel (one painting per age, Ken Burns drift, an engraved
// line-drawing interlude and a gilded wipe between ages) plus small presentation hooks for the HUD.
// Presentation only: reads the published UI snapshot and visible DOM, never issues game commands.
// All motion is skipped when the system asks for reduced motion; hidden menus/windows stop every timer.
import {ERA_RELIEFS, RELIEF_VIEWBOX} from '/ui-b/ui-b-ages2-art.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const $ = id => document.getElementById(id);
const ART = '/assets/ui/annals/';
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
// Ordered by age, one plate per era. The cover painting (pyramids, temples and a river city) is the classical
// plate. Painted ages use oil plates; later ages use the photographic medium of their time (albumen print,
// silver gelatin, Kodachrome, early digicam, modern HDR), so the reel itself shows how the record of history
// changed. `medium` keys the grain / stamp overlay styled in annals-r2.css. `cue` is the recorded transition sound
// of that medium (chisel on stone, brush on canvas, flash powder, a heavy SLR with film advance, a crisp SLR, a digicam
// with focus beeps, a phone shutter); `lead` is the cue's main transient in ms, so the shutter flash lands on it.
const SLIDES = [
  {src: ART + 'menu-ancient.webp', era: 0, name: '远古时代', latin: 'ANCIENT ERA', year: '公元前 4000 年', motto: 'THE FIRST FIRES', medium: 'oil', cue: 'stone', lead: 180},
  {src: '/assets/branding/cover.webp', era: 1, name: '古典时代', latin: 'CLASSICAL ERA', year: '公元前 500 年', motto: 'AN AGE OF EMPIRES', medium: 'oil', cover: true, cue: 'stone', lead: 180},
  {src: ART + 'menu-medieval.webp', era: 2, name: '中古时代', latin: 'MEDIEVAL ERA', year: '公元 1100 年', motto: 'CASTLES AND CATHEDRALS', medium: 'oil', cue: 'brush', lead: 0},
  {src: ART + 'menu-discovery.webp', era: 3, name: '文艺复兴', latin: 'RENAISSANCE', year: '公元 1500 年', motto: 'THE AGE OF DISCOVERY', medium: 'oil', cue: 'brush', lead: 0},
  {src: ART + 'menu-photo-industrial.webp', era: 4, name: '工业时代', latin: 'INDUSTRIAL ERA', year: '公元 1880 年', motto: 'STEAM AND IRON', medium: 'albumen', cue: 'flash', lead: 180},
  {src: ART + 'menu-photo-modern.webp', era: 5, name: '现代', latin: 'MODERN ERA', year: '公元 1942 年', motto: 'STEEL AND SKYLINES', medium: 'silver', cue: 'heavy', lead: 160},
  {src: ART + 'menu-photo-atomic.webp', era: 6, name: '原子能时代', latin: 'ATOMIC ERA', year: '公元 1969 年', motto: 'THE SPACE RACE', medium: 'kodachrome', cue: 'slr', lead: 140},
  {src: ART + 'menu-photo-information-v2.webp', era: 7, name: '信息时代', latin: 'INFORMATION ERA', year: '公元 2001 年', motto: 'THE WIRED WORLD', medium: 'digicam', stamp: "'01 6 18", cue: 'digicam', lead: 300},
  {src: ART + 'menu-photo-future-v2.webp', era: 8, name: '未来时代', latin: 'FUTURE ERA', year: '公元 2080 年', motto: 'BEYOND THE CRADLE', medium: 'digital', cue: 'phone', lead: 20}
];
const PHOTO = new Set(['albumen', 'silver', 'kodachrome', 'digicam', 'digital']);
const HOLD = 9000, DRAW = 1500, WIPE = 2300, FLASH = 520, DEVELOP = 1500;

// The reel opens on the age of the world behind "Continue" (the viewer's, a seated human's or the leading era).
function startIndex(slides) {
  const g = window.__civ?.game, s = window.__hexUiState, id = s?.view >= 0 ? s.view : -1;
  const p = g?.players?.find(x => x.id === id && id >= 0) || g?.players?.find(x => x.manual && x.alive) || null;
  const era = p ? Number(p.era) : g?.players?.length ? Math.max(...g.players.map(x => Number(x.era) || 0)) : NaN;
  const i = Number.isFinite(era) ? slides.findIndex(x => x.era === Math.max(0, Math.min(8, era))) : -1;
  return i >= 0 ? i : slides.findIndex(x => x.cover);
}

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

// Title entrance: the plate rises out of black, the crest turns in, the title letters un-blur one by one,
// a gilt hairline draws outward and the menu items settle; a struck bronze chime accompanies it. The chime
// only plays once audio may start (desktop shell, or after the first gesture) so it never unlocks audio early.
function intro(menu) {
  if (reduced.matches) return;
  const h1 = menu.querySelector('.menu-content h1');
  if (h1 && !h1.querySelector('.an-t')) {
    const sub = h1.querySelector('span');
    const text = [...h1.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    // <b>, not <span>: older layers style every `h1 span` as the subtitle rule.
    if (text) {[...h1.childNodes].filter(n => n.nodeType === 3).forEach(n => n.remove()); h1.insertAdjacentHTML('afterbegin', [...text].map((ch, i) => `<b class="an-t" style="--i:${i}">${ch}</b>`).join(''));}
    if (sub) h1.append(sub);
  }
  menu.classList.remove('an-intro'); void menu.offsetWidth; menu.classList.add('an-intro');
  clearTimeout(menu._introTimer); menu._introTimer = setTimeout(() => menu.classList.remove('an-intro'), 4200);
  const chime = () => {if (!menu.hidden && !document.hidden) window.__civ?.audio?.feedback?.('intro');};
  if (audible()) setTimeout(chime, 120);
  else {
    const shownAt = performance.now(), once = () => {removeEventListener('pointerdown', once, true); removeEventListener('keydown', once, true); if (performance.now() - shownAt < 12000) setTimeout(chime, 60);};
    addEventListener('pointerdown', once, true); addEventListener('keydown', once, true);
  }
}

function reel() {
  const menu = $('start-menu'), box = menu?.querySelector('.an-reel'), chron = menu?.querySelector('.an-chron');
  if (!menu || !box || box.dataset.ready) return;
  box.dataset.ready = '1';
  const slides = SLIDES.map(s => ({...s, el: null, ok: s.cover ? true : null}));
  let index = startIndex(slides), timer = 0, busy = false, alive = false;
  const pips = chron?.querySelector('.an-chron-pips');
  const caption = (s, animate) => {
    if (!chron) return;
    chron.classList.remove('an-swap'); void chron.offsetWidth;
    chron.querySelector('.an-chron-k').textContent = 'ANNO · ' + (ROMAN[s.era] || '');
    chron.querySelector('.an-chron-t').innerHTML = letters(s.name, 'an-ch');
    chron.querySelector('.an-chron-s').textContent = s.year + ' · ' + s.motto;
    if (pips) {
      if (pips.children.length !== slides.length) pips.innerHTML = slides.map(() => '<li></li>').join('');
      [...pips.children].forEach((li, i) => li.classList.toggle('on', i === slides.indexOf(s)));
    }
    if (animate) chron.classList.add('an-swap');
    medium(menu, s);
  };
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
    if (s.ok === false) return Promise.resolve(false);
    const img = figure(s).querySelector('img');
    if (!img.src) img.src = s.src;
    return img.decode().then(() => (s.ok = true), () => (s.ok = false));
  };
  const nextIndex = () => {
    for (let k = 1; k <= slides.length; k++) {const i = (index + k) % slides.length; if (slides[i].ok !== false) return i;}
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
    f.classList.add('on'); f.classList.remove('in', 'out');
    caption(s, false);
  };
  const advance = async (jump) => {
    timer = 0;
    if (!alive || busy) return;
    const target = Number.isInteger(jump) && slides[jump]?.ok !== false ? jump : nextIndex();
    if (target === index) return;
    busy = true;
    const ok = await load(slides[target]);
    if (!alive) {busy = false; return;}
    if (!ok) {busy = false; schedule(400); return;}
    // Painted ages ink an engraved line drawing first; photographic ages arrive with a shutter flash.
    const from = slides[index], to = slides[target], photo = PHOTO.has(to.medium), line = photo ? null : sketch(to.era), sweep = document.createElement('i');
    sweep.className = photo ? 'an-shutter' : 'an-sweep'; sweep.setAttribute('aria-hidden', 'true');
    menu.classList.add('an-turning');
    if (audible()) window.__civ?.audio?.cue?.(to.cue);
    if (line) requestAnimationFrame(() => line.classList.add('draw'));
    else {if (to.lead) await wait(to.lead); if (alive) menu.querySelector('.menu-vignette')?.before(sweep);}
    await wait(photo ? FLASH : DRAW);
    if (!alive) {line?.remove(); sweep.remove(); menu.classList.remove('an-turning'); busy = false; return;}
    const f = figure(to);
    f.classList.remove('out'); f.classList.add('on', 'in');
    f.classList.toggle('an-develop', photo);
    if (!photo) menu.querySelector('.menu-vignette')?.before(sweep);
    caption(to, true);
    await wait(photo ? DEVELOP : WIPE);
    from.el?.classList.remove('on', 'in'); from.el?.classList.add('out');
    f.classList.remove('in');
    line?.classList.add('fade'); sweep.remove();
    if (line) setTimeout(() => line.remove(), 1400);
    menu.classList.remove('an-turning');
    index = target; busy = false;
    load(slides[nextIndex()]); prime();
    schedule(HOLD);
  };
  // Decode the next transition cue ahead of time so it is not late against the flash.
  const prime = () => {if (audible()) window.__civ?.audio?.prime?.(slides[nextIndex()].cue);};
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const schedule = (ms, jump) => {clearTimeout(timer); timer = setTimeout(() => advance(jump), ms);};
  let shown = !menu.hidden;
  // Leaving the title screen: the current painting dissolves into the world map instead of cutting away.
  const curtain = () => {
    const img = slides[index]?.el?.querySelector('img');
    if (!img?.src || reduced.matches) return;
    const veil = document.createElement('div');
    veil.className = 'an-curtain'; veil.setAttribute('aria-hidden', 'true');
    veil.style.backgroundImage = `url("${img.src}")`;
    document.body.append(veil);
    if (audible()) setTimeout(() => window.__civ?.audio?.feedback?.('curtain'), 90);
    setTimeout(() => veil.remove(), 1100);
  };
  const sync = () => {
    if (menu.hidden && shown) curtain();
    if (!menu.hidden && !shown) intro(menu);
    shown = !menu.hidden;
    const visible = !menu.hidden && !document.hidden;
    if (reduced.matches) {
      alive = false; clearTimeout(timer); timer = 0;
      menu.classList.add('an-still');
      if (!slides[index].el) show();
      return;
    }
    menu.classList.remove('an-still');
    if (visible && !alive) {
      alive = true;
      if (!slides[index].el?.classList.contains('on')) show();
      load(slides[nextIndex()]); prime();
      schedule(HOLD);
    } else if (!visible && alive) {
      alive = false; clearTimeout(timer); timer = 0;
    }
  };
  show();
  if (!menu.hidden) intro(menu);
  // The world loads after the menu paints: once it is known, develop straight into its age.
  let aligned = false;
  const align = () => {
    if (aligned || !window.__civ?.game) return;
    aligned = true; window.removeEventListener('hex:rendered', align);
    const target = startIndex(slides);
    if (target !== index && !busy) {clearTimeout(timer); load(slides[target]).then(ok => {if (ok && alive && !busy) schedule(1400, target);});}
  };
  window.addEventListener('hex:rendered', align); setTimeout(align, 1500);
  new MutationObserver(sync).observe(menu, {attributes: true, attributeFilter: ['hidden']});
  document.addEventListener('visibilitychange', sync);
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
  reel();
  window.addEventListener('hex:rendered', onRendered);
  if (window.__hexUiState) onRendered({detail: window.__hexUiState});
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
else start();
