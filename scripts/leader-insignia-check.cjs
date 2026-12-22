// Render the actual sprite at HUD sizes without opening a saved game.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const runtime=require('./browser-runtime.cjs');
const root=path.join(__dirname,'..'),out=path.join(root,'output/playwright/leader-insignia');
const errors=[];
(async()=>{
 const R=await import('../src/rules.mjs');
 const leaders=R.LEADERS.map(({key})=>{
   const l=R.leaderFor({leaderKey:key,leaderRulesVersion:2});
   const district=Object.values(R.DISTRICT_VARIANTS).find(v=>v.leader===key);
   const slots={passive:l.passiveName,active:l.skill,signature:l.signature.name,unit:R.UNITS[l.uniqueUnit].name,building:R.BUILDINGS[l.uniqueBuilding].name,tradition:'文明'};
   if(district)slots.district=district.name;
   return {key,name:l.name,slots};
 });
 const resources=Object.fromEntries(Object.entries(R.RESOURCES).map(([id,resource])=>['res-'+id,resource.name]));
 fs.mkdirSync(out,{recursive:true});
 const browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable()});
 try{
  const page=await browser.newPage({viewport:{width:1620,height:950}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.route('http://insignia.test/**',route=>{
   const mod=new URL(route.request().url()).pathname.slice(1);
   return route.fulfill(['leader-insignia.js','resource-badges.js'].includes(mod)?{path:path.join(root,'web',mod),contentType:'text/javascript'}:{body:'<!doctype html><meta charset="utf-8"><main></main>',contentType:'text/html'});
  });
  await page.goto('http://insignia.test/');
  await page.addStyleTag({content:`
    body{background:#12181e;color:#f6dda5;font:15px "Microsoft YaHei",serif;margin:0;}
    main{display:grid;gap:1px;padding:12px}
    section{display:flex;align-items:center;gap:10px;background:linear-gradient(90deg,#252d33,#191d25);padding:10px}
    h3{width:106px;font:700 15px "Microsoft YaHei";margin:0}
    article{width:115px;text-align:center}
    svg{display:block;margin:0 auto 5px;filter:drop-shadow(0 2px 2px #0009)}
    span{display:block;font-size:13px;color:#efebdc}
    #trade{grid-template-columns:repeat(10,1fr)}
    #skills{grid-template-columns:repeat(5,1fr)}
    #skills section{display:grid;grid-template-columns:repeat(3,1fr);gap:9px 2px;align-items:start;padding:12px 7px 16px}
    #skills h3{grid-column:1/-1;color:#ffd485;text-align:center;width:auto;font-size:17px}
    #skills article{width:auto}
    #skills span{font-size:12px;white-space:nowrap}
    #all{grid-template-columns:repeat(2,1fr)}
    #all article{width:85px}
    #all span{font-size:11px}
  `});
  for(const sheet of ['skills','trade','all']){
   const count=await page.evaluate(async ({sheet,leaders,resources})=>{
    const {leaderInsignia,lmIcon,LM_ICON_KEYS,mountLmDefs}=await import('./leader-insignia.js');
    mountLmDefs();mountLmDefs();
    const item=(label,icon)=>'<article>'+icon+'<span>'+label+'</span></article>';
    const main=document.querySelector('main');main.id=sheet;
    if(sheet==='trade'){
     const labels={gold:'金币',goldPerTurn:'分期金币',faith:'信仰',openBorders:'开放边界',city:'城市',work:'巨作',prisoner:'被俘间谍',alliance:'同盟',peace:'议和',favor:'外交支持',tech:'科技',friendship:'友谊',delegation:'使团',embassy:'大使馆',trade:'交易',demand:'索取',denounce:'谴责',war:'宣战',surpriseWar:'突袭',...resources};
     for(const key in labels)if(!LM_ICON_KEYS.includes(key))throw Error(key+' missing');
     main.innerHTML=LM_ICON_KEYS.map(k=>'<section>'+item(labels[k]||k,lmIcon(k))+'</section>').join('');
    }else{
     main.innerHTML=leaders.map(l=>'<section><h3>'+l.name+'</h3>'+Object.entries(l.slots).slice(0,sheet==='skills'?3:7).map(([k,name])=>item(name,leaderInsignia(l,k))).join('')+'</section>').join('');
    }
    if(document.querySelectorAll('#lm-defs').length!==1)throw Error('Missing or duplicate sprite');
    const motifs=new Set();
    if(sheet==='all'){
     for(const section of main.children){
      const designs=Array.from(section.querySelectorAll('use'),use=>document.querySelector(use.getAttribute('href')).innerHTML);
      if(new Set(designs).size!==designs.length)throw Error('Repeated motif for '+section.querySelector('h3').innerText);
     }
    }
    for(const use of main.querySelectorAll('use')){
     const id=use.getAttribute('href'),symbol=document.querySelector(id),box=use.getBBox();
     if(!symbol||id.includes('generic')||box.width<20||box.height<20)throw Error(id+' missing or too small');
     if(sheet!=='all'&&motifs.has(symbol.innerHTML))throw Error(id+' duplicated artwork');
     motifs.add(symbol.innerHTML);
    }
    return main.querySelectorAll('use').length;
   },{sheet,leaders,resources});
   if(sheet==='skills')assert.equal(count,3*leaders.length);
   await page.locator('main').screenshot({path:path.join(out,sheet+'.png')});
   console.log(sheet,count);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
