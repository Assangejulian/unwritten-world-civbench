import {UNITS,VETERAN_TRAITS,veteranCapacity,veteranChoices,VETERAN_RANK_XP} from '/rules.mjs';

export const progress=unit=>'经验 '+(unit.xp||0)+' / '+((unit.level||0)+1)*VETERAN_RANK_XP;
export function veteranRank(unit,control){
 if(UNITS[unit.type]?.civilian||unit.owner<0)return '';
 if(!control)return unit.level?'<small>★ '+unit.level+'</small>':'';
 const slot=veteranChoices(unit).length>0;
 const hint=progress(unit)+(slot?' · 有待选专长':'')+' · 查看晋升';
 return '<button type="button" class="cud-rank" data-cud-rank data-unit-panel="trainVeteran" data-slot="'+slot+'" aria-controls="unit-panel" title="'+hint+'" aria-label="老兵晋升 · '+hint+'">★ '+(unit.level||0)+(slot?' 晋升':'')+'</button>';
}
export function experienceLine(u,control){
 if(!control||u.owner<0||UNITS[u.type]?.civilian)return '';
 const level=u.level||0,percent=Math.max(0,Math.min(100,((u.xp||0)/VETERAN_RANK_XP-level)*100));
 return '<div class="cud-experience" title="'+progress(u)+'" role="img" aria-label="'+progress(u)+'"><i style="width:'+percent+'%"></i></div>';
}
export const veteranBadge=key=>VETERAN_TRAITS[key].deckSlot?
   `<svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#153449" stroke="#d9b778"/><path fill="#ffe4ab" d="M15 6h2l1 7 9 5v2l-9-2-1 5 3 2v1l-4-1-4 1v-1l3-2-1-5-9 2v-2l9-5z"/></svg>`:
   `<img src="/assets/veterans/${key}.webp" width="32" height="32" loading="lazy" decoding="async" alt="">`;
export function veteranMarkup(unit,control){
 if(UNITS[unit.type].civilian||unit.owner<0)return '';
 const learned=unit.veteranTraits||[];
 if(!control)return learned.map(k=>'<span class="earned-trait">'+veteranBadge(k)+VETERAN_TRAITS[k].name+'</span>').join('');
 return '<button class="inspection-link" type="button" data-unit-panel="trainVeteran">老兵晋升<span>'+learned.length+' / '+veteranCapacity(unit)+'　›</span></button>';
}
