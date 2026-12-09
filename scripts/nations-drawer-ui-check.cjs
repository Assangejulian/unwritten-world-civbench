// Real game client and server, two generated saves; no edits to a developer's normal saves.
// Usage: node scripts/nations-drawer-ui-check.cjs. Optional: CIV_UI_EVIDENCE=/path.
const assert=require('node:assert/strict'), fs=require('node:fs/promises'), path=require('node:path'),os=require('node:os'),net=require('node:net'),{spawn}=require('node:child_process');
const rt=require('./browser-runtime.cjs'),root=path.resolve(__dirname,'..');
(async()=>{
  const E=await import('../src/engine.mjs'),{assignController}=await import('../src/environment/controllers.mjs');
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'civbench-nations-'));
  const out=process.env.CIV_UI_EVIDENCE; if(out)await fs.mkdir(out,{recursive:true});
  let proc,browser,log='';
  try{
    for(const f of ['src','server.mjs','package.json'])await fs.cp(path.join(root,f),path.join(tmp,f),{recursive:true});
    for(const f of ['web','players','sdk','tools','environment'])await fs.symlink(path.join(root,f),path.join(tmp,f),'junction');
    if(await fs.stat(path.join(root,'bin')).catch(()=>false))await fs.cp(path.join(root,'bin'),path.join(tmp,'bin'),{recursive:true});
    await fs.mkdir(path.join(tmp,'saves'));
    const files=(await fs.readdir(path.join(root,'players'))).filter(x=>/^\d.*\.cpp$/.test(x)).sort();
    for(const role of ['player','observer']){
      const g=E.createGame({players:12,size:'small',seed:'NATIONS-DRAWER',playMode:'turns',barbarians:false});
      for(const u of g.units)delete u.linkedUnit; // Found cities directly in this fixture, without the action that unlinks their escorts.
      for(const p of g.players){assignController(p,role==='player'&&p.id===0?'human':'native');p.driver.file=files[p.id%files.length];E.foundCity(g,p,g.units.find(u=>u.owner===p.id&&u.type==='settler'));}
      // A middle-game contact roster: include both met and unmet nations in the player's view.
      for(const q of g.players.slice(1,6)){if(!g.players[0].met.includes(q.id))g.players[0].met.push(q.id);if(!q.met.includes(0))q.met.push(0);}
      const save=E.serialize(g);E.restore(save);await fs.writeFile(path.join(tmp,'saves',role+'.json'),save);
    }
    const sock=net.createServer();await new Promise(r=>sock.listen(0,'127.0.0.1',r));const port=sock.address().port;await new Promise(r=>sock.close(r));
    proc=spawn(process.execPath,['server.mjs'],{cwd:tmp,env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});proc.stdout.on('data',v=>log+=v);proc.stderr.on('data',v=>log+=v);
    const base='http://127.0.0.1:'+port;
    for(let i=0;i<180;i++){try{if((await fetch(base+'/health')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
    browser=await rt.load('playwright').chromium.launch({headless:true,executablePath:rt.chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']});
    for(const role of ['player','observer']){
      const page=await browser.newPage({deviceScaleFactor:0.85,reducedMotion:'reduce',viewport:{width:1280,height:720}});page.setDefaultTimeout(55000);const posts=[],errors=[];
      page.on('pageerror',e=>{errors.push(e.message);console.log('error',e.message);});page.on('console',m=>{if(m.text().startsWith('[ui-b]'))console.log(m.text());});page.on('request',r=>{if(r.method()==='POST')posts.push(new URL(r.url()).pathname);});
      await page.addInitScript(()=>{localStorage.setItem('hex.uiB.roster','1');localStorage.setItem('hex.audio.music','0');});
      await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('#menu-load').click();
      const load=page.locator('[data-load="'+role+'.json"]');await load.waitFor();
      let sent=false;page.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/api/load')sent=true;});
      const loaded=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/load',{timeout:65000});loaded.catch(()=>{});
      for(let i=0;i<4&&!sent;i++){await load.click();await page.waitForTimeout(250);}
      assert(sent,'Load button did not submit');const reply=await loaded;assert(reply.ok(),'Load failed: '+await reply.text());
      console.log(role+': loading game through menu');
      await page.waitForFunction(v=>window.__civ&&!window.__civ.menuShown&&document.getElementById('perspective').value===v&&window.__civ.renderer.renderedFrames>0,role==='player'?'0':'-1',{timeout:120000});
      // The game itself is paused. Keep its first rendered map in place on software GPUs;
      // real DOM events, order dispatch, fog, scrolling and focus remain untouched.
      await page.evaluate(()=>{window.__civ.renderer.menuOpen=true;});
      const opener=page.locator('[data-b4-roster]'),panel=page.locator('#b4-rpanel'),closer=page.getByRole('button',{name:'关闭列国'}),list=panel.locator('#b-rows');
      const mapSel=()=>page.evaluate(()=>JSON.stringify(window.__civ.selection));
      await opener.waitFor();assert(await panel.isHidden());const before=await mapSel();const baseline=posts.length;
      await opener.click();await closer.waitFor();
      assert(await closer.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),'Another control covers the close button');assert.equal(await opener.getAttribute('aria-expanded'),'true');assert.equal(await closer.evaluate(e=>document.activeElement===e),true);
      assert.equal(await list.locator('li').count(),12);if(role==='player')assert(await list.locator('button:disabled').count()>0);else assert.equal(await list.locator('button:disabled').count(),0);
      await page.keyboard.press('Tab');assert.equal(await panel.evaluate(e=>e.contains(document.activeElement)),true);
      await page.keyboard.press('Escape');assert(await panel.isHidden());assert(await opener.evaluate(e=>e===document.activeElement));assert.equal(await mapSel(),before);
      await opener.click();await panel.locator('.nations-head h2').click();assert(await panel.isVisible());await opener.click();assert(await panel.isHidden());
      await opener.click();const r=await list.boundingBox();await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.wheel(0,290);await page.waitForFunction(()=>document.querySelector('#b-rows').scrollTop>0);
      assert(await list.evaluate(e=>e.clientHeight/e.firstElementChild.offsetHeight>=5),'At least five rows remain readable at laptop height');
      await closer.click();assert(await panel.isHidden());
      for(const button of ['left','right']){
        await opener.click();const pt=await page.evaluate(()=>{for(let x=innerWidth*.43;x<innerWidth*.55;x+=16)for(let y=innerHeight*.46;y<innerHeight*.7;y+=16)if(document.elementFromPoint(x,y)?.id==='map')return {x,y};throw Error('No exposed map');});
        await page.mouse.click(pt.x,pt.y,{button});assert(await panel.isHidden());assert.equal(await mapSel(),before);
      }
      assert.equal(posts.slice(baseline).some(p=>/^\/api\/(action|control|end-turn|batch)/.test(p)),false);
      await opener.click();await list.evaluate(e=>e.scrollTop=0);await page.mouse.move(5,5);
      if(out)await page.screenshot({path:path.join(out,'nations-'+role+'.jpg'),type:'jpeg',quality:88});
      await page.setViewportSize({width:390,height:844});await page.waitForTimeout(220);
      const b=await panel.boundingBox(),c=await closer.boundingBox();assert(b&&c&&b.width<=390*.83&&b.x>=0&&b.y>=0&&b.x+b.width<=391&&b.y+b.height<=845);assert(c.y>=b.y&&c.y+c.height<=b.y+b.height);
      if(out&&role==='player')await page.screenshot({path:path.join(out,'nations-narrow.jpg'),type:'jpeg',quality:88});
      await closer.click();assert(await panel.isHidden());
      const mapPoint=await page.evaluate(()=>{const canvas=document.getElementById('map');for(let y=200;y<innerHeight-80;y+=13)for(let x=4;x<innerWidth-4;x+=14)if(document.elementFromPoint(x,y)===canvas)return{x,y};throw Error('Map blocked after dismissal');});
      await page.evaluate(()=>{window.nationsTestMapPress=0;document.getElementById('map').addEventListener('pointerup',()=>window.nationsTestMapPress++,{once:true});});await page.mouse.click(mapPoint.x,mapPoint.y);
      assert.equal(await page.evaluate(()=>window.nationsTestMapPress),1,'A subsequent map press reaches the map');
      assert.deepEqual(errors,[]);console.log('PASS '+role+': real menu load, 12 civs, disclosure/scroll, keyboard, no map click-through, mobile bounds.');await page.close();
    }
  }catch(e){console.error(log.replace(/#setup=[^\s]+/g,'#setup=[redacted]').slice(-1200));throw e;}
  finally{await browser?.close();if(proc){proc.kill();if(proc.exitCode===null&&proc.signalCode===null)await new Promise(r=>proc.once('exit',r));}await fs.rm(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
