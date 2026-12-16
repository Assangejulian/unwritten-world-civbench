// Verify an assigned trader on the authored rail scene, using a read-only static server.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import runtime from './browser-runtime.cjs';
const root=path.resolve(import.meta.dirname,'..'),dir=path.resolve(root,process.env.HCX_CHECK_OUTPUT||'output/playwright/railway-view');
await fs.mkdir(dir,{recursive:true});
const server=spawn(process.execPath,[path.join(root,'art-source/map-3d/preview.mjs'),'0'],{stdio:['ignore','pipe','inherit']});
let browser;
try{
  const url=String((await once(server.stdout,'data'))[0]).trim();
  browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1280,height:760}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  await page.route('**/preview.js',async route=>{
    const res=await route.fetch();
    await route.fulfill({response:res,body:await res.text()+'\nwindow.railReview=()=>map;'});
  });
  await page.goto(url+'#railway');
  await page.waitForFunction(()=>{
    const m=window.railReview?.();
    return m?.game?.routes?.length&&m.modelsReady&&m.biomeReady&&m.textureReady&&
      !m.riverlands.pending.size&&m.riverlands.models.has('train')&&document.querySelector('output').hidden;
  },null,{timeout:60000});
  const result=await page.evaluate(()=>{
    const m=railReview(),route=m.game.routes[0],tile=m.game.map.tiles[route.path[4]];
    m.menuOpen=false;m.reduced=true;m.zoom=2.8;
    const slide=step=>{
      route.step=step;m.unitFrame=true;m.dirty=true;m.render();
      return [...m.riverlands.trains.values()].map(t=>t.position.x);
    };
    const start=slide(3),next=slide(4);
    tile.roadPillaged=true;const stop=slide(4);
    tile.roadPillaged=false;tile.visible=false;const fog=slide(4);
    tile.visible=true;const back=slide(4);
    return {start,next,stop,fog,back};
  });
  assert(result.start.length===1&&result.next.length===1&&result.start[0]!==result.next[0]);
  assert.deepEqual(result.stop,[]);assert.deepEqual(result.fog,[]);assert.deepEqual(result.next,result.back);
  await page.screenshot({path:path.join(dir,'railway.jpg'),quality:92});
  const close=await page.evaluate(()=>{
    const m=railReview();
    m.game.routes[0].step=6;m.unitFrame=true;m.dirty=true;m.render();
    const t=[...m.riverlands.trains.values()][0];
    m.cam={x:t.position.x,y:t.position.z};m.targetCam=null;
    m.zoom=5.2;m.dirty=true;m.render();
    return m.zoom;
  });
  assert.equal(close,5.2);
  await page.waitForFunction(()=>!railReview().riverlands.pending.size);
  await page.waitForTimeout(450);
  await page.screenshot({path:path.join(dir,'freight.jpg'),quality:93});
  assert.deepEqual(errors,[]);
  console.log('PASS moving train, broken track, visibility and return',JSON.stringify(result));
}finally{await browser?.close();server.kill();}
