// Civ6 parity pass (2026-12-09): research paths, settler/builder escalation, embark and ocean technologies,
// automated exploration, shelved production and the city production queue. Isolated in-memory worlds only.
import assert from 'node:assert/strict';
import {createGame,applyAction,finishTurn,serialize,restore,snapshot,productionOptions,movementCost,moveFailureReason,foundCity} from '../src/engine.mjs';
import {TECHS,dist,researchPath,productionCost,purchaseCost,canEmbark,oceanTech,isWater} from '../src/rules.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {cleanActions} from '../src/environment/projection.mjs';
import {actionSpec} from '../src/environment/catalog.mjs';
import {playerTasks} from '../src/player-tasks.mjs';
import {neighbors} from '../src/world.mjs';
import {applyGovernorAction,grantGovernorPlazaTitle,governorTitles,governorsTurn} from '../src/governors.mjs';

const checks=[];
const check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS '+name);};
const world=(options={})=>{
 const g=createGame({seed:'CIV6-PARITY',players:2,size:'small',playMode:'turns',barbarians:false,...options}),p=g.players[0];
 foundCity(g,p,g.units.find(u=>u.owner===0&&u.type==='settler'));
 return {g,p,c:g.cities.find(c=>c.owner===0)};
};

await check('research path orders every unfinished prerequisite before the target',()=>{
 const path=researchPath(TECHS,[],'education');
 for(const [i,k] of path.entries())for(const r of TECHS[k].requires)assert(path.indexOf(r)>=0&&path.indexOf(r)<i,k+' needs '+r+' earlier');
 assert.equal(path.at(-1),'education');
 assert.deepEqual(researchPath(TECHS,['pottery'],'pottery'),[]);
});

await check('a locked technology/civic queues its path, keeps the current item and auto-advances on completion',()=>{
 const {g,p}=world();
 applyAction(g,p,{type:'research',item:'pottery'});
 applyAction(g,p,{type:'research',item:'currency'});
 assert.equal(p.research,'pottery');assert.deepEqual(p.researchQueue,['writing','currency']);
 p.researchProgress.pottery=1e6;finishTurn(g);
 assert(p.techs.includes('pottery'));assert.equal(p.research,'writing');assert.deepEqual(p.researchQueue,['currency']);
 assert.equal(playerTasks(g,0).tasks.some(t=>t.kind==='research'),false,'a planned path needs no new research prompt');
 // Fresh seats may have no active civic. Start one before testing that a path preserves it.
 applyAction(g,p,{type:'civic',item:'trade'});
 assert.equal(p.civic,'trade');
 applyAction(g,p,{type:'civic',item:'state'});
 assert.equal(p.civic,'trade');assert.equal(p.civicQueue.at(-1),'state');
 applyAction(g,p,{type:'research',item:'mining'});
 assert.equal(p.research,'mining');assert.equal(p.researchQueue,undefined,'a direct choice replaces the path');
 assert.deepEqual(restore(serialize(g)).players[0].civicQueue,p.civicQueue);
 const bad=JSON.parse(serialize(g));bad.players[0].researchQueue=['not-a-tech'];
 assert.throws(()=>restore(JSON.stringify(bad)),/research queue/);
 assert.deepEqual(snapshot(g,0).players[0].civicQueue,p.civicQueue);
 assert.equal(snapshot(g,1).players[0].civicQueue,undefined,'another nation never sees the path');
 assert.throws(()=>applyAction(g,p,{type:'research',item:'pottery'}),/尚未解锁/);
});

await check('settlers share escalation while builder production and gold purchases advance independently',()=>{
 const {g,p,c}=world();c.population=6;p.gold=1e5;
 assert.equal(g.settings.civ6Rules,1);
 const s0=productionCost(g,'settler',p),b0=productionCost(g,'builder',p);
 assert.equal(productionOptions(g,p,c).find(o=>o.item==='settler').cost,s0);
 applyAction(g,p,{type:'produce',city:c.id,item:'settler'});c.production.progress=c.production.cost;finishTurn(g);
 assert.deepEqual(p.unitsTrained,{settler:1});
 const s1=productionCost(g,'settler',p);assert(s1>s0*1.3,`settler ${s0} -> ${s1}`);
 assert.equal(purchaseCost(g,'settler',p,c),Math.ceil(productionCost(g,'settler',p)*4.5));
 applyAction(g,p,{type:'produce',city:c.id,item:'builder'});const locked=c.production.cost;
 const gold0=purchaseCost(g,'builder',p,c);
 assert.equal(purchaseCost({...g,turn:1},'builder',p,c),gold0);
 assert.equal(purchaseCost({...g,turn:90},'builder',p,c),gold0);
 applyAction(g,p,{type:'purchase',city:c.id,item:'builder'});
 assert.equal(p.buildersPurchased,1);assert.equal(c.production.cost,locked);
 const gold1=purchaseCost(g,'builder',p,c);assert(gold1>gold0);
 c.production.progress=c.production.cost;finishTurn(g);
 assert.equal(p.unitsTrained.builder,1);assert(productionCost(g,'builder',p)>b0);
 assert.equal(purchaseCost(g,'builder',p,c),gold1);
 const saved=restore(serialize(g));assert.equal(saved.players[0].buildersPurchased,1);
 const old=JSON.parse(serialize(g));delete old.players[0].buildersPurchased;
 const oldPlayer=restore(JSON.stringify(old)).players[0];
 assert.equal(purchaseCost(g,'builder',oldPlayer,c),gold0);
 old.players[0].buildersPurchased=-1;
 assert.throws(()=>restore(JSON.stringify(old)),/purchase counter/);
 const legacy=world({civ6Rules:false});assert.equal(legacy.g.settings.civ6Rules,undefined);
 legacy.p.unitsTrained={settler:4};
 assert.equal(productionCost(legacy.g,'settler',legacy.p),productionCost(legacy.g,'settler'));
 const bad=JSON.parse(serialize(g));bad.players[0].unitsTrained={warrior:2};
 assert.throws(()=>restore(JSON.stringify(bad)),/trained unit/);
});

await check('land quotes are private, visible, and revalidated when issued',()=>{
 const {g,p,c}=world();p.manual=true;p.gold=2000;
 const quote=()=>snapshot(g,p.id).cities.find(o=>o.id===c.id).tilePurchases;
 const [first]=quote();assert(first);
 assert.equal(snapshot(g,-1).cities.find(o=>o.id===c.id).tilePurchases,undefined);
 const order={type:'buyTile',city:c.id,tile:first.tile},gold=p.gold;
 const sight=p.visible;
 p.visible=sight.filter(id=>id!==first.tile);
 assert(!quote().some(q=>q.tile===first.tile));
 assert(!cleanActions(g,p).some(a=>a.type==='buyTile'&&a.tile===first.tile));
 assert.throws(()=>applyAction(g,p,order),/报价/);
 p.visible=sight;
 assert.throws(()=>applyAction(g,p,{...order,expectedCost:first.cost+1}),/报价/);
 assert.equal(p.gold,gold);
 applyAction(g,p,{...order,expectedCost:first.cost});
 assert.equal(p.gold,gold-first.cost);assert.equal(g.map.tiles[first.tile].territoryCity,c.id);
 assert(!quote().some(q=>q.tile===first.tile));
});

await check('third-ring paths are quoted to the owner and purchased atomically',()=>{
 const {g,p,c}=world();p.manual=true;
 const view=()=>snapshot(g,p.id).cities.find(o=>o.id===c.id);
 const first=view().tilePurchaseRoutes[0];assert(first);
 const {via,tile,cost}=first,origin=g.map.tiles[c.tile],a=g.map.tiles[via],b=g.map.tiles[tile];
 assert.equal(dist(origin,b,g.map),3);assert(neighbors(g.map,b).includes(a));
 assert.equal(view().tilePurchases.some(q=>q.tile===tile),false);
 assert.equal(snapshot(g,-1).cities.find(o=>o.id===c.id).tilePurchaseRoutes,undefined);
 const buy={type:'buyTile',city:c.id,via,tile,expectedCost:cost};
 p.gold=cost-1;assert.throws(()=>applyAction(g,p,buy),/金币不足/);assert.equal(p.gold,cost-1);
 p.gold=cost;
 for(const patch of [{via:undefined},{via:tile},{expectedCost:undefined},{expectedCost:1}]){
   assert.throws(()=>applyAction(g,p,{...buy,...patch}));
 }
 const sight=p.visible;p.visible=sight.filter(id=>id!==via);
 assert(!view().tilePurchaseRoutes.some(q=>q.via===via));
 assert.throws(()=>applyAction(g,p,buy));p.visible=sight;
 a.owner=1;assert.throws(()=>applyAction(g,p,buy));a.owner=null;
 assert.equal(a.owner,null);assert.equal(b.owner,null);assert.equal(p.gold,cost);
 p.civics.push('empire');
 applyAction(g,p,{type:'policies',items:['landSurveyors']});
 const price=view().tilePurchaseRoutes.find(q=>q.tile===tile);
 assert.equal(price.cost,Math.ceil(.8*45)+Math.ceil(.8*70));
 assert.throws(()=>applyAction(g,p,buy),/报价/);assert.equal(p.gold,cost);
 applyAction(g,p,{...buy,expectedCost:price.cost});
 assert.equal(p.gold,cost-price.cost);
 for(const t of [a,b]){assert.equal(t.territoryCity,c.id);assert.equal(t.owner,p.id);}
});
await check('culture grows along city borders to five rings, work and purchases stop at three',()=>{
 const {g,p,c}=world();p.manual=true;p.gold=1000;
 const origin=g.map.tiles[c.tile],ring=t=>dist(origin,t,g.map);
 const view=()=>snapshot(g,p.id).cities.find(o=>o.id===c.id);
 const mark=view().tileGrowth;
 assert(mark?.turns>0);
 assert.equal(snapshot(g,-1).cities.find(o=>o.id===c.id).tileGrowth,undefined);
 c.culture=10000;finishTurn(g);assert.equal(g.map.tiles[mark.tile].territoryCity,c.id);
 for(const d of [4,5,6]){
   for(const t of g.map.tiles)if(ring(t)<d&&t.owner===null&&!t.cityStateTerritory&&!t.cityState){
     t.owner=p.id;t.territoryCity=c.id;
   }
   const prior=new Set(g.map.tiles.filter(t=>t.territoryCity===c.id).map(t=>t.id));
   finishTurn(g);
   const gained=g.map.tiles.filter(t=>t.territoryCity===c.id&&!prior.has(t.id));
   assert.equal(gained.length,d===6?0:1);
   for(const t of gained){
     assert.equal(ring(t),d);assert(neighbors(g.map,t).some(n=>prior.has(n.id)));
     assert(!view().worked.includes(t.id));
     assert.throws(()=>applyAction(g,p,{type:'setCityWorkTile',mode:'lock',city:c.id,tile:t.id}),/三格/);
     const further=neighbors(g.map,t).find(n=>ring(n)>3&&n.owner===null);
     if(further){
       p.visible=[...p.visible,further.id];
       assert.throws(()=>applyAction(g,p,{type:'buyTile',city:c.id,tile:further.id}),/不可购入/);
     }
   }
 }
 const restored=restore(serialize(g));
 assert(restored.map.tiles.some(t=>ring(t)===5&&t.territoryCity===c.id));
});

await check('Sailing embarks builders, Shipbuilding every land unit, Steam heavy equipment; Cartography opens deep ocean',()=>{
 const {g,p}=world(),legacy=world({civ6Rules:false});
 p.techs.push('sailing');
 assert.equal(canEmbark(p,'builder',g),true);assert.equal(canEmbark(p,'warrior',g),false);assert.equal(canEmbark(p,'settler',g),false);
 assert.equal(canEmbark(legacy.p,'warrior',legacy.g),false);legacy.p.techs.push('sailing');
 assert.equal(canEmbark(legacy.p,'warrior',legacy.g),true,'legacy worlds keep their saved rule');
 p.techs.push('shipbuilding');assert.equal(canEmbark(p,'warrior',g),true);assert.equal(canEmbark(p,'tank',g),false);
 assert.equal(oceanTech(g),'cartography');assert.equal(oceanTech(legacy.g),'celestial');
 const coast=g.map.tiles.find(t=>!isWater(t)&&t.terrain!=='mountain'&&t.owner==null&&neighbors(g.map,t).some(n=>n.terrain==='coast'&&n.owner==null));
 const sea=neighbors(g.map,coast).find(n=>n.terrain==='coast'&&n.owner==null);
 const warrior=g.units.find(u=>u.owner===0&&u.type==='warrior');warrior.tile=coast.id;delete warrior.linkedUnit;p.explored.push(coast.id,sea.id);p.visible.push(coast.id,sea.id);
 p.techs=p.techs.filter(k=>k!=='shipbuilding');
 assert.equal(movementCost(g,p,warrior,coast,sea),Infinity);assert.match(moveFailureReason(g,p,warrior,sea.id),/造船/);
 p.techs.push('shipbuilding');assert(Number.isFinite(movementCost(g,p,warrior,coast,sea)));
 const shallow=g.map.tiles.find(t=>t.terrain==='coast'&&t.owner==null&&neighbors(g.map,t).some(n=>n.terrain==='ocean'&&n.owner==null));
 const deep=neighbors(g.map,shallow).find(n=>n.terrain==='ocean'&&n.owner==null);
 const ship={id:-5,owner:0,type:'galley',tile:shallow.id,moves:3,hp:100};p.techs.push('celestial');
 assert.equal(movementCost(g,p,ship,shallow,deep),Infinity,'Celestial Navigation no longer opens the ocean');
 p.techs.push('education','cartography');assert(Number.isFinite(movementCost(g,p,ship,shallow,deep)));
});

await check('automated exploration walks toward unexplored land every turn and survives save/load',async()=>{
 const {g,p}=world();
 const sim=new GameSimulation(g,{execute:async()=>({orders:[],memory:null,ms:0,stderr:''}),prepareObservation:async()=>({player:{}}),onChange:()=>{}});
 const scout=g.units.find(u=>u.owner===0&&u.type==='scout'),before=p.explored.length;
 sim.command(p,{type:'explore',unit:scout.id});assert.equal(scout.stance,'explore');
 for(let i=0;i<4;i++)await sim.endTurn(0);
 assert(p.explored.length>before,'exploration reveals new tiles');assert.equal(scout.stance,'explore');
 assert.equal(restore(serialize(g)).units.find(u=>u.id===scout.id).stance,'explore');
 assert(actionSpec('explore'),'MCP catalogue lists explore');
 const idle=g.units.find(u=>u.owner===0&&u.id!==scout.id&&!u.acted&&u.moves>0);
 if(idle){assert(cleanActions(g,p).some(a=>a.type==='explore'&&a.unit===idle.id));assert(playerTasks(g,0).unitActions[idle.id].some(a=>a.action?.type==='explore'));}
 sim.command(p,{type:'wake',unit:scout.id});assert.equal(scout.stance,undefined);
 console.log('     explored tiles',before,'->',p.explored.length);
});

await check('switching production keeps per-item progress in Civ6 worlds and half in legacy worlds',()=>{
 for(const civ6 of [true,false]){
  const {g,p,c}=world({civ6Rules:civ6});
  applyAction(g,p,{type:'produce',city:c.id,item:'warrior'});c.production.progress=20;
  applyAction(g,p,{type:'produce',city:c.id,item:'scout'});
  if(civ6){
   assert.equal(c.production.progress,0);assert.equal(c.partialProduction['warrior:'],20);
   assert.equal(productionOptions(g,p,c).find(o=>o.item==='warrior').shelved,20);
   applyAction(g,p,{type:'produce',city:c.id,item:'warrior'});
   assert.equal(c.production.progress,20);assert.equal(c.partialProduction,undefined);
  }else{assert.equal(c.production.progress,10);assert.equal(c.partialProduction,undefined);}
  restore(serialize(g));
 }
});

await check('the production queue starts the next order on completion, drops stale entries and stays private',()=>{
 const {g,p,c}=world();
 applyAction(g,p,{type:'produce',city:c.id,item:'warrior'});
 for(const item of ['scout','slinger','builder'])applyAction(g,p,{type:'produce',city:c.id,item,queue:true});
 assert.deepEqual(c.productionQueue.items.map(e=>e.item),['scout','slinger','builder']);
 applyAction(g,p,{type:'dequeue',city:c.id,index:1});
 assert.deepEqual(c.productionQueue.items.map(e=>e.item),['scout','builder']);
 c.production.progress=c.production.cost;finishTurn(g);
 assert.equal(c.production.item,'scout');assert.deepEqual(c.productionQueue.items.map(e=>e.item),['builder']);
 assert.equal(playerTasks(g,0).tasks.some(t=>t.kind==='production'),false);
 for(let i=0;i<4;i++)applyAction(g,p,{type:'produce',city:c.id,item:'slinger',queue:true});
 assert.throws(()=>applyAction(g,p,{type:'produce',city:c.id,item:'slinger',queue:true}),/队列已满/);
 const seen=snapshot(g,1).cities.find(x=>x.id===c.id);assert(!seen||seen.productionQueue===undefined);
 assert.equal(restore(serialize(g)).cities.find(x=>x.id===c.id).productionQueue.items.length,5);
 c.owner=1;c.production.progress=c.production.cost;finishTurn(g);
 assert.equal(c.productionQueue,undefined,'a new owner never inherits the queue');
 assert(actionSpec('dequeue')&&actionSpec('produce').fields.includes('queue'));
});

await check('a governor appointed with the Government Plaza title no longer crashes the next governor turn or reload',()=>{
 const {g,p,c}=world();const t=neighbors(g.map,g.map.tiles[c.tile]).find(n=>!isWater(n)&&n.terrain!=='mountain');
 t.district={kind:'district',item:'govplaza',city:c.id};c.districts.push({item:'govplaza',tile:t.id});c.buildings.push('govplaza');grantGovernorPlazaTitle(g,p,c);
 assert.equal(governorTitles(p,g),1);applyGovernorAction(g,p,{type:'appointGovernor',governor:'gov_warlord'},()=>{});
 assert.equal(governorTitles(p,g),0);governorsTurn(g,()=>{});finishTurn(g);restore(serialize(g));
 t.pillaged=true;finishTurn(g);restore(serialize(g));
});
console.log(JSON.stringify({passed:true,checks:checks.length}));
