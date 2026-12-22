import assert from 'node:assert/strict';
import test from 'node:test';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import {LEADERS,WONDERS} from '../src/rules.mjs';
import {courtView} from '../src/court.mjs';
import {diplomaticAccess,evaluateAgendas,hiddenAgenda,HISTORICAL_AGENDAS,HIDDEN_AGENDAS} from '../src/leader-agendas.mjs';

test('Each current leader has one historical preference, a voice, and a stable independent draw',()=>{
  assert.deepEqual(Object.keys(HISTORICAL_AGENDAS).sort(),LEADERS.map(l=>l.key).sort());
  assert.equal(HIDDEN_AGENDAS.length,12);
  const {g,p,q}=field(),rng=g.rngState,selected=new Set();
  for(const {key} of LEADERS){
    p.leaderKey=key;
    const fixed=HISTORICAL_AGENDAS[key];
    assert(fixed.name&&fixed.likesText&&fixed.dislikesText&&fixed.voice.length===2);
    assert(['liked','disliked','neutral'].includes(fixed.eval(g,p,q).status));
    for(let seed=0;seed<60;seed++){
      const world={...g,seed};
      const draw=hiddenAgenda(world,p);
      assert.equal(draw,hiddenAgenda(world,p));
      selected.add(draw.id);
      if(['alexander','cyrus'].includes(key))assert.notEqual(draw.id,'restraint');
      if(key==='pericles')assert.notEqual(draw.id,'protector');
    }
  }
  assert.equal(selected.size,12);
  assert.equal(g.rngState,rng);
});

test('All 37 preferences have reachable positive and negative verdicts with bounded weights',()=>{
  const common={a:{},b:{},p:{id:0},o:{age:{}},r:{},rev:{},states:{},units:{},own:{},land:{luxuries:new Set()},
    wars:[],high:()=>false,low:()=>false,peace:true};
  const high=()=>true,low=()=>true;
  const examples={
    qin:[{a:{wonders:2},b:{wonders:1}},{a:{wonders:1},b:{wonders:1}}],
    'han-wudi':[{trade:true},{pressure:true}],
    taizong:[{r:{delegation:1},rev:{embassy:1},grief:0},{surprises:2}],
    'wu-zetian':[{trade:true},{trade:true,exposed:true}],
    sejong:[{high},{scienceLag:3,units:{count:5},b:{cities:2}}],
    tokugawa:[{},{close:true}],
    alexander:[{wars:[{id:2}]},{tranquil:true}],
    caesar:[{expanding:true,ratio:1.5},{b:{cities:2},ratio:.4}],
    augustus:[{high,b:{buildings:7,cities:3}},{b:{cities:2},surprises:1}],
    pericles:[{states:{known:true}},{states:{known:true,rival:true}}],
    cyrus:[{surprises:1,trade:true},{tranquil:true}],
    darius:[{land:{market:1},trade:true,b:{gold:110,income:9}},{plunder:true}],
    cleopatra:[{ratio:1.15},{ratio:.64}],
    hatshepsut:[{luxury:true},{denounced:true}],
    ramesses:[{o:{age:{tier:'heroic'}},high},{o:{age:{tier:'dark'}},pressure:true}],
    ashoka:[{tranquil:true,happy:true},{occupation:true}],
    chandragupta:[{edges:false},{edges:true}],
    saladin:[{sameFaith:true},{converted:true}],
    suleiman:[{loyalty:85},{loyalty:45}],
    genghis:[{units:{foot:3,horse:0}},{units:{horse:2},own:{horse:2}}],
    'mansa-musa':[{high,trade:true},{low}],
    shaka:[{units:{formations:1,foot:1}},{b:{era:4},units:{count:2},ratio:.7}],
    elizabeth:[{seaTrade:true},{units:{fleet:3,navy:15},own:{navy:10}}],
    peter:[{a:{tech:2},b:{tech:3}},{a:{tech:3,civics:2},b:{tech:2,civics:1}}],
    pachacuti:[{land:{tiles:6,hills:1}},{land:{tiles:10,hills:4}}],
    patrons:[{a:{greatPeople:2},b:{greatPeople:1}},{a:{greatPeople:1},b:{greatPeople:2}}],
    pioneers:[{b:{cities:5},high},{a:{cities:3},b:{cities:1}}],
    restraint:[{tranquil:true},{aggressor:true}],
    luxuries:[{luxury:true},{refusal:true,land:{luxuries:new Set(['a','b','c'])}}],
    protector:[{states:{support:true}},{states:{annexed:true}}],
    monuments:[{b:{wonders:2}},{b:{era:2,wonders:0}}],
    watchful:[{tranquil:true,r:{delegation:1},rev:{embassy:1}},{exposed:true}],
    culture:[{high},{low}],
    industry:[{land:{industry:2}},{b:{era:4},land:{farms:3}}],
    network:[{r:{embassy:1}},{tranquil:true}],
    deterrence:[{a:{era:5},r:{nuclearWitness:true}},{a:{era:5},pressure:true}],
    conservation:[{a:{era:4},land:{preserve:1,fuel:0}},{a:{era:4},land:{fuel:3}}]
  };
  for(const rule of [...Object.values(HISTORICAL_AGENDAS),...HIDDEN_AGENDAS]){
    const [like,hate]=examples[rule.id].map(changes=>rule.eval(null,null,null,{pair:()=>({...common,...changes})}));
    assert(like.delta>=6&&like.delta<=12&&like.status==='liked'&&typeof like.reason==='string',rule.id);
    assert(hate.delta<=-6&&hate.delta>=-14&&hate.status==='disliked'&&typeof hate.reason==='string',rule.id);
  }
});

test('Real border pressure changes both the authoritative opinion and the player-facing report once',()=>{
  const {g,p,q,tile}=field();
  q.leaderKey='chandragupta';
  E.finishTurn(g,{actions:false});
  assert.equal(q.attitudes[p.id].agenda.historical.delta,8);
  tile(26,3).owner=p.id;
  E.refreshVisibility(g);
  E.finishTurn(g,{actions:false});
  const report=E.snapshot(g,p.id),card=report.court.agendas[q.id],rec=q.attitudes[p.id];
  assert.equal(card.historical.delta,-12);
  assert.equal(card.historical.status,'disliked');
  assert.equal(rec.mods.filter(m=>m.key==='historicalAgenda').length,1);
  assert.equal(rec.opinion,card.total);
  assert.equal(card.total,report.players[q.id].attitudeToward.opinion);
  assert.equal(card.total,Math.round(card.mods.reduce((n,m)=>n+m.value,0)*100)/100);
  assert.equal(card.quote,'','cooldown suppresses an immediate reversal');
  assert(!report.court.agendas[p.id].hidden);
  assert.equal(report.court.agendas[p.id].historical.id,p.leaderKey);
  const restored=E.restore(E.serialize(g));
  assert.deepEqual(courtView(restored,p.id).agendas,courtView(g,p.id).agendas);
});

test('Old campaigns keep their original draw pool after reopening',()=>{
  const {g,p}=field();
  delete g.settings.agendaRules;
  const ids=new Set(Array.from({length:300},(_,seed)=>hiddenAgenda({...g,seed},p).id));
  assert(!ids.has('monuments')&&!ids.has('watchful'));
  assert(ids.size>=8);
  assert.equal(hiddenAgenda(g,p).id,hiddenAgenda(E.restore(E.serialize(g)),p).id);
});

test('Diplomatic signals contain only shared races and bilateral AI warnings',()=>{
  const {g,p,q,z,home,other}=field();
  const item=Object.keys(WONDERS)[0],report=()=>courtView(g,p.id).agendas[q.id];
  home.production={item,cost:200,progress:30};other.production={item,cost:200,progress:175};
  q.manual=false;q.attitudes={[p.id]:{intent:'prepare'},[z.id]:{intent:'declare'}};
  assert(!report().signals);
  p.relations[q.id].delegation=1;
  assert.deepEqual(report().signals,['竞建'+WONDERS[item].name]);
  p.relations[q.id].embassy=1;
  assert.equal(report().signals[0],'可能正对我备战');
  p.techs.push('printing');
  assert.deepEqual(report().signals,['可能正对我备战','竞建'+WONDERS[item].name+' · 接近完工']);
  home.production=null;q.manual=true;
  assert(!report().signals);
});

test('Foreign ties only list mutually known parties and never disclose unmet agendas',()=>{
  const {g,p,q,z}=field();
  q.relations[z.id].status=z.relations[q.id].status='war';
  const card=()=>courtView(g,p.id).agendas[q.id];
  assert.deepEqual(card().relations,[{player:z.id,status:'war'}]);
  q.met=[p.id];
  assert.deepEqual(card().relations,[]);
  q.met.push(z.id);
  p.met=[q.id];
  assert.deepEqual(card().relations,[]);
  assert(!Object.hasOwn(courtView(g,p.id).agendas,z.id));
  assert.deepEqual(courtView(g,-1).agendas,{});
});

test('A real delegation unlocks a seeded preference without revealing it to anyone else',()=>{
  const {g,p,q,z}=field();
  E.finishTurn(g,{actions:false});
  const secret=hiddenAgenda(g,q),read=()=>E.snapshot(g,p.id);
  let snap=read();
  assert.equal(snap.court.agendas[q.id].accessLevel,1);
  assert.equal(snap.court.agendas[q.id].hidden,null);
  assert(!JSON.stringify(snap.players[q.id].attitudeToward).includes(secret.name));
  E.applyAction(g,p,{type:'delegation',player:q.id});
  const offer=g.court.offers.find(o=>o.kind==='delegation');
  E.applyAction(g,q,{type:'acceptCourt',offer:offer.id});
  snap=read();
  assert.equal(snap.court.agendas[q.id].hidden.id,secret.id);
  assert.equal(snap.court.agendas[q.id].accessLevel,2);
  assert.equal(E.snapshot(g,z.id).court.agendas[q.id].hidden,null);
  E.finishTurn(g,{actions:false});
  assert.equal(q.attitudes[p.id].mods.filter(m=>m.key==='delegation').length,1);
  assert.equal(q.attitudes[p.id].mods.find(m=>m.key==='delegation').value,5);
  p.relations[q.id].delegation=0;
  assert.equal(read().court.agendas[q.id].hidden,null);
});

test('Routes, listening posts, national intelligence and diplomatic access are directional and capped',()=>{
  const {g,p,q,home,other}=field(),access=()=>diplomaticAccess(g,p,q).accessLevel;
  assert.equal(access(),1);
  p.techs.push('printing');
  assert.equal(access(),2);
  p.techs.pop();
  g.routes=[{owner:q.id,from:other.id,to:home.id}];
  assert.equal(access(),2);
  g.routes=[];
  g.espionage={agents:[{owner:p.id,listeningOwner:q.id,listeningUntil:g.turn*20+1}]};
  assert.equal(access(),2);
  assert.equal(diplomaticAccess(g,q,p).accessLevel,1);
  g.turn++;
  assert.equal(access(),1);
  p.leaderKey='genghis';
  assert.equal(access(),2);
  Object.assign(p.relations[q.id],{delegation:1,embassy:1,status:'alliance'});
  assert.equal(access(),4);
});

test('No invisible armies, untraced operations or anonymous detonations enter the judgment',()=>{
  const {g,p,q,other}=field();
  p.leaderKey='genghis';
  p.visible=[];
  const judge=()=>evaluateAgendas(g,p,q).historical.delta;
  E.addUnit(g,q.id,'horseman',other.tile);
  assert.equal(judge(),0);
  p.visible=[other.tile];
  assert.equal(judge(),-14);
  p.leaderKey='wu-zetian';
  g.espionage={agents:[{owner:q.id,targetOwner:p.id,status:'mission'}]};
  assert.equal(judge(),0);
  Object.assign(g.espionage.agents[0],{status:'captured',captor:p.id});
  assert.equal(judge(),-14);
  const nuclear=HIDDEN_AGENDAS.find(a=>a.id==='deterrence');
  q.nuclearStockpile=3;
  assert.equal(nuclear.eval(g,p,q).delta,0);
  p.relations[q.id].nuclearWitness=true;
  assert.equal(nuclear.eval(g,p,q).delta,6);
});

test('Legacy opinion records remain readable and subsequent judgments neither stack nor disclose a hidden name',()=>{
  const {g,p,q}=field();
  q.leaderKey='chandragupta';
  E.finishTurn(g,{actions:false});
  const old=JSON.parse(E.serialize(g));
  for(const player of old.players){
    delete player.agendaLedger;
    for(const r of Object.values(player.attitudes)){
      delete r.agenda;
      r.mods=r.mods.filter(m=>!m.key.endsWith('Agenda'));
      r.opinion=Math.round(r.mods.reduce((n,m)=>n+m.value,0)*10)/10;
    }
  }
  const loaded=E.restore(JSON.stringify(old)),leader=loaded.players[q.id];
  const card=()=>courtView(loaded,p.id).agendas[q.id];
  assert.equal(card().historical.status,'neutral');
  E.finishTurn(loaded,{actions:false});
  assert.equal(card().historical.delta,8);
  assert(card().quote);
  E.finishTurn(loaded,{actions:false});
  const rec=leader.attitudes[p.id];
  assert.equal(rec.mods.filter(m=>m.key==='historicalAgenda').length,1);
  const secret=hiddenAgenda(loaded,leader);
  rec.mods=[{key:'hiddenAgenda',value:-8,label:secret.name}];
  rec.opinion=-8;
  assert.equal(card().mods.length,1);
  assert(!JSON.stringify(card()).includes(secret.name));
  assert(!JSON.stringify(E.snapshot(loaded,p.id).players[q.id].attitudeToward).includes(secret.name));
});
