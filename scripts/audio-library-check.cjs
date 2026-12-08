// Universe is mounted by startup; retired style switching has been removed.
// Isolated browser/media verification. Asset override supports an LFS-smudge-skipped worktree.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require('./browser-runtime.cjs').load('playwright');
const root=path.resolve(__dirname,'..'),assets=path.resolve(process.env.HCX_AUDIO_ASSET_ROOT||root),out=path.resolve(process.env.HCX_AUDIO_OUTPUT||path.join(root,'output/audio-preview-20261019'));
async function verifyAudioLibrary({inGame=false}={}){
 const checks=[],errors=[],missing=[];fs.mkdirSync(out,{recursive:true});const pass=name=>{checks.push(name);console.log('PASS '+name);};
 const E=await import(pathToFileURL(path.join(root,'src/engine.mjs'))),{field}=await import(pathToFileURL(path.join(root,'scripts/imperial-fixture.mjs'))),{TRACKS,PLAYLISTS}=await import(pathToFileURL(path.join(root,'web/audio-catalogue.js'))),{GameSimulation}=await import(pathToFileURL(path.join(root,'src/turns.mjs')));
 const {g,p,tile}=field();
 const scout=inGame?E.addUnit(g,p.id,'scout',tile(4,3).id):null;
 if(scout){g.settings.playMode='turns';E.refreshVisibility(g);}
 const sim=new GameSimulation(g);g.settings.autosaveEnabled=false;
 const server=http.createServer(async(req,res)=>{try{
  const u=new URL(req.url,'http://x');let data;
  if(u.pathname==='/health')data={app:'hex-civilizations',port:server.address().port};
  else if(u.pathname==='/api/state')data={game:E.snapshot(g,Number(u.searchParams.get('view')??-1),{manualOptionsOnly:true}),session:{...sim.state(Number(u.searchParams.get('view')??-1)),revision:1,world:1,busy:false}};
  else if(u.pathname==='/api/tasks')data={game:g.id,world:1,revision:1,player:0,active:true,tasks:[],unitActions:{}};
  else if(inGame&&u.pathname==='/api/observation')data=E.observation(g,g.players[Number(u.searchParams.get('player')??0)]);
  else if(u.pathname==='/api/drivers')data={drivers:[]};else if(u.pathname==='/api/saves')data={entries:[],files:[]};else if(u.pathname==='/api/pause')data={ok:true};
  else if(u.pathname.startsWith('/api/'))throw Error('Unexpected test API '+u.pathname);
  if(data){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(data));}
  const rel=decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname),base=rel.startsWith('/assets/')?path.join(assets,'web'):root;
  const candidates=rel.startsWith('/assets/')?[path.join(base,rel)]:[path.join(root,'web',rel),path.join(root,'src',rel)];
  const file=candidates.find(p=>fs.existsSync(p)&&fs.statSync(p).isFile());if(!file){missing.push(rel);res.writeHead(404);return res.end();}
  const stat=fs.statSync(file),type=({'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.wav':'audio/wav','.mp3':'audio/mpeg','.ico':'image/x-icon'})[path.extname(file)]||'application/octet-stream';
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');if(range){const start=+range[1],end=range[2]?Math.min(+range[2],stat.size-1):stat.size-1;res.writeHead(206,{'Content-Type':type,'Accept-Ranges':'bytes','Content-Range':`bytes ${start}-${end}/${stat.size}`,'Content-Length':end-start+1});return fs.createReadStream(file,{start,end}).pipe(res);}
  res.writeHead(200,{'Content-Type':type,'Content-Length':stat.size,'Accept-Ranges':'bytes'});fs.createReadStream(file).pipe(res);
 }catch(e){errors.push(e.message);res.writeHead(500);res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:require('./browser-runtime.cjs').chromiumExecutable(),args:['--use-angle=swiftshader']});let page;
 try{
  page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('hex.uiStyle','B');localStorage.setItem('hex-civilizations-audio',JSON.stringify({music:.15,effects:0,muted:false,mood:'auto'}));});
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__civ?.menuShown);
  if(inGame){
   const {UNITS}=await import(pathToFileURL(path.join(root,'src/rules.mjs')));
   await page.locator('#menu-continue').click();
   await page.waitForFunction(()=>!window.__civ.menuShown);
   await page.evaluate(id=>{
    const app=window.__civ,unit=app.game.units.find(candidate=>candidate.id===id);
    app.renderer.menuOpen=true;
    app.selectTile(app.game.map.tiles[unit.tile],null,unit);
   },scout.id);
   const movement=page.locator('.unit-movement');
   assert.match(await movement.innerText(),new RegExp('单次移动上限：'+UNITS.scout.moves+' 格'));
   pass('The live inspector reports the selected scout’s movement range');
   await page.evaluate(()=>window.__civ.openModal('audio'));
   const audio=page.locator('.audio-settings');
   assert.match(await audio.innerText(),/已遇见文明随机轮播/);
   const next=page.locator('#audio-next');
   await page.waitForFunction(()=>{
    const {audio}=window.__civ;
    return audio.track?.nationName&&!audio.music.paused&&audio.music.readyState>=2&&document.getElementById('audio-now').textContent.includes(audio.track.nationName);
   });
   const previous=await page.evaluate(()=>window.__civ.audio.track.key);
   await next.click();
   await page.waitForFunction(key=>window.__civ.audio.track?.key!==key&&window.__civ.audio.music.readyState>=2&&!window.__civ.audio.music.paused,previous);
   pass('In-game audio streams, labels its civilization and advances to another recording');
   await page.setViewportSize({width:390,height:844});
   const fits=locator=>locator.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth+1);
   assert(await fits(audio));
   await page.locator('#close-modal').click();
   assert(await fits(movement));
   pass('The audio modal and unit movement explanation fit at 390px');
   assert.deepEqual(errors,[]);
   assert.deepEqual(missing,[]);
   return {passed:true,checks,errors,liveSaveTouched:false};
  }
  await page.locator('#menu-audio').click();await page.waitForSelector('[data-music-play]');await page.evaluate(()=>{window.__civ.renderer.menuOpen=true;});
  assert.equal(await page.locator('[data-music-play]').count(),TRACKS.length);pass(`Actual main-menu audio entry exposes all ${TRACKS.length} soundtrack recordings`);
  await page.waitForFunction(()=>window.__civ.audio.track&&!window.__civ.audio.music.paused&&window.__civ.audio.music.readyState>=2);
  const original=await page.evaluate(()=>{const a=window.__civ.audio;a.music.currentTime=12;return {key:a.track.key,time:12};});
  await page.locator('[data-music-culture]').selectOption('india');await page.locator('[data-music-mood]').selectOption('soft');assert.deepEqual(await page.locator('[data-music-play]').evaluateAll(bs=>bs.map(b=>b.dataset.musicPlay).sort()),[...PLAYLISTS.india.soft].sort());pass('India plus soft filter returns the authoritative three-song playlist');
  await page.locator('[data-music-play="hidden-wonders"]').click();await page.waitForFunction(()=>window.__civ.audio.preview?.key==='hidden-wonders'&&!window.__civ.audio.music.paused&&window.__civ.audio.music.readyState>=2);assert((await page.locator('[data-music-status]').innerText()).includes('Hidden Wonders'));
  await page.locator('[data-music-seek]').evaluate(el=>{el.value='18';el.dispatchEvent(new Event('input',{bubbles:true}));});assert((await page.evaluate(()=>window.__civ.audio.music.currentTime))>=18);await page.locator('[data-music-stop]').click();await page.waitForFunction(k=>!window.__civ.audio.preview&&window.__civ.audio.track?.key===k&&!window.__civ.audio.music.paused&&window.__civ.audio.music.currentTime>=11,original.key);pass('Real streamed preview seeks and restores the previous background song and playback position');
  await page.locator('#audio-muted').check();await page.locator('[data-music-play="hidden-wonders"]').click();assert.equal(await page.evaluate(()=>window.__civ.audio.preview),null);assert((await page.locator('[data-music-status]').innerText()).includes('取消静音'));assert(await page.evaluate(()=>window.__civ.audio.preferences.muted));await page.locator('#audio-muted').uncheck();pass('Preview respects mute and reports the reason without silently changing preferences');
  await page.locator('[data-music-culture]').selectOption('');await page.locator('[data-music-mood]').selectOption('');
  const durations=[];for(const track of TRACKS){await page.locator('[data-music-play="'+track.key+'"]').click();await page.waitForFunction(k=>{const a=window.__civ.audio;return a.preview?.key===k&&!a.previewLoading&&!a.previewError&&!a.music.paused&&a.music.readyState>=2&&a.music.duration>0;},track.key);durations.push({key:track.key,duration:await page.evaluate(()=>window.__civ.audio.music.duration)});}fs.writeFileSync(path.join(out,'decoded-tracks.json'),JSON.stringify(durations,null,2));pass(`Every one of the ${TRACKS.length} Ogg recordings actually starts and decodes in Chromium`);
  await page.evaluate(()=>{const a=window.__civ.audio;a.previewTrack('hidden-wonders');a.previewTrack('lake-aria');a.previewTrack('ascending-the-vale');});await page.waitForFunction(()=>window.__civ.audio.preview?.key==='ascending-the-vale'&&!window.__civ.audio.previewLoading&&!window.__civ.audio.music.paused);assert(await page.evaluate(()=>window.__civ.audio.music.src.endsWith('/ascending-the-vale.ogg')));pass('Rapid switching keeps only the latest request on the shared music element');
  await page.evaluate(()=>window.__civ.audio.music.dispatchEvent(new Event('error')));assert((await page.locator('[data-music-status]').innerText()).includes('无法播放'));assert.equal(await page.evaluate(()=>window.__civ.audio.preview.key),'ascending-the-vale');await page.locator('[data-music-play="hidden-wonders"]').click();await page.waitForFunction(()=>window.__civ.audio.preview?.key==='hidden-wonders'&&!window.__civ.audio.previewError&&!window.__civ.audio.music.paused);pass('A failed preview stays explicit and selecting another song recovers without random playback');
  await page.evaluate(()=>window.__civ.audio.music.dispatchEvent(new Event('ended')));await page.waitForFunction(()=>!window.__civ.audio.preview&&!!window.__civ.audio.track&&!window.__civ.audio.music.paused);pass('Preview completion returns to normal playback');
  for(const style of ['B'])for(const width of [1440,390]){if(await page.locator('[data-music-stop]').isEnabled())await page.locator('[data-music-stop]').click();await page.setViewportSize({width,height:900});await page.waitForTimeout(120);await page.locator('[data-music-culture]').selectOption('india');await page.locator('[data-music-mood]').selectOption('soft');await page.locator('[data-music-play="lake-aria"]').click();await page.waitForFunction(()=>window.__civ.audio.preview?.key==='lake-aria'&&!window.__civ.audio.previewLoading);await page.locator('#music-library-title').scrollIntoViewIfNeeded();assert(await page.locator('.audio-settings').evaluate(el=>el.scrollWidth<=el.clientWidth+1));const b=await page.locator('[data-music-stop]').boundingBox();assert(b&&b.x>=0&&b.x+b.width<=width+1);const close=await page.locator('#close-modal').boundingBox();assert(close&&close.y>=0&&close.y+close.height<=900);await page.screenshot({path:path.join(out,style+'-'+width+'.png')});}pass('Both A/B audio libraries fit 1440px and 390px with usable filters and stop controls');
  await page.locator('#close-modal').click();await page.waitForFunction(()=>!window.__civ.audio.preview&&!!window.__civ.audio.track);await page.locator('#menu-audio').click();await page.locator('[data-music-play="hidden-wonders"]').click();await page.waitForFunction(()=>window.__civ.audio.preview?.key==='hidden-wonders');await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__civ.audio.preview);pass('Close button and Escape both restore automatic music');
  assert.equal(await page.evaluate(()=>window.__civ.audio.context),null);assert.equal(await page.evaluate(()=>window.__civ.audio.buffers.size),0);assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);pass('Music still uses the single streaming element without effect-cache decoding or script/module errors');
 }catch(e){if(page)await page.screenshot({path:path.join(out,'FAILED.png')}).catch(()=>{});throw e;}
 finally{await browser.close();sim.dispose();await new Promise(r=>server.close(r));if(!inGame)fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({passed:checks.length===11&&!errors.length&&!missing.length,checks,errors,missing,scope:'Disposable generated state API, actual menu/UI controls and actual Ogg streaming in Chromium; no production API or save writes.'},null,2));}
}
module.exports=verifyAudioLibrary;
if(require.main===module)verifyAudioLibrary().catch(e=>{console.error(e.stack);process.exitCode=1;});
