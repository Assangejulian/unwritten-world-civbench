import {UNITS,VETERAN_TRAITS,veteranCapacity,veteranChoices,VETERAN_TRAINING_SECONDS,VETERAN_RANK_XP} from '/rules.mjs';
const progress=unit=>'经验 '+(unit.xp||0)+' / '+((unit.level||0)+1)*VETERAN_RANK_XP;
export function veteranRank(unit,control){
 if(UNITS[unit.type]?.civilian||unit.owner<0)return '';
 if(!control)return unit.level?'<small>★ '+unit.level+'</small>':'';
 const slot=veteranChoices(unit).length>0;
 const hint=progress(unit)+(slot?' · 有空余专长名额':'')+' · 查看老兵专长';
 return `<button type="button" class="cud-rank" data-cud-rank aria-controls="inspector" title="${hint}" aria-label="${hint}">★ ${unit.level||0}${slot?' ↑':''}</button>`;
}
export function veteranMarkup(unit,tile,control,inactive,turns=false){
 if(UNITS[unit.type].civilian||unit.owner<0)return '';
 const learned=unit.veteranTraits||[],capacity=veteranCapacity(unit),available=veteranChoices(unit),air=UNITS[unit.type].domain==='air';
 const home=tile.owner===unit.owner&&!unit.embarked&&(!air||unit.airTrainingBase);
 const reason=!home?(air?'需位于本国领土内的可用航空基地。':'返回本国领土后可训练。'):inactive?'部队恢复行动后可训练。':turns?'选择永久专长，消耗本回合行动。':`训练 ${VETERAN_TRAINING_SECONDS} 秒，获得永久专长。`;
 const badge=key=>VETERAN_TRAITS[key].deckSlot?
   `<svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#153449" stroke="#d9b778"/><path fill="#ffe4ab" d="M15 6h2l1 7 9 5v2l-9-2-1 5 3 2v1l-4-1-4 1v-1l3-2-1-5-9 2v-2l9-5z"/></svg>`:
   `<img src="/assets/veterans/${key}.webp" width="32" height="32" loading="lazy" decoding="async" alt="">`;
 return `<section class="veteran-training"><h3>老兵专长 ${control?`<small>${progress(unit)}　·　</small>`:''}<small>已学 ${learned.length} / ${capacity}</small></h3>${learned.map(key=>`<p class="veteran-earned">${badge(key)}<span><strong>${VETERAN_TRAITS[key].name}</strong><small>${VETERAN_TRAITS[key].description}</small></span></p>`).join('')}${control&&available.length?`<p class="inspector-note">${reason}</p><div class="veteran-choices">${available.map(key=>`<button data-veteran="${key}" ${inactive||!home?'disabled':''} title="${VETERAN_TRAITS[key].description}">${badge(key)}<span>${VETERAN_TRAITS[key].name}</span></button>`).join('')}</div>`:!capacity?'<p class="inspector-note">晋升至 '+(UNITS[unit.type].airCapacity?'1、2、3':'1、3、5')+' 级各解锁一个专长名额，最多 3 项。</p>':''}</section>`;
}
