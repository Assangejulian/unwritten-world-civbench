import {accord,BUILDINGS,usesSpecialtySlot,traditionIndex,nationalEffects,districtVariant} from './rules.mjs';
import {baseItem} from './unique-content.mjs';
import {tilesInRange} from './world.mjs';
import {CITY_STATE_TYPES,suzerain} from './city-states.mjs';
import {heritageEffects,heritageRouteGold} from './heritage.mjs';
import {operationalBuilding} from './leader-events.mjs';
import {naturalCityBonuses} from './natural-wonders.mjs';
import {tradeDestination,usesStateTrade,countsForTrade} from './trade-destinations.mjs';
import {railwayService,tradeCanalGold} from './trade-network.mjs';

const districtGoods={campus:'science',holy:'faith',theater:'culture',commercial:'gold',harbor:'gold',industrial:'production',barracks:'production'};
const provisions=new Set(['campus','holy','theater']);
function districtTrade(g,p,from,to,seen,add){
 if(to.state){
  const s=to.state,kind=CITY_STATE_TYPES[s.type];
  add(kind.name+'城邦',s.type==='military'?{production:1,gold:1}:{[kind.yield]:s.type==='trade'?3:2});
  if(operationalBuilding(g,from,kind.district))add('始发地·'+BUILDINGS[kind.district].name,{[kind.yield]:1});
  if(suzerain(g,s)===p.id)add('宗主国',{gold:2});
  return;
 }
 // Foreign contracts can use only the districts the merchant's owner has observed.
 const types=new Set();
 for(const tile of tilesInRange(g.map,g.map.tiles[to.tile],3)){
  const t=to.owner===p.id?tile:seen(tile.id);
  if(t?.district?.city===to.id&&!t.pillaged)types.add(baseItem(t.district.item));
 }
 for(const type of types){
  const key=districtGoods[type];if(!key)continue;
  const item=to.owner!==p.id?key:provisions.has(type)?'food':'production';
  add('目的地·'+BUILDINGS[type].name,{[item]:item==='gold'?2:1});
 }
}

// The oldest two active foreign departures earn the perk. A new preview comes last.
function westMarketCulture(g,p,from,route){
 if(districtVariant(p,'commercial',g)?.id!=='westmarket'||!operationalBuilding(g,from,'commercial'))return false;
 let count=0;
 for(const r of g.routes){
  if(r===route||route.id!=null&&route.id===r.id)break;
  if(r.owner===p.id&&r.from===from.id&&countsForTrade(g,r,'foreignRoute')&&++count===2)return false;
 }
 return true;
}

// Route receipts precede city-wide multipliers. Treaty shares use the commercial
// subtotal, before local infrastructure and natural wonder bonuses.
export function tradeLedger(g,p,from,to,route,{seen,settle=false,commercialOnly=false,natural}={}){
 const yields={gold:0},sources=[],foreign=to.owner!==p.id,modern=usesStateTrade(g);
 const add=(label,amounts)=>{
  if(!amounts||!Object.values(amounts).some(Boolean))return;
  for(const [key,value] of Object.entries(amounts))yields[key]=(yields[key]||0)+value;
  if(modern&&!commercialOnly&&!settle)sources.push({label,yields:amounts});
 };
 seen??=id=>p.visible.includes(id)||g.map.tiles[id]?.owner===p.id?g.map.tiles[id]:p.knownTiles?.[id];
 if(foreign&&accord(g,'charter',to.owner)>0)add('贸易宪章',{gold:4});
 add('基础',foreign?(to.state?{gold:5}:{gold:5,science:1,culture:1}):{food:3,production:2});
 if(modern){
  districtTrade(g,p,from,to,seen,add);
  if(p.tradingPosts?.includes(to.id))add('目的地贸易站',{gold:1});
 }
 if((p.leaderRulesVersion===2?traditionIndex(p):p.id)===3)add('文明传统',{gold:3});
 add('国家政策',{gold:nationalEffects(p,g.realtime?.time??g.turn*20).routeGold||0});
 const production=!foreign&&heritageEffects(g,p).domesticRouteProduction;
 add('伟人与奇观',{gold:heritageRouteGold(g,p,route,yields.gold)-yields.gold,...(production?{production}:{})});
 const e=p.ageEffects;
 if(!foreign&&(e?.gate||e?.iron))add(e.gate?'闭关锁国':'铁幕集体化',{food:2,production:2});
 if(foreign&&e?.league)add('万国之盟',{gold:2*(g.cityStates?.states||[]).filter(s=>suzerain(g,s)===p.id).length});
 if(foreign&&e?.coinage){
   const districts=to.state?0:tilesInRange(g.map,g.map.tiles[to.tile],3).filter(tile=>{
     const t=seen(tile.id);
     return t?.district?.city===to.id&&!t.pillaged&&usesSpecialtySlot(t.district.item);
   }).length;
   add('币制改革',{gold:3+districts});
 }
 if(commercialOnly){if(e?.corsair)yields.gold*=.5;return {yields};}
 if(foreign&&westMarketCulture(g,p,from,route))add('西市·鸿胪坊',{culture:1});
 const road=settle?id=>g.map.tiles[id]:seen;
 if(route.routing){
  add('铁路',{gold:railwayService(g.map,route.path,road).gold});
  if(modern||settle)add('运河',{gold:tradeCanalGold(route.path,road)});
 }else if(settle&&(operationalBuilding(g,from,'canal')||operationalBuilding(g,to,'canal')))add('运河',{gold:2});
 if(modern||settle)add('自然奇观',(natural??naturalCityBonuses(g,p,from)).routeBonus);
 if(foreign&&e?.inquisition&&yields.science)add('异端审讯',{science:-yields.science});
 if(e?.corsair)add('私掠许可证',Object.fromEntries(Object.entries(yields).map(([k,n])=>[k,-n*.5])));
 return {yields,...(modern&&!settle?{sources,newPost:!p.tradingPosts?.includes(to.id),...(to.state?{state:to.state.id}:{})}:{})};
}

export function routeGold(g,p,route){
 const from=g.cities.find(c=>c.id===route.from),to=tradeDestination(g,route.to);
 return from&&to?tradeLedger(g,p,from,to,route,{commercialOnly:true}).yields.gold:0;
}

export function ownTradeRoutes(g,view){
 const routes=g.routes.filter(r=>view<0||r.owner===view);
 if(!usesStateTrade(g))return routes;
 return routes.map(r=>{
  const p=g.players[r.owner],from=g.cities.find(c=>c.id===r.from),to=tradeDestination(g,r.to);
  return p&&from&&to?{...r,...tradeLedger(g,p,from,to,r)}:r;
 });
}
