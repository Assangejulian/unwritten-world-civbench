// Exercise the actual desktop sound bank and capture-phase click routing without
// loading a world save, running the renderer or bypassing the Web Audio decoder.
import assert from 'node:assert/strict';
import runtime from './browser-runtime.cjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';

const match=await MatchRuntime.create({players:2,size:'small',seats:[{seat:0,kind:'human'},{seat:1,kind:'inactive'}]});
const host=await listen(match,{port:0});
let browser;
try{
 browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:['--mute-audio']});
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(host.url+'/',r=>r.fulfill({contentType:'text/html',body:'<dialog id="modal"></dialog><button>Unlock</button>'}));
 await page.goto(host.url+'/');
 await page.evaluate(async()=>{
  const {GameAudio}=await import('/audio.js'),{bindSoundControls}=await import('/sound-controls.js');
  const a=window.testAudio=new GameAudio();
  a.preferences.music=0;
  bindSoundControls(a);
  document.querySelector('button').onclick=()=>a.unlock();
 });
 await page.locator('button').click();
 await page.waitForFunction(()=>testAudio.unlocked&&testAudio.context?.state==='running');
 const history=await page.evaluate(async()=>{
  const a=window.testAudio,played=[],history=[],wait=ms=>new Promise(r=>setTimeout(r,ms));
  const play=a.play.bind(a);
  a.play=async(name,opts)=>{const ok=await play(name,opts);if(ok)played.push(name);return ok;};
  const world={id:'panel',turn:1,players:[{id:0,relations:{}}],cities:[],events:[],map:{tiles:[{id:0,visible:true}]},
   visuals:{view:0,epoch:1,sequence:0,events:[]}};
  const sync=()=>a.sync(world,{mode:'turns',world:1},0,false,{width:640,height:480,screen:()=>({x:320,y:240})});
  sync();
  // Suppress a generic click even when a successful server reply is slow.
  const press=async(markup,callback,expected)=>{
   await wait(135);
   played.length=0;
   const root=document.createElement('div');root.innerHTML=markup;document.body.append(root);
   const el=root.querySelector('button,select');
   if(el.tagName==='SELECT')el.dispatchEvent(new Event('change',{bubbles:true}));else el.click();
   await wait(110);
   await callback();
   await Promise.all(a.pending.values());
   await wait(70);
   if(JSON.stringify(played)!==JSON.stringify(expected))throw Error(markup+' expected '+expected+' got '+played);
   history.push(...played);
   root.remove();
  };
  for(const [kind,open,done] of [['upgrade','gear-ratchet','gear-wrench'],['trainVeteran','desk-glass','gear-relic'],['mergeCorps','gear-canvas','company-orders']]){
   const button='<button data-unit-panel="'+kind+'">Open</button>';
   await press(button,()=>a.openUnitPanel(kind),[open]);
   const commit=kind==='upgrade'?'<button data-unit-upgrade>Confirm</button>':kind==='trainVeteran'?'<button data-veteran>Confirm</button>':button;
   await press(commit,()=>{
    if(kind!=='mergeCorps'){
     world.visuals.events.push({id:++world.visuals.sequence,kind:'work',actor:{type:'warrior',tile:0,id:7},action:kind});
     sync();
    }
    return a.receipt({type:kind,unit:7},'confirm',true);
   },[done]);
   sync();
  }
  for(const [mode,name] of [['lock','desk-vote-up'],['unlock','desk-vote-down'],['swap','desk-wood']]){
   const ok=await a.receipt({type:'setCityWorkTile',mode},'confirm',true);
   if(!ok||played.at(-1)!==name)throw Error('work tile '+mode);
   history.push(name);
  }
  const focus=focus=>a.receipt({type:'setCityWorkFocus',focus},'confirm',true);
  await press('<div class="citizen-priorities"><button data-yield="food">Food</button></div>',()=>focus({food:1}),['desk-switch']);
  await press('<select data-cw-work-focus></select>',()=>focus('auto'),['desk-inlay']);
  await press('<button>Generic</button>',()=>{},['desk-inlay']);
  await a.openUnitPanel('mergeCorps');await a.openUnitPanel('upgrade');
  if([...a.uiVoices].filter(v=>v.panel).length!==1)throw Error('multiple panel tails');
  a.setPreferences({effects:0});
  if(a.uiVoices.size||a.voices.size||await a.openUnitPanel('trainVeteran'))throw Error('muted');
  return history;
 });
 assert.deepEqual(errors,[]);
 console.log('PASS real OGG playback, delayed receipts, no duplicate clicks, rapid switching and mute',history.join(' '));
}finally{
 await browser?.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();
}
