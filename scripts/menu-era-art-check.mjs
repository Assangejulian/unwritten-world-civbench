import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync, mkdirSync, copyFileSync, readdirSync, symlinkSync, writeFileSync, rmSync} from 'node:fs';
import {createServer} from 'node:net';
import os from 'node:os';
import path from 'node:path';
import runtime from './browser-runtime.cjs';
import {applyAction, createGame, serialize} from '../src/engine.mjs';

const root = path.resolve(import.meta.dirname, '..');
const fixture = mkdtempSync(path.join(os.tmpdir(), 'civbench-title-'));
const output = process.env.CIV_MENU_ART_OUTPUT;
const assets = process.env.CIV_MENU_ART_ASSETS || path.join(root, 'web', 'assets');
const later = ['industrial', 'modern', 'atomic', 'information-v2', 'future-v2'];
const order = ['ancient','classical','medieval','renaissance',...later,'ancient'];
const media = ['mineral','terracotta','tempera','oil','albumen','silver','kodachrome','digicam','digital','mineral'];
const bg = era => '/assets/ui/annals/' + (later.includes(era) ? 'menu-photo-'+era : 'menu-'+era+'-period-v2') + '.webp';
const g = createGame({seed:'ANNALS-LOCAL-RETURN',players:2,size:'small',playMode:'turns',barbarians:false,autosaveEnabled:false});
g.players[0].manual = true;
applyAction(g,g.players[0],{type:'found',unit:g.units.find(u=>u.owner===0&&u.type==='settler').id});
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let host, browser;
const serviceMessages = [];
try {
  for (const file of ['server.mjs','package.json']) copyFileSync(path.join(root,file),path.join(fixture,file));
  for (const dir of ['src','players','sdk','environment']) symlinkSync(path.join(root,dir),path.join(fixture,dir),'junction');
  mkdirSync(path.join(fixture,'web'));
  for (const file of readdirSync(path.join(root,'web'))) if(file!=='assets') {
    const src=path.join(root,'web',file);
    runtime.mountFixturePath(src,path.join(fixture,'web',file));
  }
  symlinkSync(assets,path.join(fixture,'web','assets'),'junction');
  mkdirSync(path.join(fixture, 'saves'));
  writeFileSync(path.join(fixture, 'saves', 'autosave.json'), serialize(g));
  const s = createServer();
  await new Promise(resolve => s.listen(0, '127.0.0.1', resolve));
  const port = s.address().port;
  await new Promise(resolve => s.close(resolve));
  const url = 'http://127.0.0.1:' + port;
  host = spawn(process.execPath,['--preserve-symlinks','server.mjs'],{cwd:fixture,env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
  host.stdout.on('data',c=>serviceMessages.push(String(c))); host.stderr.on('data',c=>serviceMessages.push(String(c)));
  let ready=false;
  for(let i=0;i<120;i++){try{if((await fetch(url+'/health')).ok){ready=true;break;}}catch{}await pause(75);}
  assert(ready,'real local game server started');
  browser = await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page = await browser.newPage({viewport:{width:1152,height:720}});
  const errors = []; page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    const defer = window.setTimeout, animate = Element.prototype.animate;
    window.setTimeout = (fn,ms,...args) => defer(fn, (ms===9000 && new Error().stack?.includes('/ui-b/annals.js:')) ? 1750 : ms, ...args);
    Element.prototype.animate = function(frames, options) {
      return animate.call(this,frames,(this.classList.contains('an-slide') && options.duration===1250) ? {...options,duration:700} : options);
    };
    localStorage.setItem('hex.audio.music','0');
  });
  // A delayed game response must not pick a second, late starting image.
  let delayed = false, pauseRequests=0, fullRequests=0;
  await page.route('**/api/pause',async route=>{pauseRequests++;await route.continue();});
  await page.route('**/api/state*',async route=>{
    if(!new URL(route.request().url()).searchParams.has('since'))fullRequests++;
    if(!delayed){delayed=true;await pause(700);}
    await route.continue();
  });
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const capture = (p, file) => output ? p.screenshot({path:path.join(output,file+'.jpg'),type:'jpeg',quality:89}) : null;
  const waitPlate = (p,era,medium) => p.waitForFunction(({src,medium})=>{
    const menu=document.querySelector('#start-menu'), fig=menu.querySelector('.an-slide.on:not(.in)');
    return menu.dataset.medium===medium && fig?.querySelector('img').getAttribute('src')===src &&
      fig.querySelector('img').naturalWidth>0 && !menu.classList.contains('an-turning');
  },{src:bg(era),medium},{timeout:8000});
  assert.equal(await page.locator('.menu-cover').getAttribute('src'),bg('ancient'));
  assert.equal(await page.locator('.an-reel img[src="'+bg('ancient')+'"]').count(),1,'static cover and first live plate are the same DOM image');
  if(output) mkdirSync(output,{recursive:true});
  const waitFade = async era => {
    await page.waitForFunction(src=>{
      const menu=document.querySelector('#start-menu'), incoming=menu.querySelector('.an-slide.in'), outgoing=menu.querySelector('.an-slide.on:not(.in)');
      if (!incoming || incoming.querySelector('img').getAttribute('src')!==src) return false;
      const opacity=Number(getComputedStyle(incoming).opacity);
      if(opacity<=0 || opacity>=1) return false;
      return incoming.querySelector('img').naturalWidth>0 && outgoing?.querySelector('img').naturalWidth>0 &&
        Number(getComputedStyle(outgoing).opacity)===1 && getComputedStyle(menu.querySelector('.an-reel')).filter==='none' &&
        !menu.querySelector('.an-shutter,.an-sweep');
    },bg(era),{timeout:8000});
  };
  await waitPlate(page,'ancient','mineral');
  // No app load or subsequent state poll may force a jump to a world's era.
  for(let i=1;i<order.length;i++){
    await waitFade(order[i]);
    await waitPlate(page,order[i],media[i]);
  }
  await page.waitForFunction(()=>window.__appBooted);
  assert(delayed, 'a real delayed game state returned during the reel test');
  console.log('PASS real title: Ancient first paint, every era once in chronological order, then back to Ancient; both plates decoded and outgoing opaque during each fade.');

  // Warm up the real Continue → map → return flow, then leave during an in-progress fade.
  await page.locator('#menu-continue').click();
  await page.waitForFunction(()=>window.__civ?.game&&!window.__civ.menuShown,{},{timeout:45000});
  // UI B provides the visible back-to-title action; call its regular button.
  async function returnToMenu() {
    await page.locator('#b-hud [data-b4-mainmenu]').click();
    await page.getByRole('button',{name:'回到菜单',exact:true}).click();
    await page.waitForFunction(()=>window.__civ?.menuShown===true,{},{timeout:12000});
  }
  const pausesBefore=pauseRequests, snapshotsBefore=fullRequests;
  // The player can return while the server is still resolving an AI round.
  await page.locator('#b-hud [data-b4-mainmenu]').click();
  let releaseTurn;
  const turnPending=new Promise(resolve=>{releaseTurn=resolve;});
  await page.route('**/api/end-turn',async route=>{await turnPending;await route.fulfill({json:{ok:true}});});
  const started=page.waitForRequest('**/api/end-turn');
  await page.evaluate(()=>{window.__pendingTurn=window.__hexUi.mutate('end-turn');});
  await started;
  try{
    await page.getByRole('button',{name:'回到菜单',exact:true}).click();
    await page.waitForFunction(()=>window.__civ.menuShown,null,{timeout:2000});
    assert.equal(pauseRequests,pausesBefore,'manual play has no running clock');
    assert.equal(fullRequests,snapshotsBefore,'opening the menu must not fetch a full map');
  }finally{releaseTurn();await page.evaluate(()=>window.__pendingTurn);}
  await page.unroute('**/api/end-turn');
  await page.unroute('**/api/pause');
  console.log('PASS return to title without waiting for a pending AI round or reloading the map.');
  assert.equal(await page.locator('.an-curtain').count(),0);
  // Leave during a real fade and keep map startup pending past its duration.
  const departure=await page.waitForFunction(()=>{
    const menu=document.querySelector('#start-menu');
    const button=menu.querySelector('#menu-continue');
    if(!menu.querySelector('.an-slide.in')||button.disabled)return false;
    const committed=menu.querySelector('.an-slide.on:not(.in) img').getAttribute('src');
    const frame=window.requestAnimationFrame;
    window.requestAnimationFrame=callback=>window.setTimeout(()=>frame(callback),480);
    window.__restoreMenuFrame=()=>{window.requestAnimationFrame=frame;};
    button.click();
    return committed;
  });
  const justBeforeLeave=await departure.jsonValue();
  try {
    await page.waitForFunction(src=>{
      const menu=document.querySelector('#start-menu');
      return !menu.querySelector('#menu-loading').hidden && !menu.querySelector('.an-slide.in') &&
        menu.querySelector('.an-slide.on img')?.getAttribute('src')===src;
    },justBeforeLeave,{polling:100,timeout:650});
    await page.waitForFunction(()=>window.__civ?.menuShown===false);
  } finally {await page.evaluate(()=>window.__restoreMenuFrame());}
  await page.waitForTimeout(760);
  assert.equal(await page.locator('.an-slide.in').count(),0);
  assert.equal(await page.locator('.an-sketch').count(),0);
  await returnToMenu();
  assert.equal(await page.locator('.an-slide.on:not(.in)').count(),1);
  assert.equal(await page.locator('.an-slide.on:not(.in) img').getAttribute('src'),justBeforeLeave);
  await waitFade(order[order.findIndex(era=>bg(era)===justBeforeLeave)+1]);
  console.log('PASS leaving mid-fade cancels pending visuals and keeps the last completed plate; returning resumes the chronological reel.');
  assert.deepEqual(errors,[]);
  await page.close();

  const recovery=await browser.newPage({viewport:{width:768,height:620}});
  let attempts=0;
  await recovery.addInitScript(()=>{
    const defer=window.setTimeout;
    window.setTimeout=(fn,ms,...args)=>defer(fn,ms===9000&&new Error().stack?.includes('/ui-b/annals.js:')?1500:ms,...args);
  });
  await recovery.route('**/menu-classical-period-v2.webp',async route=>{if(++attempts===1)await route.abort();else await route.continue();});
  await recovery.goto(url,{waitUntil:'domcontentloaded'});
  await recovery.waitForFunction(()=>document.querySelector('.an-slide img[src*="menu-classical-period"]')?.complete);
  assert.equal(attempts,1);
  await waitPlate(recovery,'ancient','mineral');
  // Simulate a reconnect while the prior image is still displayed; Chromium must fetch the plate again.
  await recovery.evaluate(()=>window.dispatchEvent(new Event('online')));
  await waitPlate(recovery,'classical','terracotta');
  assert.equal(attempts,2,'transient art errors retry only after reconnect');
  assert.equal(await recovery.locator('.an-slide.on').count(),1);
  await recovery.close();
  console.log('PASS a failed plate recovers on reconnect without replacing the displayed plate with a blank.');

  const still=await browser.newPage({viewport:{width:768,height:768},reducedMotion:'reduce'});
  await still.goto(url,{waitUntil:'domcontentloaded'});
  await waitPlate(still,'ancient','mineral');
  assert.equal(await still.locator('.an-slide.on').count(),1);
  assert.deepEqual(await still.locator('.an-slide.on img').evaluate(img=>[img.naturalWidth,img.naturalHeight]),[1920,1080]);
  assert.equal(await still.locator('.an-slide.in').count(),0);
  await capture(still,'ancient-reduced-square');
  console.log('PASS reduced motion stays on the single Ancient cover.');
} catch (error) {
  throw Error(error.stack+'\n'+serviceMessages.slice(-4).join('').replace(/(?:setup|access|token)=[^&\s]+/gi,'[redacted]'));
} finally {
  await browser?.close();
  if(host) {host.kill();await Promise.race([new Promise(resolve=>host.once('exit',resolve)),pause(1500)]);}
  rmSync(fixture,{recursive:true,force:true});
}
