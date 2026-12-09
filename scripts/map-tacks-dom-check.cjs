// Focused client integration: real map-tack UI and localStorage across navigation,
// using a tiny neutral map so its regression tests do not require a GPU or LFS.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),createServer=require('node:http').createServer;
const runtime=require('./browser-runtime.cjs'),root=path.resolve(__dirname,'..');
const html=`<!doctype html><div id="app"><canvas id="map" width="400" height="320"></canvas><div class="map-tools"></div></div><script type="module">
import {mountMapTacks} from '/map-tacks.js';
const view=Number(new URLSearchParams(location.search).get('view')||0),role=new URLSearchParams(location.search).get('role')||'seat';
const game={id:new URLSearchParams(location.search).get('game')||'worldA',seed:'identical',players:[{manual:true},{manual:true}],visuals:{view},map:{tiles:[{id:0,col:0,row:0},{id:1,col:1,row:0},{id:2,col:2,row:0,hidden:true}]}};
const root=document.querySelector('#app'),canvas=document.querySelector('#map'),renderer={pick:x=>game.map.tiles[Math.min(2,Math.floor((x-canvas.getBoundingClientRect().left)/90))],focus(){}};
const ui=mountMapTacks({root,canvas,renderer,context:()=>({game,session:{role,seat:view},view,menuShown:false}),cancelOrder(){}});
ui.sync();canvas.onpointerup=e=>ui.pick(e);window.ready=true;</script>`;
(async()=>{
  const http=createServer((req,res)=>{const uri=new URL(req.url,'http://localhost').pathname;
    if(uri==='/'){res.setHeader('content-type','text/html; charset=utf-8');res.end(html);return;}
    if(!/^\/[\w./-]+\.(?:m?js)$/.test(uri)||uri.includes('..')){res.writeHead(404).end();return;}
    const file=[path.join(root,'web',uri),path.join(root,'src',uri)].find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());
    if(!file){res.writeHead(404).end();return;}res.setHeader('content-type','text/javascript');fs.createReadStream(file).pipe(res);
  });await new Promise(r=>http.listen(0,'127.0.0.1',r));
  const {chromium}=runtime.load('playwright'),browser=await chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:900,height:700}}),url='http://127.0.0.1:'+http.address().port,errors=[];page.on('pageerror',e=>errors.push(e.message));
  const open=async(pathname,refresh=false)=>{if(refresh)await page.reload();else await page.goto(url+'/'+pathname);await page.waitForFunction(()=>window.ready);await page.locator('#toggle-map-tacks').click();};
  const entries=()=>page.locator('[data-mt-entry]').count(),label=page.locator('[data-mt-label]');
  try{
    await open('?game=worldA&view=0');await page.locator('[data-mt-act=add]').click();await page.mouse.click(30,30);
    await page.locator('[data-mt-group]').selectOption('district');await page.locator('[data-mt-type]').selectOption('district:campus');await label.fill('河岸学院');await page.locator('[data-mt-act=save]').click();
    assert.equal(await entries(),1);await open('',true);assert.equal(await entries(),1);
    await page.locator('[data-mt-entry]').click();assert.equal(await label.inputValue(),'河岸学院');await label.fill('二期学院');await label.press('Enter');
    await page.locator('[data-mt-act=visible]').click();await open('',true);assert.equal(await page.locator('[aria-label="显示所有地图钉"]').count(),1);
    await open('?game=worldB&view=0');assert.equal(await entries(),0);await open('?game=worldA&view=1');assert.equal(await entries(),0);
    await open('?game=worldA&view=0&role=observer');assert.equal(await entries(),0);
    await open('?game=worldA&view=0');assert.equal(await entries(),1);assert.match(await page.locator('#map-tacks-panel').innerText(),/二期学院/);
    await page.locator('[data-mt-entry]').click();await page.locator('[data-mt-act=delete]').click();await open('',true);assert.equal(await entries(),0);
    assert.deepEqual(errors,[]);console.log('Map tacks focused browser: actual reload, edit, visibility persistence, same-seed distinct game, seat/observer isolation and delete passed.');
  }finally{await browser.close();http.closeAllConnections();await new Promise(r=>http.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
