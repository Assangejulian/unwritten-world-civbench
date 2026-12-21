import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {RESOURCES,eraScore} from '../src/rules.mjs';
import {field} from './imperial-fixture.mjs';
import {initializeNaturalWonders,placeNaturalWonder} from '../src/natural-wonders.mjs';
import {initializeClimate} from '../src/climate.mjs';
import {registerLegacy} from '../src/epoch.mjs';
import {describeSpec} from '../src/epoch-data.mjs';
import {ageCard,SEMANTIC_LABEL} from '../web/age-cards.js';
import {REVIEW_METRICS} from '../web/match-history.js';

{
  const {g,p,q,home,tile}=field();
  for(const civ of g.players){civ.civics=[];civ.policies=[];}
  g.settings.naturalWondersEnabled=true;
  delete g.naturalWonders;
  initializeNaturalWonders(g);
  initializeClimate(g);
  const landmark=tile(5,3);
  landmark.terrain='desert';
  placeNaturalWonder(g,'uluru',landmark.id);
  const rival=E.foundCity(g,q,E.addUnit(g,q.id,'settler',tile(8,3).id));
  rival.population=4;home.loyalty=50;
  E.refreshVisibility(g);
  const forecast=view=>E.snapshot(g,view,{manualOptionsOnly:true,isolateWorld:true}).cities.find(c=>c.id===home.id)?.loyaltyStatus;
  assert.equal(forecast(p.id).change,-1.5);
  E.applyAction(g,p,{type:'buyTile',city:home.id,tile:landmark.id});
  E.refreshVisibility(g);
  assert.deepEqual([forecast(p.id).baseChange,forecast(p.id).bonuses.natural,forecast(p.id).change,forecast(p.id).next],[-1.5,2,.5,50.5]);
  assert.deepEqual(forecast(p.id).source,{name:'未知城市',pressure:2});
  assert.equal(forecast(-1).change,.5);
  assert.equal(forecast(q.id)??null,null);
  const old=home.loyalty;
  E.finishTurn(g);
  assert.equal(home.loyalty-old,.5);
  const full=E.snapshot(g,p.id).cities.find(c=>c.id===home.id).loyaltyStatus;
  assert.equal(full.change,.5);
  home.loyalty=100;
  assert.equal(forecast(p.id).change,0);
  home.loyalty=50;home.occupation=1;
  assert.equal(forecast(p.id).change,.5,'a one-turn occupation penalty expires before loyalty settlement');
  console.log('PASS Uluru loyalty uses the same modifiers, cap and occupation countdown; enemy pressure sources stay private.');
}

function expansion(resource,known=false,fog='visible'){
  const {g,p,home,tile}=field(),t=tile(5,3);
  for(const civ of g.players)civ.civics=[];
  t.resource=resource;home.culture=1000;
  if(known)p.techs.push(RESOURCES[resource].tech);
  E.refreshVisibility(g);
  if(fog!=='visible')p.visible=p.visible.filter(id=>id!==t.id);
  if(fog==='unexplored'){
    p.explored=p.explored.filter(id=>id!==t.id);
    delete p.knownTiles[t.id];
  }
  const shown=E.snapshot(g,p.id).map.tiles[t.id].resource??null;
  const prior=new Set(g.map.tiles.filter(t=>t.owner===p.id).map(t=>t.id));
  E.finishTurn(g);
  return {shown,taken:g.map.tiles.filter(t=>t.owner===p.id&&!prior.has(t.id)).map(t=>t.id)};
}
assert.deepEqual(expansion(null),{shown:null,taken:[34]});
assert.deepEqual(expansion('oil'),expansion(null));
assert.deepEqual(expansion('iron'),expansion(null));
assert.deepEqual(expansion('iron',true),{shown:'iron',taken:[101]});
assert.deepEqual(expansion('iron',true,'remembered'),{shown:'iron',taken:[101]});
assert.deepEqual(expansion('iron',true,'unexplored'),expansion(null));
console.log('PASS Cultural expansion ignores hidden strategic deposits and still values revealed ones.');

function scientificAge(legacy){
  const g=E.createGame({players:2,size:'small',leaders:['qin','sejong'],barbarians:false,seed:'ASTRA63-SIMA'});
  for(const p of g.players){
    p.manual=true;
    E.applyAction(g,p,{type:'found',unit:g.units.find(u=>u.type==='settler'&&u.owner===p.id).id});
  }
  const p=g.players[0];p.techs.push('pottery','writing');E.finishTurn(g);
  if(legacy)registerLegacy(g,p,'gp:sima_qian');
  E.applyAction(g,p,{type:'research',item:'currency'});p.scienceBank=99999;E.finishTurn(g);
  const projected=E.snapshot(g,p.id).players[0];
  assert.equal(projected.eraScore,eraScore(p));
  assert.equal(projected.age.score,p.age.score);
  return [projected.eraScore,projected.age.score,p.cultureBank];
}
const plain=scientificAge(false),withSima=scientificAge(true);
assert.equal(withSima[0]-plain[0],2);
assert.equal(withSima[1]-plain[1],2);
assert(Math.abs(withSima[2]-plain[2]-60)<1e-8);
assert.match(describeSpec({on:[{event:'eraAdvance',reward:{eraScore:2}}]}).join(' '),/综合时代分.*计入本期时代分/);
assert.equal(REVIEW_METRICS.era.name,'综合时代分');
assert.match(SEMANTIC_LABEL.target,/本期时代分/);
assert.equal(ageCard('x',{x:{tier:'normal'}}).mark,'本期时代分');
console.log('PASS Era labels distinguish both ledgers, preserving Sima Qian\'s culture and aggregate score.');

{
  // The normal driver observation should never advertise a disabled win as
  // the empire's objective, even if a saved commitment still points at it.
  const g=E.createGame({players:8,size:'standard',seed:'RACE63',playMode:'turns',barbarians:false});
  for(const p of g.players)E.applyAction(g,p,{type:'found',unit:g.units.find(u=>u.owner===p.id&&u.type==='settler').id});
  const specialists=[[1,'domination'],[4,'culture'],[6,'religion']];
  const checkPlan=(state,id,expected)=>{
    const obs=E.observation(state,state.players[id]);
    assert.equal(obs.player.plan.goal,expected);
    assert.equal(obs.player.plan.rawGoal,expected);
    assert.equal(obs.legalActions.find(a=>a.type==='leaderAbility').hint.goal,expected);
    return obs.player.plan;
  };
  E.finishTurn(g);
  for(const [id,goal] of specialists){
    assert.equal(g.players[id].aiState.goal,goal);
    checkPlan(g,id,goal);
  }
  const bytes=E.serialize(g);
  for(const [only,expected] of [['score','economy'],['science','science'],['diplomacy','diplomacy']]){
    const old=E.restore(bytes);
    old.settings.victories=[only];
    const saved=E.restore(E.serialize(old));
    for(const [id] of specialists)checkPlan(saved,id,expected);
    E.finishTurn(saved);
    for(const [id] of specialists)assert.equal(saved.players[id].aiState.goal,expected);
    saved.players[1].strategy='diplomacy';
    assert.equal(checkPlan(saved,1,expected).strategy,'diplomacy');
    for(const [id,focus] of specialists){
      saved.players[id].strategy=focus;
      const directed=checkPlan(saved,id,expected);
      assert.equal(directed.strategy,focus);
      assert.equal(directed.weights[{domination:'aggression',culture:'culture',religion:'faith'}[focus]],3.5);
    }
  }
  console.log('PASS Disabled victories no longer drive specialist goals, stale save commitments or action hints; directed economic weights remain.');
}
