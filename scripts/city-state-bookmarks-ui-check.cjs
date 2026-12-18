'use strict';
// Focused browser check for the existing bookmark shelf (no full-map GPU needed).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {load,chromiumExecutable}=require('./browser-runtime.cjs');
const root=path.join(__dirname,'..'),origin='http://city-state-bookmarks.local';
const player={id:0,name:'本国',short:'本国',techs:[],civics:[]};
const make=(id,name,type,quest)=>({id,name,type,quest,envoys:{},wars:[],capturedBy:null,suzerain:null,tile:id+4,hp:200});
const q=(label,status,remaining)=>({label,status,remaining,reward:{envoys:1}});
const state={turn:80,players:[player],cityStates:{types:{science:{color:'#8db9db',name:'学术'},culture:{color:'#d094a2',name:'文化'},religion:{color:'#a998d6',name:'宗教'}},reserves:[{player:0,envoys:1,influence:11}],states:[
 make(1,'日内瓦','science',q('招募投石兵','active',25)),
 make(2,'库马西','culture',q('触发一次科技尤里卡','completed',4)),
 make(3,'康提','religion')
]}};
const head=fs.readFileSync(path.join(root,'web/index.html'),'utf8'),svg=head.match(/<svg class="sprite"[\s\S]+?<\/defs><\/svg>/)?.[0]||'';
const markup=`<!DOCTYPE html><html lang="zh-CN" data-ui="b"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/ui-b/annals-r3.css"><link rel="stylesheet" href="/rule-help.css"><link rel="stylesheet" href="/court.css">
<style>body{background:#16181d}svg.sprite{position:absolute;width:0;height:0}dialog{height:min(480px,98vh);background:#10151c;color:#ecd8a6}#modal-body{padding:0 12px}html{--r2-display:serif;--r2-num:serif}</style>${svg}<dialog id="modal" data-page="worldsystems"><div id="modal-body"></div></dialog>
<script type="module">import {mountWorldSystems} from '/world-archive.js';const game=${JSON.stringify(state)}, p=game.players[0];
 const panel=document.querySelector('#modal-body');window.actions=[];window.game=game;
 mountWorldSystems(panel,game,p,{control:true,act:(a,id)=>window.actions.push([id,a]),redraw:()=>{},focus:()=>{}});
 document.querySelector('dialog').showModal();
</script>`;
(async()=>{
 const browser=await load('playwright').chromium.launch({headless:true,executablePath:chromiumExecutable(),args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const hasTouch of [false,true]){
   const page=await browser.newPage({hasTouch,isMobile:hasTouch,viewport:hasTouch?{width:390,height:750}:{width:900,height:600},reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route(origin+'/**',route=>{
    const name=new URL(route.request().url()).pathname;
    if(name==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:markup});
    if(!/^\/[\w./-]+\.(?:m?js|css)$/.test(name)||name.includes('..'))return route.fulfill({status:404});
    const file=[path.join(root,'web',name),path.join(root,'src',name)].find(f=>fs.existsSync(f));
    return file?route.fulfill({contentType:name.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8',body:fs.readFileSync(file)}):route.fulfill({status:404});
   });
   await page.goto(origin);
   const shelf=page.getByRole('group',{name:'城邦书签'}),slip=shelf.locator('[data-city-state-quest]');
   const books=shelf.locator('.ws-mark'), dossier=page.locator('#bookmark-dossier'),tip=page.locator('#civ-rule-help');
   await slip.waitFor();assert.equal(await books.count(),3);assert.equal(await shelf.locator('.ws-mark-commission.done').count(),1);
   assert.equal(await dossier.locator('[data-city-state-quest]').count(),0);assert.equal(await page.locator('[data-city-state-quest]').count(),1);
   assert.match(await slip.innerText(),/招募投石兵/);assert.doesNotMatch(await slip.innerText(),/剩余 25 回合/);
   const help=slip.getByRole('button',{name:'城邦委托详情'});
   await (hasTouch?help.tap():help.hover());await tip.waitFor({state:'visible'});
   assert.match(await tip.textContent(),/直接向日内瓦派驻 1 名使节.*25 回合/);
   await books.nth(1).click();await tip.waitFor({state:'hidden'});
   assert.equal(await books.nth(1).getAttribute('aria-pressed'),'true');assert.match(await slip.innerText(),/已完成.*尤里卡/s);
   await books.nth(2).click();assert.equal(await slip.count(),0);assert.equal(await dossier.locator('h3 button').innerText(),'康提');
   await dossier.getByRole('button',{name:'派遣使节'}).click();assert.deepEqual(await page.evaluate(()=>window.actions),[[0,{type:'sendCityEnvoy',state:3}]]);
   const declare=dossier.getByRole('button',{name:'宣战'}), envoy=dossier.getByRole('button',{name:'派遣使节'});
   await page.evaluate(()=>{const st=game.cityStates.states[0];st.truces={0:game.turn*20+20};st.envoys[0]=100;});
   await books.first().click();
   assert(await declare.isDisabled());assert.match(await declare.getAttribute('title'),/停战/);
   assert(await envoy.isDisabled());assert.match(await envoy.getAttribute('title'),/上限/);
   await declare.evaluate(el=>el.click());await envoy.evaluate(el=>el.click());
   assert.equal(await page.evaluate(()=>window.actions.length),1,'disabled controls cannot submit commands');
   await page.evaluate(()=>{game.realtime={time:game.turn*20+20};game.cityStates.states[0].envoys[0]=99;});
   await books.nth(1).click();await books.first().click();
   assert(await declare.isEnabled());assert(await envoy.isEnabled());
   await declare.click();assert.deepEqual(await page.evaluate(()=>window.actions.at(-1)),[0,{type:'warCityState',state:1}]);
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('PASS tribute gallery: selected slip, seals, touch/hover, no duplicate, and original envoy action');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
