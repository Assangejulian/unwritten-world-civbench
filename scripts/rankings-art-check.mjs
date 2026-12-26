import auditBrowserRuntime from './browser-runtime.cjs';
// Real-host presentation/privacy checks with twelve civilizations; no production saves or paid model.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import * as E from '../src/engine.mjs';
import {TECHS,CIVICS} from '../src/rules.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import {assignController} from '../src/environment/controllers.mjs';
const out=path.resolve(process.env.UI_CHECK_OUTPUT||'output/rankings-art-20261022/acceptance');await mkdir(out,{recursive:true});
const checks=[],errors=[],badResources=[],pass=s=>{checks.push(s);console.log('PASS '+s);};
const g=E.createGame({players:12,size:'small',seed:'RANKINGS-ATLAS-ART',barbarians:false,playMode:'turns'});
g.settings.playMode='turns';g.settings.autosaveEnabled=false;
for(const p of g.players){assignController(p,p.id===0?'human':'inactive');p.techs=Object.keys(TECHS).slice(0,p.id*2);p.civics=Object.keys(CIVICS).slice(0,p.id);p.spaceStage=p.id%3;}
for(const p of g.players)E.applyAction(g,p,{type:'found',unit:g.units.find(u=>u.type==='settler'&&u.owner===p.id).id});
g.players[0].techs=Object.keys(TECHS);
g.players[0].uniqueTradeBonus=1;
g.players[0].religion='harvest';
g.players[1].religion='wisdom';
g.cities.find(c=>c.owner===0).faithPressure={secular:0,1:1000};
g.players[1].cultureTotal=13200;
g.players[11].cultureTotal=24000;
g.players[0].spaceStage=1;g.players[0].met=g.players.slice(1,10).map(p=>p.id);
const runtime=await MatchRuntime.create({players:12,size:'small',seats:g.players.map(p=>({seat:p.id,kind:p.id===0?'human':'inactive'})),execute:async()=>({orders:[],memory:null,ms:0,stderr:''})});
await runtime.hostLoad(runtime.hostToken,E.serialize(g),{record:false});
const {token}=await runtime.reassign(runtime.hostToken,0,{kind:'human'},{record:false});const host=await listen(runtime,{port:0});
const require=createRequire(import.meta.url),{chromium}=auditBrowserRuntime.load('playwright');
const browser=await chromium.launch({headless:true,executablePath:auditBrowserRuntime.chromiumExecutable(),args:[process.env.HCX_CHECK_GPU?'--use-angle=d3d11':'--use-angle=swiftshader','--mute-audio']});
const context=await browser.newContext({viewport:{width:1600,height:1000},reducedMotion:'reduce'}),page=await context.newPage();
page.setDefaultTimeout(25000);page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)badResources.push({path:new URL(r.url()).pathname,status:r.status()});});
await context.addInitScript(()=>localStorage.setItem('hex.audio.music','0'));
const shot=async name=>{await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:path.join(out,name+'.png')});};
try{
 await page.goto(host.url+'/?access='+token,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__civ?.renderer?.renderedFrames>0,null,{timeout:120000});
 await page.waitForFunction(()=>{const r=window.__civ.renderer;return r.textureReady&&r.biomeReady&&r.modelsReady;},null,{timeout:90000});
 await page.evaluate(()=>{const r=window.__civ.renderer;r.dirty=true;r.render();r.menuOpen=true;});
 const hash=runtime.gameplayHash(),privacy=await page.evaluate(()=>({unknown:window.__civ.game.players.filter(p=>!p.victory).length,known:window.__civ.game.players.filter(p=>p.victory).length}));assert(privacy.known>=9);assert(privacy.unknown>0);
 const leader=page.locator('#b4-ribbon [data-b4-leader="1"]');
 await leader.hover();
 const brief=page.locator('#b4-tip .b4-brief');
 await brief.waitFor();
 assert.match(await brief.locator('strong').innerText(),/总分\s*\d+/);
 const tipStyle=await brief.evaluate(el=>{
  const tip=getComputedStyle(el.parentElement);
  return {background:tip.backgroundImage,opaque:[el.parentElement,...el.children].every(node=>getComputedStyle(node).opacity==='1'),
   highContrast:matchMedia('(prefers-contrast:more),(prefers-reduced-transparency:reduce)').matches};
 });
 assert(tipStyle.opaque,'Only the backdrop may be translucent');
 if(!tipStyle.highContrast)assert.match(tipStyle.background,/rgba\(/);
 await page.screenshot({path:path.join(out,'leader-hover.png'),clip:{x:1030,y:42,width:570,height:200}});
 const [science,culture]=await brief.locator('span').allTextContents();
 assert.match(science,/科技\/回合.*2 项科技/);
 assert.match(culture,/文化\/回合.*1 项市政/);
 assert.equal(await page.locator('#b4-ribbon [data-b4-leader="11"]').count(),0);
 await page.mouse.move(350,360);await brief.waitFor({state:'hidden'});
 assert.equal(await page.locator('#dispatch-desk .trade-summary').count(),1);
 for(const [tab,expected] of [['tech',science],['civic',culture]]){
  await page.locator('[data-b4-codex="'+tab+'"]').first().click();
  await page.waitForSelector('.b5-node');
  const names=await page.locator('.b4-pm-pop li b').allTextContents();
  assert(!names.includes(g.players[11].name));
  assert.equal((await page.locator('.b4-pm-pop li small').allTextContents())[names.indexOf(g.players[1].name)],expected);
  const markers=page.locator('.b4-pm.b6');
  const pin=markers.filter({hasText:g.players[1].name});
  await page.locator('.b4-cx-body').evaluate(b=>b.scrollLeft=0);
  await pin.focus();await page.waitForTimeout(160);
  assert(await pin.locator('.b4-pm-pop').isVisible());
  await shot(tab+'-progress');
  const edge=markers.last();
  await page.locator('.b4-cx-body').evaluate((b,x)=>{b.scrollLeft=x-b.clientWidth+52;},await edge.evaluate(el=>el.offsetLeft));
  await edge.focus();
  await page.waitForTimeout(160);
  assert(await edge.locator('.b4-pm-pop').evaluate(el=>{
   const r=el.getBoundingClientRect(),clip=el.closest('.b4-cs-clip').getBoundingClientRect();
   return r.left>=clip.left&&r.right<=clip.right;
  }),'The progress list must fit near the viewport edge');
  await page.locator('#b4-codex [data-b4-close]').click();
 }
 pass('Met rivals have the same public figures in the leader tooltip and both trees');
 for(const [width,height]of[[1600,1000],[1280,720],[900,640],[390,844]]){
  await page.setViewportSize({width,height});
  assert(await page.locator('#b4-tracker>header').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Multiple trade slots must not push out the gazette');
  await page.locator('#civ-rankings-btn').click();
  const lights=new Set();
  for(const tab of ['overview','science','culture','domination','religion','diplomacy','score']){
   await page.locator(`.cr-tabs [data-cr-tab="${tab}"]`).click();
   const geometry=await page.locator('#civ-rankings').evaluate(el=>{
    const r=el.getBoundingClientRect(),body=el.querySelector('.cr-body'),bounds=body.getBoundingClientRect();
    const rows=[...body.querySelectorAll('.cr-rank li')].map(li=>li.getBoundingClientRect());
    const title=el.querySelector('.cr-head h2').getBoundingClientRect(),close=el.querySelector('.cr-close').getBoundingClientRect();
    const light=getComputedStyle(el.querySelector('.cr-head'),'::before');
    return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,overflow:body.scrollWidth>body.clientWidth+1,
     centered:Math.abs(title.left+title.right-r.left-r.right)<2&&title.right<close.left,
     tint:light.content==='none'?null:light.backgroundColor,
     visible:rows.filter(row=>row.top>=bounds.top&&row.bottom<=bounds.bottom+1).length};
   });
   assert(geometry.centered,'The ledger title must stay centered and clear of the close button');
   assert(geometry.tint&&geometry.tint!=='rgba(0, 0, 0, 0)','Each route needs a visible header light');
   lights.add(geometry.tint);
   assert(geometry.width<=Math.min(448,width-28)+1);
   if(tab==='science'&&height>=720)assert(geometry.visible>=5,'At least five civilizations fit the science drawer');
   assert(geometry.left>=0&&geometry.right<=width+1&&geometry.top>=0&&geometry.bottom<=height+1);assert(!geometry.overflow,tab+' must not overflow');
   if(tab==='overview'){assert.equal(await page.locator('.cr-race').count(),6);assert.equal(await page.locator('.cr-cards').count(),0);assert((await page.locator('.cr-race[data-cr-tab="science"] .cr-race-value').innerText()).trim().startsWith('2'),'Overview metric must belong to the pictured known leader, not the selected civilization');}else{
    assert.equal(await page.locator('.cr-rank li:not(.cr-unknown)').count(),privacy.known);assert.equal(await page.locator('.cr-unknown').count(),0);
    assert.equal(await page.locator('.cr-rules[open]').count(),0);assert.equal(await page.locator('.cr-breakdown[open]').count(),0);assert.equal(await page.locator('.cr-migrated,.vp-detail').count(),0);
   }
   const drawer=page.locator('#civ-rankings');
   assert.equal(await drawer.locator('.cr-unmet-note').innerText(),'另有 '+privacy.unknown+' 个文明尚未相遇');
   assert(!(await drawer.innerText()).includes(g.players[11].name));
   if(tab==='overview'){
    assert(await drawer.locator('.cr-progress-scroll').evaluate(t=>t.clientHeight<=220&&t.scrollHeight>t.clientHeight));
    if(height>=720)assert(await drawer.evaluate(d=>d.querySelector('.cr-race:last-child').getBoundingClientRect().bottom<=d.getBoundingClientRect().bottom));
   }
   if(tab==='science'||tab==='culture'){
    const data=await drawer.locator('.cr-research').allTextContents();
    assert.equal(data.length,privacy.known);
    assert(data.includes(tab==='science'?science:culture));
   }
   if(tab==='culture'){
    assert((await drawer.locator('.cr-research').first().innerText()).includes('9 项市政'));
    const rival=await drawer.locator('.cr-rival').innerText();
    assert(rival.includes(g.players[1].short)&&rival.includes('132')&&!rival.includes('240'));
   }
   if(tab==='domination')assert.equal(await drawer.locator('.cr-self .cr-capitals i').count(),1);
   if(tab==='religion')assert.deepEqual(await drawer.locator('.cr-self .cr-faith').allTextContents(),['智慧信条']);
   if(width===1280)await drawer.screenshot({path:path.join(out,tab+'-720.png')});
   if(['overview','science','score'].includes(tab)){await shot(tab+'-'+width);if(width===1600)await page.locator('#civ-rankings').screenshot({path:path.join(out,tab+'-panel.png')});}
  }
  assert.equal(lights.size,7,'Each ranking tab has its own light');
  await page.keyboard.press('Escape');assert.equal(await page.locator('#civ-rankings.open').count(),0);
 }
 pass('Twelve-civilization rankings fit 1600/1280/900/390 across seven tabs, with a single ledger and collapsed rules');
 await page.setViewportSize({width:1600,height:1000});await page.locator('#civ-rankings-btn').click();await page.locator('.cr-t-score').click();
 await page.locator('.cr-breakdown summary').click();assert.equal(await page.locator('.cr-breakdown[open]').count(),1);
 await page.evaluate(()=>window.__civ.refresh(true));assert.equal(await page.locator('.cr-breakdown[open]').count(),1);
 await shot('score-expanded-1600');await page.locator('[data-cr-close]').click();
 await page.locator('[data-b-vic]').click();await page.locator('#civ-rankings.open').waitFor();assert.equal(await page.locator('.b-vpop').count(),0);await page.keyboard.press('Escape');
 await page.evaluate(()=>window.__civ.openModal('diplomacy'));await page.locator('[data-dip-tab="victories"]').click();await page.locator('#civ-rankings.open').waitFor();assert.equal(await page.locator('#modal[open]').count(),0);
 pass('HUD and diplomacy victory links use the same drawer; score details preserve their state across live polls');
 await page.locator('.cr-t-overview').click();
 const ledger=page.locator('.cr-progress-scroll');
 await ledger.evaluate(el=>el.scrollTop=70);
 await page.evaluate(()=>window.__civ.refresh(true));
 assert.equal(await ledger.evaluate(el=>el.scrollTop),70);
 await ledger.locator('[data-progress-sort="techs"]').click();
 assert.equal(await ledger.evaluate(el=>el.scrollTop),0);
 await page.locator('.cr-t-science').click();await page.waitForFunction(()=>!!document.querySelector('.cr-t-science')?.dataset.uiId);const ranks=await page.locator('.cr-value').allTextContents();assert(ranks[0].trim().startsWith('2'));assert.deepEqual(await page.locator('.cr-stage-line').evaluateAll(rows=>rows.map(row=>row.querySelectorAll('i').length)),Array(privacy.known).fill(4),'each known civilization has the four current space milestones');
 await page.locator('.cr-t-science').focus();await page.keyboard.press('ArrowRight');assert.equal(await page.locator('#civ-rankings').getAttribute('data-tab'),'culture');
 await page.keyboard.press('Escape');assert.equal(runtime.gameplayHash(),hash);assert.deepEqual(errors,[]);assert.deepEqual(badResources,[]);
 pass('Authoritative progress ordering, stage markers, keyboard tabs and contact filtering remain private and read-only');
 await writeFile(path.join(out,'checks.json'),JSON.stringify({passed:true,checks,privacy,errors,badResources,gameplayUnchanged:true,paidApi:false},null,2));
}catch(error){await shot('failure');await writeFile(path.join(out,'failure.json'),JSON.stringify({error:error.stack,checks,errors,badResources},null,2));throw error;}
finally{await browser.close();host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));}
