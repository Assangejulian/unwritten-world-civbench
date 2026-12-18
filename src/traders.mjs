import {tradeDestination,validPost,validTraderTarget} from './trade-destinations.mjs';
import {dist} from './rules.mjs';

export const TRADER_RULES=1;
export const usesTraders=g=>g.settings?.traderRules===TRADER_RULES;
// Legacy saves have no physical traders and retain the original one-route city limit.
export const routeConflict=(g,outgoing,to)=>outgoing?.some(r=>!usesTraders(g)||r.to===to)??false;
export const restingTrader=u=>u?.type==='trader'&&u.hp>0&&!u.acted&&!u.activity&&u.moves>0;
export function traderSlotsUsed(g,p,exceptCity=null){
 return g.units.filter(u=>u.owner===p.id&&u.type==='trader'&&u.hp>0).length
   +g.routes.filter(r=>r.owner===p.id).length+(p.traderReturns||[]).length
   +g.cities.filter(c=>c.owner===p.id).reduce((n,c)=>n+Number(c.id!==exceptCity&&c.production?.item==='trader')+(c.productionQueue?.items?.filter(v=>v.item==='trader').length||0),0);
}
export function queueTraderReturn(g,r){
 const p=g.players[r.owner];
 if(!p?.alive||!r.trader)return;
 const current=p.traderReturns??=[];
 if(!current.some(v=>v.id===r.trader))current.push({id:r.trader,home:r.from});
}
export function removeTradeRoutes(g,test){
 g.routes=g.routes.filter(r=>{if(!test(r))return true;queueTraderReturn(g,r);return false;});
}
// Automatic diplomacy can accept a transfer after routes have already
// advanced this round, without passing through the usual action wrapper.
export function reconcileIdleTraders(g,{cession=false}={}){
 const controlled=usesTraders(g);
 if(!controlled&&!cession)return;
 removeTradeRoutes(g,r=>
   (cession||r.trader)&&!g.cities.some(c=>c.id===r.from&&c.owner===r.owner)||
   r.trader&&!validTraderTarget(g,r));
 if(!controlled)return;
 for(const p of g.players)if(p.tradingPosts)p.tradingPosts=p.tradingPosts.filter(id=>validPost(g,p,id));
 g.units=g.units.filter(u=>{
   if(u.type!=='trader'||g.cities.some(c=>c.id===u.tradeHome&&c.owner===u.owner))return true;
   queueTraderReturn(g,{owner:u.owner,trader:u.id,from:u.tradeHome});return false;
 });
}
export function tradeTraderTile(r){const len=r.path.length-1,step=r.step||0;return r.path[r.routing&&step>len?2*len-step:step];}
export function advanceTradeRoutes(g,event,atWar){
 g.routes=g.routes.filter(r=>{
  const p=g.players[r.owner],from=g.cities.find(c=>c.id===r.from),to=tradeDestination(g,r.to);
  if(!p?.alive||!from||!to||from.owner!==r.owner||r.trader&&to.owner!==r.destinationOwner||atWar(g,from.owner,to.owner)){queueTraderReturn(g,r);return false;}
  if(--r.remaining>0)return true;
  if(r.trader){
    if(tradeTraderTile(r)===r.path[0]){
      const posts=p.tradingPosts??=[];
      if(!posts.includes(to.id)){posts.push(to.id);event(g,'trade',to.name+'建立贸易站。',p.id,to.state?null:to.tile);}
    }
    queueTraderReturn(g,r);
  }
  return false;
 });
}
export function returnTraders(g,deploy,event){
 for(const p of g.players){
  if(!p.alive){delete p.traderReturns;delete p.tradingPosts;continue;}
  if(p.tradingPosts)p.tradingPosts=p.tradingPosts.filter(id=>validPost(g,p,id));
  if(!p.traderReturns?.length)continue;
  const left=[];
  for(const record of p.traderReturns){
    const original=g.cities.find(c=>c.id===record.home);
    const cities=g.cities.filter(c=>c.owner===p.id).sort((a,b)=>Number(b.id===record.home)-Number(a.id===record.home)||(original?dist(g.map.tiles[a.tile],g.map.tiles[original.tile],g.map)-dist(g.map.tiles[b.tile],g.map.tiles[original.tile],g.map):0)||a.id-b.id);
    const c=cities.find(v=>deploy(g,p,v,'trader'));
    if(!c){left.push(record);continue;}
    const t=deploy(g,p,c,'trader');
    g.units.push({id:record.id,owner:p.id,type:'trader',tile:t.id,tradeHome:c.id,hp:100,moves:0,charges:0,xp:0,level:0,fortified:false,acted:true});
    event(g,'trade','商人返回'+c.name+'。',p.id,t.id);
  }
  if(left.length)p.traderReturns=left;else delete p.traderReturns;
 }
}
// Older end-of-turn saves can contain an idle trader whose city the AI
// just accepted. Only recover the exact donor, recipient and city in a deal.
function acceptedTransfer(g,u,city){
 const includes=ids=>Array.isArray(ids)&&ids.includes(city.id);
 const matches=(from,to)=>from===u.owner&&to===city.owner;
 return g.diplomacy?.proposals?.some(o=>o.status==='accepted'&&['peace','jointWar'].includes(o.kind)&&
   includes(o.terms?.cities)&&(o.terms.mode==='demand'?matches(o.to,o.from):matches(o.from,o.to)))||
   g.court?.offers?.some(o=>o.status==='accepted'&&['tradeDeal','demand'].includes(o.kind)&&
     (matches(o.from,o.to)&&includes(o.deal?.give?.cities)||matches(o.to,o.from)&&includes(o.deal?.receive?.cities)));
}
export function validateTraders(g){
 if(g.settings.tradeStates!==undefined&&g.settings.tradeStates!==1)throw Error('Invalid city-state trade rules.');
 if(g.settings.traderRules!==undefined&&!usesTraders(g))throw Error('Invalid trader rules.');
 const ids=new Set(g.units.map(u=>u.id)),verify=id=>Number.isSafeInteger(id)&&id>0&&id<g.nextId&&!ids.has(id);
 const pairs=new Set(),routeIds=new Set();
 for(const route of g.routes)if(route.trader!==undefined||route.to<0||route.destinationOwner<0){
   const pair=route.from+':'+route.to;
   if(route.from===route.to||pairs.has(pair)||routeIds.has(route.id))throw Error('Duplicate or invalid trade route.');
   pairs.add(pair);routeIds.add(route.id);
   if(!usesTraders(g)||!verify(route.trader)||!Number.isSafeInteger(route.owner)||!route.routing||!Array.isArray(route.path)||!g.cities.some(c=>c.id===route.from&&c.owner===route.owner&&c.tile===route.path[0])||!validTraderTarget(g,route))throw Error('Invalid assigned trader.');
   if(route.to<0){
    const known=new Set(g.players[route.owner].explored),cycle=2*(route.path.length-1);
    if(!verify(route.id)||route.id===route.trader||cycle<2||cycle>138||
       (route.remaining+(route.step||0))%cycle!==0||route.path.some(id=>!known.has(id)))throw Error('Invalid city-state route.');
   }
   ids.add(route.trader);
 }
 for(const p of g.players){
   if(p.tradingPosts!==undefined&&(!usesTraders(g)||!Array.isArray(p.tradingPosts)||p.tradingPosts.length>512||new Set(p.tradingPosts).size!==p.tradingPosts.length||p.tradingPosts.some(id=>!Number.isSafeInteger(id)||!validPost(g,p,id))))throw Error('Invalid trading posts.');
   if(p.traderReturns!==undefined&&(!usesTraders(g)||!Array.isArray(p.traderReturns)||p.traderReturns.length>512))throw Error('Invalid trader returns.');
   for(const v of p.traderReturns||[]){if(!v||!verify(v.id)||!Number.isSafeInteger(v.home))throw Error('Invalid returning trader.');ids.add(v.id);}
 }
 const ceded=new Set();
 for(const u of g.units)if(u.type==='trader'){
   const home=g.cities.find(c=>c.id===u.tradeHome);
   if(!usesTraders(g)||!Number.isSafeInteger(u.tradeHome)||!home)throw Error('Invalid trader home city.');
   if(home.owner===u.owner)continue;
   const p=g.players[u.owner];
   if(!p?.alive||p.id!==u.owner||!g.players[home.owner]||u.hp<=0||!Number.isSafeInteger(u.id)||u.id<1||u.id>=g.nextId||
      g.units.filter(v=>v.id===u.id).length!==1||p.traderReturns?.length>=512||!acceptedTransfer(g,u,home))throw Error('Invalid trader home city.');
   queueTraderReturn(g,{owner:u.owner,trader:u.id,from:u.tradeHome});ceded.add(u);
 }
 if(ceded.size)g.units=g.units.filter(u=>!ceded.has(u));
}
