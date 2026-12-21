// Exercise the shipping locale and scene settings without starting a game or using a live profile.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const runtime=require('./browser-runtime.cjs');
const {chromium}=runtime.load('playwright');
const web=path.resolve(__dirname,'../web');
const entries=Object.entries(JSON.parse(fs.readFileSync(path.join(web,'i18n/en.json'),'utf8')));
assert(entries.length>9000);
assert(entries.every(([,value])=>typeof value==='string'&&!/\p{Script=Han}/u.test(value)));
(async()=>{
  const browser=await chromium.launch({executablePath:runtime.chromiumExecutable()});
  try{
    const page=await browser.newPage();
    let loads=0;
    await page.route('**/*',route=>{
      const file=new URL(route.request().url()).pathname.slice(1);
      if(!file)return route.fulfill({contentType:'text/html;charset=utf-8',
        body:'<html lang="zh-CN"><button title="设置">世界进程</button><select><option>文字</option></select><input value="文字"><span translate="no">简体中文</span></html>'});
      if(!['i18n.js','display-settings.js','i18n/en.json'].includes(file))return route.abort();
      if(file==='i18n/en.json')loads++;
      return route.fulfill({path:path.join(web,file),contentType:file.endsWith('.json')?'application/json':'text/javascript'});
    });
    await page.goto('http://game.test/');
    const initialize=()=>page.evaluate(async()=>{
      window.locale=await import('/i18n.js');
      window.screenPrefs=await import('/display-settings.js');
      await locale.restoreLanguage();
      return [locale.language(),screenPrefs.resolution()];
    });
    assert.deepEqual(await initialize(),['zh-CN','auto']);
    assert.equal(loads,0);
    const size=await page.evaluate(async()=>{
      screenPrefs.setResolution('1600x900');
      screenPrefs.setResolution('bad-value');
      await locale.setLanguage('en');
      return [screenPrefs.scenePixelRatio(1280,720,1),screenPrefs.scenePixelRatio(720,1280,2),
        screenPrefs.scenePixelRatio(1600,1000,2)];
    });
    assert.deepEqual(size,[1.25,1.25,.9]);
    assert.equal(await page.locator('button').innerText(),'Progress');
    assert.equal(await page.locator('button').getAttribute('title'),'Settings');
    assert.equal(await page.locator('input').inputValue(),'文字');
    assert.equal(await page.locator('select').inputValue(),'文字');
    assert.equal(await page.locator('option').textContent(),'Writing');
    assert.equal(await page.locator('span').innerText(),'简体中文');
    await page.evaluate(()=>{document.querySelector('button').textContent='第 46 回合'});
    assert.equal(await page.locator('button').innerText(),'Turn 46');
    assert.equal(await page.evaluate(()=>locale.sourceText(document.querySelector('button'))),'第 46 回合');
    assert(await page.evaluate(()=>locale.matchesText('文字','writing')));
    await page.reload();
    assert.deepEqual(await initialize(),['en','1600x900']);
    await page.evaluate(()=>locale.setLanguage('zh-CN'));
    assert.equal(await page.locator('button').innerText(),'世界进程');
    assert.equal(await page.locator('button').getAttribute('title'),'设置');
    assert.equal(await page.locator('option').textContent(),'文字');
    console.log('PASS default Chinese, lazy English, live updates, search, form values, restoration, scene aspect and persistence');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
