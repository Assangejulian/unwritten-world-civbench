import {yieldArt} from './yield-art.js';
import {orderArt} from './order-art.js';

// Distinct colors and crests keep the routes sortable by eye at a glance.
const crests={
 science:['#276bb4','science'],culture:['#8341ad','culture'],religion:['#6f737e','faith'],
 trade:['#b87a12','gold'],industry:['#c15a1a','production'],military:['#ac3036','defense']
};
export function marketCrest(id,states){
 const state=id<0&&states?.states?.find(s=>-s.id-1===id);
 const [ink,kind]=crests[state?.type]||['#38665e',''];
 const emblem=kind==='defense'?'<img src="/assets/ui/annals/orb-defense.webp" alt="">':yieldArt(kind);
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
