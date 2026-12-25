// A human seat owns the commands, with no live saves or real players.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import rt from './browser-runtime.cjs';
import {field} from './imperial-fixture.mjs';
import * as E from '../src/engine.mjs';
import {assignController} from '../src/environment/controllers.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';

const out=path.resolve('output/playwright/unit-panels');
await mkdir(out,{recursive:true});
const {g,p,tile,home}=field();
g.settings.autosaveEnabled=false;
for(const player of g.players)assignController(player,player.id===0?'human':'inactive');
p.techs=['ironwork'];p.strategicStock={iron:15};
function troop(key,x,y,level=1){
 const t=tile(x,y);
 t.owner=p.id;t.territoryCity=home.id;
 const u=E.addUnit(g,p.id,key,t.id);u.xp=level*25+6;u.level=level;return u;
}
const a=troop('warrior',4,3),b=troop('warrior',4,4),r=troop('archer',3,4),next=troop('warrior',2,3),outside=troop('scout',7,6);
a.veteranTraits=['battlecry'];b.veteranTraits=['terrain'];
tile(7,6).owner=null;tile(7,6).territoryCity=null;
E.refreshVisibility(g);
const match=await MatchRuntime.create({players:3,size:'small',seats:g.players.map(({id:seat})=>({seat,kind:seat?'inactive':'human'}))});
await match.hostLoad(match.hostToken,E.serialize(g),{record:false});
const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
const host=await listen(match,{port:0});
let browser,page;
const errors=[];
try{
 browser=await rt.load('playwright').chromium.launch({headless:true,executablePath:rt.chromiumExecutable(),args:[process.platform==='win32'?'--use-angle=d3d11':'--use-angle=swiftshader','--mute-audio']});
 const width=Number(process.argv[2]||1280),height=width<600?844:width<1000?640:720;
 page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
 await page.addInitScript(()=>localStorage.setItem('hex-civilizations-renderer','2d'));
 page.setDefaultTimeout(9000);
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
 page.on('response',r=>{if(r.status()>=400)console.log('HTTP',r.status(),new URL(r.url()).pathname);});
 const shot=async name=>page.screenshot({path:path.join(out,width+'-'+name+'.png')});
 await page.goto(host.url+'/?access='+token,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__appBooted&&window.__civ?.game?.units.length&&!__civ.menuShown,null,{timeout:50000});
 const dock=page.locator('#civ-unit-dock'),panel=page.locator('#unit-panel');
 const pick=async u=>{
  await page.evaluate(id=>{
   const v=__civ.game.units.find(x=>x.id===id);
   __civ.renderer.focus(v.tile,1.75);__civ.selectTile(__civ.game.map.tiles[v.tile],null,v);
  },u.id);
  await page.waitForFunction(id=>document.getElementById('civ-unit-dock')?.currentUnit===id&&document.getElementById('civ-unit-dock').legalActions,u.id);
 };
 const open=async(kind,tag=kind)=>{
  await dock.locator('[data-unit-panel="'+kind+'"]').first().click();
  await page.locator('#unit-panel[data-kind="'+kind+'"] .up-content').waitFor();
  await page.waitForTimeout(330);
  const rect=await panel.boundingBox(),rail=await dock.locator('.cud-actions').boundingBox();
  assert(rect.x>=0&&rect.x+rect.width<=width&&rect.y>=0&&rect.y+rect.height<=rail.y+1,JSON.stringify({rect,rail}));
  assert(await panel.evaluate(el=>[el,...el.querySelectorAll('.up-content,.up-traits')].every(n=>n.scrollWidth<=n.clientWidth+2)));
  await shot(tag);
 };
 const close=async()=>{await page.keyboard.press('Escape');await panel.waitFor({state:'hidden'});};
 await pick(outside);
 await open('upgrade','blocked');
 assert(await panel.locator('[data-commit-order]').first().isDisabled());
 await open('trainVeteran','away');
 assert(await panel.locator('[data-veteran]:enabled').count()===0);
 await close();
 await pick(r);
 await dock.locator('[data-cud-details]').click();
 await page.mouse.move(2,2);
 await page.locator('#b-dossier .b-unit-progress').waitFor();
 assert.match(await page.locator('#b-dossier').innerText(),/31\s*\/\s*50/);
 assert(!/冷却.*秒/.test(await page.locator('#inspector').innerText()));
 assert(await page.locator('.b-unit-progress').evaluate(n=>{
  const r=n.getBoundingClientRect();return getComputedStyle(n).color===getComputedStyle(n.closest('#b-dossier')).color&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===n;
 }));
 await shot('ranged');
 await open('trainVeteran');
 assert.equal(await page.locator('#app.unit-details-open').count(),0);
 const content=panel.locator('.up-content');
 if(await content.evaluate(n=>n.scrollHeight>n.clientHeight+2)){
  assert(await panel.evaluate(n=>n.hasAttribute('data-more')));
  await content.evaluate(n=>n.scrollTop=n.scrollHeight);
  await page.waitForFunction(()=>!document.getElementById('unit-panel').hasAttribute('data-more'));
  await content.evaluate(n=>n.scrollTop=0);
 }
 const med=panel.locator('[data-veteran]:enabled').first(),trait=await med.getAttribute('data-veteran');
 await med.click();
 await page.waitForFunction(([id,k])=>__civ.game.units.find(v=>v.id===id).veteranTraits?.includes(k),[r.id,trait]);
 assert.equal(match.game.units.find(v=>v.id===r.id).veteranTraits.length,1);
 console.log('PASS blocked upgrade, territory, ranged XP, promotion, exclusive cards');
 await pick(next);
 await open('upgrade');
 const gold=match.game.players[0].gold;
 const option=E.unitUpgradeOptions(match.game,match.game.players[0],match.game.units.find(v=>v.id===next.id))[0];
 assert.equal(option.available,true);
 await panel.locator('[data-commit-order="swordsman"]').click();
 await page.waitForFunction(id=>__civ.game.units.find(v=>v.id===id).type==='swordsman',next.id);
 assert.equal(match.game.players[0].gold,gold-option.goldCost);
 assert.equal(match.game.players[0].strategicStock.iron,15-option.stockCost);
 await pick(a);
 await open('mergeCorps');
 assert.match(await panel.innerText(),/将失去/);
 await close();assert(match.game.units.some(u=>u.id===b.id));
 await open('mergeCorps');
 await panel.locator('[data-commit-order="'+b.id+'"]').click();
 await page.waitForFunction(id=>__civ.game.units.find(v=>v.id===id)?.formation==='corps',a.id);
 assert(!match.game.units.some(u=>u.id===b.id));
 assert.deepEqual(match.game.units.find(u=>u.id===a.id).veteranTraits,['battlecry']);
 assert.deepEqual(errors,[]);
 console.log('PASS',width,'quoted upgrade, stock, merge, cancel and retained training');
}catch(e){
 if(page)await page.screenshot({path:path.join(out,(process.argv[2]||1280)+'-failure.png')}).catch(()=>{});
 throw e;
}finally{
 await browser?.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));match.simulation.dispose();
}
