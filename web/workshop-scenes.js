/* Tiny authored plates, drawn once as inline SVG on a workshop render; no fetches, timers or game state writes. */
const etch = (lines) => lines.join('');
const workshop = etch([
  '<g class="ws-distance"><path d="M2 66h24V53h9v9h14V49l8-7 8 7v12h12V46h14v15h19v-9h15v13h93M14 31h20m136-17h26m-20 4h12M46 34h12"/></g>',
  '<g class="ws-guide"><path d="M19 71h187M30 69v4m14-4v4m14-4v4m14-4v4m14-4v4m14-4v4m14-4v4m14-4v4m14-4v4m14-4v4m14-4v4m14-4v4M88 6v52M21 26h71"/><path d="m22 22 5 4-5 4 M82 8h12"/></g>',
  '<g class="ws-mass"><path d="m46 59 8-3 23 1-7 4-24 1zm0 3 24-1v6H46zm24-1 7-4v6l-7 4zM83 63h24v6H83zm7-7h20v6H90zm21 9h13v4h-13z"/>',
  '<path d="m96 57 6-1 17-35 9 42h6l-12-45 43-14-1-3-78 23 2 5 25-7zm22-37 4-2 5-5-6 1z"/></g>',
  '<g class="ws-stroke"><path d="m88 26 74-23-6 6-68 22zM102 56l18-38 10 46m-16-31 10-6m-13 14 14-7m-17 15 20-6m-24 13 25-7m-32 12h16m7 2h21"/>',
  '<path d="m92 27 7-6 3 4 7-7 3 3 8-6 3 3 7-7 3 4 8-7 3 2 6-5m8 4v22m5-27v27m-5 0 2 4 3-5m-2 4-7 7m7-7 8 7"/>',
  '<path d="M143 50h37m-34 3h31m-28 0-2 11m25-11 3 11m-24-9h18M28 67h14m38 0h5m50 0h44m5 0h14"/></g>',
  '<path class="ws-metal" d="m148 40 19-2 7 3-18 3zm0 0 8 4v7l-8-3zm8 4 18-3v7l-18 3z"/>',
  '<g class="ws-glint"><path d="m91 27 70-22m-44 22 3-7 10 42m20-21 6 2 16-2M46 61h22m22-4h19M153 49l11-2"/><circle cx="120" cy="18" r="2.7"/></g>'
]);
const market = etch([
  '<g class="ws-distance"><path d="M2 63h17V46l7-5 7 5v14h9V33l9-8 9 8v25h22V38l6-9 7 9v19h17l18-12 18 12h18v7h35m-188 6h198M28 32h14m136-14h27"/></g>',
  '<path class="ws-guide" d="M12 69c47-3 80 5 117 1s60-1 81-4"/>',
  '<g class="ws-mass"><path d="M38 40 51 27h43l12 13zm4 0h61v5c0 5-8 5-8 0 0 5-8 5-8 0 0 5-8 5-8 0 0 5-8 5-8 0 0 5-8 5-8 0 0 5-8 5-8 0 0 5-7 5-7 0h-6z"/>',
  '<path d="M49 55h46v4H49zm3 4h40v8H52zM115 36l9-14h42l13 14zm3 1h58v4c0 5-7 5-7 0 0 5-9 5-9 0 0 5-8 5-8 0 0 5-8 5-8 0 0 5-8 5-8 0 0 5-9 5-9 0 0 5-9 5-9 0z"/></g>',
  '<g class="ws-stroke"><path d="m38 40 13-13h43l12 13zm5 1h59m-57 6v17m55-17v17M46 66h52m-45-7h36m-27-31-6 11m15-11-3 11m13-11 3 11m4-11 7 11"/>',
  '<path d="m115 36 9-14h42l13 14zm7 6v23m50-23v23m-40-42-3 12m10-12-1 12m11-12 2 12m8-12 5 12M118 65h58m-52-8h22v8m-21-4h20"/>',
  '<path d="M110 23V11l10 2-9 4m74 44V42m-11 3 22-5m-19 5-5 9h11zm16-4-5 10h10zM179 63h12"/>',
  '<path d="m58 54 1-5h5l2 5m5 0 1-6h7l1 6m4-1 1-4h4l2 4"/></g>',
  '<g class="ws-metal"><ellipse cx="156" cy="61" rx="7.5" ry="2"/><path d="M149 61v4c0 3 15 3 15 0v-4m-15 2c0 3 15 3 15 0"/><ellipse cx="166" cy="65" rx="5.5" ry="1.7"/></g>',
  '<g class="ws-glint"><path d="M53 27h40m33-5h39m-54-11 9 2m54 32 22-5m-25 14q6 5 12 0m5-3q5 4 10 0M49 55h46"/><circle cx="185" cy="42" r="1.5"/></g>'
]);
const sanctuary = etch([
  '<g class="ws-distance"><path d="m5 65 19-7 7-8 8 3 13-16 18 19 8-3 14 8m57 0 18-12 7 3 12-17 17 20 15 5m-188 9h188"/>',
  '<path d="M92 48a42 42 0 0 1 84 0m-78 0a36 36 0 0 1 72 0"/></g>',
  '<path class="ws-guide" d="M132 2v6m-27 3 3 4m49-4-4 5m22 14-5 2M89 31l6 2m97-11v4m-2-2h4m-101-13v4m-2-2h4m76 0v3m-1.5-1.5h3"/>',
  '<path class="ws-moon" d="M141 11a10.5 10.5 0 1 0 6 17 10.6 10.6 0 0 1-6-17Z"/>',
  '<g class="ws-mass"><path d="m84 41 48-19 48 19zm6 2h84v3H90zm7 5h5v14h-5zm14 0h5v14h-5zm37 0h5v14h-5zm14 0h5v14h-5zm-72 15h84v3H90zm-7 4h98v3H83z"/>',
  '<path d="m125 61 1-13 6-4 7 4 1 13z"/></g>',
  '<g class="ws-stroke"><path d="m84 41 48-19 48 19zm10-2 38-14 37 14zm-7 4h90m-84 4h79M96 48h7m7 0h7m30 0h7m8 0h7M98 49v12m14-12v12m37-12v12m15-12v12"/>',
  '<path d="M93 63h78m-84 4h89m-96 3h102m-109 3h118M125 61V49l7-5 7 5v12m-9-12v10m5-10v10M67 65v-6m-5-1q5 7 10 0zm125 7v-6m-5-1q5 7 10 0z"/></g>',
  '<g class="ws-glint"><path d="m88 40 44-17 43 16m-69 1h52m-60 9v10m50-10v10M83 70h97"/>',
  '<path d="M67 55q-4-5 1-9 0 3 2 5l-1 4m116 0q-3-3 2-8-1 3 1 5l-1 3"/></g>'
]);
const plates = Object.freeze({
  production:{ title:'营造工坊', label:'每周期产能', scene:workshop },
  gold:{ title:'城市集市', label:'国库余额', scene:market },
  faith:{ title:'信仰圣殿', label:'可用信仰', scene:sanctuary }
});
const fmt = new Intl.NumberFormat('zh-CN',{ maximumFractionDigits:1 });
function quantity(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return fmt.format(value);
}
import {yieldArt} from './yield-art.js';
export function workshopScene(mode, context = {}) {
  const key = mode === 'gold' || mode === 'faith' ? mode : 'production';
  const { title,label,scene } = plates[key];
  const value = key === 'production' ? context?.city?.yields?.production : context?.player?.[key];
  // Text is authored or formatted from a finite number; never inject player/city strings into markup.
  return '<div class="ws-scene" role="group" aria-label="'+title+'">'+
    '<div class="ws-caption"><strong class="ws-name">'+title+'</strong>'+
    '<span class="ws-stat">'+yieldArt(key)+'<span class="ws-stat-label">'+label+'</span><b class="ws-amount">'+quantity(value)+'</b></span></div>'+
    '<svg class="ws-plate" aria-hidden="true" focusable="false" viewBox="0 0 220 76" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">'+scene+'</svg></div>';
}
