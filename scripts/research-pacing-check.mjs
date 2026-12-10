import assert from 'node:assert/strict';
import {TECHS,CIVICS,BUILDINGS,tileAppeal,researchPath,researchCost,researchUnlocks} from '../src/rules.mjs';
import {applyAction,addUnit,buildable,finishTurn,reachable,serialize,restore,createGame,productionOptions,cityYields} from '../src/engine.mjs';
import {field} from './imperial-fixture.mjs';
import {evaluateBoosts} from '../src/epoch.mjs';

// A synthetic board, not a user's autosave; the assertions exercise the same command and order entry points as the UI.
const ok=name=>console.log('PASS '+name);
for(const catalog of [TECHS,CIVICS])for(const [target,s] of Object.entries(catalog)){
  const seen=new Set();
  for(const k of researchPath(catalog,[],target)){
    const node=catalog[k];assert(node.requires.every(r=>seen.has(r)&&catalog[r]?.era<=node.era),target+' invalid dependency at '+k);seen.add(k);
  }
  assert(seen.has(target)&&s.cost>0);
}
ok('Every tech and civic has an attainable, acyclic prerequisite path; no costs or generations are missing');
{
  const {g,p,home,tile}=field();const site=tile(5,3);site.owner=p.id;p.civics=[];p.civic='code';p.techs=[];p.inspirations=['mysticism'];
  assert.deepEqual(researchPath(CIVICS,[],'mysticism'),['code','trade','mysticism']);
  applyAction(g,p,{type:'civic',item:'mysticism'});assert.equal(p.civic,'code');assert.deepEqual(p.civicQueue,['trade','mysticism']);
  assert(!buildable(g,p,home,'preserve',site.id));assert(!buildable(g,p,home,'holy',site.id));
  for(const [step,next] of [['code','trade'],['trade','mysticism'],['mysticism',null]]){
    assert(!buildable(g,p,home,'preserve',site.id));p.cultureBank=researchCost(g,step,true);finishTurn(g,{actions:false});
    assert(p.civics.includes(step));if(next)assert.equal(p.civic,next);
  }
  assert(buildable(g,p,home,'preserve',site.id));assert(!buildable(g,p,home,'holy',site.id));
  p.techs.push('astrology');assert(buildable(g,p,home,'holy',site.id));
  assert(researchUnlocks('astrology').some(x=>x.id==='holy'));assert(!researchUnlocks('mysticism',true).some(x=>x.id==='holy'));
  assert(researchUnlocks('mysticism',true).some(x=>x.id==='preserve'));
  assert(researchUnlocks('workforce',true).some(x=>x.id==='govplaza'));
  assert(!buildable(g,p,home,'grove'));home.buildings.push('preserve');assert(buildable(g,p,home,'grove'));
  home.buildings.push('grove');p.civics.push('naturalhistory');assert(!buildable(g,p,home,'sanctuary'));
  p.civics.push('conservation');assert(buildable(g,p,home,'sanctuary'));assert.equal(CIVICS.conservation.era,5);
  assert(researchPath(CIVICS,[],'conservation').includes('colonialism'));assert.deepEqual(CIVICS.conservation.requires,['naturalhistory']);
  assert.equal(BUILDINGS.preserve.civic,'mysticism');ok('Player-queued ancient Preserve waits for both prerequisite completions despite an Inspiration; Holy Site and later buildings are independently gated');
}
{
  const {g,p,tile}=field();p.techs=[];p.civics=[];
  const inland=tile(10,10),coast=tile(11,10),ocean=tile(10,11);coast.terrain='coast';ocean.terrain='ocean';
  const can=(type,which)=>{const unit=addUnit(g,p.id,type,inland.id);try{return reachable(g,p,unit).some(x=>x.tile===which.id);}finally{g.units=g.units.filter(x=>x.id!==unit.id);}};
  assert(!can('builder',coast));assert(!can('warrior',coast));
  assert.equal(TECHS.sailing.era,0);assert.deepEqual(TECHS.sailing.requires,[]);
  assert(!p.techs.includes('sailing'));p.boosts.push('sailing');assert(!can('builder',coast));
  applyAction(g,p,{type:'research',item:'sailing'});p.scienceBank=researchCost(g,'sailing');finishTurn(g,{actions:false});
  assert(p.techs.includes('sailing'));assert(can('builder',coast));assert(!can('warrior',coast));assert(!can('galley',ocean));
  p.techs.push('shipbuilding','celestial');assert(can('warrior',coast));assert(!can('warrior',ocean));assert(!can('galley',ocean));
  assert.deepEqual(TECHS.buttress.requires,['shipbuilding','mathematics']);assert.deepEqual(TECHS.cartography.requires,['buttress']);
  assert(researchPath(TECHS,[],'cartography').includes('currency'));assert.equal(TECHS.cartography.era,3);
  p.techs.push('cartography');assert(can('warrior',ocean));assert(can('galley',ocean));
  delete g.settings.civ6Rules;p.techs=['sailing'];assert(can('warrior',coast));assert(!can('warrior',ocean));p.techs.push('celestial');assert(can('warrior',ocean));
  ok('Default rules and legacy worlds: actual movement reachability separates naval/intertidal/embarked/deep-water gates even when Sailing was boosted');
}
{
  const {g,p,home,tile}=field();const inner=tile(4,3),outer=tile(5,3),fog=tile(6,3);inner.owner=outer.owner=p.id;
  assert(!buildable(g,p,home,'preserve',inner.id));assert(buildable(g,p,home,'preserve',outer.id));
  const listed=()=>productionOptions(g,p,home,{allSites:true}).some(o=>o.item==='preserve'&&o.tile===outer.id);
  assert(listed());p.visible=p.visible.filter(x=>x!==fog.id);delete p.knownTiles[fog.id];
  fog.cityId=4999;fog.owner=1;assert(listed(),'unseen foreign city must not change the lens');
  assert(!buildable(g,p,home,'preserve',outer.id));assert.throws(()=>applyAction(g,p,{type:'produce',city:home.id,item:'preserve',tile:outer.id}));
  p.visible=[...p.visible,fog.id];assert(!listed(),'visible foreign centre must block its adjacent plot');
  ok('Preserve rejects nearby city centres; a previously unseen foreign city cannot be located via the placement lens');
}
{
  const {g,p,home,other,tile}=field();p.techs=[];p.civics=[];home.population=1;
  const work=tile(4,3),pres=tile(5,3),hill1=tile(4,4),hill2=tile(4,2);
  for(const t of g.map.tiles)if(t.owner===p.id&&t.cityId==null)t.owner=null;
  work.owner=pres.owner=p.id;other.owner=p.id;other.buildings=[]; // neighbouring district supplies this city's worked plot
  const result=()=>{const y=cityYields(g,home);assert(home.worked.includes(work.id));return ['food','faith','culture','science','gold','production'].map(k=>y[k]);};
  // These are final city yields, after its small amenities and civilization multipliers.
  const bonus=(a,b,units)=>units.forEach((n,i)=>{const earned=a[i]-b[i];assert(n?earned>=n*.9&&earned<=n*1.4:Math.abs(earned)<.001,JSON.stringify({i,earned,n}));});
  const base=result();pres.district={kind:'district',item:'preserve',city:other.id};assert.equal(tileAppeal(g,work),1);assert.deepEqual(result(),base);
  other.buildings=['preserve','grove','sanctuary'];assert.deepEqual(result(),base,'no neighbour yield below Charming');
  work.river=true;assert.equal(tileAppeal(g,work),2);other.buildings=['preserve'];const charming=result();
  other.buildings.push('grove');bonus(result(),charming,[1,1,0,0,0,0]);
  other.buildings.push('sanctuary');bonus(result(),charming,[1,1,0,1,1,0]);
  hill1.feature=hill2.feature='forest';assert.equal(tileAppeal(g,work),4);other.buildings=['preserve'];const breathtaking=result();
  other.buildings.push('grove','sanctuary');bonus(result(),breathtaking,[2,2,2,2,2,2]);
  work.improvement='farm';other.buildings=['preserve'];const farm=result();other.buildings.push('grove','sanctuary');assert.deepEqual(result(),farm);
  ok('Worked plots receive no free naked-Preserve or low-appeal yield; actual Grove/Sanctuary payout follows Charming/Breathtaking tiers and excludes improvements');
}
{
  const {g,p,home,other}=field();p.techs=[];p.civics=[];p.boosts=[];p.inspirations=[];p.pantheon=null;
  const check=()=>evaluateBoosts(g,p,{}, {faith:100,science:20,gold:20});
  p.met=[1,2,3];check();assert(!p.inspirations.includes('mysticism')&&!p.boosts.includes('cartography'));
  home.buildings.push('harbor');check();assert(!p.boosts.includes('cartography'));
  other.owner=p.id;other.buildings.push('harbor');p.pantheon='test-existing-pantheon';check();assert(p.inspirations.includes('mysticism')&&p.boosts.includes('cartography'));
  p.pantheon=null;other.buildings=other.buildings.filter(b=>b!=='harbor');check();assert(p.inspirations.includes('mysticism')&&p.boosts.includes('cartography'));
  assert(!p.civics.includes('mysticism')&&!p.techs.includes('cartography'));
  ok('High faith and first contact alone grant neither discount: found a pantheon / own two harbors; earned boosts persist without granting the research');
}
{
  // Previously learned research and projects already underway are not revoked by a changed graph.
  const g=createGame({seed:'PACING-LEGACY',players:2,size:'small',barbarians:false});const p=g.players[0];
  p.civics=['code','mysticism'];p.civic='conservation';p.civicProgress.conservation=7;
  const loaded=restore(serialize(g)),owner=loaded.players[0];assert(owner.civics.includes('mysticism'));assert.equal(owner.civic,'conservation');assert.equal(owner.civicProgress.conservation,7);
  owner.cultureBank=researchCost(loaded,'conservation',true);finishTurn(loaded,{actions:false});assert(owner.civics.includes('conservation'));
  ok('Normalized legacy save preserves already learned civics and permits an already active civic to finish');
}
