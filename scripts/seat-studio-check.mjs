import runtime from './browser-runtime.cjs';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {Lobby} from '../src/environment/lobby.mjs';
import {listen} from '../src/environment/http.mjs';
import {challenges} from '../src/opponents.mjs';
const out='output/seat-studio';
await mkdir(out,{recursive:true});
const lobby=new Lobby(),host=await listen(null,{port:0,lobby});
lobby.server=host.server;lobby.url=host.url;
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:['--use-angle=swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
page.setDefaultTimeout(11000);
const errors=[];
page.on('pageerror',err=>{errors.push(err.message);console.log(err.message)});
const shot=async name=>{await page.waitForTimeout(320);await page.screenshot({path:out+'/'+name+'.png'})};
const trigger=i=>page.locator('[data-bot-seat="'+i+'"]');
const menu=page.locator('#seat-opponents');
const choice=file=>menu.locator('[data-opponent="'+file+'"]');
try{
  await page.goto(host.url+'/#setup='+lobby.hostCapability);
  await page.locator('#menu-new').click();
  await page.locator('#setup-count').waitFor();
  await page.locator('[data-setup-leader="0"]').selectOption('qin');
  await page.locator('[data-setup-leader="1"]').selectOption('peter');
  await page.evaluate(()=>document.fonts.ready);
  await page.mouse.click(710,340);
  await shot('setup');
  assert(await page.locator('#modal').evaluate(el=>getComputedStyle(el).backgroundImage.includes('founding-harbor')));
  await page.locator('[data-controller="1"]').hover();
  await menu.waitFor();
  await page.mouse.move(4,4);
  await menu.waitFor({state:'hidden'});
  assert.equal(await page.locator('.world-advanced').evaluate(el=>el.open),false);
  await trigger(1).hover();
  await menu.waitFor();
  assert.equal(await menu.locator('button').count(),11);
  const visibleSlot=async img=>{
    await img.decode();
    const frame=img.parentElement.getBoundingClientRect(),atlas=img.getBoundingClientRect();
    if(img.naturalWidth!==768||img.naturalHeight!==384||frame.width<20||
      Math.abs(atlas.width-4*frame.width)>1||Math.abs(atlas.height-2*frame.height)>1)
      throw Error('Invalid opponent portrait geometry');
    return Math.round((frame.x-atlas.x)/frame.width)+4*Math.round((frame.y-atlas.y)/frame.height);
  };
  const faces=menu.locator('.bot-face img');
  assert.equal(await faces.count(),challenges.length);
  for(const [i,bot] of challenges.entries())assert.equal(await faces.nth(i).evaluate(visibleSlot),bot.portrait);
  await shot('picker');
  await menu.screenshot({path:out+'/opponents.png'});
  await choice(challenges[5].file).click();
  assert.equal(await page.locator('[data-roster="1"]').inputValue(),challenges[5].file);
  await page.locator('.world-advanced summary').click();
  await shot('advanced');
  for(const item of await page.locator('[data-setup-victory]').all()){
    await item.scrollIntoViewIfNeeded();
    assert(await item.evaluate(el=>{
      const rect=el.getBoundingClientRect();
      return document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)===el;
    }),'Each victory must be independently clickable');
  }
  await page.locator('#setup-rainfall').selectOption({index:0});
  await page.locator('#setup-barbarians').uncheck();
  await page.locator('[data-setup-victory="religion"]').uncheck();
  await page.locator('.world-advanced summary').click();
  await page.locator('#setup-count').selectOption('16');
  await page.locator('#setup-next').click();
  await trigger(15).click();
  await shot('last');
  const lastMenu=await menu.boundingBox(),start=await page.locator('#create-world').boundingBox();
  assert(lastMenu.y>=0&&lastMenu.y+lastMenu.height<=start.y,'Menu leaves the launch button clear');
  await choice(challenges[7].file).click();
  await page.locator('#setup-prev').click();
  await page.setViewportSize({width:1280,height:720});
  await shot('laptop');
  await trigger(1).focus();await page.keyboard.press('Enter');
  await menu.waitFor();await page.keyboard.press('Escape');
  await menu.waitFor({state:'hidden'});assert(await trigger(1).isVisible());
  await page.setViewportSize({width:390,height:844});
  await shot('mobile-world');
  await page.locator('[data-setup-tab="leaders"]').click();
  await shot('mobile');
  await trigger(1).click();await shot('mobile-picker');
  assert.equal(await trigger(1).locator('.bot-face img').evaluate(visibleSlot),challenges[5].portrait);
  await choice(challenges[5].file).click();
  await page.setViewportSize({width:1440,height:900});
  await page.locator('.setup-roster-row').first().locator('.setup-extra > summary').click();
  await shot('seat-settings');
  await page.locator('[data-close-extra]').first().click();
  await page.locator('#setup-next').click();
  await page.locator('[data-controller="8"]').selectOption('human');
  await page.locator('#setup-prev').click();
  await page.locator('[data-controller="0"]').selectOption('native');
  await menu.waitFor();
  for(const [i,bot] of challenges.entries()){
    if(i)await trigger(i).click();
    await choice(bot.file).click();
    assert.equal(await page.locator('[data-roster="'+i+'"]').inputValue(),bot.file);
    assert.equal(await trigger(i).locator('.bot-label small').innerText(),bot.author);
    assert.equal(await trigger(i).locator('.bot-label span').innerText(),bot.name);
    assert.equal(await trigger(i).locator('.bot-face img').evaluate(visibleSlot),bot.portrait);
    const leader=page.locator('[data-setup-leader="'+i+'"]');
    if(i>1)await leader.selectOption(await leader.locator('option:enabled').nth(1).getAttribute('value'));
  }
  await page.mouse.click(760,370);
  await shot('challengers');
  await page.locator('#setup-roster').screenshot({path:out+'/portraits-in-seats.png'});
  for(const [width,height] of [[1280,720],[390,844]]){
    await page.setViewportSize({width,height});
    await page.locator('#setup-roster').screenshot({path:out+'/model-names-'+width+'.png'});
    const fits=await page.locator('.seat-bot:visible .bot-label').evaluateAll(labels=>labels.length===8&&labels.every(label=>{
      const model=label.querySelector('small'),name=label.querySelector('span');
      return model.getBoundingClientRect().bottom<=name.getBoundingClientRect().top &&
        [model,name].every(el=>el.scrollWidth<=el.clientWidth+1);
    }));
    assert(fits,'Model names and nicknames fit the seat at '+width+'px');
  }
  await page.setViewportSize({width:1440,height:900});
  await page.locator('[data-controller="0"]').selectOption('human');
  await page.locator('#setup-size').selectOption('small');
  await page.locator('#setup-count').selectOption('2');
  await trigger(1).click();
  const defaultFile=await menu.locator('button').nth(1).getAttribute('data-opponent');
  for(const file of ['academy.cpp',defaultFile,'strategist.cpp',challenges[5].file]){
    if(file!=='academy.cpp')await trigger(1).click();
    await choice(file).click();
    assert.equal(await page.locator('[data-roster="1"]').inputValue(),file);
    assert.equal(await trigger(1).locator('small').count(),file===challenges[5].file?1:0);
  }
  await page.locator('#create-world').click();
  await page.waitForURL(/access=/);
  assert.equal(lobby.runtime.game.players[1].driver.file,challenges[5].file);
  assert(!lobby.runtime.game.settings.victories.includes('religion'));
  assert.equal(lobby.runtime.game.settings.barbarians,false);
  assert.deepEqual(errors,[]);
  console.log('PASS seat, hover, keyboard, touch layout, paging, advanced settings, native game launch');
} catch(err){await shot('failure');throw err}
finally{await browser.close();lobby.dispose();host.server.closeAllConnections();host.server.close()}
