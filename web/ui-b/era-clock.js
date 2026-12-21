import {ERAS,AGE_TIERS} from '/rules.mjs';
import {language} from '../i18n.js';

// The dial measures time, independently of the score needed for the next tier.
export function eraClock(g,era) {
  const a=g.ages, left=Math.max(0,a.nextTurn-g.turn);
  const progress=Math.max(0,Math.min(1,1-left/Math.max(1,a.length||a.nextTurn-a.startTurn)));
  const mechanical=era>=4, en=language()==='en';
  const title=en?`Next age in ${left} turn${left===1?'':'s'} · Turn ${a.nextTurn}`:`距下个时代还有 ${left} 回合 · 第 ${a.nextTurn} 回合结算`;
  // An open celestial hand frames the sun at the start of each age.
  const hand=(degrees,short)=>{
    const scale=short ? (mechanical ? .64 : .38) : 1;
    const open=!short&&!mechanical;
    const stem=open?'L99 70 A17 17 0 0 1 99 36 L99 34 Q93 28 100 11 Q107 28 101 34 L101 36 A17 17 0 0 1 101 70':'L99 34 Q93 28 100 11 Q107 28 101 34';
    return `<g transform="rotate(${degrees} 100 100) translate(0 ${100*(1-scale)}) scale(1 ${scale})" stroke="#1e1613" stroke-width="1.1" fill="${short?'#c17030':'#ffe59a'}">
      <path fill-rule="evenodd" d="M100 118 Q90 110 98 104 ${stem} L102 104 Q110 110 100 118 Z M100 19 L98 28 L100 32 L102 28 Z ${open?'M100 38 a15 15 0 1 1 0 30 a15 15 0 1 1 0 -30 Z':''}"/>
      <path transform="translate(0 ${open?38:0})" d="M100 45 C85 42 95 35 96 38 M100 45 C115 42 105 35 104 38" fill="none" stroke="#ffe29c" stroke-width="1.7"/>
    </g>`;
  };
  return `<div class="era-instrument">
    <div class="era-dial" data-dial="${mechanical?'mechanical':'celestial'}" role="progressbar" aria-label="${title}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(100*progress)}">
      <img src="/assets/ui/eras/${mechanical?'machine':'celestial'}.webp" alt="">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r="97" stroke="#4e4839" stroke-width="3" fill="none"/>
        <circle cx="100" cy="100" r="97" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" fill="none" pathLength="1" stroke-dasharray="${progress} 1" transform="rotate(-90 100 100)"/>
        ${hand(progress*30+era*30,true)}${hand(progress*360,false)}
        <circle cx="100" cy="100" r="6" fill="#8a3423" stroke="#f7d491" stroke-width="2"/>
      </svg>
    </div>
    <div class="era-inscription">${mechanical?'TEMPUS':'LUNA · TERRA · SOLAR'}</div>
    <div class="b4-age-countdown">${title}</div>
  </div>`;
}

export function clockPanel(g,me,era) {
  const a=me.age, score=a.score??0, t=g.ages.thresholds;
  return `<aside class="era-side"><div class="era-chapter">${ERAS[era]}</div>
    <h2>${AGE_TIERS[a.tier].name}</h2>${eraClock(g,era)}
    <div class="era-score"><b>${score}</b> / ${t.golden} 时代分</div>
    <div class="era-track" style="--floor:${100*t.dark/t.golden}%;--filled:${Math.min(100,100*score/t.golden)}%"><i></i></div>
    <div class="era-targets"><span>普通 ${t.dark}</span><span>${a.tier==='dark'?'英雄':'黄金'} ${t.golden}</span></div>
    </aside>`;
}
