// Exercise the current UI in an isolated, in-memory session.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import * as E from '../src/engine.mjs';
import {ageTurn,chooseAgeBonus} from '../src/ages.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import runtime from './browser-runtime.cjs';

const g=E.createGame({players:2,size:'small',seed:'FRONTIER-HUD-17',barbarians:false,
  autosaveEnabled:false,climateEnabled:false,naturalWondersEnabled:false,gameSpeed:'blitz',playMode:'turns'});
for(const p of g.players){
  assignController(p,'human');
  const unit=g.units.find(u=>u.owner===p.id&&u.type==='settler');
  E.applyAction(g,p,{type:'found',unit:unit.id});
}
g.turn=31;ageTurn(g);
for(const p of g.players)if(p.age.pending)chooseAgeBonus(g,p,p.age.pending.options.slice(0,p.age.pending.count));
g.turn=49;
const p=g.players[0],unit=g.units.find(u=>u.owner===0&&u.type==='scout');
const move=E.reachable(g,p,unit,true).find(m=>!g.map.tiles[m.tile].cityId&&g.map.tiles[m.tile].owner==null);
assert(move);
const t=g.map.tiles[move.tile];t.village=true;t.resource=null;t.ruin=false;
const match=await MatchRuntime.create({players:2,size:'small',seats:[{seat:0,kind:'human'},{seat:1,kind:'human'}]});
await match.hostLoad(match.hostToken,E.serialize(g),{record:false});
const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
const host=await listen(match,{port:0}),out=new URL('../output/playwright/age-frontier/',import.meta.url);
let browser;
try{
  await mkdir(out,{recursive:true});
  browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
    args:process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const flat=process.argv.includes('--2d'),page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});
  await page.addInitScript(flat=>{
    if(flat)localStorage.setItem('hex-civilizations-renderer','2d');
    localStorage.setItem('hex.uiStyle','B');
    localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:true}));
  },flat);
  const shot=name=>page.screenshot({path:fileURLToPath(new URL(name+(flat?'-2d':'')+'.jpg',out)),quality:91});
  await page.goto(host.url+'/?access='+token);
  const ready=()=>page.waitForFunction(()=>window.__appBooted&&window.__civ?.game&&!__civ.menuShown&&__civ.renderer.gpu,null,{timeout:50000});
  await ready();
  await page.evaluate(id=>{const r=__civ.renderer;r.targetCam=null;r.cam=r.position(__civ.game.map.tiles[id]);r.zoom=1.75;r.markCameraDirty();r.render();},t.id);
  await page.waitForTimeout(900);
  await match.read(()=>E.applyAction(match.game,match.game.players[0],{type:'move',unit:unit.id,tile:t.id}));
  await page.evaluate(()=>__civ.refresh(true));
  // Capture the notice in the same browser task that observes it. Under load
  // the animation may finish before another round trip can read the array.
  const captured=await page.waitForFunction(()=>{
    const notices=__civ.renderer.villageNotices;
    return notices?.length===1&&notices[0];
  },null,{timeout:10000});
  const notice=await captured.jsonValue();
  await captured.dispose();
  await page.waitForTimeout(740);
  await shot('village');
  assert.equal(notice.actor.tile,t.id);assert.equal(notice.points,1);
  await page.locator('[data-b4-agehist]').first().click({timeout:8000});
  const dialog=page.locator('#b4-age[open]');
  assert.match(await dialog.locator('.b4-age-countdown').innerText(),/5 回合.*54 回合/);
  assert.match(await dialog.locator('.b4-timeline>li').first().innerText(),/访问部落村庄/);
  await page.waitForTimeout(640);await shot('history');
  await match.read(()=>{match.game.turn=53;ageTurn(match.game);});
  await page.evaluate(()=>__civ.refresh(true));
  await page.waitForFunction(()=>document.querySelector('.b4-age-countdown')?.innerText.includes('还有 1 回合'),null,{timeout:6000});
  await page.reload();await ready();
  assert.equal(await page.evaluate(()=>__civ.renderer.villageNotices?.length||0),0);
  assert.deepEqual(errors,[]);
  console.log('PASS village bonus, chronological score, live T49/T53 countdown, reload',notice.detail);
}finally{
  await browser?.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();
}
