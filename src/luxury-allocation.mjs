import {RESOURCES} from './rules.mjs';

export const CITIES_PER_LUXURY=4;

// One imported or domestic copy suffices; duplicates do not make a second pool.
// Use the current round's non-luxury balance and update the running need between
// varieties. No calls to city yield evaluation and no changes to saved state.
export function allocateLuxuries(cities,supplies,baseBalance){
 const balances=new Map(),deliveries=new Map(),count=new Map();
 for(const c of cities){balances.set(c.id,baseBalance(c));count.set(c.id,0);deliveries.set(c.id,[]);}
 for(const key of Object.keys(RESOURCES)){
  if(RESOURCES[key].category!=='luxury'||!(supplies[key]>0))continue;
  const recipients=[...cities].sort((a,b)=>balances.get(a.id)-balances.get(b.id)||b.population-a.population||a.id-b.id).slice(0,CITIES_PER_LUXURY);
  for(const {id}of recipients){balances.set(id,balances.get(id)+1);count.set(id,count.get(id)+1);deliveries.get(id).push(key);}
 }
 return {count,deliveries};
}
