import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import {cityStateOwner,cityStatesView,initializeCityStates} from '../src/city-states.mjs';
import {projectSeat,readSection} from '../src/environment/projection.mjs';
import {stockCost} from '../src/strategic-stock.mjs';
import {field} from './imperial-fixture.mjs';

function fixture({known=true}={}){
  const f=field(),{g,p,q,tile}=f,t=tile(12,10);
  const st={id:1,name:'日内瓦',tile:t.id,type:'science',hp:200,envoys:{},met:known?[p.id,q.id]:[],wars:[],capturedBy:null,levyUntil:0};
  g.cityStates.states.push(st);t.cityState=st.id;
  initializeCityStates(g);
  return {...f,st};
}
function issue(g,st,player,details,turns=10){
  st.quests[player.id]={...details,issuedTurn:g.turn,expiresTurn:g.turn+turns,status:'active'};
}

for(const cause of ['war','expiry','lost suzerainty']){
  const {g,p,q,st,tile,home}=fixture();st.envoys[p.id]=3;
  const army=E.addUnit(g,cityStateOwner(st.id),'infantry',tile(12,9).id);army.cityState=st.id;
  E.applyAction(g,p,{type:'levyCityState',state:st.id});
  assert.equal(army.owner,p.id);E.finishTurn(g);
  // Place the levy in friendly territory to spend its last oil on an upgrade.
  army.tile=home.tile;p.techs.push('computers');p.strategicStock={oil:stockCost('mechanized')};
  E.applyAction(g,p,{type:'upgrade',unit:army.id,item:'mechanized'});
  assert.equal(p.strategicStock.oil,0);E.finishTurn(g,{actions:false});
  assert.equal(army.supplyShortage,true);
  assert.equal(E.restore(E.serialize(g)).units.find(u=>u.id===army.id).supplyShortage,true);
  if(cause==='war')E.applyAction(g,p,{type:'warCityState',state:st.id});
  else {
    if(cause==='expiry')g.turn=army.levied.until/20-1;
    else st.envoys[q.id]=3;
    E.finishTurn(g,{actions:false});
  }
  assert.equal(army.owner,cityStateOwner(st.id));
  const restored=E.restore(E.serialize(g)).units.find(u=>u.id===army.id);
  assert.equal(restored.supplyShortage,undefined);assert.equal(restored.levied,undefined);
  console.log('PASS returned levy clears national supply shortage after '+cause);
}

{
  const {g,p,q,st,tile}=fixture({known:false});
  E.addUnit(g,p.id,'scout',tile(12,9).id);E.refreshVisibility(g);
  assert.deepEqual(st.met,[p.id]);
  assert.equal(st.envoys[p.id],1);assert.equal(p.envoys,0);
  const first=structuredClone(st.quests[p.id]);assert.equal(first.status,'active');
  E.addUnit(g,q.id,'scout',tile(13,9).id);E.refreshVisibility(g);
  assert.deepEqual(st.met,[p.id,q.id]);assert.equal(st.envoys[q.id],undefined);
  assert.deepEqual(st.quests[p.id],first);assert.ok(st.quests[q.id]);
  const publicFor=seat=>readSection(projectSeat(g,seat),'city_states').value.states[0];
  assert.equal(publicFor(p.id).quest.reward.state,st.id);
  assert.equal(publicFor(q.id).quest.kind,st.quests[q.id].kind);
  assert.ok(!Object.hasOwn(publicFor(p.id),'quests'));
  assert.ok(!Object.hasOwn(publicFor(-1),'quest'));
  console.log('First-contact placement, individual commissions, and seat/MCP projection passed.');
}

{
  const {g,p,q,st}=fixture();
  p.envoys=6;
  issue(g,st,p,{kind:'eureka'});
  issue(g,st,q,{kind:'build',item:'monument'});
  E.boost(g,p,'writing');E.boost(g,p,'writing');E.boost(g,p,'archery');
  assert.equal(st.envoys[p.id],1);assert.equal(p.envoys,6);
  assert.equal(st.envoys[q.id],undefined);assert.equal(st.quests[q.id].status,'active');
  assert.equal(st.quests[p.id].status,'completed');
  assert.equal(g.events.filter(e=>e.text.includes('完成日内瓦委托')).length,1);
  const restored=E.restore(E.serialize(g));
  assert.deepEqual(restored.cityStates.states[0].quests,st.quests);
  assert.equal(cityStatesView(restored,p.id).states[0].quest.status,'completed');
  assert.equal(cityStatesView(restored,q.id).states[0].quest.kind,'build');
  assert.ok(!E.snapshot(g,q.id).events.some(e=>e.text.includes('完成日内瓦委托')));
  const corrupt=JSON.parse(E.serialize(g));corrupt.cityStates.states[0].quests[0].completedTurn=g.turn+1;
  assert.throws(()=>E.restore(JSON.stringify(corrupt)),/Invalid city-state quest/);
  delete corrupt.cityStates.states[0].quests;
  assert.deepEqual(E.restore(JSON.stringify(corrupt)).cityStates.states[0].quests,{});
  console.log('Authoritative Eureka reward, seat privacy, duplicate prevention and old/new saves passed.');
}

{
  const {g,p,home,st}=fixture();
  issue(g,st,p,{kind:'train',item:'slinger'});
  assert.equal(E.legalActions(g,p).find(a=>a.type==='produce'&&a.item==='slinger').hint.cityStateQuest,22);
  E.applyAction(g,p,{type:'produce',city:home.id,item:'slinger'});
  assert.equal(st.envoys[p.id],undefined);
  home.production.progress=home.production.cost;
  E.finishTurn(g,{actions:false});
  assert.equal(st.envoys[p.id],1);
  assert.equal(st.quests[p.id].status,'completed');
  issue(g,st,p,{kind:'build',item:'monument'});
  E.applyAction(g,p,{type:'purchase',city:home.id,item:'monument'});
  assert.equal(st.envoys[p.id],2);
  assert.equal(st.quests[p.id].status,'completed');
  console.log('Production hints, actual training, purchase and scheduled-only safety passed.');
}

{
  const {g,p,st,tile}=fixture();
  const t=tile(10,10),a=E.addUnit(g,p.id,'warrior',tile(10,9).id),b=E.addUnit(g,-1,'warrior',t.id);
  b.hp=1;t.camp=true;issue(g,st,p,{kind:'camp',tile:t.id});E.refreshVisibility(g);
  const attack=E.legalActions(g,p).find(v=>v.type==='attack'&&v.unit===a.id&&v.targetUnit===b.id);
  assert.ok(attack);assert.equal(attack.hint.cityStateQuest,22);
  E.applyAction(g,p,attack);
  assert.equal(t.camp,false);assert.equal(st.envoys[p.id],1);
  console.log('A credited camp clear completes only the matching target.');
}

{
  const {g,p,q,st}=fixture();
  issue(g,st,p,{kind:'eureka'},1);
  const qOriginal={...q.relations[p.id]};
  E.finishTurn(g,{actions:false});
  const newQuest=st.quests[p.id];assert.equal(newQuest.issuedTurn,g.turn);assert.notEqual(newQuest.kind,'eureka');
  E.applyAction(g,p,{type:'warCityState',state:st.id});
  E.boost(g,p,'writing');assert.equal(st.envoys[p.id],0);
  assert.equal(cityStatesView(g,p.id).states[0].quest,undefined);
  assert.equal(q.relations[p.id].status,qOriginal.status);
  E.applyAction(g,p,{type:'peaceCityState',state:st.id});E.finishTurn(g,{actions:false});
  assert.equal(st.quests[p.id].status,'active');
  console.log('Repeat commissions and cease-fire restart passed.');
}

{
  const {g,p,q,st}=fixture(), war={type:'warCityState',state:st.id}, peace={type:'peaceCityState',state:st.id};
  const offers=(seat,type)=>E.legalActions(g,seat).some(a=>a.state===st.id&&a.type===type);
  assert(offers(p,war.type));
  E.applyAction(g,p,war);
  assert(offers(p,peace.type));
  E.applyAction(g,p,peace);
  assert(!offers(p,war.type));assert(offers(q,war.type),'the truce belongs to just one seat');
  assert.throws(()=>E.applyAction(g,p,war),/停战/);
  assert(!E.observation(g,p).legalActions.some(a=>a.state===st.id&&a.type===war.type));
  const restored=E.restore(E.serialize(g));
  assert(!E.legalActions(restored,restored.players[p.id]).some(a=>a.state===st.id&&a.type===war.type));
  g.turn=st.truces[p.id]/20-1;assert(!offers(p,war.type));
  g.turn++;assert(offers(p,war.type),'the exact expiry is playable');
  E.applyAction(g,p,war);assert(st.wars.includes(p.id));
  console.log('Seat-specific truce, direct rejection, observation and exact expiry passed.');
}

{
  const {g,p,q,st}=fixture(), send={type:'sendCityEnvoy',state:st.id};
  const offers=seat=>E.legalActions(g,seat).some(a=>a.state===st.id&&a.type===send.type);
  st.envoys[p.id]=99;p.envoys=2;q.envoys=1;
  assert(offers(p));E.applyAction(g,p,send);
  assert(!offers(p));assert(offers(q));
  assert.throws(()=>E.applyAction(g,p,send),/上限/);
  assert.equal(p.envoys,1);assert.equal(st.envoys[p.id],100);
  assert(!E.observation(g,p).legalActions.some(a=>a.state===st.id&&a.type===send.type));
  const restored=E.restore(E.serialize(g));
  assert(!E.legalActions(restored,restored.players[p.id]).some(a=>a.state===st.id&&a.type===send.type));
  console.log('Envoy cap, per-seat eligibility and rejected-order reserve preservation passed.');
}
