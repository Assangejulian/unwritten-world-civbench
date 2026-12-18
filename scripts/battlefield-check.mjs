import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import * as E from '../src/engine.mjs';
import {field} from './imperial-fixture.mjs';
import {civilianMissionActions,civilianMissionGoals} from '../src/civilian-missions.mjs';
import {heritageView,greatWorkYields,cityMuseumThemed} from '../src/heritage.mjs';
import {cleanActions} from '../src/environment/projection.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';

const native=process.argv[2];
function setup(){
 const f=field(),{p,q,z,home,g,tile}=f;
 g.turn=42;
 for(const o of g.players)o.civics=[];
 for(const o of [q,z])p.relations[o.id].status=o.relations[p.id].status='war';
 const d=tile(4,3);d.owner=0;d.district={item:'theater',city:home.id,kind:'district'};
 home.districts.push({item:'theater',tile:d.id});home.buildings.push('theater','amphitheater','archaeological_museum');
 return f;
}
function casualty({g,p,q,tile},x,y,{victim=q,naval=false,hp=1}={}){
 const target=tile(x,y),source=tile(x-1,y);
 if(naval)target.terrain=source.terrain='coast';
 const u=E.addUnit(g,p.id,naval?'frigate':'archer',source.id);
 const v=E.addUnit(g,victim.id,naval?'galley':'warrior',target.id);v.hp=hp;
 E.refreshVisibility(g);E.applyAction(g,p,{type:'attack',unit:u.id,targetUnit:v.id});
 return target;
}
const history=(g,p,t)=>E.snapshot(g,p.id).map.tiles[t.id].battlefield;
const restored=g=>E.restore(E.serialize(g));
function rejects(g,fn){
 const bad=JSON.parse(E.serialize(g));fn(bad);
 assert.throws(()=>E.restore(JSON.stringify(bad)),/battlefield|provenance/);
}
function decide(g,p,id){
 const obs=E.observation(g,p);
 // Put the weaker attribution first to exercise native scoring independently of engine ranking.
 if(obs.legalActions.some(a=>a.unit===id&&a.type==='excavate'))obs.legalActions.reverse();
 return JSON.parse(execFileSync(native,[],{input:JSON.stringify(obs),encoding:'utf8',windowsHide:true})).orders.find(a=>a.unit===id);
}
{
 const f=setup(),{g,p,z,home}=f;
 casualty(f,8,5,{hp:100});assert.equal(Object.keys(g.archaeology.sites).length,0);
 const t=casualty(f,11,5);
 const record={kind:'battle',impact:t.id,turn:42,era:0,participants:[1,0]};
 assert.deepEqual(g.archaeology.battles[t.id],record);
 assert.equal(history(g,p,t),undefined);
 p.civics.push('naturalhistory');z.civics.push('naturalhistory');E.refreshVisibility(g);
 assert.deepEqual(history(g,p,t),record);assert.equal(history(g,z,t),undefined);
 assert.equal(E.observation(g,z).tiles.find(t2=>t2.id===t.id),undefined);
 assert.deepEqual(restored(g).archaeology,g.archaeology);
 rejects(g,b=>b.archaeology.battles[t.id].turn=43);
 rejects(g,b=>b.archaeology.battles[t.id].participants.push(900));
 rejects(g,b=>b.archaeology.battles[t.id].impact=home.tile);
 rejects(g,b=>delete b.archaeology.sites[t.id]);
 g.units=[];z.met=[];E.addUnit(g,z.id,'scout',t.id);E.refreshVisibility(g);
 assert.deepEqual(history(g,z,t).participants,[]);
 assert(!E.snapshot(g,z.id).events.some(e=>e.type==='battle'&&e.tile===t.id));
 assert(E.snapshot(g,p.id).events.every(e=>!Object.hasOwn(e,'witnesses')));
 g.units=[];const u=E.addUnit(g,p.id,'archaeologist',t.id);E.refreshVisibility(g);
 assert(!z.visible.includes(t.id));
 assert.throws(()=>E.applyAction(g,p,{type:'excavate',unit:u.id,provenance:2}));
 assert.equal(u.charges,3);
 E.applyAction(g,p,{type:'excavate',unit:u.id,provenance:1});
 const w=g.heritage.works[0];assert.equal(w.maker,1);assert.deepEqual(w.battlefield,record);
 const prior=JSON.parse(E.serialize(g));
 prior.heritage.works[0].title='战场残兵器 · 第42回合';
 assert.equal(E.restore(JSON.stringify(prior)).heritage.works[0].title,w.title);
 prior.heritage.works[0].title='战场残兵器 · 第43回合';
 assert.throws(()=>E.restore(JSON.stringify(prior)),/battlefield|provenance/);
 assert(!g.archaeology.sites[t.id]&&!g.archaeology.battles[t.id]);
 assert.deepEqual(history(g,z,t),{...record,participants:[]});
 assert(!E.snapshot(g,z.id).events.some(e=>e.type==='excavate'));
 const clone=restored(g);assert.deepEqual(history(clone,clone.players[z.id],t),{...record,participants:[]});
 rejects(g,b=>b.heritage.works[0].maker=2);
 rejects(g,b=>b.heritage.works[0].era=4);
 rejects(g,b=>b.archaeology.sites[t.id]='relicSite');
 home.owner=z.id;z.explored=[];
 const taken=heritageView(g,z).works[0];
 assert.equal(taken.site,undefined);assert.equal(taken.maker,undefined);assert.equal(taken.battlefield.impact,undefined);
 assert.deepEqual(taken.battlefield.participants,[]);
 console.log('PASS lethal combat, civic gate, contact filtering, stale fog, captured museum, validation and save round trip');
}
{
 const f=setup(),{g,p,z,tile}=f;
 E.addUnit(g,z.id,'scout',tile(11,6).id);
 const t=casualty(f,11,5);
 const view=E.snapshot(g,z.id);
 assert(view.events.some(e=>e.type==='battle'&&e.tile===t.id));
 assert.equal(history(g,z,t),undefined);
 z.civics.push('naturalhistory');E.refreshVisibility(g);
 assert.deepEqual(history(g,z,t).participants,[1,0]);
 assert.deepEqual(E.observation(g,z).tiles.find(v=>v.id===t.id).battlefield,history(g,z,t));
 assert(!p.civics.length);
 console.log('PASS actual eyewitness keeps the battle report and discovers the site after research');
}
{
 const f=setup(),{g,p}=f,t=casualty(f,11,5,{naval:true});
 p.civics.push('naturalhistory');E.refreshVisibility(g);
 assert.equal(history(g,p,t),undefined);
 p.civics.push('conservation');p.techs.push('shipbuilding');E.refreshVisibility(g);
 assert.equal(history(g,p,t).kind,'shipwreck');
 const u=E.addUnit(g,0,'archaeologist',t.id);E.refreshVisibility(g);
 const order=civilianMissionActions(g,p,u)[0];assert.equal(order.hint.site,'shipwreck');E.applyAction(g,p,order);
 assert.equal(restored(g).heritage.works[0].battlefield.kind,'shipwreck');
 console.log('PASS warship lost in combat, conservation gate and recovery at sea');
}
{
 const {g,p,other,tile}=setup();
 const u=E.addUnit(g,p.id,'archer',tile(27,3).id);E.refreshVisibility(g);
 E.applyAction(g,p,{type:'attack',unit:u.id,targetCity:other.id});
 const [[id,b]]=Object.entries(g.archaeology.battles);assert.equal(b.kind,'capital');
 assert.equal(b.impact,other.tile);assert.notEqual(+id,b.impact);
 const v=E.addUnit(g,p.id,'archer',tile(26,3).id);E.refreshVisibility(g);
 E.applyAction(g,p,{type:'attack',unit:v.id,targetCity:other.id});
 assert.equal(Object.keys(g.archaeology.sites).length,1);
 assert.deepEqual(restored(g).archaeology,g.archaeology);
 console.log('PASS capital bombardment, adjacent find and repeat-hit suppression');
}
{
 const {g,p,q,tile}=setup(),target=tile(12,8);
 tile(10,8).terrain='coast';const u=E.addUnit(g,p.id,'battleship',tile(10,8).id);
 E.addUnit(g,q.id,'warrior',target.id);E.refreshVisibility(g);
 const order={type:'nuke',unit:u.id,tile:target.id};
 assert.throws(()=>E.applyAction(g,p,order));assert.equal(g.archaeology.battles,undefined);
 p.nuclearStockpile=1;E.applyAction(g,p,order);
 assert.equal(g.archaeology.battles[target.id].kind,'nuclear');
 assert.deepEqual(restored(g).archaeology,g.archaeology);
 console.log('PASS no deposit on rejected launch, dated find after a real strike');
}
{
 const f=setup(),{g,p,q,z,tile,home}=f;
 const a=casualty(f,7,6),b=casualty(f,10,6),c=casualty(f,13,6,{victim:z});
 g.units=[];p.civics.push('naturalhistory');
 for(const [t,id] of [[a,1],[b,0]]){
  const u=E.addUnit(g,p.id,'archaeologist',t.id);E.refreshVisibility(g);
  E.applyAction(g,p,{type:'excavate',unit:u.id,provenance:id});
 }
 const start=tile(11,6),u=E.addUnit(g,p.id,'archaeologist',start.id);
 const generic=tile(11,7);g.archaeology.sites[generic.id]='relicSite';generic.variant=3;
 E.refreshVisibility(g);p.manual=false;
 const goals=civilianMissionGoals(g,p,u);
 assert(goals.find(goal=>goal.tile===c.id).cost<goals.find(goal=>goal.tile===generic.id).cost);
 if(native){
  const step=decide(g,p,u.id);assert.equal(step?.type,'move');assert.equal(step.tile,c.id);
  E.applyAction(g,p,step);
  console.log('PASS native player marched to a more distant matching site',step.tile);
 }else u.tile=c.id;
 u.moves=2;u.acted=false;E.refreshVisibility(g);
 const options=cleanActions(g,p).filter(a=>a.type==='excavate'&&a.unit===u.id);
 assert.deepEqual(options.map(a=>a.provenance),[z.id,p.id]);assert.equal(options[0].preview.themeProgress,3);
 assert.equal(options[0].preview.museum,home.id);assert.equal(options[0].preview.utility,undefined);
 const choice=native?decide(g,p,u.id):civilianMissionActions(g,p,u)[0];
 assert.equal(choice.type,'excavate');assert.equal(choice.provenance,z.id);
 E.applyAction(g,p,choice);
 assert.equal(cityMuseumThemed(g,home),true);
 assert.deepEqual(greatWorkYields(g,home),{culture:18,tourism:24,faith:0});
 assert.deepEqual(g.heritage.works.map(w=>w.maker),[q.id,p.id,z.id]);
 assert.equal(civilianMissionGoals(g,p,u).length,0);
 assert.deepEqual(restored(g).heritage.works,g.heritage.works);
 console.log('PASS',native?'native':'default','matching attribution, human preview, themed yields and full museum routing');
}
{
 const f=setup(),{g,p}=f,t=casualty(f,11,5);
 p.civics.push('naturalhistory');const u=E.addUnit(g,0,'archaeologist',t.id);E.refreshVisibility(g);
 const sim=new RealtimeSimulation(g),action={type:'excavate',unit:u.id,provenance:1};
 assert.throws(()=>sim.start(p,{...action,provenance:2}));
 assert(sim.start(p,action));const duration=u.activity.ends-u.activity.started;
 sim.advance(duration/2);assert.equal(g.heritage.works.length,0);
 const saved=restored(g),second=new RealtimeSimulation(saved);
 const broken=restored(g),interrupted=new RealtimeSimulation(broken);
 broken.cities[0].buildings=broken.cities[0].buildings.filter(key=>key!=='archaeological_museum');
 for(const session of [sim,second,interrupted]){session.advance(duration/2+.2);session.dispose();}
 assert.equal(g.heritage.works.length,1);assert.equal(g.heritage.works[0].maker,1);assert.deepEqual(saved.heritage.works,g.heritage.works);
 assert.equal(broken.heritage.works.length,0);assert(broken.archaeology.battles[t.id]);
 assert.equal(broken.units.find(v=>v.id===u.id).charges,3);
 console.log('PASS realtime admission, mid-action reload, exact attribution and interrupted dig');
}
