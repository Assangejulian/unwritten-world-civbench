// The test owns its world, HTTP listener and browser context. No save files.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import * as E from '../src/engine.mjs';
import {TECHS,CIVICS,isWater} from '../src/rules.mjs';
import {neighbors} from '../src/world.mjs';
import {expeditionRounds} from '../src/space-race.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import {missionProgress} from '../web/space-missions.js';

const projects=['satellite','moon','mars_colony','exoplanet'];
function prepared(){
  const g=E.createGame({players:2,size:'small',seed:'LOW-ORBIT-54',barbarians:false,
    autosaveEnabled:false,climateEnabled:false,naturalWondersEnabled:false,gameSpeed:'blitz',playMode:'turns'});
  g.settings.victories=['science','score'];
  g.settings.playMode='turns';
  for(const player of g.players){
    assignController(player,'human');
    const unit=g.units.find(u=>u.owner===player.id&&u.type==='settler');
    E.applyAction(g,player,{type:'found',unit:unit.id});
  }
  const p=g.players[0],c=g.cities.find(c=>c.owner===p.id);
  p.techs=Object.keys(TECHS);p.civics=Object.keys(CIVICS);p.civic=p.research=null;
  const port=neighbors(g.map,g.map.tiles[c.tile]).find(t=>t.owner===p.id&&!isWater(t)&&!t.district&&t.terrain!=='mountain');
  assert(port);
  port.territoryCity=c.id;port.district={item:'spaceport',kind:'district',city:c.id};
  c.districts.push({item:'spaceport',tile:port.id});c.buildings.push('spaceport');
  E.refreshVisibility(g);
  return g;
}
function complete(g,item){
  const p=g.players[0],c=g.cities.find(c=>c.owner===p.id);
  if(item==='arrival'){
    p.spaceExpedition.travel=expeditionRounds(g)-1;
    g.turn+=p.spaceExpedition.travel;p.spaceExpedition.lastRound=g.turn-1;
  }else{
    E.applyAction(g,p,{type:'produce',city:c.id,item});
    assert.equal(c.production.item,item);
    c.production.progress=E.orderCost(g,c);
  }
  E.finishTurn(g,{actions:false});
}
const test=prepared();
for(const [index,item] of [...projects,'arrival'].entries()){
  complete(test,item);
  const sequence=[...projects,'arrival'].slice(0,index+1);
  for(const seat of [0,-1])assert.deepEqual(missionProgress(E.snapshot(test,seat),seat),sequence);
  assert.deepEqual(missionProgress(E.snapshot(test,1),1),[]);
  if(item==='exoplanet')assert.equal(test.winner,null);
}
assert.equal(test.winner.type,'science');
assert.deepEqual(missionProgress({players:[{id:0,victory:{science:{total:3,stage:3}}}]},0),['satellite','moon','exoplanet']);
console.log('PASS separate seat, observer, v1, v2, launch and arrival milestones');
if(process.argv.includes('--render'))await render();

async function render(){
  const {default:runtime}=await import('./browser-runtime.cjs');
  const out=new URL('../output/playwright/orbit/',import.meta.url);
  await mkdir(out,{recursive:true});
  const match=await MatchRuntime.create({players:2,size:'small',seats:[{seat:0,kind:'human'},{seat:1,kind:'human'}]});
  await match.hostLoad(match.hostToken,E.serialize(prepared()),{record:false});
  const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
  const host=await listen(match,{port:0});
  let browser;
  const errors=[];
  try{
    browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
      args:process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const small=process.argv.includes('--compact');
    const page=await browser.newPage({viewport:small?{width:390,height:844}:{width:1280,height:720}});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',e=>{if(e.type()==='error'||e.text().includes('Mission view unavailable')){errors.push(e.text());console.error(e.text().slice(0,360));}});
    await page.addInitScript(({flat,english})=>{
      if(flat)localStorage.setItem('hex-civilizations-renderer','2d');
      // The public build has a fixed document language. Exercise the film's English captions explicitly.
      if(english)document.addEventListener('DOMContentLoaded',()=>{document.documentElement.lang='en';},{once:true});
      localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:true}));
    },{flat:process.argv.includes('--2d'),english:process.argv.includes('--en')});
    const suffix=(process.argv.includes('--2d')?'-2d':'')+(small?'-compact':'')+(process.argv.includes('--en')?'-en':'');
    const shot=name=>page.screenshot({path:fileURLToPath(new URL(name+'.jpg',out)),quality:90});
    await page.goto(host.url+'/?access='+token);
    await page.waitForFunction(()=>window.__appBooted&&window.__civ?.game&&!__civ.menuShown,null,{timeout:90000});
    assert.equal(await page.locator('#space-mission').count(),0);
    assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('/space-cinema.js'))),false);
    await page.evaluate(()=>{
      const {game,renderer:r}=__civ,port=game.map.tiles.find(t=>t.district?.item==='spaceport');
      r.targetCam=null;r.cam=r.position(port);r.zoom=3.75;r.markCameraDirty();r.render();
    });
    await page.waitForTimeout(950);
    await shot('port'+suffix);
    for(const item of [...projects,'arrival']){
      const reduced=process.argv.includes('--reduced');
      if(reduced)await page.emulateMedia({reducedMotion:'reduce'});
      await match.read(()=>complete(match.game,item));
      await page.evaluate(()=>__civ.refresh(true));
      const panel=page.locator('#space-mission[data-mission="'+item+'"]');
      await panel.waitFor({state:'attached',timeout:25000});
      await page.waitForFunction(reduced=>document.querySelector('#space-mission')?.classList.contains(reduced?'compact':'ready'),reduced,{timeout:15000});
      assert.equal(await page.evaluate(()=>!!__civ.renderer.coveredByMission),!reduced);
      const title=await panel.locator('div').textContent();assert.match(title,/成功|successful|established|launched/);
      if(process.argv.includes('--en'))assert.match(title,/successful|established|launched/);
      assert(await panel.locator('div').evaluate(el=>el.scrollWidth<=innerWidth));
      if(!reduced&&item==='satellite'){
        await page.waitForTimeout(650);await shot('overhead'+suffix);
        await page.waitForTimeout(3600);await shot('ignition'+suffix);
      }
      if(!reduced)await page.waitForFunction(()=>document.querySelector('#space-mission.success'),null,{timeout:20000});
      await page.waitForTimeout(reduced?40:700);
      await shot('game-'+item+suffix+(reduced?'-reduced':''));
      console.log('PASS',item,title);
      // Screen capture may outlive the end of a short shot under GPU load.
      // Never send an unguarded keystroke to the underlying map.
      if(!reduced&&item==='moon')await panel.locator('button').click({timeout:2000});
      else if(!reduced&&item==='satellite')await panel.locator('button').press('Escape',{timeout:2000});
      await panel.waitFor({state:'detached',timeout:7500});
      if(item==='arrival'&&!reduced){
        const finale=page.locator('#space-mission.ready[data-victory="science"]');
        await finale.waitFor({timeout:15000});
        assert.equal(await finale.locator('canvas').getAttribute('data-chronicle'),'science');
        assert.equal(await page.locator('#modal[open]').count(),0);
        await finale.locator('button').click();
        await finale.waitFor({state:'detached'});
      }
      assert.equal(await page.evaluate(()=>!!__civ.renderer.coveredByMission),false);
      await page.evaluate(()=>__civ.refresh(true));
      assert.equal(await page.locator('#space-mission').count(),0);
      if(item==='moon'){
        await page.reload();
        await page.waitForFunction(()=>window.__appBooted&&window.__civ?.game);
        assert.equal(await page.locator('#space-mission').count(),0);
      }
    }
    await page.waitForFunction(()=>document.querySelector('#modal[open]')?.dataset.page==='victory',null,{timeout:10000});
    assert.deepEqual(errors,[]);
    console.log('PASS actual production, replay suppression, skip, cleanup and science victory dialog');
  }finally{
    await browser?.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();
  }
}
