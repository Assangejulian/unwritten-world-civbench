// City IDs are positive. Independent markets use their existing negative faction IDs.
export const cityStateOwner=id=>-id-1;
export const stateForOwner=(g,owner)=>owner<=-2?g.cityStates?.states.find(s=>cityStateOwner(s.id)===owner&&s.capturedBy===null):null;
export const usesStateTrade=g=>g.settings?.tradeStates===1&&g.settings.traderRules===1&&g.settings.civ6Rules===1;

function market(s){
 const id=cityStateOwner(s.id);
 return {id,owner:id,tile:s.tile,name:s.name,state:s};
}
export function tradeDestination(g,id,byId){
 if(id>=0)return byId?byId.get(id):g.cities.find(c=>c.id===id);
 const s=usesStateTrade(g)&&stateForOwner(g,id);
 return s?market(s):null;
}
export function tradeDestinations(g,p){
 if(!usesStateTrade(g))return g.cities;
 return g.cities.concat(g.cityStates.states.filter(s=>s.capturedBy===null&&s.met.includes(p.id)&&!s.wars.includes(p.id)).map(market));
}
export function tradeContact(target,p){
 const s=target?.state;
 return !!s&&Array.isArray(s.met)&&s.met.includes(p.id)&&Array.isArray(s.wars)&&!s.wars.includes(p.id);
}
export function validPost(g,p,id){
 const to=tradeDestination(g,id);
 return !!to&&(!to.state||tradeContact(to,p)&&p.explored.includes(to.tile));
}
export function validTraderTarget(g,r){
 const to=tradeDestination(g,r.to),p=g.players[r.owner];
 return !!p&&!!to&&to.owner===r.destinationOwner&&to.tile===r.path?.at(-1)&&
   (to.state?tradeContact(to,p)&&p.explored.includes(to.tile):!!g.players[to.owner]);
}
export function countsForTrade(g,r,kind){
 const owner=r.destinationOwner??tradeDestination(g,r.to)?.owner;
 return owner!=null&&(kind==='route'||kind==='routes'||(owner===r.owner)===(kind==='domesticRoute'||kind==='domesticRoutes'));
}
