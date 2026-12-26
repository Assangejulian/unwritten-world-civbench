// Exercise event ordering in Chromium without a game, network requests or saves.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import runtime from './browser-runtime.cjs';

const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable()});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setContent(`
    <dialog id="modal" data-page="worldsystems">
      <button role="tab" aria-selected="true" data-cw-mode="production">Produce</button>
      <button role="tab" aria-selected="false" data-cw-mode="gold">Buy</button>
    </dialog>
    <button id="press"><span>Click</span></button>
    <button id="inactive" aria-disabled="true">Disabled</button>
    <button id="hidden" hidden>Hidden</button>
    <div inert><button id="inert">Inert</button></div>
    <button role="switch" id="toggle">Toggle</button>
    <input id="level" type="range">
    <button data-heritage-next>Next</button>
    <button data-cw-queue>Order</button>
    <button id="open">Open</button>
    <dialog class="construction-consent"><button data-site-cancel>Back</button></dialog>`);
  await page.evaluate(async source=>{
    const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
    const {bindSoundControls}=await import(url);
    URL.revokeObjectURL(url);
    const heard=window.heard=[];
    const sound=window.sound={
      unlocked:true,lastUiSound:-Infinity,lastAccent:-Infinity,
      accent(id,gain,valid=()=>true){
        if(!valid())return;
        this.lastAccent=performance.now();
        heard.push(id);
      }
    };
    window.archiveTab=bindSoundControls(sound);
    const [a,b]=document.querySelectorAll('[data-cw-mode]');
    a.onkeydown=e=>{
      if(e.key==='ArrowRight'){
        a.setAttribute('aria-selected','false');
        b.setAttribute('aria-selected','true');
        b.focus();
      }
    };
    document.querySelector('#open').onclick=()=>document.querySelector('.construction-consent').showModal();
  },await readFile(new URL('../web/sound-controls.js',import.meta.url),'utf8'));
  const expect=async(label,...expected)=>{
    await page.waitForTimeout(95);
    assert.deepEqual(await page.evaluate(()=>heard.splice(0)),expected.map(id=>'desk-'+id),label);
  };
  await page.locator('#press').press('Enter');
  await expect('Native keyboard click','inlay');
  await page.evaluate(()=>{
    for(const id of ['inactive','inert','hidden'])document.getElementById(id).click();
  });
  await expect('Ignore inaccessible controls');
  await page.evaluate(()=>{
    for(let i=0;i<12;i++)document.querySelector('#press').click();
  });
  await expect('Rapid input','inlay');
  await page.locator('#toggle').click();
  await expect('Role switch','switch');
  await page.evaluate(()=>{
    for(let i=0;i<12;i++)document.querySelector('#level').dispatchEvent(new Event('input',{bubbles:true}));
    document.querySelector('#level').dispatchEvent(new Event('change',{bubbles:true}));
  });
  await expect('One slider receipt','switch');
  await page.locator('[data-heritage-next]').click();
  await expect('Album page','page');
  await page.locator('[data-cw-queue]').click();
  await expect('Wait for production receipt');
  await page.evaluate(()=>sound.accent('desk-seal'));
  await expect('One receipt','seal');
  await page.locator('#open').click();
  await expect('Independent dialog','press');
  await page.keyboard.press('Escape');
  await expect('Dismiss by keyboard','latch');
  await page.evaluate(()=>{modal.dataset.workshop='';modal.showModal();});
  await expect('Workshop overrides stale archive page','wood');
  await page.locator('[data-cw-mode="production"]').press('ArrowRight');
  await expect('Direct keyboard switch','page');
  await page.locator('[data-cw-mode="gold"]').click();
  await expect('Already selected');
  await page.evaluate(()=>{
    modal.close();
    const drawer=document.createElement('aside');
    drawer.id='civ-rankings';
    drawer.dataset.tab='overview';
    drawer.setAttribute('aria-hidden','false');
    document.body.append(drawer);
    window.drawer=drawer;
  });
  await expect('Modal to ranked drawer','scroll');
  await page.evaluate(()=>{drawer.dataset.tab='science';});
  await expect('Rankings','page');
  await page.evaluate(()=>{
    drawer.dataset.tab='science';
    drawer.innerHTML='<table><tr><td>Updated</td></tr></table>';
  });
  await expect('Background refresh');
  await page.evaluate(()=>drawer.setAttribute('aria-hidden','true'));
  await expect('Drawer close','latch');
  await page.evaluate(()=>{delete modal.dataset.workshop;modal.showModal();archiveTab('cyber');});
  await expect('Archive owns its own sounds','boot');
  assert.deepEqual(errors,[]);
  console.log('PASS control sounds, keyboard navigation, drawer transitions, receipts and quiet refreshes');
}finally{
  await browser.close();
}
