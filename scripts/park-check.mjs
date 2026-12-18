import assert from 'node:assert/strict';
import path from 'node:path';
import * as E from '../src/engine.mjs';
import {districtStage,productionCost} from '../src/rules.mjs';
import {ROOT,runProcess} from '../src/drivers.mjs';
const stages=['waterpark','ferriswheel','aquarium','aquaticscenter'];
const ok=msg=>console.log('PASS',msg);
function setup(){
  const g=E.createGame({seed:'TIDAL-FESTIVAL',size:'small',players:2,barbarians:false,autosaveEnabled:false,playMode:'turns',climateEnabled:false,naturalWondersEnabled:false});
  const [p,q]=g.players;p.manual=true;q.manual=true;
  p.civics=['code','games','naturalhistory','professional'];p.gold=4000;
  g.cityStates.states=[];g.units=[];
  for(const t of g.map.tiles)Object.assign(t,{terrain:'grass',feature:null,hill:false,resource:null,owner:null,cityId:null,territoryCity:null,district:null,improvement:null,cityState:null,cityStateTerritory:null,village:false,camp:false});
  const plot=(x,y=10)=>g.map.tiles[g.map.width*y+x];
  const city=(owner,x,y)=>E.foundCity(g,owner,E.addUnit(g,owner.id,'settler',plot(x,y).id));
  const a=city(p,8,10),b=city(p,18,10),c=city(p,23,10),other=city(q,9,16);
  const sea=(x,y=10)=>Object.assign(plot(x,y),{terrain:'coast',owner:p.id,territoryCity:a.id,road:false});
  const port=sea(9),fish=sea(8,11);
  E.refreshVisibility(g);
  const build=(item,host=a,t=port)=>{
    const action={type:'produce',city:host.id,item,...(item==='waterpark'?{tile:t.id}:{})};
    E.applyAction(g,p,action);
    host.production.progress=productionCost(g,item,p)-.01;
    E.finishTurn(g,{actions:false});
    assert(host.buildings.includes(item),item);
  };
  return {p,q,g,a,b,c,other,port,fish,plot,sea,build};
}
function place(c,t,level){
  t.terrain='coast';t.owner=c.owner;t.territoryCity=c.id;
  t.district={item:'waterpark',city:c.id,kind:'district'};
  c.districts.push({item:'waterpark',tile:t.id});c.buildings.push(...stages.slice(0,level));
}
{
 const {g,p,a,port,plot,build}=setup();
 const can=()=>E.buildable(g,p,a,'waterpark',port.id);
 assert(can());p.civics=['code','games'];assert(!can());p.civics.push('naturalhistory','professional');
 port.terrain='ocean';assert(!can());port.terrain='grass';assert(!can());
 port.terrain='coast';port.feature='reef';assert(!can());port.feature=null;
 a.buildings.push('entertainment');assert(!can());a.buildings.pop();
 assert(!E.buildable(g,p,a,'ferriswheel'));
 E.applyAction(g,p,{type:'produce',city:a.id,item:'waterpark',tile:port.id});
 assert.throws(()=>E.applyAction(g,p,{type:'produce',city:a.id,item:'entertainment',tile:plot(7).id,queue:true}),/互斥|同城/);
 a.production.progress=a.production.cost-.01;E.finishTurn(g,{actions:false});
 assert(a.buildings.includes('waterpark'));assert(!port.road);
 assert(!E.buildable(g,p,a,'entertainment',plot(7).id));
 for(const key of stages.slice(1)){
   assert(E.productionOptions(g,p,a).some(op=>op.item===key));
   build(key);
   const copy=E.restore(E.serialize(g)),owner=copy.cities.find(x=>x.id===a.id);
   assert.equal(districtStage('waterpark',owner),key);
   assert.equal(E.snapshot(copy,p.id).map.tiles[port.id].district.stage,key);
 }
 ok('gates, mutually exclusive orders, real four-stage completion and restored map');
}
{
 const {g,p,a,b,c,other,port,plot}=setup();
 const value=city=>E.cityYields(g,city).amenities;
 const base=[a,b,c,other].map(value);
 place(a,port,4);
 assert.equal(value(a)-base[0],5);assert.equal(value(b)-base[1],2);assert.equal(value(c)-base[2],0);assert.equal(value(other),base[3]);
 assert.equal(E.cityPower(g,a).needed,3);
 a.buildings.push('windplant');
 assert.equal(value(b)-base[1],4);
 assert.equal(value(a)-base[0],7);
 const t=plot(22);
 place(c,t,4);assert.equal(value(b)-base[1],4);
 port.pillaged=true;assert.equal(value(b)-base[1],2);
 assert.equal(value(a),base[0]);assert.equal(E.cityPower(g,a).needed,0);
 t.pillaged=true;assert.equal(value(b),base[1]);
 ok('distance from plot, border, no stacking, strongest grid, pillage and lost power demand');
}
{
 const {g,p,a,port,fish}=setup();
 a.workLocks=[fish.id];a.population=5;fish.resource='fish';fish.improvement='fishery';
 place(a,port,2);
 const science=()=>E.cityYields(g,a).science;
 const base=science();assert(a.worked.includes(fish.id));
 a.buildings.push('aquarium');
 assert(science()>base);
 fish.resource=null;const none=science();
 g.archaeology.sites[fish.id]='shipwreck';
 assert.equal(science(),none);
 p.civics.push('conservation');const visible=science();
 delete g.archaeology.sites[fish.id];assert(visible>science());
 ok('worked sea resources and discovered shipwrecks only');
}
{
 const {g,p,a,port,plot}=setup();
 const theater=()=>E.adjacency(g,p,plot(10),'theater');
 const noPark=theater();
 place(a,port,4);
 assert.equal(theater()-noPark,2);
 port.pillaged=true;assert.equal(theater(),noPark);port.pillaged=false;
 a.buildings.push('pyramids');
 const site=plot(6);
 g.wonders.pyramids={item:'pyramids',city:a.id,owner:p.id,tile:site.id};
 site.district={item:'pyramids',city:a.id,kind:'wonder'};
 const tourism=()=>E.cityYields(g,a).tourism;
 const inland=tourism();
 plot(5).terrain='coast';
 assert.equal(tourism()-inland,2);
 a.buildings=a.buildings.filter(item=>item!=='aquaticscenter');
 const standard=tourism();
 plot(5).terrain='grass';assert.equal(tourism(),standard);
 ok('theater adjacency, pillage and coastal wonder tourism');
}
if(process.argv.includes('--native')){
 const {g,p,a}=setup();p.manual=false;p.gold=150;a.population=16;a.buildings.push('windplant');
 for(const city of g.cities.filter(x=>x.owner===p.id)){
   E.addUnit(g,p.id,'builder',city.tile);E.addUnit(g,p.id,'archer',city.tile);
   city.buildings.push('granary','monument');
   for(const t of g.map.tiles.filter(t=>t.territoryCity===city.id&&t.terrain==='grass'&&t.id!==city.tile))t.improvement='farm';
 }
 E.refreshVisibility(g);
 for(const key of stages){
   const obs=E.observation(g,p),native=await runProcess(path.join(ROOT,'bin',process.platform==='win32'?'01_astra.exe':'01_astra'),[],
    {input:JSON.stringify(obs)+'\n',timeout:8000,minimalEnv:true});
   assert.equal(native.code,0,native.stderr);
   const chosen=JSON.parse(native.stdout).orders.find(o=>o.city===a.id&&o.type==='produce');
   console.log('Native coastal production',g.turn,chosen?.item,chosen?.tile??'');
   assert.equal(chosen?.item,key,JSON.stringify(chosen||JSON.parse(native.stdout).orders.slice(0,3)));
   E.applyAction(g,p,chosen);a.production.progress=productionCost(g,key,p)-.01;E.finishTurn(g,{actions:false});assert(a.buildings.includes(key));
 }
 ok('native full-observation orders build all four stages in a coastal city under amenity pressure');
}
