// Isolated WebGL frame checks and a real match ending. No external server or saves.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {MatchRuntime} from '../src/environment/match.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {listen} from '../src/environment/http.mjs';
import * as E from '../src/engine.mjs';
import {VICTORY_TYPES} from '../src/victory-rules.mjs';
import rt from './browser-runtime.cjs';

const out=new URL('../output/playwright/finale/',import.meta.url);
await mkdir(out,{recursive:true});
const match=await MatchRuntime.create({players:2,size:'small',seats:[0,1].map(seat=>({seat,kind:'human'}))});
const g=E.createGame({players:2,seed:'CHORUS-57',playMode:'turns',size:'small',autosaveEnabled:false,barbarians:false});
for(const p of g.players){
  assignController(p,'human');
  E.applyAction(g,p,{type:'found',unit:g.units.find(u=>u.owner===p.id&&u.type==='settler').id});
}
g.settings.victories=['score'];g.maxTurns=40;g.turn=g.maxTurns;
await match.hostLoad(match.hostToken,E.serialize(g),{record:false});
const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
const host=await listen(match,{port:0});
const browser=await rt.load('playwright').chromium.launch({headless:true,executablePath:rt.chromiumExecutable(),
  args:process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
  const page=await browser.newPage({viewport:{width:960,height:540}});
  page.setDefaultTimeout(24000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error'||/unavailable|Shader Error/.test(e.text())){errors.push(e.text());console.log(e.text().slice(0,300));}});
  await page.route('**/favicon.ico',r=>r.fulfill({status:204}));
  await page.goto(host.url+'/rules.mjs');
  await page.evaluate(async()=>{
    const {makeFinale}=await import('/victory-cinema.js');
    document.body.replaceChildren();document.body.style.margin='0';
    window.startScene=kind=>{
      const canvas=document.createElement('canvas');
      canvas.style.cssText='width:100vw;height:100vh;display:block';
      document.body.replaceChildren(canvas);
      const film=makeFinale(canvas,kind,{name:'Orchid',turn:256,score:1572,color:'#ac361d'});
      window.frameAt=t=>{film.draw(t);return canvas.toDataURL('image/jpeg',.92).split(',')[1];};
      window.release=()=>film.dispose();
    };
  });
  if(!process.argv.includes('--game-only'))for(const kind of VICTORY_TYPES){
    await page.evaluate(k=>startScene(k),kind);
    let first;
    for(const t of [.65,4.5,8.6,9.3]){
      if(t===9.3)await page.setViewportSize({width:390,height:844});
      const data=await page.evaluate(t=>frameAt(t),t);
      assert(data?.length>6000,'Empty frame for '+kind);assert.notEqual(first,data);
      first??=data;
      await writeFile(new URL(kind+'-'+t+'.jpg',out),Buffer.from(data,'base64'));
    }
    await page.evaluate(()=>release());
    await page.setViewportSize({width:960,height:540});
    console.log('PASS',kind,'moving camera and portrait rendering');
  }
  if(!process.argv.includes('--frames-only')){
    await page.addInitScript(()=>{
      localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:true}));
      localStorage.setItem('hex-civilizations-renderer','2d');
    });
    await page.setViewportSize({width:1280,height:720});
    await page.goto(host.url+'/?access='+token);
    await page.waitForFunction(()=>window.__appBooted&&window.__civ?.game&&!__civ.menuShown,null,{timeout:75000});
    assert.equal(await page.locator('#space-mission').count(),0);
    await match.read(()=>E.finishTurn(match.game,{actions:false}));
    assert.equal(match.game.winner?.type,'score');
    await page.evaluate(()=>__civ.refresh(true));
    const film=page.locator('#space-mission[data-victory="score"]');
    await page.locator('#space-mission.ready.success').waitFor();
    assert.match(await film.locator('div').innerText(),/分数胜利/);
    assert.equal(await page.locator('#modal[open]').count(),0);
    await page.waitForTimeout(880);
    await page.screenshot({path:fileURLToPath(new URL('game-score.jpg',out)),quality:90});
    const button=page.locator('#victory-film');
    await button.waitFor();
    await page.screenshot({path:fileURLToPath(new URL('game-results.jpg',out)),quality:90});
    await button.click();await film.waitFor();await page.keyboard.press('Escape');
    await button.waitFor();assert.equal(await film.count(),0);
    await page.locator('#victory-inspect').click();
    await page.evaluate(()=>__civ.refresh(true));
    assert.equal(await film.count(),0);assert.equal(await page.evaluate(()=>!!__civ.renderer.coveredByMission),false);
    console.log('PASS real turn limit, automatic transition, replay, skip and map restoration');
  }
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();
}
