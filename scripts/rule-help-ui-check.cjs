'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const runtime=require('./browser-runtime.cjs'),{chromium}=runtime.load('playwright');
const origin='http://rule-help.local',build=path.join(__dirname,'..','web');
const markup=`<!doctype html><html lang="zh-CN"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/rule-help.css">
 <style>body{min-height:150vh;background:#191612;color:#f5e5b8}#crop{height:38px;overflow:hidden;margin:12px}#lower{position:fixed;bottom:4px;right:4px}dialog{background:#251c13;color:#f5e5b8;border:1px solid #947448;width:240px;height:50px;overflow:hidden}</style>
 <svg width="0" height="0"><symbol id="i-help" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 8c0-4 7-4 7 0 0 3-4 3-4 6m0 3v1"/></symbol></svg>
 <button id="before">之前</button><div id="crop">城邦 </div><button id="open" onclick="document.querySelector('dialog').showModal()">议会</button>
 <div id="lower">选址</div><dialog><span id="dlg">规则</span><button id="dismiss" onclick="document.querySelector('dialog').close()">关</button></dialog>
 <script type="module">import {ruleHelp} from '/rule-help.js';
 document.querySelector('#crop').insertAdjacentHTML('beforeend',ruleHelp('城邦任务','完成后获得该城邦的一个使者。\\n这是文字：<img src=bad> &#10;'));
 document.querySelector('#lower').insertAdjacentHTML('beforeend',ruleHelp('选址条件','普通运河连接水面或市中心。'));
 document.querySelector('#dlg').insertAdjacentHTML('beforeend',ruleHelp('议会说明','建议和原因不占用议程栏。'));
 </script>`;
const way=(page,s)=>page.locator('button.rule-help[aria-label="'+s+'"]');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const errors=[];
  const run=async opts=>{
   const page=await browser.newPage(opts);
   page.on('pageerror',e=>errors.push(e.message));
   await page.route(origin+'/**',async route=>{
    const p=new URL(route.request().url()).pathname;
    if(p==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:markup});
    if(['/rule-help.js','/rule-help.css'].includes(p))return route.fulfill({contentType:p.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8',body:fs.readFileSync(path.join(build,p))});
    return route.abort();
   });
   await page.goto(origin);
   return page;
  };
  let page=await run({viewport:{width:500,height:310}});
  let tip=page.locator('#civ-rule-help'),button=way(page,'城邦任务');
  await button.hover();await tip.waitFor({state:'visible'});
  assert.match(await tip.textContent(),/\n.*<img src=bad> &#10;/);
  assert.equal(await tip.locator('img').count(),0); // source text stays text
  assert.equal(await button.getAttribute('aria-describedby'),'civ-rule-help');
  let bounds=await tip.boundingBox(),clip=await page.locator('#crop').boundingBox();
  assert(bounds.y+bounds.height>clip.y+clip.height);
  await tip.hover();assert(await tip.isVisible()); // pointer is allowed to cross onto the description
  await page.keyboard.press('Escape');await tip.waitFor({state:'hidden'});
  assert.equal(await button.getAttribute('aria-describedby'),null);
  await page.locator('#before').focus();await page.keyboard.press('Tab');
  await tip.waitFor({state:'visible'});assert.equal(await button.evaluate(b=>b===document.activeElement),true);
  await page.keyboard.press('Escape');await tip.waitFor({state:'hidden'});
  await page.locator('#open').click();const modal=page.locator('dialog');
  button=way(page,'议会说明');await button.hover();await tip.waitFor({state:'visible'});
  assert.equal(await tip.evaluate(t=>!!t.closest('dialog')&&t.matches(':popover-open')),true);
  await page.keyboard.press('Escape');await tip.waitFor({state:'hidden'});assert(await modal.isVisible());
  await page.locator('#dismiss').click();await modal.waitFor({state:'hidden'});
  button=way(page,'选址条件');await button.hover();await tip.waitFor({state:'visible'});bounds=await tip.boundingBox();
  const anchor=await button.boundingBox();
  assert(bounds.y+bounds.height<anchor.y&&bounds.x>=0&&bounds.x+bounds.width<=500,'bottom-right tooltip must flip and clamp horizontally');
  await page.locator('#lower').evaluate(e=>e.remove());await tip.waitFor({state:'hidden'});
  await page.close();
  page=await run({viewport:{width:320,height:560},isMobile:true,hasTouch:true});
  tip=page.locator('#civ-rule-help');button=way(page,'城邦任务');
  await button.tap();await tip.waitFor({state:'visible'});assert.equal(await button.getAttribute('aria-pressed'),'true');
  await button.tap();await tip.waitFor({state:'hidden'});
  await button.tap();await tip.waitFor({state:'visible'});await page.locator('#before').tap();await tip.waitFor({state:'hidden'});
  assert.equal(errors.length,0,JSON.stringify(errors));
  console.log('PASS help by hover, keyboard, modal top layer, edges, stale trigger and touch');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
