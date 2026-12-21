import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import * as E from '../src/engine.mjs';
import {TECHS} from '../src/rules.mjs';
import {RealtimeSimulation,STEP} from '../src/realtime.mjs';
import {stockCost,maintenanceDemand} from '../src/strategic-stock.mjs';

// No drivers or save files are needed for the production and landing rules.
export function checkAirBases(pass){
  const g=E.createGame({seed:'AIR-BASE-SLOTS',size:'small',players:2,barbarians:false,
    naturalWondersEnabled:false,climateEnabled:false,autosaveEnabled:false});
  g.units=[];
  g.cityStates={version:1,seeded:true,states:[]};
  for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',hill:false,feature:null,
    resource:null,improvement:null,district:null,cityId:null,territoryCity:null,
    owner:null,river:false,riverEdges:[],camp:false,ruin:false});
  const p=g.players[0];
  for(const player of g.players)player.manual=true;
  Object.assign(p,{techs:Object.keys(TECHS),gold:10000,strategicStock:{aluminum:50}});
  const settle=(owner,x)=>E.foundCity(g,g.players[owner],E.addUnit(g,owner,'settler',g.map.width*12+x));
  const home=settle(0,10),rear=settle(0,17);
  settle(1,36);
  home.population=8;
  E.refreshVisibility(g);
  const sim=new RealtimeSimulation(g);
  const produce=(item,tile)=>{
    E.applyAction(g,p,{type:'produce',city:home.id,item,tile});
    assert.equal(home.production?.item,item);
    home.production.progress=E.orderCost(g,home)-1;
    E.finishTurn(g,{actions:false});
    assert.notEqual(home.production?.item,item,item+' did not complete');
  };
  const target=(u,tile)=>E.rebaseTargets(g,p,u).find(t=>t.tile===tile);
  const flight=(u,tile)=>({type:'rebase',unit:u.id,tile});
  try{
    assert(!E.buildable(g,p,home,'drone'),'City parking cannot train aircraft');
    assert(!E.buildable(g,p,home,'hangar'));
    const site=E.productionOptions(g,p,home).find(o=>o.item==='airport'&&E.deploymentFree(g,o.tile));
    assert(site,'A legal empty airport site is required');
    const base=g.map.tiles[site.tile];
    produce('airport',base.id);
    assert(E.operationalAirport(g,p,base));
    assert.equal(base.district.city,home.id);
    assert(!E.buildable(g,p,home,'terminal'));
    const first=E.addUnit(g,p.id,'fighter',rear.tile);
    const capacity=n=>{
      const option=target(first,base.id);
      assert.equal(option?.capacity,n);
      assert.equal(option.slots,n);
    };
    capacity(4);
    produce('hangar');
    capacity(6);
    produce('terminal');
    capacity(8);
    // The existing fighter also consumes one aluminum during settlement.
    const aluminum=p.strategicStock.aluminum-maintenanceDemand(g,p).aluminum;
    produce('drone');
    const drone=g.units.find(u=>u.owner===p.id&&u.type==='drone');
    assert.equal(drone?.tile,base.id);
    assert.equal(p.strategicStock.aluminum,aluminum-stockCost('drone'));
    assert.equal(target(first,base.id)?.slots,7);
    pass('Legal airport, hangar and terminal completions open 4, 6 and 8 slots. A drone spends aluminum and deploys there');

    // Two independent origins compete for the last slot. A cancelled flight must release it.
    const second=E.addUnit(g,p.id,'fighter',home.tile);
    for(let i=0;i<6;i++)E.addUnit(g,p.id,'fighter',base.id);
    for(const u of [first,second])assert.equal(target(u,base.id)?.slots,1);
    assert(E.buildable(g,p,home,'drone'));
    sim.enqueue(p,[flight(first,base.id)],{manual:true});
    sim.tick(STEP);
    assert.equal(first.activity?.to,base.id);
    assert.equal(first.tile,rear.tile);
    assert(!target(second,base.id));
    assert(!E.buildable(g,p,home,'drone'));
    assert.throws(()=>E.applyAction(g,p,flight(second,base.id)));
    sim.cancel(p,first.id);
    assert.equal(first.tile,rear.tile);
    const finalSlot=target(second,base.id);
    assert.equal(finalSlot?.slots,1);
    assert(E.buildable(g,p,home,'drone'));
    sim.enqueue(p,[flight(second,base.id)],{manual:true});
    sim.tick(STEP);
    assert.equal(second.activity?.to,base.id);
    assert.equal(second.tile,home.tile);
    assert(!target(drone,home.tile),'A departing aircraft retains its origin until landing');
    sim.tick(finalSlot.seconds+STEP);
    assert.equal(second.tile,base.id);
    assert(!second.activity);
    assert.equal(g.units.filter(u=>u.tile===base.id).length,8);
    assert(!E.buildable(g,p,home,'drone'));
    pass('Inbound transfers block a second landing and new production, cancellation releases the slot, landing fills it');

    const other=g.units.find(u=>u.type==='fighter'&&u.tile===base.id&&u.id!==second.id);
    assert.equal(target(other,home.tile)?.slots,1);
    const city=target(drone,home.tile);
    assert.equal(city?.capacity,1);
    assert.equal(city.slots,1);
    assert(E.deploymentFree(g,home.tile));
    sim.enqueue(p,[flight(drone,home.tile)],{manual:true});
    sim.tick(STEP);
    assert.equal(drone.activity?.to,home.tile);
    assert.equal(drone.tile,base.id);
    assert(!target(other,home.tile));
    assert(E.deploymentFree(g,home.tile),'Inbound aircraft must not reserve the ground slot');
    const guard=E.addUnit(g,p.id,'warrior',home.tile);
    sim.tick(city.seconds+STEP);
    assert.equal(sim.stats.rejected,0);
    assert.equal(drone.tile,home.tile);
    assert.equal(guard.tile,home.tile);
    assert(E.operationalAirBase(g,p,drone));
    assert(!target(other,home.tile));
    assert(E.buildable(g,p,home,'drone'),'Leaving the airport frees its last slot');
    pass('A city reserves one air slot independently of its garrison and the airport');

    // Check each promoted deck size through the same target list used for orders.
    const coast=g.map.tiles[home.tile+4];
    coast.terrain='coast';
    const carrier=E.addUnit(g,p.id,'aircraftcarrier',coast.id);
    const traits=['flightDeck','hangarDeck','foldingWings'];
    for(let level=0;level<=traits.length;level++){
      carrier.level=level;
      carrier.veteranTraits=traits.slice(0,level);
      const deck=target(other,coast.id);
      assert.equal(deck?.carrier,carrier.id);
      assert.equal(deck.capacity,2+level);
      assert.equal(deck.slots,2+level);
    }
    pass('Carrier transfer targets expose 2, 3, 4 and 5 slots for successive deck specializations');
  }finally{sim.dispose();}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)checkAirBases(name=>console.log('PASS '+name));
