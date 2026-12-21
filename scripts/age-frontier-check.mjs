// In-memory checks for starting terrain, era score and boundary timing.
import assert from 'node:assert/strict';
import {LEADERS,selectLeaderKeys,isWater,dist} from '../src/rules.mjs';
import {START_PREFERENCES,generateMap,neighbors} from '../src/world.mjs';
import {ageTurn,agesView} from '../src/ages.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {heritageCompleted} from '../src/heritage.mjs';
import {epochState,epochEvent} from '../src/epoch.mjs';
import * as E from '../src/engine.mjs';
import {field} from './imperial-fixture.mjs';

function checkStarts(){
  assert.deepEqual(Object.keys(START_PREFERENCES).sort(),LEADERS.map(l=>l.key).sort());
  const leaders=selectLeaderKeys(8),types=['continents','islands','pangaea','random'];
  const stats=()=>({tundra:0,cold:0,desert:0,arid:0,coast:0,minimum:Infinity});
  const before=stats(),after=stats(),worlds=32;
  for(let i=0;i<worlds;i++){
    const args=['FRONTIER-'+i,64,44,8,types[i%types.length],i%3!==0];
    for(const [s,options] of [[before,{}],[after,{leaders}]]){
      const map=generateMap(...args,options),locations=map.starts.map(id=>map.tiles[id]);
      assert.equal(new Set(map.starts).size,leaders.length);
      if(s===after&&i<4)assert.deepEqual(generateMap(...args,options).starts,map.starts);
      for(const [j,t] of locations.entries()){
        const ns=neighbors(map,t);
        assert(!isWater(t)&&t.terrain!=='mountain');
        assert(ns.some(n=>n.resource==='wheat'));
        assert(ns.some(n=>n.resource===(j%2?'iron':'horses')));
        for(const other of locations.slice(j+1))s.minimum=Math.min(s.minimum,dist(t,other,map));
        if(leaders[j]==='peter'){
          if(t.terrain==='tundra')s.tundra++;
          if([t,...ns].some(n=>['tundra','snow'].includes(n.terrain)))s.cold++;
        }else if(leaders[j]==='mansa-musa'){
          if(t.terrain==='desert')s.desert++;
          if([t,...ns].some(n=>n.terrain==='desert'))s.arid++;
        }else if(leaders[j]==='elizabeth'&&ns.some(isWater))s.coast++;
      }
    }
  }
  console.log('Start terrain',JSON.stringify({worlds,before,after}));
  assert(after.minimum>=4&&after.cold>before.cold&&after.arid>before.arid&&after.coast>before.coast);
  for(let offset=0;offset<LEADERS.length;offset+=5){
    const roster=LEADERS.slice(offset,offset+5).map(l=>l.key).reverse();
    const g=E.createGame({players:roster.length,leaders:roster,seed:'LEADERS-'+offset,size:'small',mapType:types[offset%4],autosaveEnabled:false});
    assert.deepEqual(g.players.map(p=>p.leaderKey),roster);
    for(const p of g.players){
      const u=g.units.find(u=>u.owner===p.id&&u.type==='settler');
      assert.equal(u.tile,g.map.starts[p.id]);
      E.applyAction(g,p,{type:'found',unit:u.id});
      const c=g.cities.find(c=>c.owner===p.id),yields=E.cityYields(g,c);
      assert(yields.food>=2&&yields.production>0);
    }
    const copy=E.restore(E.serialize(g));
    assert.deepEqual(copy.map.starts,g.map.starts);
    assert.deepEqual(copy.map.tiles.map(t=>t.terrain),g.map.tiles.map(t=>t.terrain));
  }
  console.log('PASS full leader roster in custom slots, viable city founding and unchanged terrain on load');
}

function checkVillage(){
  const {g,p,q,tile}=field(),u=E.addUnit(g,p.id,'scout',tile(6,8).id);
  E.refreshVisibility(g);
  const route=E.reachable(g,p,u,true).find(m=>m.tile===tile(8,8).id);
  assert.equal(route.path.length,3);
  const sites=route.path.slice(1),score=p.age.score;
  for(const id of sites)g.map.tiles[id].village=true;
  E.applyAction(g,p,{type:'move',unit:u.id,tile:route.tile});
  assert.equal(p.age.score,score+2);
  assert(sites.every(id=>!g.map.tiles[id].village));
  assert.equal(p.age.moments.filter(m=>m.key==='village').length,2);
  const notices=(world,id)=>E.snapshot(world,id).visuals.events.filter(e=>e.kind==='village');
  assert.deepEqual(notices(g,p.id).map(e=>e.actor.tile),sites);
  assert(notices(g,p.id).every(e=>e.detail&&e.points===1));
  q.visible.push(...sites);q.met.push(p.id);
  assert.equal(notices(g,q.id).length,0);
  const restored=E.restore(E.serialize(g));
  assert.equal(notices(restored,p.id).length,0);
  assert.equal(restored.players[p.id].age.score,score+2);
  const r=restored.players[p.id],scout=restored.units.find(v=>v.id===u.id);
  scout.moves=3;scout.acted=false;
  E.applyAction(restored,r,{type:'move',unit:scout.id,tile:sites[0]});
  assert.equal(r.age.score,score+2);
  console.log('PASS two separate village rewards, owner privacy, reload and revisit');
}

function checkRealtime(){
  const {g,p,tile}=field(),u=E.addUnit(g,0,'scout',tile(8,8).id),site=tile(9,8),score=p.age.score;
  site.village=true;
  const sim=new RealtimeSimulation(g);let saved;
  try{
    sim.start(p,{type:'move',unit:u.id,tile:site.id});
    assert.equal(p.age.score,score);saved=E.serialize(g);sim.tick(5);
    assert.equal(p.age.score,score+1);
  }finally{sim.dispose();}
  const copy=E.restore(saved),again=new RealtimeSimulation(copy);
  try{
    again.tick(5);assert.equal(copy.players[0].age.score,score+1);
    assert.equal(copy.rngState,g.rngState);
    assert.equal(E.snapshot(copy,0).visuals.events.filter(e=>e.kind==='village').length,1);
  }finally{again.dispose();}
  console.log('PASS realtime village awarded only on arrival, including mid-move restore');
}

function checkAchievements(){
  {
    const {g,p,tile}=field(),ruin=tile(9,8);
    ruin.ruin=true;
    const explorer=E.addUnit(g,0,'warrior',tile(8,8).id);
    E.applyAction(g,p,{type:'move',unit:explorer.id,tile:ruin.id});
    assert.equal(p.age.moments[0].key,'ruin');assert.equal(p.age.moments[0].points,1);
    g.settings.barbarians=true;
    const camp=tile(16,8);camp.camp=true;
    const guard=E.addUnit(g,-1,'warrior',camp.id),u=E.addUnit(g,0,'warrior',tile(15,8).id);
    guard.hp=1;E.refreshVisibility(g);
    E.applyAction(g,p,{type:'attack',unit:u.id,targetUnit:guard.id});
    assert(!camp.camp);assert.equal(p.age.moments[0].key,'camp');assert.equal(p.age.moments[0].points,2);
  }
  {
    const {g,p,tile}=field();g.map.wrapX=true;
    const t=tile(10,8),dest=tile(11,8);t.terrain=dest.terrain='coast';
    const ship=E.addUnit(g,0,'galley',t.id);ship.voyage={tile:t.id,owner:p.id,delta:g.map.width-1};
    E.refreshVisibility(g);E.applyAction(g,p,{type:'move',unit:ship.id,tile:dest.id});
    assert(g.firstVoyage);assert.equal(p.age.moments[0].key,'voyage');assert.equal(p.age.moments[0].points,3);
  }
  {
    const {g,p,home}=field(),score=p.age.score;
    g.wonders.taj_mahal={city:home.id,owner:0};g.wonders.notre_dame={city:home.id,owner:0};
    epochState(p).legacies.push('gp:sima_qian');
    for(let i=0;i<2;i++)heritageCompleted(g,p,home,'campus',{});
    epochEvent(g,p,'greatPerson');epochEvent(g,p,'eraAdvance');
    assert.equal(p.age.score,score+5);assert.equal(p.heritageEraScore,5);
    assert.deepEqual(p.age.moments.filter(m=>m.key==='heritage').map(m=>m.points),[2,1,2]);
  }
  console.log('PASS ruin +1, camp +2, voyage +3, Taj Mahal +2 once, Notre Dame +1, Sima Qian +2');
}

function checkAges(){
  for(const [gameSpeed,length] of Object.entries({blitz:30,online:40,quick:48,standard:60,epic:90,marathon:180})){
    const g=E.createGame({players:2,gameSpeed,size:'small',seed:'TIMING-'+gameSpeed,barbarians:false,autosaveEnabled:false,playMode:'turns'}),p=g.players[0];
    E.applyAction(g,p,{type:'found',unit:g.units.find(u=>u.owner===0&&u.type==='settler').id});
    assert.equal(p.age.score,1);
    E.event(g,'greatperson','测试人物加入了本国。',0);
    E.event(g,'conquest','测试部队占领了城市。',0);
    assert.equal(p.age.score,6);
    for(let i=0;i<230;i++)E.event(g,'world','Test entry');
    ageTurn(g);assert.equal(p.age.score,6);
    const remaining=()=>agesView(g).nextTurn-g.turn;
    assert.equal(remaining(),length);
    g.turn=length;ageTurn(g);assert.equal(remaining(),1);
    g.turn++;ageTurn(g);
    assert.equal(g.ages.index,1);assert.equal(p.age.history[0].score,6);assert.equal(p.age.score,0);
    const second={blitz:23,online:35,quick:44}[gameSpeed]??length;
    const later={blitz:15,online:30,quick:40}[gameSpeed]??length;
    assert.equal(remaining(),second);
    const boundary=1+length+second;
    g.turn=boundary-5;ageTurn(g);assert.equal(remaining(),5);assert.equal(agesView(g).nextTurn,boundary);
    g.turn=boundary-1;ageTurn(g);assert.equal(remaining(),1);
    E.finishTurn(g);assert.equal(g.turn,boundary);assert.equal(g.ages.index,2);assert.equal(remaining(),later);
  }
  console.log('PASS six paces, score before and after log eviction, first and second boundaries, countdown and nominal pace');
}

checkVillage();
checkRealtime();
checkAchievements();
checkAges();
checkStarts();
