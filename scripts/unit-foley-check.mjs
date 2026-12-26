import assert from 'node:assert/strict';
import {addUnit,event,refreshVisibility,snapshot} from '../src/engine.mjs';
import {RealtimeSimulation} from '../src/realtime.mjs';
import {beginWar} from '../src/warfare.mjs';
import {sceneCues} from '../web/soundscape.js';
import {motionEvent,selectionCue,strideVariant} from '../web/unit-sounds.js';
import {field} from './imperial-fixture.mjs';

const renderer={width:640,height:360,screen:t=>({x:320+((t.col??10)-10)*52,y:180})};
const close=(actual,expected)=>assert(Math.abs(actual-expected)<1e-6,actual+' != '+expected);
assert.equal(selectionCue({type:'tank'}),'gear-breech');
assert.equal(selectionCue({type:'archer',transport:true}),'company-rigging');
for(const [i,tile] of [{terrain:'grass'},{terrain:'grass',road:true},{terrain:'snow'}].entries()){
  assert.equal(strideVariant('horse',tile,1),i);
  assert.deepEqual([0,1].map(n=>strideVariant('footsteps',tile,n)),[i*2,i*2+1]);
}

// Exercise actual one-based move segments, not a synthetic zero-indexed order.
{
  const {g,p,tile}=field();
  const scout=addUnit(g,p.id,'scout',tile(9,10).id);
  refreshVisibility(g);
  const sim=new RealtimeSimulation(g);
  try{
    const unit=()=>structuredClone(snapshot(g,p.id).units.find(u=>u.id===scout.id));
    const initial=unit();
    assert(sim.start(p,{type:'move',unit:scout.id,tile:tile(12,10).id}));
    let prev=initial;
    const takes=[];
    for(let index=1;index<=3;index++){
      const current=unit(),step=motionEvent(prev,current);
      assert.equal(current.activity.index,index);
      assert(step);
      assert.equal(motionEvent(current,unit()),null);
      if(index===2)assert(motionEvent(initial,current),'missed the first poll');
      const world=snapshot(g,p.id);
      const heard=()=>sceneCues(world,{time:g.realtime.time},renderer,[step],[]);
      const [cue]=heard();
      assert.equal(cue.id,'footsteps');
      assert(cue.endPan>cue.pan);
      takes.push(cue.variant);
      world.map.tiles[step.to]={...world.map.tiles[step.to],visible:false};
      assert.equal(heard()[0].endPan,undefined);
      world.map.tiles[current.tile]={...world.map.tiles[current.tile],hidden:true};
      assert.deepEqual(heard(),[]);
      prev=current;
      sim.advance(current.activity.ends-g.realtime.time+.001);
    }
    assert.equal(motionEvent(prev,unit()),null,'no arrival replay');
    assert.deepEqual(takes,[1,0,1]);
  }finally{sim.dispose();}
}

// Only the order owner cues a linked formation, irrespective of actor order.
{
  const {g,p,tile}=field();
  const pair=['settler','warrior'].map(type=>addUnit(g,p.id,type,tile(9,10).id));
  pair[0].linkedUnit=pair[1].id;pair[1].linkedUnit=pair[0].id;
  refreshVisibility(g);
  const sim=new RealtimeSimulation(g);
  try{
    const before=structuredClone(snapshot(g,p.id).units);
    assert(sim.start(p,{type:'move',unit:pair[1].id,tile:tile(11,10).id}));
    const moves=snapshot(g,p.id).units.map((u,i)=>motionEvent(before[i],u)).filter(Boolean);
    assert.deepEqual(moves.map(m=>m.actor.id),[pair[1].id]);
  }finally{sim.dispose();}
}

// A reduced-motion renderer has no retained effects when damage arrives.
{
  const {g,p,q,tile}=field();
  const gun=addUnit(g,p.id,'artillery',tile(9,10).id);
  const target=addUnit(g,q.id,'infantry',tile(11,10).id);
  beginWar(g,p,q,event);refreshVisibility(g);
  const sim=new RealtimeSimulation(g);
  try{
    assert(sim.start(p,{type:'attack',unit:gun.id,targetUnit:target.id}));
    const initial=snapshot(g,p.id),shot=initial.visuals.events.at(-1);
    assert.equal(sceneCues(initial,{time:0},renderer,[shot],[])[0].id,'arms-howitzer');
    sim.advance(1.2);
    const world=snapshot(g,p.id),damage=world.visuals.events.filter(e=>e.id>shot.id);
    const heard=()=>sceneCues(world,{time:g.realtime.time},renderer,damage,[]);
    assert.equal(heard()[0].id,'hit-shell');
    assert.equal(heard()[0].follows,shot.id);
    world.visuals.events=damage;
    assert.equal(heard()[0].id,'hit-cloth','never infer a hidden weapon');
  }finally{sim.dispose();}
}

// Serial spectator rendering has its own clock. Only the action timeline
// scales, not the time between a sword recording's onset and contact.
{
  const game={map:{tiles:[{col:8},{col:11}]}};
  const actor={id:1,tile:0,type:'swordsman'},target={id:2,tile:1,type:'warrior'};
  const swing={id:11,kind:'attack',actor,target,started:50,contactAt:50.6};
  const hit={id:12,kind:'hurt',actor:target,started:50.6};
  for(const rate of [.25,1,2]){
    const r={...renderer,actionTime:50,turnPresentation:true,simulationClock:{autonomous:true,rate},effects:[swing,hit]};
    const [sound,impact]=sceneCues(game,{},r,[swing,hit],[]);
    close(impact.delay,.6/rate);
    close(impact.delay-sound.delay,.146);
    const blast={id:13,kind:'nuke',actor,target,item:'hydrogenbomb',started:55.6};
    const cues=sceneCues(game,{},{...r,effects:[blast]},[blast],[]);
    assert.deepEqual(cues.map(c=>c.id),['alert-launch','alert-fusion']);
    close(cues[1].delay,5.6/rate);
  }
}
console.log('PASS realtime steps, terrain, formations, artillery, fog and serial spectator timing');
