// National agendas (国家议题): the player-facing face of the existing doctrine rules.
// Each agenda is exactly one NATIONAL_POLICIES doctrine (its real yield effect is unchanged) plus the
// development strategy the C++ steward follows if the seat is handed over. The strategy is an AI
// preference only, so the council page never shows it; choosing an agenda submits both through the
// unchanged /api/strategy route (doctrine cooldown and validation stay authoritative on the server).
import {NATIONAL_POLICIES} from '/rules.mjs';

export const AGENDAS = Object.freeze({
  balanced: {name: '守成持中', latin: 'AEQUITAS', icon: 'scales', strategy: 'adaptive', motto: '执两用中，审势而后动。'},
  academy: {name: '启明求知', latin: 'SAPIENTIA', icon: 'science', strategy: 'science', motto: '高塔观星，穷格物之理。'},
  mobilization: {name: '铁血强军', latin: 'VIRTUS', icon: 'swords', strategy: 'domination', motto: '厉兵秣马，以戈止戈。'},
  frontier: {name: '拓土垦荒', latin: 'ABUNDANTIA', icon: 'wheat', strategy: 'adaptive', motto: '负耒出关，野无遗壤。'},
  commerce: {name: '万商通衢', latin: 'MERCATURA', icon: 'coin', strategy: 'economy', motto: '驼铃帆影，货通四海。'},
  heritage: {name: '文脉传薪', latin: 'MEMORIA', icon: 'lyre', strategy: 'culture', motto: '弦歌金石，绵延千秋。'},
  devotion: {name: '圣火长明', latin: 'PIETAS', icon: 'flame', strategy: 'religion', motto: '坛火长燃，万民同瞻。'},
  industry: {name: '百工兴邦', latin: 'FABRICA', icon: 'gear', strategy: 'economy', motto: '千炉齐鸣，机杼生风。'}
});

export const agendaKey = p => (p?.doctrine && AGENDAS[p.doctrine] ? p.doctrine : 'balanced');
// The effect line comes from the doctrine rule text, trimmed of its AI preference clause ("优先…").
export const agendaEffect = key => (NATIONAL_POLICIES[key]?.description || '').replace(/[，,]\s*优先[^。]*。?$/, '。').replace(/^保持均衡，/, '');

const PATHS = {
  scales: 'M12 3v18M7 21h10M4 7h16M6 7l-3 6h6l-3-6ZM18 7l-3 6h6l-3-6ZM3 13a3 3 0 0 0 6 0M15 13a3 3 0 0 0 6 0',
  science: 'M9 3h6m-5 0v7L4 20h16l-6-10V3M7 16h10',
  swords: 'M4 4l9 9M4 4h4M4 4v4M20 4l-9 9M20 4h-4M20 4v4M7 17l-3 3M17 17l3 3M9 15l-2 2m10-2 2 2',
  wheat: 'M12 22V3m0 14c-6 0-8-4-8-7 6 0 8 3 8 7Zm0-5c5 0 7-4 7-7-5 0-7 3-7 7Zm0 9c5 0 7-3 7-6-5 0-7 3-7 6Z',
  coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm3 5h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9m3-10v12',
  lyre: 'M7 4c-2 4-2 9 1 13M17 4c2 4 2 9-1 13M7 17h10M8 21h8M10 8v9M14 8v9M6 4h3M15 4h3',
  flame: 'M12 22c-4 0-7-3-7-7 0-5 5-7 5-12 3 2 4 5 4 7 1-1 2-2 2-4 2 2 3 5 3 9 0 4-3 7-7 7Zm0 0c-2 0-3-1.5-3-3.5S12 15 12 13c1 2 3 3 3 5.5S14 22 12 22Z',
  gear: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v3m0 14v3M2 12h3m14 0h3M4.9 4.9 7 7m10 10 2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
  passive: 'M12 2 4 5v6c0 5 3.5 9.5 8 11 4.5-1.5 8-6 8-11V5l-8-3Zm0 5v10M7 12h10',
  active: 'M13 2 4 14h7l-1 8 9-12h-7l1-8Z',
  signature: 'M12 2l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 15.6 6.6 18.5l1.2-6L3.3 8.3l6.1-.7L12 2Z',
  unit: 'M5 21l4-4M14.5 3.5l6 6L9 21H3v-6L14.5 3.5ZM12 6l6 6',
  building: 'M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6M9 11h.01M15 11h.01',
  tradition: 'M4 20h16M6 20V10m4 10V10m4 10V10m4 10V10M3 9l9-6 9 6H3Z',
  government: 'M3 21h18M4 10h16M12 3l8 5H4l8-5ZM6 10v8m4-8v8m4-8v8m4-8v8',
  policy: 'M6 3h9l4 4v14H6V3Zm9 0v4h4M9 12h7M9 16h7M9 8h3',
  envoy: 'M3 7l9 6 9-6M3 7v11h18V7M3 7l2-3h14l2 3',
  levy: 'M5 21V3m0 1h11l-2 4 2 4H5M9 21h-6',
  peace: 'M4 14c3 0 5-2 6-5 1 3 3 5 6 5M12 9V3M7 21l5-7 5 7M9 18h6',
  war: 'M5 5l14 14M19 5 5 19M3 9l6-6m6 18 6-6M3 15l6 6M15 3l6 6',
  people: 'M9 7a3 3 0 1 0 0 .01M3 20c0-4 3-6 6-6s6 2 6 6M16 11a2.5 2.5 0 1 0 0-5M17 14c2.5.3 4 2.2 4 5',
  hex: 'M12 2l8.7 5v10L12 22l-8.7-5V7L12 2Z',
  shield: 'M12 3 5 6v5c0 5 3 8.5 7 10 4-1.5 7-5 7-10V6l-7-3Z',
  crown: 'm3 7 4 5 5-7 5 7 4-5-2 12H5L3 7Z',
  mask: 'M4 5c5 2 11 2 16 0v6c0 5-3.5 9-8 9s-8-4-8-9V5Zm4 6h2m4 0h2M9 15c2 1.5 4 1.5 6 0',
  liberate: 'M7 11V7a5 5 0 0 1 9.6-2M5 11h14v10H5V11Zm7 4v2',
  citystate: 'M4 21V9l4-3 4 3v12M12 21V5l4-3 4 3v16M2 21h20M7 13h2m6-4h2m-2 4h2',
  spy: 'M3 10h18M6 10l1.5-5h9L18 10M8 15a2 2 0 1 0 0 .01M16 15a2 2 0 1 0 0 .01M10 15h4M5 21c1-2.5 4-4 7-4s6 1.5 7 4',
  network: 'M12 5a2 2 0 1 0 0 .01M5 18a2 2 0 1 0 0 .01M19 18a2 2 0 1 0 0 .01M12 7v5M12 12l-5.5 4.5M12 12l5.5 4.5M7 18h10',
  horn: 'M3 10v4h3l7 5V5L6 10H3Zm13-1c1.5 1.5 1.5 4.5 0 6M19 6c3 3 3 9 0 12',
  compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm4 5-2.5 5.5L8 16l2.5-5.5L16 8Z',
  pin: 'M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11Zm0-9a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z',
  ear: 'M7 10a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 .5M10 10a2 2 0 0 1 4 0c0 1.5-2 2-2 3.5',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5V11Zm7 4v2',
  anchor: 'M12 5a2 2 0 1 0 0 .01M12 7v14M8 10h8M4 14c0 4 3.5 7 8 7s8-3 8-7M4 14l-1.5 2M20 14l1.5 2',
  dove: 'M3 14c4 0 6-2 8-6 1-2 3-3 5-3l2 2-3 1c0 6-4 10-10 10l2-3-4-1Zm13-7h.01'
};
export const uiIcon = (name, cls) => agendaIcon(name, cls);
export const agendaIcon = (name, cls = 'r2-ic') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${PATHS[name] || PATHS.signature}"/></svg>`;
