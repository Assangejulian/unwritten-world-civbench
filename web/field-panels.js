import {gamePace} from '/rules.mjs';
import {yieldArt} from './yield-art.js';
import {orderArt} from './order-art.js';

// Distinct colors and crests keep the routes sortable by eye at a glance.
const crests={
 science:['#276bb4','science'],culture:['#8341ad','culture'],religion:['#6f737e','faith'],
 trade:['#b87a12','gold'],industry:['#c15a1a','production'],military:['#ac3036','defense']
};
export function stateEmblem(type){
 const key=crests[type]?.[1];
 return key==='defense'?'<img src="/assets/ui/annals/orb-defense.webp" alt="军事">':yieldArt(key);
}
export function marketCrest(id,states){
 const state=id<0&&states?.states?.find(s=>-s.id-1===id);
 const [ink]=crests[state?.type]||['#38665e',''];
 const emblem=stateEmblem(state?.type);
 const file=state?'scenery/citystate-v1':'order-models/city-classical';
 return '<i class="market-crest" aria-hidden="true" style="--ink:'+ink+'"><img src="/assets/'+file+'.webp" alt="">'+
   (emblem?'<i>'+emblem+'</i>':'')+'</i>';
}
export function missionPortrait(type){
 const file=({archaeologist:'archaeologist',journalist:'journalist',rockband:'rockband',naturalist:'naturalist'})[type];
 return file?'<i class="field-portrait" aria-hidden="true"><img src="/assets/unit-busts/'+file+'.webp" alt=""></i>':'';
}
export function missionMark(action){
 return '<i class="mission-mark" aria-hidden="true">'+orderArt(action.type)+'</i>';
}

// Legacy routes last 25 turns. New contracts use whole round trips at the current pace.
export function tradeProgress(game,r){
 const cycle=2*Math.max(1,(r.path?.length||1)-1);
 const period=r.routing?Math.ceil(Math.max(12,Math.round(25*gamePace(game).factor))/cycle)*cycle:25;
 const percent=Math.min(100,Math.max(0,100*r.remaining/period));
 return `<i class="trade-remain" aria-hidden="true" style="--left:${percent}%"></i>`;
}
export function bindLedger(body){
 const beads=[...body.querySelectorAll('[data-bead]')];
 const offers=body.querySelector('.offers');
 const target=b=>b.classList.contains('working')?
   body.querySelector(`.in-transit[data-link="${b.dataset.link}"]`):b.classList.contains('ready')?offers:null;
 const light=(a,b,slideOffer=false)=>{
  for(const node of body.querySelectorAll('.linked'))node.classList.remove('linked');
  for(const node of body.querySelectorAll('[data-bead].offer-slide'))node.classList.remove('offer-slide','preview');
  if(a&&b){
   a.classList.add('linked');
   b.classList.add('linked');
   if(slideOffer&&b.classList.contains('ready')&&!b.hasAttribute('aria-current'))b.classList.add('offer-slide','preview');
  }
 };
 const bind=(node,other,slideOffer=false)=>{
  if(!other)return;
  for(const type of ['mouseenter','focusin'])node.addEventListener(type,()=>light(node,other,slideOffer));
  for(const type of ['mouseleave','focusout'])node.addEventListener(type,()=>light());
 };
 for(const b of beads){
  const line=target(b);
  bind(b,line);
  if(line&&(line!==offers||offers.dataset.link===b.dataset.link))bind(line,b,line===offers);
 }
 // Preview the linked ready amber bead when hovering individual offer plaques.
 if(offers){
  const linkedBead=beads.find(b=>b.classList.contains('ready')&&b.dataset.link===offers.dataset.link)||beads.find(b=>b.classList.contains('ready'));
  if(linkedBead){
   offers.querySelectorAll('.market-line').forEach(row=>{
    for(const type of ['mouseenter','focusin'])row.addEventListener(type,()=>light(row,linkedBead,true));
    for(const type of ['mouseleave','focusout'])row.addEventListener(type,()=>light());
   });
  }
 }

 // Tag physical hanging-chain positions per group and keep accurate on resize without re-triggering drop animation.
 const groups=[...body.querySelectorAll('.market-group')];
 // Let the container query decide: the body's padding is not part of its query width.
 const columns=body.querySelector('.market-group.offers,.market-group.relocations');
 const isTwoCol=()=>columns && getComputedStyle(columns).display==='grid';
 let pairedLayout;
 const syncChainPos=()=>{
  const two=isTwoCol();
  if(two===pairedLayout)return;
  pairedLayout=two;
  for(const group of groups){
   const paired=two&&(group.classList.contains('offers')||group.classList.contains('relocations'));
   const lines=[...group.querySelectorAll('.market-line')];
   lines.forEach((line,i)=>{
    const top=paired?i<2:i===0;
    const hasBelow=paired?(i+2<lines.length):(i+1<lines.length);
    line.dataset.chainPos=top?'top':'link';
    line.dataset.chainTail=hasBelow?'1':'0';
    line.dataset.chainCol=paired?String(i%2):'0';
   });
  }
 };
 // Compute brisk weighted top-to-bottom cascade delays along each physical vertical chain.
 const assignCascade=()=>{
  const two=pairedLayout;
  let cursor=20;
  for(const group of groups){
   const lines=[...group.querySelectorAll('.market-line')];
   if(!lines.length)continue;
   const paired=two&&(group.classList.contains('offers')||group.classList.contains('relocations'));
   const isActive=group.classList.contains('active-routes');
   let maxDelay=cursor;
   lines.forEach((line,i)=>{
    let delay,tilt;
    if(isActive){
     delay=cursor+Math.min(260,i*68);
     tilt=(i%2===0?-1.1:1.1);
    }else if(paired){
     const col=i%2,row=Math.floor(i/2);
     delay=cursor+col*38+Math.min(340,row*78);
     tilt=(col===0?-1:1)*(row%2===0?1.45:0.95);
    }else{
     delay=cursor+Math.min(360,i*62);
     tilt=(i%2===0?-1.3:1.3);
    }
    line.style.setProperty('--drop-delay',delay+'ms');
    line.style.setProperty('--lag',delay+'ms');
    line.style.setProperty('--tilt',tilt+'deg');
    if(delay>maxDelay)maxDelay=delay;
   });
   cursor=Math.min(maxDelay+70,480);
  }
 };
 syncChainPos();
 assignCascade();
 body.dataset.chainReady='1';
 if(typeof ResizeObserver==='function'){
  body._chainObserver?.disconnect();
  const ro=new ResizeObserver(()=>{
   if(!body.contains(groups[0])){ro.disconnect();return;}
   syncChainPos();
  });
  ro.observe(body);
  body._chainObserver=ro;
 }

 return index=>{
  const b=beads[index],line=b&&target(b);
  if(!line)return;
  body.querySelectorAll('.picked-route').forEach(n=>n.classList.remove('picked-route'));
  b.setAttribute('aria-current','true');b.classList.add('preview');
  line.classList.add('picked-route');
  const focus=line===offers?line.querySelector('.market-line')||line:line;
  focus.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:no-preference)').matches?'smooth':'instant'});
 };
}
