import {sourceText} from '../i18n.js';
// Gilded World Epic motion layer: title-screen light and gold dust, touch bursts, turn banners and
// era ceremonies. Presentation only: it reads the published UI snapshot and visible DOM text, never
// issues game commands, and stays silent and static when the system asks for reduced motion.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const $ = id => document.getElementById(id);
const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
export function chineseNumber(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  if (n < 10) return CN[n];
  if (n >= 10000) return String(n);
  const units = ['', '十', '百', '千'], digits = String(n).split('').map(Number), out = [];
  digits.forEach((d, i) => {
    const unit = units[digits.length - 1 - i];
    if (d) out.push((d === 1 && unit === '十' && i === 0 ? '' : CN[d]) + unit);
    else if (out.length && out[out.length - 1] !== '零' && digits.slice(i + 1).some(Boolean)) out.push('零');
  });
  return out.join('');
}
export function romanNumber(n) {
  n = Math.floor(Number(n) || 0);
  if (n <= 0 || n >= 4000) return String(n);
  const table = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [value, mark] of table) while (n >= value) {out += mark; n -= value;}
  return out;
}
// Latin era captions, matched by keyword so renamed eras still fall back gracefully.
const ERA_LATIN = [[/远古/, 'ANCIENT ERA'], [/古典/, 'CLASSICAL ERA'], [/中古|中世纪/, 'MEDIEVAL ERA'], [/文艺复兴/, 'RENAISSANCE ERA'], [/工业/, 'INDUSTRIAL ERA'], [/原子/, 'ATOMIC ERA'], [/信息/, 'INFORMATION ERA'], [/未来/, 'FUTURE ERA'], [/现代/, 'MODERN ERA']];
const eraLatin = era => (ERA_LATIN.find(([re]) => re.test(era)) || [null, 'A NEW CHAPTER'])[1];
const audio = () => window.__civ?.audio;

/* ---------------- title screen: light shafts and drifting gold dust ---------------- */
let dust = null;
function titleFx() {
  const menu = $('start-menu');
  if (!menu || menu.querySelector('#ep-dust')) return;
  const rays = document.createElement('i'); rays.className = 'ep-rays'; rays.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas'); canvas.id = 'ep-dust'; canvas.setAttribute('aria-hidden', 'true');
  const anchor = menu.querySelector('.menu-vignette') || menu.firstElementChild;
  anchor?.after(rays, canvas);
  const ctx = canvas.getContext('2d'), motes = [];
  const moteSprite = document.createElement('canvas'); moteSprite.width = moteSprite.height = 32;
  const spriteCtx = moteSprite.getContext('2d'), spriteGrad = spriteCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
  spriteGrad.addColorStop(0, 'rgba(255,236,190,1)'); spriteGrad.addColorStop(.35, 'rgba(240,196,110,.45)'); spriteGrad.addColorStop(1, 'rgba(240,196,110,0)');
  spriteCtx.fillStyle = spriteGrad; spriteCtx.fillRect(0, 0, 32, 32);
  let raf = 0, last = 0, width = 0, height = 0, scale = 1;
  const seed = () => {
    motes.length = 0;
    const count = Math.round(Math.min(90, Math.max(36, width * height / 26000)));
    for (let i = 0; i < count; i++) motes.push({x: Math.random() * width, y: Math.random() * height, r: .6 + Math.random() * 1.9, v: 6 + Math.random() * 16, drift: (Math.random() - .5) * 10, phase: Math.random() * Math.PI * 2, glow: .35 + Math.random() * .65});
  };
  const resize = () => {
    if (menu.hidden) return;
    const w = menu.clientWidth, h = menu.clientHeight;
    if (!w || !h) return;
    const next = Math.min(1.5, devicePixelRatio || 1, Math.sqrt(1280000 / (w * h)));
    if (w === width && h === height && scale === next) return;
    scale = next; width = w; height = h;
    canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale)); seed();
  };
  const draw = time => {
    raf = 0;
    if (menu.hidden || document.hidden || reduced.matches) return;
    if (last && time - last < 1000 / 30 - .5) {raf = requestAnimationFrame(draw); return;}
    const dt = Math.min(.05, last ? (time - last) / 1000 : 0); last = time;
    ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.clearRect(0, 0, width, height); ctx.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      m.y -= m.v * dt; m.x += (m.drift + Math.sin(time / 1900 + m.phase) * 6) * dt;
      if (m.y < -8) {m.y = height + 8; m.x = Math.random() * width;}
      if (m.x < -8) m.x = width + 8; else if (m.x > width + 8) m.x = -8;
      const twinkle = .55 + .45 * Math.sin(time / 700 + m.phase), alpha = m.glow * twinkle * (m.x > width * .32 ? 1 : .45);
      const sz = m.r * 8; ctx.globalAlpha = alpha; ctx.drawImage(moteSprite, m.x - sz / 2, m.y - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(draw);
  };
  const start = () => {if (!raf && !menu.hidden && !document.hidden && !reduced.matches) {last = 0; raf = requestAnimationFrame(draw);}};
  const stop = () => {if (raf) cancelAnimationFrame(raf); raf = 0; if (!menu.hidden) ctx.clearRect(0, 0, canvas.width, canvas.height);};
  new ResizeObserver(() => {resize(); start();}).observe(menu);
  new MutationObserver(() => menu.hidden ? stop() : start()).observe(menu, {attributes: true, attributeFilter: ['hidden']});
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  reduced.addEventListener?.('change', () => reduced.matches ? stop() : start());
  resize(); start();
  dust = {start, stop};
}

/* ---------------- touch feedback: a small gilded burst where the press lands ---------------- */
const bursts = [];
let burstIndex = 0;
function burstAt(x, y, host) {
  if (reduced.matches) return;
  let el = bursts[burstIndex];
  if (!el) {
    el = document.createElement('span'); el.className = 'ep-burst'; el.setAttribute('aria-hidden', 'true');
    el.setAttribute('popover', 'manual');
    el.innerHTML = '<i></i>' + '<b></b>'.repeat(6); bursts[burstIndex] = el;
  }
  burstIndex = (burstIndex + 1) % 4;
  el.querySelectorAll('b').forEach((spark, i) => {
    const angle = i / 6 * Math.PI * 2 + Math.random() * .6, distance = 18 + Math.random() * 16;
    spark.style.setProperty('--dx', (Math.cos(angle) * distance).toFixed(1) + 'px'); spark.style.setProperty('--dy', (Math.sin(angle) * distance).toFixed(1) + 'px');
  });
  const topLayer = host && host !== document.body && el.showPopover;
  if (el.parentNode !== document.body) document.body.append(el);
  if (topLayer) { try { if (!el.matches(':popover-open')) el.showPopover(); } catch {} }
  else { try { if (el.matches(':popover-open')) el.hidePopover(); } catch {} }
  el.style.transform = `translate(${x}px,${y}px)`;
  el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.classList.remove('go'); try { if (el.matches(':popover-open')) el.hidePopover(); } catch {} el.remove(); }, 650);
}
// Animate only the surface. Keep transforms, focus outlines and hit areas intact.
const presses = new WeakMap();
function pressLight(target) {
  if (!target.animate) return;
  presses.get(target)?.cancel();
  const phosphor = target.closest('.ws[data-tab="cyber"]');
  const edge = phosphor ? '#65ffc1a6' : '#ffe1a485';
  const frames = reduced.matches ? [
    {filter:'brightness(1.19)'}, {filter:'brightness(1)'}
  ] : [
    {filter:'brightness(.79)', translate:'0 1px', boxShadow:'inset 0 2px 5px #060d1473'},
    {filter:'brightness(1.18)', translate:'0 0', boxShadow:'inset 0 0 0 1px '+edge, offset:.43},
    {filter:'brightness(1)', translate:'0 0', boxShadow:'inset 0 0 0 1px transparent'}
  ];
  presses.set(target,target.animate(frames,{duration:reduced.matches?105:215,easing:'ease-out',composite:'add'}));
}
function onPress(event) {
  if (event.button !== 0 || !event.isPrimary) return;
  const target = event.target.closest?.('button,[role="button"],[role="menuitem"],[role="tab"],a[href],summary,.b4-tr,.b4-rb,.b4-chb');
  if (!target || target.closest(':disabled,[aria-disabled="true"],[inert],#map')) return;
  pressLight(target);
  if (!target.closest('.ws[data-tab="cyber"]')) burstAt(event.clientX, event.clientY, target.closest('dialog[open]') || document.body);
}

/* ---------------- epic moments: a banner for each new turn, a ceremony for each new era ---------------- */
let banner = null, era = null, bannerTimer = 0, eraTimer = 0;
const seen = {key: '', turn: null, era: null};
function ensureMoments() {
  if (banner) return;
  banner = document.createElement('div'); banner.id = 'ep-banner'; banner.setAttribute('aria-hidden', 'true');
  banner.innerHTML = '<div class="ep-plate"><small></small><strong></strong><em></em></div>';
  era = document.createElement('div'); era.id = 'ep-era'; era.setAttribute('role', 'status');
  era.innerHTML = '<svg class="ep-astrolabe" viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke="url(#ep-gold)"><circle cx="100" cy="100" r="96" stroke-width="2"/><circle cx="100" cy="100" r="88" stroke-width="1" stroke-dasharray="1.2 4.6"/><circle cx="100" cy="100" r="70" stroke-width="1.4"/><ellipse cx="100" cy="100" rx="70" ry="26" stroke-width="1"/><ellipse cx="100" cy="100" rx="26" ry="70" stroke-width="1"/><path d="M100 4v192M4 100h192M32 32l136 136M168 32 32 168" stroke-width=".7" opacity=".6"/><path d="M100 22l7 71 71 7-71 7-7 71-7-71-71-7 71-7z" stroke-width="1.4"/></g></svg><div class="ep-era-card"><small>A NEW ERA DAWNS</small><strong></strong><em></em></div>';
  document.body.append(banner, era);
}
function showTurn(turn) {
  ensureMoments();
  const eraName = (sourceText($('era')) || '').trim(), year = (sourceText($('year')) || '').trim();
  banner.querySelector('small').textContent = 'TURN · ' + romanNumber(turn);
  banner.querySelector('strong').textContent = '第 ' + turn + ' 回合';
  banner.querySelector('em').textContent = [eraName, year].filter(Boolean).join(' · ');
  banner.classList.remove('show'); void banner.offsetWidth; banner.classList.add('show');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => banner.classList.remove('show'), 2700);
  void audio()?.feedback?.('turn');
}
function showEra(name) {
  ensureMoments();
  era.querySelector('strong').textContent = name;
  era.querySelector('em').textContent = eraLatin(name);
  era.classList.remove('show'); void era.offsetWidth; era.classList.add('show');
  clearTimeout(eraTimer); eraTimer = setTimeout(() => era.classList.remove('show'), 3700);
  void audio()?.feedback?.('era');
}
function onRendered(event) {
  const {game, view, session} = event.detail || {};
  if (!game) return;
  const key = game.id + ':' + view, eraName = (sourceText($('era')) || '').trim();
  if (seen.key !== key) {Object.assign(seen, {key, turn: game.turn, era: eraName}); return;}
  const human = session?.mode === 'turns' && view >= 0 && game.players?.[view]?.manual && session?.role !== 'observer' && session?.role !== 'host';
  const quiet = window.__civ?.menuShown;
  if (game.turn > seen.turn && human && !quiet) {
    if (eraName && seen.era && eraName !== seen.era) showEra(eraName); else showTurn(game.turn);
  } else if (eraName && seen.era && eraName !== seen.era && !quiet && view >= 0) showEra(eraName);
  seen.turn = game.turn; if (eraName) seen.era = eraName;
}

/* ---------------- atmosphere: a cinematic vignette over the living map ---------------- */
function vignette() {
  const map = $('map');
  if (!map || $('ep-vignette')) return;
  const veil = document.createElement('div'); veil.id = 'ep-vignette'; veil.setAttribute('aria-hidden', 'true'); map.after(veil);
}

// One shared gilt paint server for engraved metal icons (turn orb, astrolabe).
function giltDefs() {
  if ($('ep-defs') || $('ep-gold')) return;
  const holder = document.createElement('div'); holder.id = 'ep-defs'; holder.setAttribute('aria-hidden', 'true'); holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  holder.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"><defs><linearGradient id="ep-gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="24"><stop offset="0" stop-color="#fff3cf"/><stop offset=".35" stop-color="#e2bd6c"/><stop offset=".7" stop-color="#a77a2c"/><stop offset="1" stop-color="#f0d48e"/></linearGradient></defs></svg>';
  document.body.prepend(holder);
}
function start() {
  giltDefs(); titleFx(); vignette();
  document.addEventListener('pointerdown', onPress, {capture: true, passive: true});
  document.addEventListener('click', event => {
    if (event.detail || !event.isTrusted) return;
    const b = event.target.closest?.('button,[role="tab"],[role="button"],[role="menuitem"],summary');
    if (b && !b.closest(':disabled,[aria-disabled="true"],[inert]')) pressLight(b);
  }, true);
  window.addEventListener('hex:rendered', onRendered);
  window.__epic = {showTurn, showEra, burstAt, chineseNumber, romanNumber, dust: () => dust};
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
else start();
