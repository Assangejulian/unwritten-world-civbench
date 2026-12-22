import {RESOURCES,accord} from './rules.mjs';

export const CITIES_PER_LUXURY=4;
const luxuryKeys=Object.keys(RESOURCES).filter(key=>RESOURCES[key].category==='luxury');

// Only an active luxury subsidy allows one additional copy.
// Use the current round's non-luxury balance and update the running need between
// varieties. No calls to city yield evaluation and no changes to saved state.
export function allocateLuxuries(cities,supplies,baseBalance,g){
 const balances=new Map(),deliveries=new Map(),count=new Map();
 for(const c of cities){balances.set(c.id,baseBalance(c));count.set(c.id,0);deliveries.set(c.id,[]);}
 for(const key of luxuryKeys){
  if(!(supplies[key]>0))continue;
  const law=accord(g,'luxuries',key);
  if(law<0)continue;
  const recipients=[...cities].sort((a,b)=>balances.get(a.id)-balances.get(b.id)||b.population-a.population||a.id-b.id).slice(0,CITIES_PER_LUXURY);
  const copies=law>0&&supplies[key]>=2?2:1;
  for(const {id}of recipients){balances.set(id,balances.get(id)+copies);count.set(id,count.get(id)+copies);deliveries.get(id).push(key);}
 }
 return {count,deliveries};
}
