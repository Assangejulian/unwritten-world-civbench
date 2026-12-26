'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),net=require('node:net');
const {spawn}=require('node:child_process');
const {load,chromiumExecutable,mountFixturePath}=require('./browser-runtime.cjs');
const root=path.resolve(__dirname,'..'),assets=process.env.CIV_MENU_AUDIO_ASSETS||path.join(root,'web','assets');
async function freePort(){const s=net.createServer();await new Promise((ok,bad)=>{s.on('error',bad);s.listen(0,'127.0.0.1',ok);});const {port}=s.address();await new Promise(r=>s.close(r));return port;}
async function run(){
  const w=fs.mkdtempSync(path.join(os.tmpdir(),'civbench-menu-audio-'));
  let child,browser;
  try {
    assert(fs.statSync(path.join(assets,'audio/music/lake-aria.ogg')).size>10000,'Hydrate real Ogg files before this test.');
    for(const f of ['server.mjs','package.json'])fs.copyFileSync(path.join(root,f),path.join(w,f));
    for(const d of ['src','players','sdk','environment'])fs.symlinkSync(path.join(root,d),path.join(w,d),'junction');
    fs.mkdirSync(path.join(w,'web'));
    for(const file of fs.readdirSync(path.join(root,'web')))if(file!=='assets'){const from=path.join(root,'web',file);mountFixturePath(from,path.join(w,'web',file));}
    fs.symlinkSync(assets,path.join(w,'web','assets'),'junction');
    fs.mkdirSync(path.join(w,'saves'));
    const E=await import('../src/engine.mjs');
    const g=E.createGame({seed:'MENU-AUDIO-HANDOFF',players:2,size:'small',leaders:['qin','sejong'],playMode:'turns',barbarians:false,autosaveEnabled:false});
    for(const p of g.players){const u=g.units.find(u=>u.owner===p.id&&u.type==='settler');E.applyAction(g,p,{type:'found',unit:u.id});}
    fs.writeFileSync(path.join(w,'saves/autosave.json'),E.serialize(g));
    const port=await freePort(),url='http://127.0.0.1:'+port;
    child=spawn(process.execPath,['--preserve-symlinks','server.mjs'],{cwd:w,env:{...process.env,PORT:String(port)},stdio:'ignore'});
    let ready=false;for(let i=0;i<150;i++){try{if((await fetch(url+'/health')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,50));}assert(ready);
    const angle=process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']:['--use-angle=swiftshader','--enable-unsafe-swiftshader'];
    browser=await load('playwright').chromium.launch({executablePath:chromiumExecutable(),headless:true,args:['--no-sandbox','--disable-dev-shm-usage',...angle,'--autoplay-policy=user-gesture-required']});
    const page=await browser.newPage({reducedMotion:'no-preference',viewport:{width:900,height:650}});
    page.setDefaultTimeout(30000);
    page.on('pageerror',error=>console.error(error.message));
    await page.addInitScript(()=>{
      localStorage.setItem('hex-civilizations-audio',JSON.stringify({music:.20,effects:0,muted:false,mood:'soft'}));
      window.mediaEvents=[];window.mediaElements=[];
      const Native=window.Audio;
      window.Audio=new Proxy(Native,{construct(target,args){
        const m=new target(...args),id=window.mediaElements.push(m)-1;
        for(const type of ['play','playing','pause','waiting','loadstart','emptied'])m.addEventListener(type,()=>window.mediaEvents.push({t:performance.now(),id,type,key:m.currentSrc.split('/').at(-1),position:m.currentTime,volume:m.volume}));
        return m;
      }});
    });
    // Intentionally disable HTTP cache and slow a cold reload of the title on return.
    let returning=false,titleRequests=0;
    await page.route('**/audio/music/lake-aria.ogg',async route=>{titleRequests++;if(returning)await new Promise(r=>setTimeout(r,650));await route.continue();});
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__civ?.menuShown&&window.__civ?.game);
    assert(await page.evaluate(()=>window.mediaElements.every(a=>a.paused)&&!window.__civ.audio.unlocked));
    await page.locator('#menu-audio').click();
    await page.waitForFunction(()=>window.__civ.audio.track?.titleMenu&&window.__civ.audio.music.currentTime>.15);
    await page.locator('#close-modal').click();
    await page.locator('#menu-continue').click({timeout:60000});
    // Terrain and shader preparation finish before the music handoff starts.
    await page.waitForFunction(()=>!window.__civ.menuShown,null,{timeout:90000});
    await page.waitForFunction(()=>!window.__civ.menuShown&&!window.__civ.audio.track?.titleMenu&&window.__civ.audio.music.currentTime>.25&&window.__civ.audio.music.volume>.15);
    const before=titleRequests;returning=true;
    await page.evaluate(()=>{
      window.mediaEvents.length=0;
      const audio=window.__civ.audio,feedback=audio.feedback.bind(audio);
      window.returnCues=[];
      audio.feedback=(cue,...args)=>{window.returnCues.push(cue);return feedback(cue,...args);};
    });
    await page.locator('[data-b4-mainmenu]').click();
    await page.locator('[data-b4-menu="leave"]').click();
    await page.waitForFunction(()=>window.__civ.menuShown&&window.__civ.audio.track?.titleMenu&&window.__civ.audio.music.readyState>=3&&!window.__civ.audio.music.paused);
    await page.waitForTimeout(350);
    assert(await page.evaluate(()=>!window.returnCues.includes('intro')&&!document.querySelector('#start-menu.an-intro')),'return must not replay the opening impact');
    const observed=await page.evaluate(()=>({events:window.mediaEvents.slice(),playing:window.mediaElements.filter(a=>!a.paused).length,position:window.__civ.audio.music.currentTime,volume:window.__civ.audio.music.volume,loop:window.__civ.audio.music.loop}));
    console.log(JSON.stringify({coldTitleRequestsOnReturn:titleRequests-before,...observed}));
    if(process.env.CIV_MENU_AUDIO_DIAGNOSTIC==='1')return;
    const title=observed.events.find(e=>e.type==='playing'&&e.key==='lake-aria.ogg'),gamePause=observed.events.find(e=>e.type==='pause'&&e.id!==title?.id);
    assert(title&&gamePause,'observed both title becoming playable and old gameplay pausing');
    assert(gamePause.t>=title.t-5,'game track must remain active until real Lake Aria playback');
    assert(title.position>.15,'return keeps the original title playhead');
    assert(observed.loop&&observed.playing===1&&observed.volume===.2,'stable title scene has one audible loop at chosen volume');
    assert(await page.evaluate(()=>mediaElements.length<=2&&window.__civ.audio.context===null));
    // Render a worst-case constant waveform offline. A hard stop would
    // jump straight to zero at the scene boundary.
    const tail=await page.evaluate(async()=>{
      const ctx=new OfflineAudioContext(1,4800,48000);
      const tone=ctx.createConstantSource(),level=ctx.createGain();
      tone.connect(level).connect(ctx.destination);tone.start();
      const scene=Object.assign(Object.create(window.__civ.audio),{
        context:{state:'running',currentTime:0},menuShown:true,announcer:null,
        voices:new Map([[tone,level.gain]]),cueTimers:new Set()
      });
      scene.stopVoices({ui:false,film:false});
      const pcm=(await ctx.startRendering()).getChannelData(0);
      return [pcm[0],pcm[384],pcm[1920],pcm[2496]];
    });
    assert(tail[0]>.99&&tail[1]>.25&&tail[1]<.5&&tail[2]<.01&&tail[3]===0,'smooth release before silence: '+tail);
    await page.locator('#menu-audio').click();await page.locator('#audio-muted').check();
    assert(await page.evaluate(()=>mediaElements.every(a=>a.paused)));
    await page.locator('#audio-muted').uncheck();
    await page.waitForFunction(()=>window.__civ.audio.music.loop&&!window.__civ.audio.music.paused);
    console.log('PASS real Continue → game music → menu return, ready-first title audio, looping, mute and bounded media');
  } finally {
    await browser?.close();if(child){child.kill();await Promise.race([new Promise(r=>child.once('exit',r)),new Promise(r=>setTimeout(r,1200))]);}
    fs.rmSync(w,{recursive:true,force:true});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
