import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import * as E from '../src/engine.mjs';
import {beginWar} from '../src/warfare.mjs';
import {tradeTraderTile} from '../src/traders.mjs';
import {ROOT} from '../src/drivers.mjs';
import rt from './browser-runtime.cjs';

// Exercise the shipped dialog, dock and styles against an in-memory game. No server or saved match.
async function withTradeDialog(g,p,dir,exercise){
 await mkdir(dir,{recursive:true});
 const read=file=>readFile(join(ROOT,'web',file),'utf8');
 const app=await read('app.js'),index=await read('index.html');
 const html=index.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace('class="menu-open"','').replace(/<section id="start-menu"/,'<section hidden id="start-menu"');
 const button=app.split('\n').find(s=>s.includes("b.dataset.traderOrder="));
 const dialog=app.slice(app.indexOf('async function tradeDialog('),app.indexOf('async function faithRecruitDialog('));
 const unitCommand=app.slice(app.indexOf('let pendingUnitActions='),app.indexOf('function placementCovered('));
 assert(button&&dialog&&unitCommand);
 const harness=[
  "import {yieldAmounts,yieldArt} from '/yield-art.js';import {marketCrest,tradeProgress,bindLedger} from '/field-panels.js';import {abacus,wireBeads} from '/dispatch.js';",
  "import {updateUnitDock} from '/civ-hud.js';",
  "import {ruleHelp,mountRuleHelp} from '/rule-help.js';mountRuleHelp();",
  "import {UNITS,YIELD_LABELS} from '/rules.mjs';",
  app.split('\n').find(s=>s.startsWith('const $=id=>')),
  "let game,activeModal,selectedPlayer=0,selection,orderRequest=0,tradeRequest=0;const clearCombatHover=()=>{},dismissHover=()=>{},canControl=()=>true,control=true,inactive=false,api=()=>window.observe(),act=order=>window.dispatchOrder(order),toast=msg=>{throw Error(msg);},closeModal=()=>$('modal').close();",
  "const renderer={strikeLens:null},session={mode:'turns',world:1,revision:1};let view=0;",
  app.slice(app.indexOf('let combatPrompt='),app.indexOf('function previewCombat(')),
  dialog,unitCommand,
  "window.mount=async(world,id)=>{game=world;selection={id};const u=game.units.find(v=>v.id===id);$('inspector').innerHTML='<div class=\"inspector-body\"></div>';",
  button,
  "const b=$('inspector').querySelector('[data-trader-order]');b.onclick=()=>unitCommand(u,b.dataset.unitAction);updateUnitDock(u,{spec:UNITS.trader,glyph:'',name:UNITS.trader.name,control,esc,loadActions:api,actionKey:id});};",
  "window.cityDialog=id=>tradeDialog(game.cities.find(c=>c.id===id));",
  "window.raid=([world,id])=>{game=world;selection={id};view=selectedPlayer=1;return unitCommand(game.units.find(u=>u.id===id),'plunderTrade');};"
 ].join('\n');
 let observer=p;
 const orders=[],errors=[],base='http://trade.invalid';
 const browser=await rt.load('playwright').chromium.launch({headless:true,executablePath:rt.chromiumExecutable(),args:['--disable-background-networking']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:780},reducedMotion:'reduce'});
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))errors.push(m.text().slice(0,160));});
  await page.exposeFunction('observe',()=>E.observation(g,observer,{nativeRoutes:false}));
  await page.exposeFunction('dispatchOrder',order=>{E.applyAction(g,observer,order);orders.push(order);});
  await page.route('**/*',r=>{
   const uri=new URL(r.request().url());if(uri.origin!==base)return r.abort();
   const f=uri.pathname.slice(1);
   if(!f)return r.fulfill({contentType:'text/html',body:html});
   if(f==='harness.js')return r.fulfill({contentType:'text/javascript',body:harness});
   const module=f.endsWith('.mjs');
   if(!/^[\w./-]+$/.test(f)||f.includes('..'))return r.abort();
   return r.fulfill({path:join(ROOT,module?'src':'web',f),...(module?{contentType:'text/javascript'}:{})}).catch(()=>r.abort());
  });
  await page.goto(base);
  await page.evaluate(async()=>{await import('/ui-b/renaissance-hooks.js');await import('/harness.js');});
  const mount=id=>page.evaluate(([world,id])=>window.mount(world,id),[E.snapshot(g,0),id]);
  const shot=async file=>{
    const modal=page.locator('#modal');
    const fits=await modal.evaluate(el=>el.getBoundingClientRect().right<=innerWidth&&['#modal-body','[data-trade]','.trade-running'].every(s=>[...el.querySelectorAll(s)].every(n=>n.scrollWidth<=n.clientWidth+2)));
    assert(fits,'choice rows fit '+file);
    const path=join(dir,file+'.jpg');
    if(file.includes('receipt')){
     const frame=await modal.boundingBox(),tip=await page.locator('#civ-rule-help').boundingBox();
     const x=Math.floor(Math.min(frame.x,tip.x)),y=Math.floor(Math.min(frame.y,tip.y));
     const width=Math.ceil(Math.max(frame.x+frame.width,tip.x+tip.width))-x,height=Math.ceil(Math.max(frame.y+frame.height,tip.y+tip.height))-y;
     await page.screenshot({path,quality:90,clip:{x,y,width,height}});
    }else await modal.screenshot({path,quality:90});
  };
  await exercise({page,orders,mount,shot,observeAs:o=>{observer=o;}});
  assert.deepEqual(errors,[]);
 }catch(e){console.error('Browser diagnostics',errors);throw e;}finally{await browser.close();}
}
export async function testTradeDialog({g,p,q,a,b,c,merchant},dir=process.env.CIV_TRADE_UI_OUT||join(ROOT,'output/figures-r53/stage20/routes')){
 a.buildings.push('market');const first=merchant(),second=merchant();
 p.met=[];
 return withTradeDialog(g,p,dir,async({page,orders,mount,shot,observeAs})=>{
  await mount(first.id);
  await page.evaluate(id=>window.cityDialog(id),a.id);
  assert.equal(await page.locator('[data-trade]').count(),2,'one row per target, not per merchant');
  await page.locator('[data-trade]').filter({hasText:b.name}).click();
  await page.locator('#modal').waitFor({state:'hidden'});
  assert.equal(g.routes[0].trader,first.id);
  await mount(second.id);
  const dock=page.locator('[data-cud-key="a:trade"]');
  await dock.click();
  const rows=page.locator('[data-trade]');
  await rows.first().waitFor();
  assert.equal(await rows.count(),3);
  assert((await rows.first().innerText()).includes(c.name));
  assert((await page.locator('#modal-body').innerText()).includes('1/2'));
  await shot('dialog');
  await page.setViewportSize({width:390,height:844});await shot('mobile');
  await rows.first().click();await page.locator('#modal').waitFor({state:'hidden'});
  assert.deepEqual(g.routes.map(r=>r.to),[b.id,c.id]);
  assert.equal(orders[1].unit,second.id);
  p.met=[q.id];observeAs(q);beginWar(g,q,p,()=>{});E.finishTurn(g);
  const [near,far]=g.routes,raider=E.addUnit(g,q.id,'warrior',tradeTraderTile(near));
  E.refreshVisibility(g);
  await page.evaluate(args=>window.raid(args),[E.snapshot(g,q.id),raider.id]);
  const raids=page.locator('[data-raid]');assert.equal(await raids.count(),2);
  await shot('raid');
  await raids.last().click();await page.locator('#modal').waitFor({state:'hidden'});
  assert.equal(orders[2].route,far.id);assert.deepEqual(g.routes,[near]);
  console.log('PASS Chromium city shortcut, round dock, live count, mobile width, same-hub dispatch and raid',JSON.stringify(orders));
 });
}
export async function testMarketDialog({g,p,home,at,s,market,chart,trader,district},dir){
 home.buildings.push('market');s.envoys[p.id]=3;district(home,at(6,9),'campus');
 market('库马西','culture',6,19);market('桑给巴尔','trade',13,16);
 market('喀布尔','military',13,5);market('布鲁塞尔','industry',5,2);market('耶路撒冷','religion',2,14);
 const first=trader(),second=trader();chart();
 return withTradeDialog(g,p,dir,async({page,orders,mount,shot})=>{
  await mount(first.id);
  await page.evaluate(id=>window.cityDialog(id),home.id);
  const rows=page.locator('[data-trade]');assert.equal(await rows.count(),6);
  const science=rows.filter({hasText:s.name});assert.match(await science.innerText(),/学术城邦.*?\+7.*?\+3/s);
  assert.deepEqual(await science.locator('.market-income img').evaluateAll(imgs=>imgs.map(i=>i.alt)),['金币','科技']);
  await page.waitForFunction(()=>[...document.querySelectorAll('.market-body img')].every(i=>i.naturalWidth));
  assert.equal(await rows.locator('.market-crest').count(),6);
  assert.equal(await rows.locator('.market-crest').evaluateAll(nodes=>new Set(nodes.map(n=>n.style.getPropertyValue('--ink'))).size),6);
  await shot('markets');
  await page.locator('.workshop-controls').filter({hasText:s.name}).locator('[data-rule-help]').click();
  const tip=page.locator('#civ-rule-help');await tip.waitFor({state:'visible'});
  assert.match(await tip.innerText(),/学术城邦.*学院.*宗主国.*每回合合计/s);
  await shot('receipt');
  await science.click();await page.locator('#modal').waitFor({state:'hidden'});
  assert.equal(orders[0].targetCity,-2);assert.equal(orders[0].unit,first.id);
  await mount(second.id);
  await page.locator('[data-cud-key="a:trade"]').click();
  await page.locator('.trade-running').waitFor();
  assert.match(await page.locator('.trade-running').innerText(),/日内瓦.*剩余.*\+7/s);
  assert.equal(await page.locator('.trade-running .market-income .ya-gold').count(),1);
  assert.deepEqual(await page.locator('.market-group').evaluateAll(rows=>rows.map(n=>n.querySelectorAll('.market-line').length)),[1,5,1]);
  assert.equal(await page.locator('.trade-remain').count(),1);
  for(const [width,height] of [[1920,1080],[900,640],[390,844],[1280,780]]){
   await page.setViewportSize({width,height});
   await shot('ledger-'+width);
  }
  await shot('active');
  const working=page.locator('.ledger-rack .working');
  await working.hover();
  await page.locator('.in-transit.linked').waitFor();
  await page.locator('.trade-running').hover();
  assert(await working.evaluate(b=>b.classList.contains('linked')));
  await page.locator('.ledger-rack .ready').focus();
  await page.locator('.offers.linked').waitFor();
  assert.equal(orders.length,1);
  const beads=page.locator('.ledger-rack [data-bead]');
  assert.equal(await beads.count(),2);
  await page.locator('.ledger-rack [data-bead].working').click();
  await page.locator('.picked-route').waitFor();
  await page.locator('.ledger-rack [data-bead].ready').click();
  await page.locator('.ledger-rack .preview').waitFor();
  assert.equal(orders.length,1,'bead preview must not start a route');
  await shot('abacus');
  await page.setViewportSize({width:390,height:844});await shot('mobile');
  await page.getByRole('button',{name:'查看在途收益'}).click();await tip.waitFor({state:'visible'});
  assert.match(await tip.innerText(),/始发地·学院/);
  assert(await tip.evaluate(t=>t.getBoundingClientRect().right<=innerWidth));
  await shot('mobile-receipt');
  await rows.filter({hasText:'库马西'}).click();await page.locator('#modal').waitFor({state:'hidden'});
  assert.deepEqual(g.routes.map(r=>r.to),[-2,-3]);
  const drawn=await page.evaluate(async game=>{
   const results=[];
   for(const file of ['/map3d.js','/map2d.js']){
    const {MapRenderer}=await import(file);
    const renderer={game,screen:t=>({x:t.id,y:0}),screenNear:t=>({x:t.id,y:0})},paths=[];
    const c={beginPath(){paths.push([]);},moveTo:id=>paths.at(-1).push(id),lineTo:id=>paths.at(-1).push(id),setLineDash(){},stroke(){}};
    MapRenderer.prototype.drawRouteOverlay.call(renderer,c);
    results.push(paths);
   }
   return results;
  },E.snapshot(g,p.id));
  for(const paths of drawn)assert.deepEqual(paths,g.routes.map(r=>r.path));
  console.log('PASS Chromium city and trader orders, active receipts, mobile layout, 2D/3D overlay paths',JSON.stringify(orders));
 });
}
