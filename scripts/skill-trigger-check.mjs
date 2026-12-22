import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/engine.mjs';
import * as R from '../src/rules.mjs';
import {beginWar} from '../src/warfare.mjs';
import {initializeCityStates} from '../src/city-states.mjs';
import {gameRandom} from '../src/world.mjs';
import {villageRewardOptions} from '../src/encounters.mjs';
import {maxUnitHp} from '../src/air-warfare.mjs';
import {field} from './imperial-fixture.mjs';
import {battlefield,see} from './air-warfare-check.mjs';

// These scenarios use generated worlds only. No autosave or server is needed.
function front(key='sejong'){
  const f=field(),{g,p,q}=f;
  g.settings.playMode='turns';
  for(const player of [p,q])Object.assign(player,{leaderRulesVersion:2,civics:[],leaderKey:player===p?key:'qin'});
  beginWar(g,p,q,E.event);
  return f;
}
function duel(f,type='warrior'){
  const {g,p,q,tile}=f;
  const a=E.addUnit(g,p.id,type,tile(26,3).id),d=E.addUnit(g,q.id,'warrior',tile(27,3).id);
  E.refreshVisibility(g);
  const attack=()=>E.applyAction(g,p,{type:'attack',unit:a.id,targetUnit:d.id});
  return {a,d,attack};
}

test('Defense grants a rank, a single training slot and a persistent trait',()=>{
  const f=front(),{g,q}=f,{a,d,attack}=duel(f);
  d.xp=R.VETERAN_RANK_XP-1;
  attack();
  assert.equal(a.xp,6);
  assert.equal(d.xp,R.VETERAN_RANK_XP+1);
  assert.equal(d.level,1);
  assert(E.canTrainVeteran(g,q,d,'tortoise'));
  E.applyAction(g,q,{type:'trainVeteran',unit:d.id,item:'tortoise'});
  assert.equal(d.moves,0);
  assert.deepEqual(R.veteranChoices(d),[]);
  const saved=E.restore(E.serialize(g)).units.find(u=>u.id===d.id);
  assert.deepEqual(saved.veteranTraits,['tortoise']);
  assert.equal(saved.level,1);
});

test('A surviving counter-kill earns a strike share but shields grant no experience',()=>{
  const {a,d,attack}=duel(front());
  a.hp=1;
  attack();
  assert.equal(d.xp,6);
  assert.equal(a.xp,0);
  const protectedDuel=duel(front());
  protectedDuel.d.heritageShieldUntil=1e6;
  protectedDuel.attack();
  assert.equal(protectedDuel.d.hp,100);
  assert.equal(protectedDuel.d.xp,0);
  assert.equal(protectedDuel.a.xp,0);
});

test('Fixed cavalry kill rewards trigger a rank on the same strike',()=>{
  const {a,d,attack}=duel(front('genghis'),'horseman');
  d.hp=1;
  a.xp=8;
  attack();
  assert.equal(a.xp,8+12+10);
  assert.equal(a.level,1);
  assert.equal(d.xp,0);
});

test('Training and barracks experience stack before a recruit fights',()=>{
  const {g,p,home}=front('shaka');
  home.buildings.push('barracks');
  home.heritageEffects={training:{barracksInitialXp:10}};
  E.applyAction(g,p,{type:'produce',city:home.id,item:'warrior'});
  home.production.progress=home.production.cost;
  E.finishTurn(g,{actions:false});
  const recruit=g.units.find(u=>u.owner===p.id&&u.type==='warrior');
  assert.equal(recruit.xp,25);
  assert.equal(recruit.level,1);
  assert(R.veteranChoices(recruit).includes('battlecry'));
  recruit.hp=60;
  recruit.level=0;
  const restored=E.restore(E.serialize(g)).units.find(u=>u.id===recruit.id);
  assert.equal(restored.level,1);
  assert.equal(restored.hp,60);
});

test('A village rank reward grants exactly one rank even with boosted combat XP',()=>{
  const {g,p,tile}=front('shaka');
  const u=E.addUnit(g,p.id,'warrior',tile(6,4).id),dest=tile(7,4);
  u.xp=23;
  dest.village=true;
  E.refreshVisibility(g);
  const options=villageRewardOptions(g,p,u,{maxUnitHp,deploymentFree:E.deploymentFree});
  const i=options.findIndex(o=>o.key==='experience');
  assert(i>=0);
  const weight=list=>list.reduce((n,o)=>n+o.weight,0);
  const lower=weight(options.slice(0,i))/weight(options),upper=lower+options[i].weight/weight(options);
  const seed=Array.from({length:1000},(_,n)=>n).find(rngState=>{
    const draw=gameRandom({rngState});
    return draw>=lower&&draw<upper;
  });
  assert.notEqual(seed,undefined);
  g.rngState=seed;
  E.applyAction(g,p,{type:'move',unit:u.id,tile:dest.id});
  assert.equal(u.xp,25);
  assert.equal(u.level,1);
});

function siege(){
  const {g,p,tile}=front();
  const s={id:1,name:'Test',tile:tile(12,10).id,type:'science',hp:200,envoys:{},met:[p.id],wars:[p.id],capturedBy:null,levyUntil:0};
  g.cityStates.states.push(s);
  tile(12,10).cityState=s.id;
  initializeCityStates(g);
  const u=E.addUnit(g,p.id,'archer',tile(10,10).id);
  E.refreshVisibility(g);
  return {g,p,u,s};
}

test('City-state fire respects shields and awards experience on both sides of a siege',()=>{
  const {g,p,u,s}=siege();
  E.applyAction(g,p,{type:'attackCityState',state:s.id,unit:u.id});
  assert(s.hp<200);
  assert.equal(u.xp,8);
  u.heritageShieldUntil=1e6;
  E.finishTurn(g,{actions:false});
  assert.equal(u.hp,100);
  assert.equal(u.xp,8);
  delete u.heritageShieldUntil;
  E.finishTurn(g,{actions:false});
  assert(u.hp<100);
  assert.equal(u.xp,10);
});

test('Automated city-state assaults earn the same experience as human commands',()=>{
  const {g,p,u,s}=siege();
  p.manual=false;
  E.finishTurn(g,{actions:false});
  assert(s.hp<200);
  assert.equal(u.xp,10);
});

test('Patrols use combat promotions and earn experience before bomb release',()=>{
  function intercept(trait){
    const {g,p,q,home,tile}=battlefield();
    const attacker=E.addUnit(g,q.id,'stealthbomber',tile(19,15).id);
    const fighter=E.addUnit(g,p.id,'fighter',tile(10,16).id);
    Object.assign(fighter,{xp:48,level:1,veteranTraits:[trait]});
    E.applyAction(g,p,{type:'patrol',unit:fighter.id,targetCity:home.id});
    see(g);
    E.applyAction(g,q,{type:'attack',unit:attacker.id,targetCity:home.id});
    assert(fighter.xp>=54);
    assert.equal(fighter.level,2);
    return attacker.hp;
  }
  assert(intercept('dogfight')<intercept('strafing'));
});

test('Attack bonuses follow the actual target and turtle defense covers city fire',()=>{
  const {g,p,q,tile,other}=front();
  const ship=E.addUnit(g,q.id,'galley',tile(23,3).id);
  const land=E.addUnit(g,q.id,'warrior',tile(22,3).id);
  const source=E.addUnit(g,p.id,'warrior',tile(21,3).id);
  function bonus(type,trait,target,defending=false){
    Object.assign(source,{type,veteranTraits:[trait]});
    const ranged=!!R.UNITS[type].ranged&&!defending;
    const profile=E.unitCombatProfile(g,source,defending,target,{ranged});
    return profile.modifiers.find(m=>m.key==='promotion')?.value||0;
  }
  for(const [type,trait,n] of [['warrior','battlecry',4],['archer','volley',4],['fighter','strafing',5]]){
    assert.equal(bonus(type,trait,land),n);
    assert.equal(bonus(type,trait,ship),0);
  }
  assert.equal(bonus('warrior','tortoise',other,true),6);
  assert.equal(bonus('galley','bombardment_sea',ship),5);
  assert.equal(bonus('galley','bombardment_sea',other),0);
  tile(27,3).terrain='coast';
  assert.equal(bonus('galley','bombardment_sea',other),5);
});

test('All current leaders activate, expire and respect their declared cooldown',()=>{
  const {g,p}=field();
  const time=g.realtime?.time??g.turn*20;
  for(const {key} of R.LEADERS){
    Object.assign(p,{leaderRulesVersion:2,leaderKey:key});
    delete p.leaderAbility;
    const leader=R.leaderFor(p),before=R.leaderEffects(p,time);
    const cast=()=>E.applyAction(g,p,{type:'leaderAbility'});
    cast();
    assert.equal(p.leaderAbility.activeUntil,time+leader.duration,key);
    assert.equal(p.leaderAbility.readyAt,time+leader.cooldown,key);
    assert.throws(cast,undefined,key);
    const expected={...before};
    for(const [k,n] of Object.entries(leader.active.effects||{}))expected[k]=(expected[k]||0)+n;
    assert.deepEqual(R.leaderEffects(p,time),expected,key);
    assert.deepEqual(R.leaderEffects(p,p.leaderAbility.activeUntil),before,key);
  }
});

test('Turn-based movement gains preserve spending and never grant a second action',()=>{
  const {g,p,tile}=front('cyrus');
  const idle=E.addUnit(g,p.id,'warrior',tile(4,3).id);
  const spent=E.addUnit(g,p.id,'warrior',tile(5,3).id);
  idle.moves=1;
  Object.assign(spent,{moves:0,acted:true});
  E.applyAction(g,p,{type:'leaderAbility'});
  assert.equal(idle.moves,2);
  assert.equal(spent.moves,0);
  assert(spent.acted);
});

test('Pillaged campuses suspend bonuses and instant loyalty invalidates stale status',()=>{
  const {g,p,home,tile}=front('wu-zetian');
  const campus=tile(4,3);
  home.buildings.push('campus');
  home.districts.push({item:'campus',tile:campus.id});
  campus.district={item:'campus',city:home.id,kind:'district'};
  assert.equal(E.leaderCityBonuses(g,p,home).flat.culture,2);
  campus.pillaged=true;
  assert.equal(E.leaderCityBonuses(g,p,home).flat.culture,0);
  home.loyalty=55;
  home.loyaltyStatus={loyalty:55};
  E.applyAction(g,p,{type:'leaderAbility'});
  assert.equal(home.loyalty,65);
  assert(!home.loyaltyStatus);
});

test('A reconnaissance resolution affects only scouts and expires at the turn boundary',()=>{
  const {g,p,tile}=front();
  const u=E.addUnit(g,p.id,'scout',tile(4,3).id),v=E.addUnit(g,p.id,'warrior',tile(5,3).id);
  const before=E.unitStrength(g,u),base=E.unitStrength(g,v);
  g.congress={resolutions:[{topic:'forces',target:'recon',choice:'support',expires:g.turn+1}]};
  assert.equal(E.unitStrength(g,u),before+4);
  assert.equal(E.unitStrength(g,v),base);
  g.turn++;
  assert.equal(E.unitStrength(g,u),before);
});
