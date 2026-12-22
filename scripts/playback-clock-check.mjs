import assert from 'node:assert/strict';
import {createGame, movementAllowance} from '../src/engine.mjs';
import {PlaybackClock, RealtimeSimulation, ECONOMY_PERIOD, STEP} from '../src/realtime.mjs';
import {neighbors,tilesInRange,indexMap} from '../src/world.mjs';
import {UNITS} from '../src/rules.mjs';

// One five-second wall interval, including a blocked server callback of 650 ms.
for(const rate of [.5,1,2,4]){
  const game=createGame({players:2,size:'small',seed:'PLAYBACK-RATE',barbarians:false,playMode:'realtime'});
  const sim=new RealtimeSimulation(game,{}),clock=new PlaybackClock(0);
  sim.play();
  const start=game.turn;
  for(let now=50;now<=5000;now+=50){
    if(now>500&&now<1150)continue;
    const slice=clock.take(now);
    assert(slice>=0&&slice<=.25);
    sim.tick(slice*rate);
  }
  assert.equal(game.realtime.time,5*rate);
  assert.equal(sim.stats.ticks,Math.round(5*rate/STEP));
  assert.equal(game.turn-start,Math.floor(5*rate/ECONOMY_PERIOD));
  assert.equal(clock.pending,0);
  console.log('PASS',rate,'x in 5000ms with a 650ms gap:',game.realtime.time,'game seconds');
  const u=game.units.find(u=>u.owner===0&&!UNITS[u.type].civilian);
  const effects=game.players[0].ageEffects;
  game.players[0].ageEffects={...effects,landMove:2};
  sim.ready();
  assert.equal(u.moves,movementAllowance(game,u));
  const boosted=u.moves;
  game.players[0].ageEffects=effects;
  sim.ready();
  assert.equal(u.moves,boosted-2,'effects cannot stick between ready passes at the same timestamp');
  sim.dispose();
}
const clock=new PlaybackClock(0);
assert.equal(clock.take(600),.25);
clock.reset(4000);
assert.equal(clock.take(4050),.05);
assert.equal(clock.take(64050),.25);
assert.equal(clock.take(64100),.05,'no long catch-up after suspend');
const {map}=createGame({players:2,size:'small',seed:'PROJECTION',barbarians:false});
for(const get of [neighbors,...[1,2,3].map(n=>(m,t)=>tilesInRange(m,t,n))]){
  for(const source of [map.tiles[0],map.tiles[map.width*3],map.tiles.at(-1)]){
    const clone={id:source.id,q:source.q,r:source.r,hidden:true};
    const expected=get(map,{q:clone.q,r:clone.r});
    assert.deepEqual(get(map,clone),expected);
    get(map,clone).pop();
    assert.deepEqual(get(map,source),expected,'callers cannot mutate the cache');
    const moved=map.tiles[map.width*2+3];
    assert.deepEqual(get(map,{...moved,id:clone.id}),get(map,moved),'moved projections cannot reuse old neighbors');
    const masked=indexMap({...map,tiles:map.tiles.map(({id,q,r})=>({id,q,r,hidden:true}))});
    assert(get(masked,source).every(t=>t.hidden),'never return tiles from another map');
  }
}
console.log('PASS pause, suspend, live movement effects and isolated projection lookup');
