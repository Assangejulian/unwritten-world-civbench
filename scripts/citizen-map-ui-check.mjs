// Check the real citizen lens using a disposable human match and local assets.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import rt from './browser-runtime.cjs';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';

const out=path.resolve('output/playwright/citizen-qa'),errors=[];
await mkdir(out,{recursive:true});
const {g,p,home,tile}=field();
home.population=3;p.civics=['code'];g.settings.autosaveEnabled=false;
for(const player of g.players)assignController(player,player.id===0?'human':'inactive');
for(const t of g.map.tiles){
  if(t.col<2||t.col>5||t.row<2||t.row>5||t.id===home.tile)continue;
  t.owner=0;t.territoryCity=home.id;
  if(t.col===4)t.hill=true;
  if(t.row===2)t.feature='forest';
}
E.refreshVisibility(g);
const runtime=await MatchRuntime.create({players:3,size:'small',seats:g.players.map(({id:seat})=>({seat,kind:seat?'inactive':'human'}))});
await runtime.hostLoad(runtime.hostToken,E.serialize(g),{record:false});
const {token}=await runtime.reassign(runtime.hostToken,0,{kind:'human'},{record:false});
const host=await listen(runtime,{port:0});
let browser;
try{
 browser=await rt.load('playwright').chromium.launch({headless:true,executablePath:rt.chromiumExecutable(),args:[process.platform==='win32'?'--use-angle=d3d11':'--use-angle=swiftshader','--mute-audio']});
 for(const mode of process.argv.slice(2).length?process.argv.slice(2):['2d','3d']){
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'});
  await page.addInitScript(mode=>localStorage.setItem('hex-civilizations-renderer',mode),mode);
  page.setDefaultTimeout(17000);
  page.on('pageerror',e=>errors.push(e.message));
  const shot=async tag=>page.screenshot({path:path.join(out,mode+'-'+tag+'.png')});
  try{
   await page.goto(host.url+'/?access='+token,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__appBooted&&window.__civ?.renderer?.game&&window.__civ.game?.cities?.length,null,{timeout:80000});
   await page.evaluate(id=>{
     const {game,renderer,selectTile}=window.__civ;
     renderer.focus(id,1.8);
     selectTile(game.map.tiles[id]);
   },home.tile);
   await page.waitForTimeout(1000);
   console.log(mode,'city',await page.evaluate(()=>[__civ.selection?.type,__civ.renderer.zoom,document.querySelectorAll('[data-citizens]').length]));
   await page.evaluate(()=>document.getElementById('city-workshop-launcher').click());
   const entry=page.locator('[data-cw-citizens]');
   await entry.waitFor();
   const buy=page.locator('[data-cw-land]');
   const [panel,land,citizen]=await Promise.all([page.locator('#modal'),buy,entry].map(el=>el.boundingBox()));
   assert(panel.width<=389&&panel.x+panel.width<=1366&&panel.y+panel.height<=768);
   assert(land.x+land.width<=citizen.x&&Math.abs(land.y-citizen.y)<2,'Both map actions share the city heading');
   assert.equal(await page.locator('#inspector:visible,#city-workshop-launcher:visible,#right-panel-tab:visible').count(),0);
   assert.equal(await page.locator('.cw-yields span').count(),6);
   await shot('workshop');
   await buy.click();
   await page.locator('#modal[open]').waitFor({state:'hidden'});
   await page.waitForFunction(()=>document.querySelector('[data-buy-land][aria-pressed="true"]')&&__civ.renderer.placementLabels?.length);
   await page.locator('[data-buy-land]:visible').first().click();
   await page.evaluate(()=>document.getElementById('city-workshop-launcher').click());
   await entry.click();
   await page.locator('.citizen-title').waitFor();
   const point=async id=>page.evaluate(id=>{
     const r=__civ.renderer,t=__civ.game.map.tiles[id],p=r.screen(t),rect=document.querySelector('#map').getBoundingClientRect();
     return [rect.x+p.x,rect.y+p.y];
   },id);
   await page.waitForTimeout(1300);
   const id=await page.evaluate(()=>__civ.renderer.placementLabels.find(l=>l.worker==='lock'&&!l.working).tile);
   await page.mouse.move(...await point(id));
   await page.locator('#hover').filter({hasText:'锁定市民'}).waitFor();
   await page.mouse.click(...await point(id));
   await page.waitForFunction(id=>__civ.renderer.placementLabels?.some(l=>l.tile===id&&l.chosen&&l.working),id);
   await page.locator('.citizen-priorities [data-yield="production"]').click();
   await page.waitForFunction(()=>document.querySelector('.citizen-priorities [data-yield="production"]')?.dataset.preference==='1');
   await page.mouse.move(15,330);await page.waitForTimeout(400);
   await shot('citizens');
   await page.mouse.click(...await point(id));
   await page.waitForFunction(id=>__civ.renderer.placementLabels.some(l=>l.tile===id&&!l.chosen),id);
   await page.locator('.citizen-priorities [data-yield="production"]').click();
   await page.locator('.citizen-priorities [data-yield="production"][data-preference="-1"]').waitFor();
   await page.locator('.citizen-priorities [data-yield="auto"]').click();
   await page.waitForFunction(()=>!__civ.game.cities.find(c=>c.owner===0).workFocus);
   await page.locator('.citizen-title button').click();
   await page.setViewportSize({width:390,height:844});
   await page.locator('[data-citizens]:visible').first().click();
   await page.locator('.citizen-title').waitFor();
   await page.waitForTimeout(550);
   await shot('phone');
   const bar=await page.locator('.citizen-bar').boundingBox();
   assert(bar.x>=0&&bar.x+bar.width<=390&&bar.y>=0&&bar.y+bar.height<=844);
   await page.locator('.citizen-title button').click();
   assert(await page.locator('.citizen-title').count()===0);
   await page.setViewportSize({width:1366,height:768});
   await page.evaluate(id=>__civ.renderer.focus(id,1.8),home.tile);
   await page.waitForTimeout(1300);
   const coords=await point(tile(4,4).id);
   await page.mouse.move(6,330);await page.mouse.move(...coords);
   await page.locator('#hover .tile-yields img').first().waitFor();
   const icons=await page.locator('#hover .tile-yields img').evaluateAll(nodes=>nodes.map(n=>[n.alt,n.naturalWidth]));
   assert(icons.length>=2&&icons.every(([alt,w])=>alt&&w>0));
   await shot('hover');
   assert.deepEqual(errors,[]);
   console.log('PASS',mode,'workshop layout, land, citizen assignment, focus, narrow layout, yield icons',icons);
  }catch(e){console.log(errors);await shot('failure').catch(()=>{});throw e;}
  finally{await page.close()}
 }
}finally{
 await browser?.close();host.server.closeAllConnections();await new Promise(r=>host.server.close(r));runtime.simulation.dispose();
}
