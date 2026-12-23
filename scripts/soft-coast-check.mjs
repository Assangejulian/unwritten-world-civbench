import assert from 'node:assert/strict';
import {register} from 'node:module';
const rules=new URL('../src/rules.mjs',import.meta.url).href;
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){if(s==='/rules.mjs')return n(${JSON.stringify(rules)},c);return n(s,c);}`));
const {roundCoastEdges,narrowPassageField}=await import('../web/coast-shaping.js');
const {shoreProfile}=await import('../web/terrain-art.js');
const {DIRECTIONS}=await import('../src/rules.mjs');
const rad=35,dist=Math.sqrt(3)*rad;
const land={q:0,r:0,terrain:'grass'},p={x:75,y:90};
const waters=DIRECTIONS.map(([q,r])=>({q,r,terrain:'coast'}));
const pos=t=>({x:p.x+dist*(t.q+.5*t.r),y:p.y+rad*1.5*t.r});
const index=new Map([land,...waters].map(t=>[t.q+':'+t.r,t]));
const source={get:k=>index.get(k.replace(',',':'))};
const coast=shoreProfile([land,...waters],source,pos,rad);
assert.equal(coast.edges,6);
const corner=[p.x+Math.cos(Math.PI/6)*rad,p.y+rad*.5];
assert(Math.abs(coast.distanceAt(...corner,true))<1e-8);
const rounded=coast.roundedAt(...corner,true);
assert(rounded>.2&&rounded<5,'rounded cap should cut back the sharp land corner');
assert.equal(coast.roundedAt(...corner,true),coast.roundedAt(...corner,false));
const middle=[p.x+dist/2,p.y];
assert(Math.abs(coast.roundedAt(...middle,true))<1e-8);
// Adjacent caps should meet the crossing smoothly instead of leaving
// a straight hex side between two short bends.
for(const sign of [-1,1]){
  const samples=Array.from({length:36},(_,i)=>coast.roundedAt(middle[0],middle[1]+sign*i*.5,true));
  assert(samples[16]>.25&&samples[16]<1.6);
  for(let i=1;i<samples.length;i++){
    assert(samples[i]>=samples[i-1]-1e-7&&samples[i]-samples[i-1]<.29);
  }
}
assert(coast.roundedAt(p.x,p.y,false)<0);
assert(coast.roundedAt(p.x+dist,p.y,true)>20);
const hidden=waters.map(t=>({...t,hidden:true})),fog=shoreProfile([land,...hidden],{get:k=>hidden.find(t=>t.q+','+t.r===k)},pos,rad);
assert.equal(fog.edges,0);assert.equal(fog.roundedAt(...middle,false),-120);
const curves=roundCoastEdges([{ax:95,az:0,bx:100,bz:0},{ax:0,az:0,bx:0,bz:6}],100);
assert.equal(curves.length,6);
assert(curves.slice(0,5).every(e=>e.ax>=95&&e.bx>=95),'no segment must cut across the wrapped map');
assert.equal(curves[4].bx-100,curves[5].ax);assert(Math.abs(curves[4].bz-curves[5].az)<1e-9);
const wrapped=shoreProfile([land,...waters],source,pos,rad,dist*4);
assert(Math.abs(wrapped.roundedAt(corner[0]+dist*4,corner[1],true)-rounded)<1e-8);
console.log('Soft shore: rounded corner, continuous signed transition, hidden tiles, and wrap seam passed',rounded);

// A land edge outside the old one-hex copy apron is still the nearest
// shore on both sides of the wrap; the water must not jump to deep ocean.
const cylinder=480,edgeLeft=75-dist*.5;
const seamLand={id:10,q:0,r:0,terrain:'grass'},seamWater={id:11,q:1,r:0,terrain:'ocean'};
const seamTiles=[seamLand,seamWater],seamIndex={get:k=>seamTiles.find(t=>t.q+','+t.r===k)};
const seamPos=t=>({x:edgeLeft+cylinder-77+t.q*dist,y:90});
const basin=shoreProfile(seamTiles,seamIndex,seamPos,rad,cylinder);
const low=basin.distanceAt(edgeLeft-.25,90,true),high=basin.distanceAt(edgeLeft+.25,90,true);
assert(low>40&&high<55);
assert(Math.abs(high-low-.5)<1e-6);
for(const offset of [-2,-1,1,2])assert(Math.abs(basin.distanceAt(edgeLeft+.25+offset*cylinder,90,true)-high)<1e-6);
console.log('A shore farther than one hex still grades continuously through every world copy');

// A channel on the q axis has water continuing both ways, with land on
// opposite sides. Cover its centerline and don't fill the neighboring coast.
const map=new Map(),tile=(q,r)=>map.get(q+':'+r);
for(let q=-3;q<=3;q++)for(let r=-2;r<=2;r++)map.set(q+':'+r,{id:(q+3)*5+r+2,q,r,water:r===0,hidden:false});
const around=t=>DIRECTIONS.map(([dq,dr])=>tile(t.q+dq,t.r+dr));
const channel=narrowPassageField([...map.values()],around,pos);
assert(channel.channelSegments>=5);
for(let x=75-2*dist;x<=75+2*dist;x+=.75)assert(channel.sample(x,90)>.99,'one hex channel must preserve a continuous visual centerline');
assert.equal(channel.sample(75,110),0);
const fogged=narrowPassageField([...map.values()].map(t=>({...t,hidden:!t.water})),t=>around(t).map(n=>n&&({...n,hidden:!n.water})),pos);
assert.equal(fogged.channelSegments,0);assert.equal(fogged.sample(75,90),0);
console.log('Narrow visible strait stays open continuously; adjacent land and unrevealed shore stay untouched');
