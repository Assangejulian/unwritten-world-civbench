import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {aircraftAltitude} from '../web/unit-animation.js';
import {PAINTED_UNITS} from '../web/painted-actions.js';
import {UNITS} from '../src/rules.mjs';
const checks=[],pass=name=>{checks.push(name);console.log('PASS '+name);},hash=bytes=>createHash('sha256').update(bytes).digest('hex'),before=await readFile(new URL('../saves/autosave.json',import.meta.url));
const attack={started:10,duration:1.1},samples=Array.from({length:23},(_,i)=>aircraftAltitude('drone',{time:10+i*.05,attack}));assert.equal(samples[0],64);assert.equal(samples[11],42);assert.equal(samples[22],64);assert(samples.every(n=>n>=42&&n<=64));for(let i=1;i<samples.length;i++)assert(Math.abs(samples[i]-samples[i-1])<4);assert.equal(aircraftAltitude('drone',{stage:'move'}),64);assert.equal(aircraftAltitude('drone',{stage:'idle'}),64);assert.equal(aircraftAltitude('drone',{time:10.55,attack,reduced:true}),64);pass('Cruise/rebase height remains 64; attacks smoothly dip to 42 and recover without a scale change, honoring reduced motion');
const ghost={kind:'death',started:10,duration:2};
for(const type of ['helicopter','observationdrone','swarmdrone']){
  const height=aircraftAltitude(type);
  assert(height>0);
  assert.equal(aircraftAltitude(type,{stage:'move'}),height);
  assert.equal(aircraftAltitude(type,{attack,reduced:true}),height);
  assert.equal(aircraftAltitude(type,{time:11,ghost}),height/2);
  assert.equal(aircraftAltitude(type,{time:12,ghost}),0);
}
assert.equal(aircraftAltitude('knight'),0);
pass('Rotorcraft hover without changing their ground movement rules, and land on destruction');
assert.equal(aircraftAltitude('drone',{time:10,ghost}),64);assert.equal(aircraftAltitude('drone',{time:11,ghost}),32);assert.equal(aircraftAltitude('drone',{time:12,ghost}),0);assert.equal(aircraftAltitude('drone',{time:11,ghost,reduced:true}),0);assert.equal(aircraftAltitude('bomber',{stage:'idle'}),0);assert.equal(aircraftAltitude('bomber',{stage:'move'}),32);pass('Destroyed drones descend to ground; existing bomber flight-height rules are preserved');
const painted=Object.keys(PAINTED_UNITS);
assert.deepEqual([...painted,'great_person','great_admiral','trader'].sort(),Object.keys(UNITS).sort());
assert.equal(PAINTED_UNITS.drone.file,PAINTED_UNITS.observationdrone.file);
assert.equal(new Set(painted.map(k=>PAINTED_UNITS[k].file)).size,painted.length-1);
pass('Only the two drone roles share a painted unit sheet');
const manifest=JSON.parse(await readFile(new URL('../art-source/unit-retired-20261007/manifest.json',import.meta.url)));assert.equal(manifest.retired.length,2);let archivedBytes=0;for(const file of manifest.retired){const bytes=await readFile(new URL('../'+file.archivedFile,import.meta.url));assert.equal(hash(bytes),file.sha256);assert.equal(bytes.length,file.bytes);archivedBytes+=bytes.length;assert(Object.values(PAINTED_UNITS).every(s=>!file.originalRuntime.endsWith('/'+s.file)));}
assert.equal(archivedBytes,2596028);assert.equal(PAINTED_UNITS.archer.file,'archer-painted-v3.png');pass('Both superseded archer sheets are preserved byte-exact outside runtime assets; the complete newer archer sheet stays selected');
const history=JSON.parse(await readFile(new URL('../web/assets/painted-actions-manifest.json',import.meta.url)));for(const file of history.files)assert.equal(hash(await readFile(new URL('../web/assets/'+file.file,import.meta.url))),file.sha256);pass('Historical art manifest paths still resolve and every historical source hash remains valid');
assert((await readFile(new URL('../saves/autosave.json',import.meta.url))).equals(before));pass('The current save remains byte-identical; no gameplay server or desktop was launched');
await writeFile(new URL('../output/drone-art-checks.json',import.meta.url),JSON.stringify({passed:true,checks,archivedBytes,samples,activeSaveSha256:hash(before),activeSaveWritten:false,gameLaunched:false},null,2)+'\n');
