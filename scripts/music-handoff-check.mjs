// Exercise the real music controller with a deterministic clock and no audio device.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const hooks=registerHooks({resolve(spec,ctx,next){
  return next(spec==='/nations.mjs'?new URL('../src/nations.mjs',import.meta.url).href:spec,ctx);
}});
const {GameAudio}=await import('../web/audio.js');
hooks.deregister();

let now=0,id=0;
const timers=new Map();
const schedule=repeat=>(fn,delay)=>{
  timers.set(++id,{fn,delay,due:now+delay,repeat});
  return id;
};
// Delayed intervals coalesce into one callback after a busy frame.
async function tick(ms=25){
  now+=ms;
  for(const [key,task] of [...timers]){
    if(!timers.has(key)||task.due>now)continue;
    if(task.repeat)task.due=now+task.delay;else timers.delete(key);
    task.fn();
    await Promise.resolve();
  }
}
async function settle(){
  for(let i=0;i<40&&timers.size;i++)await tick();
  assert.equal(timers.size,0,'A fade must complete and release its timer');
}
class Media extends EventTarget {
  paused=true;
  ended=false;
  readyState=4;
  starts=0;
  play(){this.starts++;this.paused=this.ended=false;return Promise.resolve();}
  pause(){this.paused=true;}
  getAttribute(name){return this[name];}
}
Object.assign(globalThis,{
  Audio:Media,window:{},document:new EventTarget(),performance:{now:()=>now},
  setTimeout:schedule(false),setInterval:schedule(true),
  clearTimeout:key=>timers.delete(key),clearInterval:key=>timers.delete(key)
});
const world={id:'handoff',turn:1,players:[{id:0,leaderKey:'sejong',relations:{}}],cities:[],events:[]};
const delays=[],audio=new GameAudio((...record)=>delays.push(record)),game=audio.gameMusic;
const sync=menu=>audio.sync(world,{world:'match',running:!menu},0,menu,null,0);
audio.setPreferences({music:.25,effects:0});
sync(false);
await audio.unlock();
await settle();
assert.equal(game.volume,.25);
assert.equal(audio.context,null);

const start=now;
game.dispatchEvent(new Event('waiting'));
await tick(160);
game.dispatchEvent(new Event('waiting'));
await tick(160);
game.dispatchEvent(new Event('playing'));
game.dispatchEvent(new Event('waiting'));
game.dispatchEvent(new Event('pause'));
await tick(400);
game.dispatchEvent(new Event('playing'));
assert.deepEqual(delays,[['game-music',start,320]]);
console.log('PASS buffering timing excludes intentional pauses');

audio.nextTrack();
await tick(180);
for(let i=0;i<8;i++)await tick();
const quiet=game.volume;
assert.ok(quiet>0&&quiet<.1);
await audio.unlock();
assert.equal(game.volume,quiet,'Input may not restore full volume during fade-out');
await tick();
assert.ok(game.volume<quiet);
await settle();
console.log('PASS input during manual track change');

const starts=game.starts;
game.paused=game.ended=true;
game.dispatchEvent(new Event('ended'));
await tick(0);
assert.equal(game.starts,starts+1,'An ended track needs no outgoing fade');
await tick();
assert.ok(game.volume>0);
await settle();
console.log('PASS immediate next stream after natural end');

// The development build also ducks music under spoken archives.
if(audio.clearCaption){
  audio.announcer={panel:{remove(){}}};
  game.volume=audio.musicLevel;
}
const outgoing=game.volume;
sync(true);
await tick(0);
const title=audio.titleMusic;
assert.equal(game.volume,outgoing,'Clearing an archive must not boost the outgoing track');
await tick();
const previous=title.volume;
await tick(325);
assert.ok(title.volume>previous&&title.volume-previous<=.033,'Bound the first step after a long frame');
assert.ok(!game.paused&&game.volume>0);
await settle();
assert.ok(game.paused&&!title.paused);
assert.equal(title.volume,.25);
console.log('PASS long frame during game-to-menu transition');

sync(false);
await tick(180);
await tick();
audio.setPreferences({music:.33});
await settle();
assert.equal(game.volume,.33);
assert.ok(title.paused&&!game.paused);
sync(true);
await tick(0);
await tick();
audio.setPreferences({muted:true});
await tick(500);
assert.ok(game.paused&&title.paused);
assert.equal(timers.size,0);
audio.setPreferences({muted:false});
await tick(0);
assert.ok(game.paused&&!title.paused);
assert.equal(title.volume,.33);
assert.equal(audio.context,null);
console.log('PASS live volume, mute, and music-only playback');
