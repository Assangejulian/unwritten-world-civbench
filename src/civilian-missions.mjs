import {ageRecord} from './ages.mjs';
import {resourceRevealed,specialtyDistrictSlots,usesSpecialtySlot,UNITS,dist,unitTransport,civilizationEra,siegeAidFits,siegeSupportEligible,isWater} from './rules.mjs';
import {initializeCyber} from './cyber.mjs';
import {baseItem} from './unique-content.mjs';
import {archaeologyAt,battlefieldAt,artifactTitle,artifactSource} from './archaeology.mjs';
import {neighbors,seedNumber} from './world.mjs';
import {theologicalTarget,resolveTheologicalDuel} from './religion.mjs';
import {workSlots} from './heritage.mjs';
const time=g=>g.realtime?.time??g.turn*20;
function galleries(g,p){
 const result=[];
 for(const c of g.cities){
  if(c.owner!==p.id||!c.legacyArtifactAnnex&&!c.buildings.includes('archaeological_museum'))continue;
  const slots=workSlots(g,c).filter(s=>s.active&&s.type==='artifact');
  const slot=slots.find(s=>!g.heritage.works.some(w=>w.slot===s.id||w.transfer?.slot===s.id));
  if(!slot)continue;
  const group=g.heritage.works.filter(w=>!w.transfer&&slots.some(s=>s.id===w.slot));
  result.push({slot,group});
 }
 return result;
}
export function hasArtifactRoom(g,p){return galleries(g,p).length>0;}
const seededOrigin=t=>({era:(t.variant||0)%4,maker:Math.floor((t.variant||0)/4)%8});
function excavationOptions(g,p,t,rooms,live){
 const site=archaeologyAt(g,p,t,{live});
 if(!site||!rooms.length||t.owner!==null&&t.owner!==p.id)return [];
 const battlefield=battlefieldAt(g,p,t,{live});
 const {era,maker}=battlefield||seededOrigin(t);
 const options=battlefield?.participants.length?battlefield.participants:[maker];
 return options.map(id=>{
  let best;
  for(const {slot,group} of rooms){
   // Attribute only to identified participants. No score oracle for unidentified finds.
   const sources=new Set(group.map(artifactSource));
   const progress=id!==undefined&&group.every(w=>w.era===era&&w.maker!==undefined&&(!w.battlefield||w.maker===p.id||p.met.includes(w.maker)))&&
    sources.size===group.length&&!sources.has(artifactSource({maker:id,battlefield}))?group.length+1:0;
   if(!best||progress>best.hint.themeProgress)best={
    ...(battlefield&&id!==undefined?{provenance:id}:{}),
    hint:{site,era,museum:slot.city,themeProgress:progress,utility:180+progress*25+(battlefield?15:0),...(battlefield?{battlefield}:{})}
   };
  }
  return best;
 }).sort((a,b)=>b.hint.utility-a.hint.utility);
}
export function matchingMission(v,a){
 return v.type===a.type&&(v.targetUnit===undefined||v.targetUnit===a.targetUnit)&&(v.city===undefined||v.city===a.city)&&
  (v.targetCity===undefined||v.targetCity===a.targetCity)&&(a.type!=='excavate'||a.provenance===undefined||a.provenance===v.provenance);
}
const venueFor=t=>t.district?.kind==='wonder'?{name:'奇观',value:600,risk:18}:baseItem(t.district?.item)==='theater'?{name:'剧院广场',value:450,risk:24}:baseItem(t.district?.item)==='entertainment'?{name:'娱乐中心',value:375,risk:28}:t.cityId!=null?{name:'城市中心',value:250,risk:36}:null;
function concertAt(g,p,u,t){
 const venue=venueFor(t),c=g.cities.find(c=>c.id===(t.cityId??t.district?.city));
 if(!venue||!c||!g.players[c.owner]?.alive||c.owner===p.id||!p.knownCities?.[c.id]||!p.visible.includes(t.id)||u.concertHistory?.includes(t.id)||p.relations[c.owner]?.status==='war'||t.pillaged)return null;
 const level=u.concertLevel||0;
 return {venue:venue.name,tourism:Math.round((venue.value+level*75)*(p.ageEffects?.postcard?1.4:1)),risk:Math.max(5,venue.risk-level*7),targetPlayer:c.owner};
}
export function siegeSupport(g,u,city,viewer=null){
 if(!city?.walls||!siegeSupportEligible(u.type)||unitTransport(u,g.map.tiles[u.tile]))return {};
 const center=g.map.tiles[city.tile],support={};
 for(const v of g.units){
  if(v.owner!==u.owner||v.hp<=0||viewer!=null&&v.owner!==viewer&&!g.players[viewer]?.visible.includes(v.tile))continue;
  const aid=UNITS[v.type]?.support,t=g.map.tiles[v.tile];
  if(!aid||!siegeAidFits(aid,city)||unitTransport(v,t)||dist(t,center,g.map)!==1)continue;
  if(aid==='tower')return {tower:true};
  support.ram=true;
 }
 return support;
}
// A naturalist completes the park instantly. Respect reserved plots and slots and
// leave resource-clearing decisions to the city placement flow with explicit consent.
function parkSite(g,p,c,t,buildable){
 if(!c||resourceRevealed(t.resource,p)||!buildable?.(g,p,c,'nationalpark',t.id))return false;
 const plans=c.productionQueue?.owner===p.id?[...c.productionQueue.items]:[];
 if(c.production)plans.push(c.production);
 if(plans.some(o=>o.item==='nationalpark')||g.cities.some(city=>city.owner===p.id&&
    city.productionQueue?.owner===p.id&&city.productionQueue.items.some(o=>o.tile===t.id)))return false;
 if(c.production?.tile===t.id)return false;
 return [...c.districts,...plans].filter(o=>usesSpecialtySlot(o.item)).length<specialtyDistrictSlots(g,c);
}
export function civilianMissionActions(g,p,u,{buildable}={}){
 if(!u||u.owner!==p.id||u.hp<=0||u.charges<=0||u.acted||u.moves<=0||u.activity||(u.type!=='archaeologist'&&unitTransport(u,g.map.tiles[u.tile]))||(u.supportUntil||0)>time(g))return [];
 const t=g.map.tiles[u.tile],actions=[];
 if(u.type==='archaeologist')for(const choice of excavationOptions(g,p,t,galleries(g,p),true))actions.push({type:'excavate',unit:u.id,...choice});
 if(u.type==='naturalist'){const c=g.cities.find(c=>c.id===t.territoryCity&&c.owner===p.id);if(parkSite(g,p,c,t,buildable))actions.push({type:'establishPark',unit:u.id,city:c.id,hint:{utility:160}});}
 // 纪元律典: a press crew reports from beside a foreign city, lowering that city's opinion for 10 periods.
 if(u.type==='journalist')for(const c of g.cities)if(c.owner!==p.id&&g.players[c.owner]?.alive&&p.knownCities?.[c.id]&&p.visible.includes(c.tile)&&dist(g.map.tiles[c.tile],t,g.map)<=1&&!(g.cyber?.effects||[]).some(e=>e.kind==='opinion'&&e.city===c.id&&e.owner===p.id&&e.until>time(g)))actions.push({type:'report',unit:u.id,targetCity:c.id,hint:{utility:150,targetPlayer:c.owner}});
 if(u.type==='rockband'){const hint=concertAt(g,p,u,t);if(hint)actions.push({type:'concert',unit:u.id,hint:{utility:110+hint.tourism*.2,...hint}});}
 if(['apostle','inquisitor'].includes(u.type))for(const target of g.units){
  const duel=theologicalTarget(g,p,u,target);if(duel)actions.push({type:'theologicalDuel',unit:u.id,targetUnit:target.id,hint:{utility:145+duel.damage-duel.retaliation,expectedDamage:duel.damage,retaliation:duel.retaliation,targetHealth:target.hp}});
 }
 if(u.type==='guru')for(const v of g.units)if(v.owner===p.id&&v.id!==u.id&&UNITS[v.type]?.religious&&v.religionOwner===u.religionOwner&&v.hp>0&&v.hp<100&&!v.activity&&!unitTransport(v,g.map.tiles[v.tile])&&(v.medicalUntil||0)<=time(g)&&dist(g.map.tiles[v.tile],t,g.map)<=1)actions.push({type:'religiousHeal',unit:u.id,targetUnit:v.id,hint:{utility:160,healing:Math.min(40,100-v.hp)}});
 return actions;
}
export function civilianMissionGoals(g,p,u,{buildable,siegeCities=[]}={}){
 const s=UNITS[u.type];
 if(s?.support){
  const spotter=s.support==='spotter',allies=g.units.filter(v=>v.owner===p.id&&v.hp>0&&(spotter?UNITS[v.type]?.siege:siegeSupportEligible(v.type))&&!unitTransport(v,g.map.tiles[v.tile]));
  if(!spotter){
   // Approach a known, unoccupied land exit only if a suitable assault force is present.
   const goals=siegeCities.filter(c=>siegeAidFits(s.support,c)&&allies.some(v=>dist(g.map.tiles[v.tile],g.map.tiles[c.tile],g.map)<=4))
    .flatMap(c=>neighbors(g.map,g.map.tiles[c.tile])).filter(t=>p.knownTiles[t.id]&&!isWater(p.knownTiles[t.id])&&p.knownTiles[t.id].terrain!=='mountain'&&
     (u.tile===t.id||!g.units.some(v=>v.hp>0&&v.tile===t.id&&(v.owner===p.id||p.visible.includes(v.tile)))))
    .map(t=>({tile:t.id,assaultSupport:true}));
   if(goals.length)return goals;
  }
  return allies.map(v=>({tile:v.tile,range:1}));
 }
 if(u.type==='guru')return g.units.filter(v=>v.owner===p.id&&v.hp<100&&UNITS[v.type]?.religious&&v.religionOwner===u.religionOwner).map(v=>({tile:v.tile,range:1}));
 if(u.type==='archaeologist'){
  const rooms=galleries(g,p),goals=[];
  if(rooms.length)for(const t of Object.values(p.knownTiles||{})){
   if(!t.archaeology)continue;
   const choice=excavationOptions(g,p,t,rooms,false)[0];
   if(choice)goals.push({tile:t.id,cost:(270-choice.hint.utility)/15});
  }
  return goals;
 }
 if(u.type==='naturalist')return g.map.tiles.filter(t=>t.owner===p.id&&p.explored.includes(t.id)).filter(t=>{const c=g.cities.find(c=>c.id===t.territoryCity&&c.owner===p.id);return parkSite(g,p,c,t,buildable);}).map(t=>({tile:t.id}));
 if(u.type==='rockband')return Object.values(p.knownTiles||{}).filter(t=>{
  const city=p.knownCities?.[t.cityId??t.district?.city],r=p.relations[city?.owner];
  return city&&g.players[city.owner]?.alive&&city.owner!==p.id&&r?.status!=='war'&&(r?.openBorders||r?.status==='alliance')&&venueFor(t)&&!t.pillaged&&!u.concertHistory?.includes(t.id);
 }).map(t=>({tile:t.id}));
 return [];
}
export function applyCivilianMission(g,p,a,{buildable,completeProduction,event}){
 if(!['excavate','establishPark','concert','theologicalDuel','religiousHeal','report'].includes(a.type))return false;
 const u=g.units.find(v=>v.id===a.unit&&v.owner===p.id),valid=civilianMissionActions(g,p,u,{buildable}).find(v=>matchingMission(v,a));
 if(!valid)throw Error('当前地点、次数、目标或设施不满足任务条件。');
 const t=g.map.tiles[u.tile];let message;
 if(a.type==='excavate'){
  const {slot}=galleries(g,p).find(({slot})=>slot.city===valid.hint.museum);
  const battlefield=g.archaeology.battles?.[t.id];
  const origin=battlefield?{battlefield,era:battlefield.era,maker:valid.provenance??battlefield.participants[0]}:seededOrigin(t);
  const title=battlefield?artifactTitle(battlefield):(valid.hint.site==='shipwreck'?'沉船文物':'出土文物')+' · '+t.col+','+t.row;
  g.heritage.works.push({id:g.heritage.nextWork++,title,type:'artifact',origin:'archaeology',site:t.id,...origin,city:slot.city,slot:slot.id,culture:3,tourism:4});
  delete g.archaeology.sites[t.id];if(battlefield)delete g.archaeology.battles[t.id];
  message='文物已送入考古博物馆。';
 }
 if(a.type==='establishPark'){const c=g.cities.find(c=>c.id===a.city);if(!completeProduction(g,p,c,{item:'nationalpark',tile:t.id}))throw Error('公园地块已不可用。');message='国家公园已建立。';}
 if(a.type==='concert'){
  const {tourism,risk,targetPlayer:id,venue}=valid.hint,history=u.concertHistory??=[];
  const retired=seedNumber([g.seed,'concert',u.id,t.id,history.length].join(':'))%100<risk;
  ageRecord(g,p,['concert'],'concert:'+u.id+':'+t.id);
  history.push(t.id);p.tourism+=tourism;p.tourists.lastTourism+=tourism;p.tourists.visiting[id]=(p.tourists.visiting[id]||0)+tourism/(200*Math.max(1,g.players.length-1));
  if(retired)u.charges=1;else u.concertLevel=Math.min(2,(u.concertLevel||0)+1);
  message=venue+'巡演：+'+tourism+' 旅游'+(retired?' · 乐队解散。':'。');
 }
 if(a.type==='theologicalDuel'){
  const v=g.units.find(v=>v.id===a.targetUnit),duel=resolveTheologicalDuel(g,p,u,v);
  u.moves=0;u.acted=true;u.supportUntil=time(g)+12;
  event(g,'religion',`神学辩论：对手生命 −${duel.damage}，自身 −${duel.retaliation}。`,p.id,v.tile,[p.id,v.owner]);return true;
 }
 if(a.type==='report'){const c=g.cities.find(c=>c.id===a.targetCity),scale=1+civilizationEra(p)*.5;initializeCyber(g);g.cyber.effects.push({kind:'opinion',owner:p.id,target:c.owner,city:c.id,value:-8,until:time(g)+200});g.cyber.effects=g.cyber.effects.slice(-160);p.tourism=(p.tourism||0)+Math.round(20*scale);p.cultureBank=(p.cultureBank||0)+15*scale;message=`采访报道：${c.name} 10 周期内舆论 −8，本国获得 ${Math.round(20*scale)} 旅游。`;}
 if(a.type==='religiousHeal'){const v=g.units.find(v=>v.id===a.targetUnit);v.hp=Math.min(100,v.hp+40);v.medicalUntil=time(g)+12;message='同信仰宗教单位恢复生命。';}
 u.charges--;u.moves=0;u.acted=true;u.supportUntil=time(g)+12;if(!u.charges)u.hp=0;
 event(g,a.type==='excavate'?'excavate':'culture',message,p.id,u.tile);return true;
}
