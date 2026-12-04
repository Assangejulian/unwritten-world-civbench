// Annals layer: the cinematic title reel (one painting per age, Ken Burns drift, an engraved
// line-drawing interlude and a gilded wipe between ages) plus small presentation hooks for the HUD.
// Presentation only: reads the published UI snapshot and visible DOM, never issues game commands.
// All motion is skipped when the system asks for reduced motion; hidden menus/windows stop every timer.
import {ERA_RELIEFS, RELIEF_VIEWBOX} from '/ui-b/ui-b-ages2-art.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const $ = id => document.getElementById(id);
const ART = '/assets/ui/annals/';
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
// Ordered by age. The existing cover painting (pyramids, temples and a river city) is the classical plate.
const SLIDES = [
  {src: ART + 'menu-ancient.webp', era: 0, name: '远古时代', latin: 'ANCIENT ERA', year: '公元前 4000 年', motto: 'THE FIRST FIRES'},
  {src: '/assets/branding/cover.webp', era: 1, name: '古典时代', latin: 'CLASSICAL ERA', year: '公元前 500 年', motto: 'AN AGE OF EMPIRES', cover: true},
  {src: ART + 'menu-medieval.webp', era: 2, name: '中古时代', latin: 'MEDIEVAL ERA', year: '公元 1100 年', motto: 'CASTLES AND CATHEDRALS'},
  {src: ART + 'menu-discovery.webp', era: 3, name: '文艺复兴', latin: 'RENAISSANCE', year: '公元 1500 年', motto: 'THE AGE OF DISCOVERY'},
  {src: ART + 'menu-industrial.webp', era: 4, name: '工业时代', latin: 'INDUSTRIAL ERA', year: '公元 1850 年', motto: 'STEAM AND IRON'},
  {src: ART + 'menu-modern.webp', era: 5, name: '现代', latin: 'MODERN ERA', year: '公元 1945 年', motto: 'THE WORLD ON THE WING'},
  {src: ART + 'menu-future.webp', era: 7, name: '信息时代', latin: 'INFORMATION ERA', year: '公元 2050 年', motto: 'MINDS OF LIGHT'}
];
const HOLD = 9000, DRAW = 1500, WIPE = 2300;

function letters(text, cls) {
  return [...text].map((ch, i) => `<span class="${cls}" style="--i:${i}">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
}

function reel() {
  const menu = $('start-menu'), box = menu?.querySelector('.an-reel'), chron = menu?.querySelector('.an-chron');
  if (!menu || !box || box.dataset.ready) return;
  box.dataset.ready = '1';
  const slides = SLIDES.map(s => ({...s, el: null, ok: s.cover ? true : null}));
  let index = slides.findIndex(s => s.cover), timer = 0, busy = false, alive = false;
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
  const advance = async () => {
    timer = 0;
    if (!alive || busy) return;
    const target = nextIndex();
    if (target === index) return;
    busy = true;
    const ok = await load(slides[target]);
    if (!alive) {busy = false; return;}
    if (!ok) {busy = false; schedule(400); return;}
    const from = slides[index], to = slides[target], line = sketch(to.era), sweep = document.createElement('i');
    sweep.className = 'an-sweep'; sweep.setAttribute('aria-hidden', 'true');
    menu.classList.add('an-turning');
    requestAnimationFrame(() => line.classList.add('draw'));
    await wait(DRAW);
    if (!alive) {line.remove(); menu.classList.remove('an-turning'); busy = false; return;}
    const f = figure(to);
    f.classList.remove('out'); f.classList.add('on', 'in');
    menu.querySelector('.menu-vignette')?.before(sweep);
    caption(to, true);
    await wait(WIPE);
    from.el?.classList.remove('on', 'in'); from.el?.classList.add('out');
    f.classList.remove('in');
    line.classList.add('fade'); sweep.remove();
    setTimeout(() => line.remove(), 1400);
    menu.classList.remove('an-turning');
    index = target; busy = false;
    load(slides[nextIndex()]);
    schedule(HOLD);
  };
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const schedule = ms => {clearTimeout(timer); timer = setTimeout(advance, ms);};
  let shown = !menu.hidden;
  // Leaving the title screen: the current painting dissolves into the world map instead of cutting away.
  const curtain = () => {
    const img = slides[index]?.el?.querySelector('img');
    if (!img?.src || reduced.matches) return;
    const veil = document.createElement('div');
    veil.className = 'an-curtain'; veil.setAttribute('aria-hidden', 'true');
    veil.style.backgroundImage = `url("${img.src}")`;
    document.body.append(veil);
    setTimeout(() => veil.remove(), 1100);
  };
  const sync = () => {
    if (menu.hidden && shown) curtain();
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
      load(slides[nextIndex()]);
      schedule(HOLD);
    } else if (!visible && alive) {
      alive = false; clearTimeout(timer); timer = 0;
    }
  };
  show();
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
