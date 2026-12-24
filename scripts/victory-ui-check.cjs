// Universe is mounted by startup; retired style switching has been removed.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{pathToFileURL}=require('node:url');
const {chromium}=require('./browser-runtime.cjs').load('playwright');
const root=process.cwd(),out=path.join(root,'output/playwright/victories-20261019'),copy=path.join(out,'server');
(async()=>{
 fs.mkdirSync(copy,{recursive:true});const E=await import(pathToFileURL(path.join(root,'src/engine.mjs'))),R=await import(pathToFileURL(path.join(root,'src/rules.mjs'))),C=await import(pathToFileURL(path.join(root,'src/congress.mjs'))),V=await import(pathToFileURL(path.join(root,'src/victory-rules.mjs'))),{field}=await import(pathToFileURL(path.join(root,'scripts/imperial-fixture.mjs'))),{driverInfo}=await import(pathToFileURL(path.join(root,'src/drivers.mjs')));
 const drivers=await Promise.all(R.CIVS.map(c=>driverInfo(c.file)));assert(drivers.every(d=>d.status==='ready'));
 for(const name of ['src','web','players','sdk'])fs.cpSync(path.join(root,name),path.join(copy,name),{recursive:true,filter:p=>!p.includes(path.sep+'node_modules')&&!p.includes(path.sep+'assets')&&!p.includes(path.sep+'vendor')});
 for(const name of ['environment','AI_BOT_CPP'])if(!fs.existsSync(path.join(copy,name)))fs.symlinkSync(path.join(root,name),path.join(copy,name),'junction');
 for(const name of ['assets','vendor'])if(!fs.existsSync(path.join(copy,'web',name)))fs.symlinkSync(path.join(root,'web',name),path.join(copy,'web',name),'junction');if(!fs.existsSync(path.join(copy,'tools')))fs.symlinkSync(path.join(root,'tools'),path.join(copy,'tools'),'junction');for(const name of ['server.mjs','package.json'])fs.copyFileSync(path.join(root,name),path.join(copy,name));fs.mkdirSync(path.join(copy,'bin'),{recursive:true});for(const [i,d]of drivers.entries()){fs.copyFileSync(d.binary,path.join(copy,'bin',path.basename(d.binary)));const meta=R.CIVS[i].file.replace('.cpp','.exe.json');fs.copyFileSync(path.join(root,'bin',meta),path.join(copy,'bin',meta));}
 function scenario(){const f=field(),{g,p,q,z}=f;p.civics=['code'];p.techs=['combustion'];p.research=p.civic=null;p.met=[];p.contacts={};p.faith=0;p.gold=500;q.manual=z.manual=false;p.diplomaticFavor=100;g.settings.autosaveEnabled=false;g.settings.playMode='turns';g.turn=g.congress.nextTurn;C.congressTurn(g,E.event);V.awardDiplomaticPoints(g,p,18,'test:seed','测试积分');for(const nation of [q,z])for(const a of g.congress.current.agenda)C.castCongressVote(g,nation,{congress:g.congress.current.id,topic:a.topic,choice:a.topic==='leadership'?'gain':a===g.congress.current.agenda[0]?'support':'abstain',extra:0,...(a.topic==='leadership'?{target:p.id}:a===g.congress.current.agenda[0]&&a.targets?{target:a.targets[0]}:{})});g.turn=g.congress.current.closesTurn-1;E.refreshVisibility(g);return f;}
 const fixture=scenario();fs.mkdirSync(path.join(copy,'saves'),{recursive:true});fs.writeFileSync(path.join(copy,'saves/autosave.json'),E.serialize(fixture.g));const stub=http.createServer();await new Promise(r=>stub.listen(0,'127.0.0.1',r));const port=stub.address().port;await new Promise(r=>stub.close(r));const base='http://127.0.0.1:'+port;
 let browser,page,log='';const child=spawn(process.execPath,['server.mjs'],{cwd:copy,env:{...process.env,PORT:String(port)},windowsHide:true,stdio:['ignore','pipe','pipe']});child.stdout.on('data',b=>log+=b);child.stderr.on('data',b=>log+=b);const checks=[],errors=[],modules=[],dialogs=[],pass=name=>{checks.push(name);console.log('PASS '+name);};
 try{
  let healthy=false;for(let i=0;i<180;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(400)})).ok){healthy=true;break;}}catch{}if(child.exitCode!==null)break;await new Promise(r=>setTimeout(r,150));}assert(healthy,'Disposable server did not become healthy');
  browser=await chromium.launch({headless:true,executablePath:require('./browser-runtime.cjs').chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});page.setDefaultTimeout(18000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async d=>{dialogs.push(d.message());await d.dismiss();});page.on('response',r=>{if(r.status()>=400&&/\.m?js(?:\?|$)/.test(r.url()))modules.push(r.url());});await page.addInitScript(()=>localStorage.setItem('hex.uiStyle','B'));await page.goto(base);await page.waitForFunction(()=>!!window.__civ?.game);await page.locator('#menu-continue').click();await page.waitForFunction(()=>!window.__civ.menuShown&&window.__civ.session.canEndTurn&&window.__civ.renderer.scene);await page.evaluate(()=>window.__civ.renderer.menuOpen=true);
  await page.locator('[data-b-vic]').click();
  const rankings=page.locator('#civ-rankings.open');
  const rankingTab=key=>rankings.locator('.cr-tabs [data-cr-tab="'+key+'"]');
  await rankings.locator('.cr-overview').waitFor();
  assert.equal(await rankings.locator('.cr-race').count(),6);
  assert.equal(await rankings.locator('.cr-unmet-note').count(),0);
  await rankingTab('score').click();
  assert.equal(await rankings.locator('.cr-unknown').count(),0);
  for(const nation of [fixture.q,fixture.z])assert(!(await rankings.innerText()).includes(nation.name));
  await rankings.locator('.cr-rules summary').click();
  assert.match(await rankings.locator('.cr-rules').innerText(),/金币与信仰储备不计入总分/);
  await rankings.locator('.cr-breakdown summary').click();
  assert(await rankings.locator('.cr-score-parts b').count());
  pass('Rankings show all six victory routes, score parts and no unmet identities or counters');
  await rankingTab('diplomacy').click();
  assert.match(await rankings.locator('.cr-req-top').innerText(),/18\s*\/\s*20/);
  await rankings.locator('.cr-breakdown summary').click();
  assert.match(await rankings.locator('.cr-awards').innerText(),/测试积分/);
  pass('The rankings drawer displays current diplomatic points and their ledger');
  await rankings.locator('[data-cr-congress]').click();await page.locator('[data-congress-topic="leadership"]').waitFor();assert.equal(await page.locator('[data-congress-favor]').innerText(),'100');assert.equal(await page.locator('[data-congress-topic=leadership] .wc-unknown').count(),2);assert.equal(await page.locator('.wc-agenda article').count(),3);assert((await page.locator('[data-congress-topic="leadership"]').innerText()).includes('匿名代表团'));pass('Modern congress exposes the real third agenda and anonymous target choices without creating contacts');
  await page.evaluate(()=>{window.__hexUi.closeModal();});if(!await page.locator('#perspective').isVisible())await page.locator('[data-b4-roster]').click();await page.locator('#perspective').selectOption('-1');await page.waitForFunction(()=>window.__hexUiState.view===-1);await page.evaluate(()=>window.__hexUi.openModal('congress'));await page.locator('.wc-agenda [data-choice]').first().waitFor();assert(await page.locator('.wc-agenda [data-choice]').evaluateAll(a=>a.every(b=>b.disabled)));await page.evaluate(()=>window.__hexUi.closeModal());if(!await page.locator('#perspective').isVisible())await page.locator('[data-b4-roster]').click();await page.locator('#perspective').selectOption('0');await page.waitForFunction(()=>window.__hexUiState.view===0);await page.evaluate(()=>window.__hexUi.openModal('congress'));pass('Observer congress controls remain read-only and returning to the player restores command access');
  const [a,b]=fixture.g.congress.current.agenda;
  const row=page.locator('[data-congress-topic="'+a.topic+'"]');
  const lead=page.locator('[data-congress-topic="leadership"]');
  const addTwo=async card=>{for(let i=0;i<2;i++)await card.locator('[data-step="1"]').click();};
  await row.locator('[data-choice="support"]').click();
  if(a.targets)await row.locator('[data-congress-target]').first().click();
  await addTwo(row);
  assert.equal(await page.locator('[data-balance]').innerText(),'70');
  assert.equal(await page.evaluate(()=>window.__civ.game.players[0].diplomaticFavor),100);
  await page.locator('[data-congress-topic="'+b.topic+'"] [data-choice=abstain]').click();
  await lead.locator('[data-choice=gain]').click();
  await lead.locator('[data-congress-target="0"]').click();
  await addTwo(lead);
  assert.equal(await page.locator('[data-balance]').innerText(),'40');
  await page.locator('[data-submit-slate]').click();
  await page.waitForFunction(()=>window.__civ.game.congress.current.agenda.every(a=>a.ballots[0]));
  const votes=await page.evaluate(()=>window.__civ.game.congress.current.agenda.map(a=>a.ballots[0]));
  assert.deepEqual(votes.map(v=>v.extra),[2,0,2]);
  assert.equal(votes[0].cost,30);
  pass('A draft reserves favor and a signed slate commits the paid ballot');
  assert.equal(votes[2].target,0);
  assert.equal(await page.locator('[data-congress-favor]').innerText(),'40');
  assert.deepEqual(await page.evaluate(()=>window.__civ.game.players[0].met),[]);
  pass('Leadership costs 30 and preserves the empty contact list');
  for(const style of ['B'])for(const width of [1440,390]){await page.setViewportSize({width,height:900});await page.evaluate(()=>window.__hexUi.openModal('diplomacy'));await page.locator('[data-dip-tab="victories"]').click();await rankingTab('score').click();await rankings.locator('.cr-rank').waitFor();await rankingTab('diplomacy').click();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await page.screenshot({path:path.join(out,'victories-'+style+'-'+width+'.png')});await rankings.locator('[data-cr-congress]').click();await page.locator('[data-congress-topic="leadership"]').waitFor();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await page.screenshot({path:path.join(out,'congress-'+style+'-'+width+'.png')});}pass('Victory breakdown and three-agenda congress fit at 1440px and 390px without page overflow');
  await page.setViewportSize({width:1440,height:900});await page.evaluate(()=>window.__hexUi.closeModal());await page.keyboard.press('Shift+Enter');await page.waitForFunction(()=>window.__civ.game.winner?.type==='diplomacy'&&!window.__civ.session.busy);await page.locator('.victory-banner').waitFor();assert((await page.locator('.victory-banner').innerText()).includes('外交胜利'));assert.equal(await page.evaluate(()=>window.__civ.game.players[0].victory.diplomacy.points),22);assert.deepEqual(dialogs,[]);await page.screenshot({path:path.join(out,'diplomatic-victory.png')});pass('The complete sequential round actually resolves all ballots and opens a diplomatic-victory result at 22 points');
  const cutoff=field();cutoff.p.civics=['code'];cutoff.q.manual=cutoff.z.manual=false;cutoff.g.settings.playMode='turns';cutoff.g.settings.autosaveEnabled=false;cutoff.g.winner=null;cutoff.g.congress.current=null;cutoff.g.settings.victories=['score'];cutoff.g.turn=39;cutoff.g.maxTurns=40;cutoff.g.congress.nextTurn=cutoff.g.maxTurns+1;cutoff.p.diplomaticPoints=0;cutoff.g.victoryRules.awards={};await page.evaluate(async save=>window.__hexUi.mutate('load',{save}),JSON.parse(E.serialize(cutoff.g)));assert.equal(await page.evaluate(()=>window.__civ.game.turn),39,'The score-only fixture must load before ending the turn');await page.evaluate(()=>window.__hexUi.closeModal());await page.keyboard.press('Shift+Enter');await page.waitForFunction(()=>window.__civ.game.turn===40&&!window.__civ.session.busy);assert.equal(await page.evaluate(()=>window.__civ.game.winner),null);await page.keyboard.press('Shift+Enter');await page.waitForFunction(()=>window.__civ.game.winner?.type==='score'&&!window.__civ.session.busy);await page.locator('.victory-banner').waitFor();assert((await page.locator('.victory-banner').innerText()).includes('分数胜利'));assert.equal(await page.evaluate(()=>window.__civ.game.winner.turn),40);pass('Actual score-only play remains active on round 40 and wins only after round 40 is fully completed');
  await page.evaluate(()=>window.__hexUi.openModal('setup'));await page.locator('.world-advanced summary').click();await page.locator('[data-setup-victory]').first().waitFor();assert.equal(await page.locator('[data-setup-victory]').count(),6);for(const key of ['science','domination','culture','religion','diplomacy']){
   const flag=page.locator('[data-setup-victory="'+key+'"]');
   await page.locator('.setup-victories label').filter({has:flag}).click();
   assert.equal(await flag.isChecked(),false);
  }await page.locator('#setup-count').selectOption('2');await page.locator('#setup-size').selectOption('small');await page.locator('#create-world').click();await page.waitForFunction(()=>window.__civ.game.turn===1&&window.__civ.game.settings.victories.length===1&&!window.__civ.menuShown);assert.deepEqual(await page.evaluate(()=>window.__civ.game.settings.victories),['score']);assert.deepEqual(JSON.parse(fs.readFileSync(path.join(copy,'saves/autosave.json'),'utf8')).settings.victories,['score']);pass('Real new-world checkboxes persist a score-only victory configuration in the disposable save');
  assert.deepEqual(errors,[]);assert.deepEqual(modules,[]);assert.deepEqual(dialogs,[]);
 }catch(error){fs.writeFileSync(path.join(out,'failure.txt'),error.stack||String(error));if(page){const state=await page.evaluate(()=>({session:window.__civ?.session,view:window.__hexUiState?.view,modal:window.__hexUi?.modal(),toast:document.getElementById('toast')?.textContent})).catch(()=>null);fs.writeFileSync(path.join(out,'failure-state.json'),JSON.stringify(state,null,2));await page.screenshot({path:path.join(out,'FAILED.png')}).catch(()=>{});}throw error;
 }finally{await browser?.close();child.kill();await new Promise(r=>child.exitCode!==null?r():child.once('exit',r));fs.writeFileSync(path.join(out,'server.log'),log);fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({passed:checks.length===10&&!errors.length&&!modules.length&&!dialogs.length,checks,errors,modules,dialogs,scope:'Disposable real HTTP server; actual pointer/select/keyboard commands and current native binaries. The map freezes only after initialization for stable UI screenshots; no production game control and no performance claim.'},null,2));}
 console.log(JSON.stringify({checks:checks.length,errors,modules,dialogs}));
})().catch(e=>{console.error(e);process.exitCode=1;});
