import assert from 'node:assert/strict';
import {plotCue,WeatherBed} from '../web/field-foley.js';

const plots=[
  [{terrain:'grass'},'tile-grass'],[{terrain:'plains',feature:'forest'},'tile-brush'],
  [{terrain:'mountain'},'tile-stone'],[{terrain:'desert'},'tile-sand'],
  [{terrain:'snow'},'tile-snow'],[{terrain:'coast'},'tile-water']
];
for(const [t,id] of plots){
  assert.equal(plotCue(t),id);
  assert.equal(plotCue({...t,hidden:true}),null);
  assert.equal(plotCue({...t,visible:false}),null);
}
assert.equal(plotCue({terrain:'grass',feature:'jungle'}),'tile-brush');
assert.equal(plotCue({terrain:'tundra'}),'tile-snow');
assert.equal(plotCue({terrain:'grass',road:true}),'tile-stone');
assert.equal(plotCue({terrain:'grass',weather:{inundated:true}}),'tile-water');
assert.equal(plotCue(null),null);

const center={id:0,visible:true},map={tiles:[center]},sky={state:{value:{w:1}}};
const ctx={
  state:'running',currentTime:1,
  createBufferSource:()=>({connect(){},start(){},stop(at){this.stoppedAt=at??0;},disconnect(){}}),
  createGain:()=>({gain:{setTargetAtTime(value){this.target=value;}},connect(bus){this.bus=bus;},disconnect(){}})
};
const channel={},requested=[];
const audio={
  watching:true,unlocked:true,context:ctx,buffers:new Map(),pending:new Map(),worldKey:'a',world:{id:'a',map},
  renderer:{game:{id:'a',map},cam:{x:0,y:0},sky,tileAtWorld:()=>center},
  preferences:{effects:.75},output:()=>channel,
  buffer:async file=>{requested.push(file);return {file};}
};
const bed=new WeatherBed(audio,{
  'weather-rain':{files:['rain.ogg'],volume:.2},
  'weather-snow':{files:['snow.ogg'],volume:.1}
});
const queued=bed.sync();
audio.pending.set('battle',1);
await queued;
assert.equal(requested.length,0);
audio.pending.clear();
await bed.sync();
const first=bed.active;
assert.equal(first.gain.bus,channel);
assert.equal(first.source.loop,true);
assert.equal(first.gain.gain.target,.2);
sky.state.value.w=.25;
bed.sync();
assert.equal(bed.active,first);
assert.equal(first.gain.gain.target,.1);
sky.state.value.w=-1;
await bed.sync();
assert.deepEqual(requested,['rain.ogg','snow.ogg']);
assert.equal(bed.tail,first);
assert(first.source.stoppedAt>ctx.currentTime);
first.source.onended();
assert.equal(bed.active.id,'weather-snow');
assert.equal(bed.tail,null);
center.visible=false;
bed.sync();
assert.equal(bed.active,null);
center.visible=true;
const load=audio.buffer;
let finish;
audio.buffer=()=>new Promise(resolve=>{finish=resolve;});
for(const [object,key,value] of [
  [audio,'hidden',true],[audio,'menuShown',true],[audio,'film',{}],[audio,'preview',{}],
  [audio,'worldKey','b'],[audio,'watching',false],[audio.preferences,'effects',0],
  [audio.preferences,'muted',true],[audio.renderer,'liveSpectatorSuspended',true],
  [audio,'session',{presentationPaused:true}],[audio.world,'map',{tiles:[{id:0,hidden:true}]}],
  [audio.renderer,'mapFx',{weather:0}],[sky.state.value,'w',1],[ctx,'state','suspended']
]){
  const old=object[key],pending=bed.sync();
  await Promise.resolve();
  object[key]=value;
  finish({});
  await pending;
  assert(!bed.active,key);
  object[key]=old;
}
const pending=bed.sync();
await Promise.resolve();
bed.stop();
finish({});
await pending;
assert(!bed.active);
audio.buffer=load;
await bed.sync();
const last=bed.active;
audio.preferences.muted=true;
bed.sync();
assert.equal(last.source.stoppedAt,0);
assert(!bed.active&&!bed.tail);
console.log('PASS terrain selection, weather levels, decode priority, fades, visibility and stale scene guards');

if(process.argv.includes('--browser')){
  const {default:runtime}=await import('./browser-runtime.cjs');
  const {MatchRuntime}=await import('../src/environment/match.mjs');
  const {listen}=await import('../src/environment/http.mjs');
  const match=await MatchRuntime.create({players:2,size:'small',seats:[{seat:0,kind:'human'},{seat:1,kind:'inactive'}]});
  const host=await listen(match,{port:0});
  let browser;
  try{
    browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:['--mute-audio']});
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(host.url+'/',r=>r.fulfill({contentType:'text/html',body:'<button>Unlock</button>'}));
    await page.goto(host.url+'/');
    await page.evaluate(async()=>{
      const {GameAudio}=await import('/audio.js');
      const a=window.testAudio=new GameAudio();
      a.preferences.music=0;
      document.querySelector('button').onclick=()=>a.unlock();
    });
    await page.locator('button').click();
    await page.waitForFunction(()=>testAudio.unlocked&&testAudio.context?.state==='running'&&testAudio.context.currentTime>.05);
    await page.evaluate(async plots=>{
      const a=window.testAudio;
      const t={id:0,visible:true},g={id:'foley',turn:1,players:[{id:0,relations:{}}],cities:[],events:[],units:[],
        map:{tiles:[t]},visuals:{view:0,epoch:1,sequence:0,events:[]}};
      const r={game:g,width:640,height:480,cam:{x:0,y:0},sky:{state:{value:{w:0}}},tileAtWorld:()=>t};
      const sync=()=>a.sync(g,{mode:'turns',world:1},0,false,r,0);
      const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
      sync();
      for(const [tile,id] of plots){
        if(!await a.selectPlot(tile,()=>true)||a.lastCue!==id)throw Error(id);
        await wait(175);
      }
      for(const [amount,id] of [[1,'weather-rain'],[-1,'weather-snow']]){
        r.sky.state.value.w=amount;
        for(let i=0;i<45&&a.weather.active?.id!==id;i++){sync();await wait(100);}
        const loop=a.weather.active;
        if(loop?.id!==id||!loop.source.loop||loop.source.buffer.duration<1)throw Error(id);
        a.setPreferences({effects:.3});
        await wait(150);
        if(a.weather.active!==loop||Math.abs(a.output().gain.value-.3)>.005)throw Error('Slider did not update live bed');
      }
      a.setMenuScene(true);
      await wait(250);
      if(a.weather.active||a.weather.tail||a.weather.request)throw Error('Weather survived menu transition');
    },plots);
    assert.deepEqual(errors,[]);
    console.log('PASS browser terrain and weather decoding, live effects slider, scene teardown');
  }finally{
    await browser?.close();
    host.server.closeAllConnections();
    await new Promise(resolve=>host.server.close(resolve));
    match.simulation.dispose();
  }
}
