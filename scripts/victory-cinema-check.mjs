// Photo montages, painted sequences, optional models and a turn-limit victory.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {MatchRuntime} from '../src/environment/match.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {listen} from '../src/environment/http.mjs';
import * as E from '../src/engine.mjs';
import {VICTORY_TYPES} from '../src/victory-rules.mjs';
import rt from './browser-runtime.cjs';

const models=process.argv.includes('--models');
const out=new URL(models?'../output/playwright/finale/':'../output/playwright/archives/',import.meta.url);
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
  await page.evaluate(async models=>{
    const mod=await import(models?'/victory-cinema.js':'/victory-chronicle.js');
    document.body.replaceChildren();document.body.style.margin='0';
    window.startScene=async kind=>{
      const canvas=document.createElement('canvas');
      canvas.style.cssText='width:100vw;height:100vh;display:block';
      document.body.replaceChildren(canvas);
      const film=models?mod.makeFinale(canvas,kind,{name:'Orchid',turn:256,score:1572,color:'#ac361d'}):
        await mod.makeChronicle(canvas,kind,new AbortController().signal);
      window.frameAt=t=>{film.draw(t);return canvas.toDataURL('image/jpeg',.92).split(',')[1];};
      window.release=()=>film.dispose();
      return film.duration;
    };
  },models);
  if(!process.argv.includes('--game-only'))for(const kind of VICTORY_TYPES){
    const duration=await page.evaluate(k=>startScene(k),kind);
    assert.equal(duration,kind==='domination'?18:kind==='religion'?15:10);
    const samples=models?[.65,duration*.45,duration*.86]:kind==='domination'?[.8,3.3,5.1,6.5,7.4,8.2,8.8,10.35,12.2,14.4,16.8]:
      kind==='religion'?[.7,3.3,5.7,8.3,10.2,11.8,13.3,14.65]:
      kind==='culture'||kind==='diplomacy'?[.7,1.6,2.6,4.1,6.1,6.75,8.6]:
      kind==='score'?[.7,3.15,4.5,6.55,8.6]:[.7,1.55,2.5,5.4,6.55,8.6];
    const seen=new Set();
    let previous;
    for(const t of [...samples,duration-.4]){
      if(t===duration-.4)await page.setViewportSize({width:390,height:844});
      const data=await page.evaluate(t=>frameAt(t),t);
      assert(data?.length>6000,'Empty frame for '+kind);assert(data!==previous,'Repeated frame for '+kind+' '+t);
      previous=data;
      if(!models)seen.add(await page.locator('canvas').getAttribute('data-shot'));
      await writeFile(new URL(kind+'-'+t+'.jpg',out),Buffer.from(data,'base64'));
    }
    if(!models){
      const expected={science:4,culture:5,diplomacy:5,score:3,religion:5,domination:10};
      assert.deepEqual([...seen],Array.from({length:expected[kind]},(_,i)=>String(i)));
      if(['culture','science','diplomacy','religion'].includes(kind)){
        for(const t of samples.slice(0,-1)){
          const data=await page.evaluate(t=>frameAt(t),t);
          assert(data?.length>6000,'Empty portrait frame for '+kind);
          await writeFile(new URL(kind+'-portrait-'+t+'.jpg',out),Buffer.from(data,'base64'));
        }
      }
    }
    await page.evaluate(()=>release());
    await page.setViewportSize({width:960,height:540});
    console.log('PASS',kind,duration,'seconds, wide and portrait',models?'models':seen.size+' scenes');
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
    assert.equal(await film.locator('canvas').getAttribute('data-chronicle'),'score');
    assert.match(await film.locator('div').innerText(),/分数胜利/);
    assert.equal(await page.locator('#modal[open]').count(),0);
    await page.waitForTimeout(880);
    await page.screenshot({path:fileURLToPath(new URL('game-score.jpg',out)),quality:90});
    const button=page.locator('#victory-film');
    await button.waitFor();
    await page.screenshot({path:fileURLToPath(new URL('game-results.jpg',out)),quality:90});
    await button.click();await film.waitFor();await page.keyboard.press('Escape');
    await button.waitFor();assert.equal(await film.count(),0);
    // Simulate an unhydrated asset while keeping the real player and score.
    let intercepted=0;
    await page.route('**/assets/chronicles/score.webp',route=>{
      intercepted++;
      return route.fulfill({status:200,contentType:'image/webp',body:'invalid bitmap'});
    });
    await button.click();
    await page.locator('#space-mission.ready[data-victory="score"]').waitFor();
    assert.equal(intercepted,1);
    assert.equal(await film.locator('canvas').getAttribute('data-chronicle'),null);
    assert(await film.locator('canvas').evaluate(c=>!!c.getContext('webgl2')));
    await film.locator('button').click();
    await button.waitFor();
    console.log('PASS missing painting falls back to the model scene and can be skipped');
    await page.locator('#victory-inspect').click();
    await page.evaluate(()=>__civ.refresh(true));
    assert.equal(await film.count(),0);assert.equal(await page.evaluate(()=>!!__civ.renderer.coveredByMission),false);
    console.log('PASS real turn limit, automatic transition, replay, skip and map restoration');
  }
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();
}
