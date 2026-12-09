import assert from 'node:assert/strict';
import {createReadStream, existsSync, mkdirSync, statSync} from 'node:fs';
import {createServer} from 'node:http';
import path from 'node:path';
import runtime from './browser-runtime.cjs';

const root=path.resolve(import.meta.dirname,'..');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.ogg':'audio/ogg'};
const server=createServer((req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname;
  if(route==='/health'||route.startsWith('/api/')){
    res.writeHead(200,{'Content-Type':'application/json'});
    return res.end(JSON.stringify(route==='/api/state'?{idle:true}:route==='/api/saves'?{entries:[],files:[]}:{}));
  }
  const file=['web','src'].map(base=>path.resolve(root,base,'.'+(route==='/'?'/index.html':route))).find(p=>p.startsWith(root+path.sep)&&existsSync(p)&&statSync(p).isFile());
  if(!file){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
  createReadStream(file).pipe(res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:['--no-sandbox','--disable-dev-shm-usage']});
const later=['industrial','modern','atomic','information-v2','future-v2'];
const order=['classical','medieval','renaissance',...later,'ancient'];
const media=['terracotta','tempera','oil','albumen','silver','kodachrome','digicam','digital','mineral'];
const bg=era=>'/assets/ui/annals/'+(later.includes(era)?'menu-photo-'+era:'menu-'+era+'-period-v2')+'.webp';
const url='http://127.0.0.1:'+server.address().port+'/';
try{
  const output=process.env.CIV_MENU_ART_OUTPUT;
  if(output)mkdirSync(output,{recursive:true});
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    const defer=window.setTimeout;
    window.setTimeout=(fn,ms,...args)=>defer(fn,(new Error().stack?.includes('/ui-b/annals.js:')&&ms>=400)?Math.round(ms/4):ms,...args);
  });
  await page.goto(url);
  await page.waitForFunction(()=>window.__appBooted&&document.querySelector('#start-menu')?.hidden===false);
  const cover=page.locator('.menu-cover');
  assert.equal(await cover.getAttribute('src'),bg('classical'));
  await cover.evaluate(img=>img.decode());
  for(const [i,era] of order.entries()){
    const src=bg(era);
    await page.waitForFunction(({src,medium})=>{
      const menu=document.querySelector('#start-menu');
      const img=menu.querySelector('.an-slide.on:not(.out):has(> img[src="'+src+'"]) img');
      return menu.dataset.medium===medium && img?.naturalWidth>0 && img?.naturalHeight>0 &&
        !menu.classList.contains('an-turning');
    },{src,medium:media[i]},{timeout:9500});
    if(!later.includes(era)){
      const img=page.locator('.an-slide.on:not(.out) img[src="'+src+'"]');
      assert.deepEqual(await img.evaluate(a=>[a.naturalWidth,a.naturalHeight]),[1920,1080]);
      if(output)await page.screenshot({path:path.join(output,era+'.jpg'),type:'jpeg',quality:90});
    }
  }
  assert.deepEqual(errors,[]);
  const still=await browser.newPage({viewport:{width:768,height:768},reducedMotion:'reduce'});
  await still.goto(url);
  await still.waitForFunction(()=>document.querySelector('.an-slide.on img')?.naturalWidth===1920);
  assert.equal(await still.locator('#start-menu').getAttribute('data-medium'),'terracotta');
  assert.equal(await still.locator('.an-slide.on').count(),1);
  if(output)await still.screenshot({path:path.join(output,'classical-reduced-square.jpg'),type:'jpeg',quality:90});
  console.log('PASS production title page: new static cover and four painted plates; all nine eras decoded in order; reduced-motion square viewport.');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
