import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {UNITS} from '../src/rules.mjs';
import {greatPersonArtClass} from '../web/great-person-art.js';
import {traderPose,TRADER_POSES} from '../web/trader-poses.js';
import {bakeTraderAtlas,sourceAt} from '../web/trader-pose-worker.js';

const frames=Array.from({length:8},(_,i)=>traderPose(i/8,13,false));
assert.equal(new Set(frames).size,8);
assert.equal(traderPose(1,13,false),frames[0]);
assert.equal(traderPose(200,3,true),0);
assert.equal(greatPersonArtClass({type:'great_person',greatPersonClass:'merchant'}),'merchant');
assert.equal(UNITS.trader.civilian,true,'Route traders have a civilian unit definition');

const foot1=sourceAt(132,267,0,1,0,.25),foot2=sourceAt(191,248,0,1,0,.25);
assert(foot1[0]<124 && foot2[0]>199, 'opposing grounded vs swinging legs');
assert.deepEqual(sourceAt(312,300,0,1,0,.25),[312,300],'no whole-card bob');
assert.notDeepEqual(sourceAt(41,145,0,0,1,.5),[41,145],'wagon spoke rotates');
assert.deepEqual(sourceAt(142,275,1,1,0,.25),[142,275],'hull/deck remain fixed');
assert(sourceAt(126,104,1,1,0,.25)[0]<118,'wind fills the main sail');
const n=32,src=new Uint8ClampedArray(n*n*2*4);
for(let k=0;k<src.length;k+=4){const p=k/4;src.set([p*3%251,p*7%239,p*11%229,255],k);}
const hashes=[new Set(),new Set()];
bakeTraderAtlas(src,n,(bytes,frame,row)=>{
 assert(frame>=0&&frame<TRADER_POSES&&bytes.length===n*n*4);
 hashes[row].add(createHash('sha256').update(bytes).digest('hex'));
});
assert.deepEqual(hashes.map(h=>h.size),[8,8]);
console.log('PASS: land/sea 8-pose atlases, silhouette articulation, rigid hull, reduced motion, great merchant identity');
