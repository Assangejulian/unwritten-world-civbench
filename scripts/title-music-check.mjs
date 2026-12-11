import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createReadStream,existsSync,readFileSync,statSync} from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import browserRuntime from './browser-runtime.cjs';

const root=path.resolve(import.meta.dirname,'..'),assets=path.resolve(process.env.CIV_MENU_AUDIO_ASSETS||path.join(root,'web/assets')),music=path.join(assets,'audio/music');
for(const [title,expected] of Object.entries({'lake-aria':'822e25fa6f56d13d03ab4e22dc6e2e766d7c9fea3d10ee86af7b55b3280c983a','hidden-wonders':'7759c088ce9108ce2df1e5f8b3bbec3166079f1013f39fd402f8e2d1aa7e1bb8',morning:'908d31faf2a5d9ff7b0ba13d1e8c1a99653582a965fd91dad919fea0e69c646d',vadodora:'3cce42216a4603f05d538235abbf58faec81b2a933daf22a9d31bdd92ab79333'})){
  assert.equal(createHash('sha256').update(readFileSync(path.join(music,title+'.ogg'))).digest('hex'),expected,'Hydrate Git LFS audio: '+title);
}
const {chromium}=process.env.CIV_TITLE_PLAYWRIGHT?await import(pathToFileURL(process.env.CIV_TITLE_PLAYWRIGHT).href):browserRuntime.load('playwright');
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost'),route=decodeURIComponent(url.pathname);
  if(route==='/health'||route.startsWith('/api/')){
    const payload=route==='/api/state'?{idle:true}:route==='/api/saves'?{entries:[],files:[]}:{};
    res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(payload));
  }
  const rel=route==='/'?'/index.html':route;
  const file=(rel.startsWith('/assets/')?[path.resolve(assets,rel.slice(8))].filter(f=>f.startsWith(assets+path.sep)):['web','src'].map(dir=>path.resolve(root,dir,'.'+rel)).filter(f=>f.startsWith(root+path.sep))).find(file=>existsSync(file)&&statSync(file).isFile());
  if(!file){res.writeHead(404);return res.end();}
  const size=statSync(file).size,headers={'Content-Type':({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.ogg':'audio/ogg','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream','Accept-Ranges':'bytes'};
  const range=/(?:^bytes=)(\d+)-(\d*)$/.exec(req.headers.range||'');
  if(range){
    const start=Number(range[1]),end=range[2]?Math.min(size-1,Number(range[2])):size-1;
    if(start>=size||end<start){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end();}
    res.writeHead(206,{...headers,'Content-Length':end-start+1,'Content-Range':`bytes ${start}-${end}/${size}`});return createReadStream(file,{start,end}).pipe(res);
  }
  res.writeHead(200,{...headers,'Content-Length':size});createReadStream(file).pipe(res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({executablePath:browserRuntime.chromiumExecutable(),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--autoplay-policy=user-gesture-required']});
try{
  const page=await browser.newPage({reducedMotion:'reduce'}),bad=[];
  page.on('pageerror',error=>bad.push(error.message));
  await page.addInitScript(()=>{
    localStorage.setItem('hex-civilizations-audio',JSON.stringify({music:.15,effects:0,muted:false,mood:'auto'}));
    const nativeAudio=window.Audio;window.createdAudio=[];
    window.Audio=new Proxy(nativeAudio,{construct(target,args){const audio=new target(...args);window.createdAudio.push(audio);return audio;}});
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await page.waitForFunction(()=>window.__appBooted&&window.__civ.menuShown&&!window.__civ.game);
  assert(await page.evaluate(()=>window.__civ.audio.music.paused&&!window.__civ.audio.unlocked&&!window.__civ.audio.track));
  await page.locator('#menu-audio').click();
  await page.waitForFunction(()=>{const a=window.__civ.audio;return a.track?.key==='lake-aria'&&a.music.loop&&!a.music.paused&&a.music.readyState>=2;});
  assert.match(await page.locator('#audio-now').innerText(),/Lake Aria/);assert(await page.locator('#audio-next').isDisabled());
  await page.evaluate(()=>{
    const a=window.__civ.audio;window.titleElement=a.music;window.titleSrc=a.music.src;window.titleLoads=0;a.music.addEventListener('loadstart',()=>window.titleLoads++);a.music.currentTime=8;
    const p={id:0,leaderKey:'ashoka',short:'孔雀',alive:true,met:[],relations:{}};
    window.musicFixture={id:'title-fixture',players:[p],cities:[],events:[],map:{tiles:[]},visuals:{view:0,epoch:1,sequence:0}};
    for(let n=0;n<9;n++){document.getElementById('start-menu').dataset.medium=['oil','albumen','silver','kodachrome','digicam','digital'][n%6];a.sync({...musicFixture,id:'era-'+n},{world:'test-'+n,running:false},0,true,null,0);}
    a.setPreferences({mood:'heroic',music:.33});a.nextTrack();
  });
  await page.evaluate(()=>{const a=window.__civ.audio;a.setMenuScene(false);a.setMenuScene(true);});
  await page.waitForTimeout(550);
  assert(await page.evaluate(()=>{const a=window.__civ.audio;return a.music===titleElement&&a.music.src===titleSrc&&a.music.loop&&a.music.currentTime>=8&&a.music.volume===.33&&titleLoads===0;}));
  await page.evaluate(()=>{const a=window.__civ.audio;a.music.currentTime=a.music.duration-.12;});
  await page.waitForFunction(()=>{const a=window.__civ.audio;return a.music.currentTime<1&&!a.music.paused&&a.music.loop;});
  assert.equal(await page.evaluate(()=>titleLoads),0);
  await page.locator('#audio-muted').check();
  assert(await page.evaluate(()=>window.__civ.audio.music.paused));
  const mutedAt=await page.evaluate(()=>window.__civ.audio.music.currentTime);
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(()=>window.__civ.audio.music.currentTime),mutedAt);
  await page.locator('#audio-muted').uncheck();
  await page.waitForFunction(()=>!window.__civ.audio.music.paused&&window.__civ.audio.music.currentTime>=0);
  await page.evaluate(()=>{const a=window.__civ.audio;a.music.currentTime=12;});
  await page.locator('[data-music-play="hidden-wonders"]').click();
  await page.waitForFunction(()=>{const a=window.__civ.audio;return a.preview?.key==='hidden-wonders'&&!a.music.loop&&!a.music.paused&&a.music.readyState>=2;});
  await page.locator('[data-music-stop]').click();
  await page.waitForFunction(()=>{const a=window.__civ.audio;return !a.preview&&a.track?.titleMenu&&a.music.loop&&a.music.currentTime>=11;});
  assert(await page.evaluate(()=>window.__civ.audio.music===titleElement&&titleLoads===0),'preview did not overwrite the retained title decoder or reload Lake Aria');
  // A modal dismissed with the actual close button uses the same resume path.
  await page.locator('[data-music-play="hidden-wonders"]').click();
  await page.waitForFunction(()=>window.__civ.audio.preview?.key==='hidden-wonders'&&window.__civ.audio.music!==titleElement);
  await page.locator('#close-modal').click();
  await page.waitForFunction(()=>!window.__civ.audio.preview&&window.__civ.audio.music===titleElement&&titleElement.currentTime>=11&&!titleElement.paused);
  assert.equal(await page.evaluate(()=>titleLoads),0);

  await page.evaluate(()=>{
    // The full app is deliberately hosted idle; stop its idle snapshots while directly testing the runtime in-match controller.
    const fetchOnline=window.fetch.bind(window);window.fetch=(url,...args)=>String(url).includes('/api/state')?new Promise(()=>{}):fetchOnline(url,...args);
    const a=window.__civ.audio;a.setPreferences({mood:'soft'});a.sync(musicFixture,{world:'play',running:true},0,false,null,0);});
  await page.waitForFunction(()=>{const a=window.__civ.audio;return a.track?.nationName==='孔雀'&&!a.music.loop&&a.music.readyState>=2&&!a.music.paused;});
  const oldTrack=await page.evaluate(()=>window.__civ.audio.track.key);
  await page.evaluate(()=>window.__civ.audio.nextTrack());
  await page.waitForFunction(key=>{const a=window.__civ.audio;return a.track?.key!==key&&!a.music.loop&&!a.music.paused&&a.music.readyState>=2;},oldTrack);
  await page.waitForFunction(()=>titleElement.paused&&!window.__civ.audio.music.paused);
  assert(await page.evaluate(()=>createdAudio.length===2&&window.__civ.audio.music!==titleElement&&titleElement.paused&&titleElement.src===titleSrc&&window.__civ.audio.context===null));
  assert.deepEqual(bad,[]);
  console.log('PASS actual cold title UI, real Ogg loop without reload, simulated era/scope updates, volume/mute and preview resume, in-match region shuffle, a retained paused title and one playing Audio element');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
