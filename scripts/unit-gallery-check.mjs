// The real dossier, styles and WebGL viewer run without a match host or save directory.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import {addUnit,refreshVisibility,snapshot} from '../src/engine.mjs';
import {GREAT_PERSON_MODELS,unitModelKey} from '../web/great-person-art.js';
import {UNITS} from '../src/rules.mjs';
import {field} from './imperial-fixture.mjs';
import runtime from './browser-runtime.cjs';
const root=path.resolve(import.meta.dirname,'..'),dir=path.resolve(root,process.env.HCX_CHECK_OUTPUT||'output/playwright/unit-gallery');
await fs.mkdir(dir,{recursive:true});
const server=spawn(process.execPath,[path.join(root,'art-source/map-3d/preview.mjs'),'0'],{stdio:['ignore','pipe','inherit']});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim();
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1366,height:850}});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/WebGL|shader|TypeError/.test(m.text()))errors.push(m.text().slice(0,240));});
  const body=(await fs.readFile(path.join(root,'web/index.html'),'utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace('class="menu-open"','class=""');
  await page.route(url,r=>r.fulfill({contentType:'text/html',body}));
  await page.route('**/*.css',r=>r.fulfill({contentType:'text/css',path:path.join(root,'web',new URL(r.request().url()).pathname)}));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const {g,p,tile}=field();
  p.techs.push('steam');g.settings.strategicStock=1;p.strategicStock={coal:3};
  const unit=addUnit(g,0,'militaryengineer',tile(4,4).id);
  refreshVisibility(g);
  await page.evaluate(async({game,id})=>{
    const {mount}=await import('/ui-b/ui-b.js'),{engineerButtons}=await import('/engineer-actions.js');
    document.getElementById('start-menu').hidden=true;
    const u=game.units.find(o=>o.id===id);
    const inspector=document.querySelector('#inspector');
    function action(stock,amount,tech=true){
      game.settings.strategicStock=stock;game.players[0].strategicStock.items.coal.stock=amount;
      game.players[0].techs=tech?['steam']:[];
      const div=document.createElement('div');
      engineerButtons(div,game,u,false,(_,kind)=>window.command=kind);
      return div;
    }
    window.options=[
      !!action(1,3,false).querySelector('[data-engineer-action=buildRailroad]'),
      action(1,0).querySelector('[data-engineer-action=buildRailroad]').disabled,
      action(0,0).querySelector('[data-engineer-action=buildRailroad]').textContent
    ];
    inspector.append(action(1,3));
    window.__hexUiState={game,selection:{type:'unit',id,tile:u.tile},selectedPlayer:0,view:0,session:{mode:'turns'}};
    mount();window.dispatchEvent(new CustomEvent('hex:rendered',{detail:window.__hexUiState}));
  },{game:snapshot(g,0),id:unit.id});
  assert.deepEqual(await page.evaluate(()=>window.options),[false,true,'铺轨 · 15 金']);
  const rail=page.locator('[data-b-engineer=buildRailroad]');
  await rail.click();
  assert.equal(await page.evaluate(()=>window.command),'buildRailroad');
  await page.locator('#b-dossier').screenshot({path:path.join(dir,'engineer.jpg')});
  const launch=page.locator('[data-unit-view]'),panel=page.locator('#unit-gallery'),stage=panel.locator('canvas');
  const ready=()=>panel.locator('output[hidden]').waitFor({state:'attached'});
  await launch.click();await ready();
  assert.deepEqual(await panel.locator('option').evaluateAll(list=>list.map(o=>o.value)),[...Object.keys(UNITS),'journalist_operator',...Object.keys(GREAT_PERSON_MODELS)]);
  for(const [greatPersonEra,expected] of [[1,'visitor_scientist'],[2,'visitor_scientist_renaissance'],[5,'visitor_scientist_modern']]){
    assert.equal(unitModelKey({type:'great_person',greatPersonClass:'scientist',greatPersonEra}),expected);
  }
  await panel.locator('[data-play]').click();
  await panel.locator('select').selectOption('hatamoto_samurai');await ready();
  await page.waitForTimeout(350);
  const first=await panel.screenshot({path:path.join(dir,'samurai.jpg')});
  const box=await stage.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  await stage.dblclick();
  await page.waitForTimeout(250);
  await panel.screenshot({path:path.join(dir,'portrait.jpg')});
  await stage.dblclick();
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+95,y+30);await page.mouse.up();
  await page.mouse.wheel(0,-250);await page.waitForTimeout(250);
  assert(!first.equals(await panel.screenshot({path:path.join(dir,'rotate.jpg')})));
  await page.keyboard.press('Escape');await panel.waitFor({state:'detached'});
  await page.emulateMedia({reducedMotion:'reduce'});
  await launch.click();await ready();
  assert.equal(await panel.locator('[data-play]').getAttribute('aria-label'),'播放');
  await page.setViewportSize({width:390,height:720});
  const portraits=new Set();
  page.on('response',r=>{
    if(r.ok()&&r.url().includes('/assets/figures/guide/'))portraits.add(path.basename(r.url()));
  });
  for(const key of ['settler','horseman','trader','galley','herbalist']){
    await panel.locator('select').selectOption(key);await ready();
    await panel.locator('[data-clip=move]').click();
    await panel.locator('[data-clip=work]').click();
    assert(await panel.locator('[data-clip=work][aria-pressed=true]').isVisible());
  }
  assert.deepEqual([...portraits].sort(),['gallery.glb','sailor.glb']);
  await panel.screenshot({path:path.join(dir,'narrow.jpg')});
  const strike=panel.locator('[data-clip=strike]'),use=panel.locator('[data-clip=work]');
  assert(await strike.isHidden());
  await panel.locator('select').selectOption('giantdeathrobot');await ready();
  assert.equal(await use.textContent(),'光束');
  assert.equal(await strike.textContent(),'重拳');
  assert(await strike.isVisible());
  await page.setViewportSize({width:320,height:640});
  assert.equal(await panel.locator('[data-authored]:visible').count(),0);
  await strike.click();
  assert.equal(await strike.getAttribute('aria-pressed'),'true');
  const contact=await panel.screenshot({path:path.join(dir,'strike.png')});
  await use.click();
  assert.equal(await strike.getAttribute('aria-pressed'),'false');
  assert.equal(await use.getAttribute('aria-pressed'),'true');
  const beam=await panel.screenshot({path:path.join(dir,'beam.png')});
  assert(!contact.equals(beam));
  assert(await panel.locator('.ug-track').evaluate(d=>{
    const r=d.getBoundingClientRect(),box=d.closest('dialog').getBoundingClientRect();
    return r.left>=box.left&&r.right<=box.right;
  }));
  // R5.3 only advertises clips actually authored for each rig.
  const visibleClips=()=>panel.locator('[data-clip]:visible').evaluateAll(bs=>bs.map(b=>b.dataset.clip));
  await panel.locator('select').selectOption('herbalist');await ready();
  assert.deepEqual(await visibleClips(),['idle','move','turn','work','attack','hurt','death']);
  await panel.locator('[data-clip=attack]').click();
  assert.equal(await panel.locator('[data-clip=attack]').getAttribute('aria-pressed'),'true');
  await panel.locator('select').selectOption('visitor_artist');await ready();
  const actions=['idle','move','turn','work','hurt','death'];
  assert.deepEqual(await visibleClips(),actions);
  assert(await panel.locator('.ug-track').evaluate(row=>{
    const box=row.closest('dialog').getBoundingClientRect();
    return [...row.querySelectorAll('button:not([hidden])')].every(b=>{
      const r=b.getBoundingClientRect();
      return r.width>=28&&b.scrollWidth<=b.clientWidth+1&&r.left>=box.left&&r.right<=box.right;
    });
  }));
  for(const action of actions){
    await panel.locator('[data-clip='+action+']').click();
    assert.equal(await panel.locator('[data-clip][aria-pressed=true]').getAttribute('data-clip'),action);
  }
  await panel.locator('[data-clip=idle]').click();
  await panel.screenshot({path:path.join(dir,'narrow-figure.jpg')});
  assert(await strike.isHidden());
  assert.equal(await use.textContent(),'行动');
  assert.equal(await panel.locator('[data-clip=idle]').getAttribute('aria-pressed'),'true');
  await panel.screenshot({path:path.join(dir,'painter.jpg')});
  assert(await panel.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  await panel.locator('[data-close]').click();await panel.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
  console.log('PASS unit card, rail command, roster, great people, giant beam and strike, turntable, zoom, Escape, reduced motion, narrow viewport and cleanup');
}finally{await browser?.close();server.kill();}
