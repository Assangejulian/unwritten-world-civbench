// Isolated UI and engine check. No live server or save files.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require('./browser-runtime.cjs').load('playwright');
const root=path.resolve(__dirname,'..'),OUT=process.env.OUT||path.resolve(root,'output/playwright/forum');fs.mkdirSync(OUT,{recursive:true});
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg','.woff2':'font/woff2','.jpg':'image/jpeg'};
const checks=[],errors=[];const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const E=await import(pathToFileURL(path.join(root,'src/engine.mjs'))),A=await import(pathToFileURL(path.join(root,'src/ages.mjs'))),R=await import(pathToFileURL(path.join(root,'src/rules.mjs')));
 const {RealtimeSimulation}=await import(pathToFileURL(path.join(root,'src/realtime.mjs')));
 const browser=await chromium.launch({headless:true,executablePath:require('./browser-runtime.cjs').chromiumExecutable()});
 const origin='http://council.local';
 async function pageFor(style,width=1440,height=900,dsf=1){
  const g=E.createGame({seed:'UI4-AGES2-REAL',players:7,leaders:['pachacuti','chandragupta','sejong','peter','mansa-musa','shaka','qin'],size:'standard',barbarians:false});
  for(const p of g.players){const u=g.units.find(u=>u.owner===p.id&&u.type==='settler');E.applyAction(g,p,{type:'found',unit:u.id});}
  g.players[0].manual=true;g.players[0].met=[1,2,3,4,5];g.players[1].met=[0];
  g.players[1].attitudes??={};
  g.players[1].attitudes[0]={opinion:-16,mods:[{label:'边境摩擦',value:-16}]};
  const sim=new RealtimeSimulation(g),page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dsf}),requests=[];
  page.setDefaultTimeout(13000);page.on('pageerror',e=>errors.push({style,width,stack:String(e.stack).slice(0,400)}));page.on('console',m=>{if(m.type()==='error')errors.push({style,width,text:m.text().slice(0,300)});});
  await page.addInitScript(s=>{localStorage.setItem('hex.uiStyle',s);localStorage.setItem('hex-civilizations-renderer','2d');localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:true}));},style);
  await page.route(origin+'/**',async route=>{const url=new URL(route.request().url());
   if(url.pathname==='/health')return route.fulfill({json:{ok:true}});
   if(!url.pathname.startsWith('/api/')){const n=decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname);const file=['web','src'].map(d=>path.join(root,d,n)).find(p=>fs.existsSync(p)&&fs.statSync(p).isFile());
    if(file)return route.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)});return route.fulfill({status:404,body:''});}
   let result,status=200;try{
    if(url.pathname==='/api/state')result={game:E.snapshot(g,Number(url.searchParams.get('view')??-1),{manualOptionsOnly:true}),session:{...sim.state(),revision:1,busy:false}};
    else if(url.pathname==='/api/saves')result={entries:[],files:[]};else if(url.pathname==='/api/drivers')result={drivers:[]};else if(url.pathname==='/api/pause'){sim.pause();result={ok:true};}
    else if(url.pathname==='/api/action'){const body=route.request().postDataJSON();requests.push(body);try{E.applyAction(g,g.players[body.player],body.action);result={ok:true,immediate:true};}catch(e){status=400;result={error:e.message};}}
    else if(url.pathname==='/api/observation')result=E.observation(g,g.players[+(url.searchParams.get('player')||0)]);
    else throw Error('Unexpected isolated API: '+url.pathname);
   }catch(e){status=400;result={error:e.message};}
   await route.fulfill({status,contentType:'application/json',body:JSON.stringify(result)});});
  await page.goto(origin+'/?view=0');await page.waitForFunction(()=>window.__civ?.menuShown).catch(e=>{console.error(errors.slice(0,4));throw e;});
  await page.locator('#menu-continue').click();await page.waitForFunction(()=>!window.__civ.menuShown);await page.evaluate(()=>window.__civ.focusPlayer(0));
  if(style==='B')await page.waitForSelector('#b4-tracker');
  return {page,g,sim,requests};}
 const shot=async(page,name)=>{await wait(350);await page.screenshot({path:path.join(OUT,name+'.png')});};
 const C=await import(pathToFileURL(path.join(root,'src/congress.mjs')));
 try{
  const {g,sim,page,requests}=await pageFor('B'),p=g.players[0];
  const refresh=()=>page.evaluate(()=>window.__civ.refresh(true));
  const open=name=>page.evaluate(k=>window.__civ.openModal(k),name);
  const close=()=>page.locator('#close-modal').click();
  const check=message=>{checks.push(message);console.log('PASS',message);};
  g.players[1].diplomaticFavor=38;p.gold=1000;p.diplomaticFavor=163;p.faith=500;
  await refresh();
  const title=await page.locator('[data-b4-leader="1"]').first().getAttribute('title');
  assert.match(title,/不满 · 态度 -16/);
  await page.locator('[data-b4-leader="1"]').first().click();
  await page.locator('.lm-scroll').waitFor({timeout:6000}).catch(async e=>{console.log(await page.locator('#modal-body').innerText(),errors);throw e;});
  await shot(page,'audience');
  assert((await page.locator('.lm-rapport span').innerText()).includes('不满 · 态度 -16'));
  assert.equal(await page.locator('.lm-skill .leader-insignia').count(),6);
  assert.equal(await page.locator('[data-court-target="6"]').count(),0);
  assert(await page.locator('.lm-scroll').evaluate(el=>el.scrollHeight>el.clientHeight));
  await page.locator('[data-deal-kind="tradeDeal"]').click();
  await page.locator('[data-deal-side="give"][data-deal-key="gold"]').fill('10');
  await page.locator('[data-deal-side="give"][data-deal-key="gold"]').blur();
  await page.locator('[data-deal-side="receive"][data-deal-key="favor"]').fill('2');
  await page.locator('[data-deal-side="receive"][data-deal-key="favor"]').blur();
  await shot(page,'trade');
  await page.keyboard.press('Escape');await wait(510);
  await page.locator('[data-deal-kind="demand"]').click();
  await page.locator('.lm-deal[data-kind="demand"]').waitFor({timeout:2500}).catch(async err=>{console.log(errors,await page.locator('.ic-court').evaluate(n=>[n.dataset.view,n.dataset.seat,n.dataset.owner]));throw err;});
  assert.equal(await page.locator('[data-deal-side="give"]').count(),0);
  await page.locator('[data-court-target="0"]').click();
  assert.equal(await page.locator('[data-deal-kind],#ic-deal-send,[data-lm-kind]').count(),0);
  await page.locator('#leader-activate').waitFor();
  await shot(page,'home');
  assert.throws(()=>E.applyAction(g,p,{type:'tradeDeal',player:0,deal:{give:{gold:1},receive:{},durationTurns:30}}));
  assert(!requests.some(r=>r.action.player===0&&['tradeDeal','demand'].includes(r.action.type)));
  await close();await page.locator('[data-b4-leader="0"]').first().click();
  await page.locator('#leader-activate').waitFor();
  assert.equal(await page.locator('.lm-deal,.leader-list').count(),0);
  await page.locator('[data-agenda-pick]').last().click();
  await page.locator('[data-court-target="2"]').click();
  assert.equal(await page.locator('[data-fx="district"]').count(),1);
  await page.setViewportSize({width:390,height:844});
  await shot(page,'audience-390');
  await close();await page.setViewportSize({width:1440,height:900});
  check('Portrait navigation, skills, trade, demands, own agenda, unique district and self-trade rejection');
  const era=level=>p.techs.push(Object.keys(R.TECHS).find(k=>R.TECHS[k].era===level));
  const show=async()=>{await refresh();await open('congress');await page.locator('.wc').waitFor({timeout:5000}).catch(async e=>{console.log(await page.locator('#modal-body').innerText(),errors);throw e;});};
  for(const [i,x] of g.players.entries())x.diplomaticPoints=[7,12,4,2,3,8,16][i];
  era(2);
  await show();await shot(page,'recess');
  await page.locator('[data-rule-help][aria-label*="支持明细"]').click();
  await page.locator('#civ-rule-help').waitFor({state:'visible'});
  assert((await page.locator('#civ-rule-help').innerText()).includes('占领他国首都'));
  await page.locator('.wc-head h2').click();
  assert.equal(await page.locator('.wc-seat,.wc-chamber').count(),0);
  assert.equal(await page.locator('.wc-ranking li').count(),6);
  const submit=page.locator('[data-submit-slate]'),stream=page.locator('.wc-scroll');
  const scroll=async y=>stream.evaluate((el,y)=>{el.scrollTop=y;},y);
  const layout=async()=>{
   const dims=await page.locator('.wc').evaluate(root=>{
    const frame=root.querySelector('.wc-scroll'),button=root.querySelector('[data-submit-slate]'),rows=[...root.querySelectorAll('article')];
    const rect=el=>el.getBoundingClientRect(),last=rect(button);
    return {full:Math.abs(rect(root).width-innerWidth)<=1&&Math.abs(rect(root).height-innerHeight)<=1,width:rect(root).width,height:rect(root).height,scroll:frame.scrollWidth,client:frame.clientWidth,bottom:last.bottom,flow:rows.every((el,i)=>!i||rect(el).top>=rect(rows[i-1]).bottom-1),
     fit:frame.scrollWidth<=frame.clientWidth+1&&last.bottom<=innerHeight+1&&last.right<=innerWidth+1&&last.top>=rect(frame).bottom-1,
     backdrop:getComputedStyle(root).backgroundImage.includes('assembly-')};
   });
   assert(dims.full&&dims.flow&&dims.fit&&dims.backdrop,JSON.stringify(dims));
  };
  assert.equal(await page.locator('.wc img[src*="/qin-"]').count(),0);
  await close();
  g.turn=g.congress.nextTurn;C.congressTurn(g,E.event);
  await show();
  const first=page.locator('.wc-agenda article').first();
  const cast=async(row,side,target,extra=0)=>{
    await row.locator('[data-choice="'+side+'"]').click();
    if(target!==null)await row.locator('[data-congress-target="'+target+'"]').click();
    for(let i=0;i<extra;i++)await row.locator('[data-step="1"]').click();
  };
  assert.equal(await page.locator('.wc-targets .wc-unknown').count(),1);
  assert.equal(await page.locator('.wc img[src*="/qin-"]').count(),0);
  assert.equal(await page.locator('[data-congress-topic=luxuries] [data-congress-target]').count(),5);
  await cast(first,'support',0,2);
  assert(await submit.isDisabled());
  const second=page.locator('.wc-agenda article').nth(1);
  await cast(second,'oppose',2);
  await scroll(0);
  await shot(page,'assembly');
  await layout();
  assert.equal(await page.locator('[data-balance]').textContent(),'133');
  assert.equal(p.diplomaticFavor,163);
  await cast(second,'abstain',null);
  await submit.click();
  await page.locator('.wc-record').nth(1).waitFor();
  assert.equal(p.diplomaticFavor,133);
  assert.equal(g.congress.current.agenda[0].ballots[p.id].target,p.id);
  assert.equal(g.congress.current.agenda[1].ballots[p.id].choice,'abstain');
  assert.equal(requests.filter(r=>r.action.type==='voteCongress').length,1);
  assert(!(await stream.innerText()).includes('国已投'));
  await close();
  g.turn=g.congress.current.closesTurn;C.congressTurn(g,E.event);
  await show();await page.locator('.wc-history summary').first().click();
  assert.equal(await page.locator('.wc-minutes').count(),2);
  assert((await page.locator('.wc-minutes').first().innerText()).includes('退还'));
  await scroll(1000);await shot(page,'archive');await close();
  check('Recess, hidden seats, real budget, sealed slate, abstention and anonymous results');
  era(6);g.turn=g.congress.nextTurn;C.congressTurn(g,E.event);
  await show();assert.equal(await page.locator('.wc-agenda article').count(),3);
  const third=page.locator('.wc-agenda article').nth(2);

  await cast(first,'oppose',1,1);
  await cast(page.locator('.wc-agenda article').nth(1),'support',2);
  await page.locator('[data-next-motion="leadership"]').click();
  await page.waitForFunction(()=>document.querySelector('.wc-scroll').scrollTop>0);
  await cast(third,'gain',0,1);
  await scroll(0);await layout();await shot(page,'assembly-modern');
  await page.setViewportSize({width:1280,height:720});await layout();await shot(page,'assembly-720');
  assert(await stream.evaluate(n=>n.scrollHeight>n.clientHeight));
  await scroll(9999);await shot(page,'assembly-vote');
  await page.setViewportSize({width:390,height:844});await scroll(0);await shot(page,'assembly-390');await layout();
  assert(await page.locator('#modal-body').evaluate(n=>n.scrollWidth<=n.clientWidth+2));
  await scroll(9999);await submit.click();await third.locator('.wc-record').waitFor();
  assert.equal(requests.at(-1).action.votes.length,3);
  assert.equal(g.congress.current.agenda[2].ballots[p.id].target,p.id);
  assert.equal(await first.locator('[data-choice="oppose"]').getAttribute('aria-pressed'),'true');
  await close();
  check('Modern chamber, new targets, three concurrent drafts, compact viewport and leadership ballot');
  await page.setViewportSize({width:1440,height:900});
  g.turn=g.congress.current.closesTurn;C.congressTurn(g,E.event);
  p.techs=Object.keys(R.TECHS).filter(k=>R.TECHS[k].era<=4);
  g.turn=g.congress.nextTurn;C.congressTurn(g,E.event);
  await show();
  assert.equal(await page.locator('[data-congress-topic=protection] [data-congress-target]').count(),6);
  assert.equal(await page.locator('[data-congress-topic=scholars] [data-congress-target]').count(),9);
  await cast(first,'support',0);await cast(second,'oppose',2);
  await scroll(0);await shot(page,'assembly-states');
  assert.deepEqual(errors,[]);await page.close();sim.dispose();

  // Exercise the real browser adapter and its field allow-list, not just applyAction.
  const {MatchRuntime}=await import('../src/environment/match.mjs');
  const {assignController}=await import('../src/environment/controllers.mjs');
  const {listen}=await import('../src/environment/http.mjs');
  const match=await MatchRuntime.create({players:2,size:'small',seats:[0,1].map(seat=>({seat,kind:'human'}))});
  let host,client;
  try{
   const world=E.createGame({seed:'SEALED-SLATE',players:2,size:'small',playMode:'turns',autosaveEnabled:false,barbarians:false});
   for(const player of world.players){
    assignController(player,'human');
    E.applyAction(world,player,{type:'found',unit:world.units.find(u=>u.owner===player.id&&u.type==='settler').id});
   }
   const voter=world.players[0];
   voter.techs=Object.keys(R.TECHS).filter(k=>R.TECHS[k].era<=2);
   voter.research=null;voter.diplomaticFavor=40;world.congress.nextTurn=world.turn;
   E.refreshVisibility(world);C.congressTurn(world,E.event);
   await match.hostLoad(match.hostToken,E.serialize(world),{record:false});
   const {token}=await match.reassign(match.hostToken,0,{kind:'human'},{record:false});
   host=await listen(match,{port:0});
   client=await browser.newPage({viewport:{width:1366,height:768}});
   client.setDefaultTimeout(12000);
   client.on('pageerror',e=>errors.push(e.message));
   await client.addInitScript(()=>{localStorage.setItem('hex-civilizations-renderer','2d');localStorage.setItem('hex-civilizations-audio',JSON.stringify({muted:false,music:0,effects:.55}));});
   await client.goto(host.url+'/?access='+token,{waitUntil:'domcontentloaded'});
   await client.waitForFunction(()=>window.__appBooted&&window.__civ?.game&&!window.__civ.menuShown);
   await client.evaluate(()=>window.__civ.openModal('congress'));
   const rows=client.locator('.wc-agenda article');
   // Observe real playback, including any generic button sounds.
   await client.evaluate(()=>{
     const audio=window.__civ.audio,play=audio.play.bind(audio);
     window.__deskStarts=[];
     audio.play=async(id,options)=>{
       const started=await play(id,options);
       if(started&&id.startsWith('desk-'))window.__deskStarts.push(id);
       return started;
     };
   });
   const sounds=()=>client.evaluate(()=>window.__deskStarts.splice(0));
   const step=delta=>rows.first().locator('[data-step="'+delta+'"]').click();
   await cast(rows.first(),'support',0);
   await wait(220);await sounds();
   await step(1);
   await client.waitForFunction(()=>window.__deskStarts.includes('desk-vote-up'));
   await step(-1);
   await client.waitForFunction(()=>window.__deskStarts.includes('desk-vote-down'));
   await wait(90);
   assert.deepEqual(await sounds(),['desk-vote-up','desk-vote-down']);
   await client.evaluate(()=>window.__civ.audio.setPreferences({muted:true}));
   await step(1);await step(-1);await wait(100);
   assert.deepEqual(await sounds(),[]);
   await client.evaluate(()=>window.__civ.audio.setPreferences({muted:false}));
   await step(1);
   await cast(rows.nth(1),'oppose',4,2);
   assert.equal(await client.locator('[data-balance]').innerText(),'0');
   await wait(250);await sounds();
   await client.route(url=>url.pathname==='/api/action',async route=>{
     await wait(140);
     await route.fulfill({status:400,json:{error:'Rejected ballot fixture'}});
   },{times:1});
   await client.locator('[data-submit-slate]').click();
   await client.locator('[data-submit-slate]:enabled').waitFor();
   await wait(160);
   assert.deepEqual(await sounds(),[]);
   assert.equal(match.game.players[0].diplomaticFavor,40);
   const response=client.waitForResponse(r=>new URL(r.url()).pathname==='/api/action');
   await client.locator('[data-submit-slate]').click();
   const res=await response;
   assert.equal(res.status(),200,(await res.text()).slice(0,200));
   await client.locator('.wc-signed').waitFor();
   await client.waitForFunction(()=>window.__deskStarts.includes('desk-vote-seal'));
   await wait(90);
   assert.deepEqual(await sounds(),['desk-vote-seal']);
   check('Vote counter sounds respect mute and the seal plays once on confirmed submission only');
   assert.equal(match.game.players[0].diplomaticFavor,0);
   assert(!client.isClosed()&&match.game.congress.current.agenda.every(a=>a.ballots[0]!==undefined));
   assert.deepEqual(errors,[]);
   check('Real seat submits two ballots through the turn server in one authorized action');
  }finally{
   await client?.close();
   if(host){host.server.closeAllConnections();await new Promise(resolve=>host.server.close(resolve));}
   match.simulation.dispose();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
