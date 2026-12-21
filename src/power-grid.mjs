import {accord,dist,PLANT_FUEL,POWER_DEMAND,POWER_PLANTS} from './rules.mjs';
import {operationalBuilding} from './leader-events.mjs';
import {naturalCityBonuses} from './natural-wonders.mjs';

export const POWER_GRID_VERSION=1;
export const usesPowerGrid=g=>g.settings?.powerGrid===POWER_GRID_VERSION;
export const POWER_CAPACITY=Object.freeze({coalplant:12,oilplant:16,powerplant:24,hydroplant:7,windplant:4,solarplant:6});
export const POWER_PER_FUEL=Object.freeze({coal:4,oil:4,uranium:8});
const SUPPLY_RANGE=6;

export function validatePowerGrid(g){
  if(g.settings.powerGrid!==undefined&&!usesPowerGrid(g))throw Error('Invalid power grid rules.');
}

// Electricity is routed within a nation only. Dispatchables consume fuel only for energy actually sent.
// Run in stable rounds: renewables first; then each plant serves local/nearest unmet demand, id as tie-break.
export function dispatchPower(g,cities,fuelBudget){
  const needs=new Map(), plants=[];
  const fuel={...fuelBudget},usedFuel={},fuelByCity=new Map();
  for(const c of cities){
    const needed=(c.buildings||[]).reduce((n,k)=>n+(POWER_DEMAND[k]&&operationalBuilding(g,c,k)?POWER_DEMAND[k]:0),0);
    needs.set(c.id,{needed,supplied:0,powered:needed===0,source:null,sources:[],unserved:needed});
    const k=POWER_PLANTS.findLast(plant=>operationalBuilding(g,c,plant));
    if(k)plants.push({city:c,plant:k,fuel:PLANT_FUEL[k],capacity:POWER_CAPACITY[k]});
    const natPower=naturalCityBonuses(g,g.players[c.owner],c).cleanPower;
    if(natPower>0)plants.push({city:c,plant:'hydroplant',fuel:null,capacity:natPower});
  }
  const cityById=new Map(cities.map(c=>[c.id,c]));
  plants.sort((a,b)=>Number(!!a.fuel)-Number(!!b.fuel)||a.city.id-b.city.id);
  for(const p of plants){
    const law=p.fuel?accord(g,'fuel',p.fuel):0;
    if(law>0)p.capacity*=2;
    const unit=p.fuel?POWER_PER_FUEL[p.fuel]*(law>0?2:1):0;
    const price=law<0?2:1;
    const limit=unit?Math.min(p.capacity,Math.floor(Math.max(0,fuel[p.fuel]||0)/price)*unit):p.capacity;
    if(limit<=0)continue;
    let capacity=limit;
    const locations=[...needs.entries()].filter(([,s])=>s.unserved).map(([id,s])=>({
      id,s,d:dist(g.map.tiles[p.city.tile],g.map.tiles[cityById.get(id).tile],g.map)
    })).filter(x=>x.d<=SUPPLY_RANGE).sort((a,b)=>a.d-b.d||a.id-b.id);
    for(const {s} of locations){
      const supplied=Math.min(s.unserved,capacity);
      s.supplied+=supplied;s.unserved-=supplied;capacity-=supplied;
      s.powered=s.unserved===0;s.source??=p.plant;s.sources.push({city:p.city.id,plant:p.plant,supplied});
      if(!capacity)break;
    }
    if(p.fuel&&limit!==capacity){
      const cost=Math.ceil((limit-capacity)/unit)*price;
      fuel[p.fuel]-=cost;usedFuel[p.fuel]=(usedFuel[p.fuel]||0)+cost;
      fuelByCity.set(p.city.id,{fuel:p.fuel,units:cost});
    }
  }
  return {cities:needs,usedFuel,fuelByCity};
}
