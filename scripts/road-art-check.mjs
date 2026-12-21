import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
const hooks=registerHooks({resolve(specifier,context,next){
  if(specifier==='/rules.mjs')return next(new URL('../src/rules.mjs',import.meta.url).href,context);
  return next(specifier,context);
}});
const {DIRECTIONS}=await import('../src/rules.mjs');
const {visibleRiverEdges}=await import('../src/river-network.mjs');
const {createRoadArt,tunnelMouths}=await import('../web/road-art.js');
const {structureTileKey}=await import('../web/map-render-cache.js');
const THREE=await import('../web/vendor/three/three.module.js');
hooks.deregister();

const spacing=Math.sqrt(3)*35,width=12,period=width*spacing,left=75-spacing/2;
const tile=(id,q,r,attrs)=>({id,q,r,terrain:'grass',road:true,riverEdges:[],...attrs});
const at=t=>({x:75+spacing*(t.q+t.r*.5),y:90+52.5*t.r});
const ground=(x,z)=>4+Math.sin(x/20)*3+Math.sin(z/80)*5;
const fixture=[
  tile(0,2,2),tile(1,3,2),tile(2,4,2,{riverEdges:[0]}),tile(3,5,2,{riverEdges:[3]}),
  tile(4,3,3),tile(5,3,4),tile(6,4,4,{railroad:true}),tile(7,5,4,{railroad:true}),
  tile(8,6,4,{railroad:true}),tile(9,7,4,{hidden:true}),tile(10,5,5,{roadPillaged:true}),tile(11,4,5,{terrain:'coast'}),
];
const index=new Map(fixture.map(t=>[`${t.q},${t.r}`,t]));
const renderer={position:at,index,surfaceHeight:ground};
const group=new THREE.Group(),art=createRoadArt(renderer,{roadAllowed:()=>true},0,left);
art.network(fixture);art.finish(group);
const {roadArtStats:s}=renderer;
assert(s.curves>0&&s.junctions>0&&s.riverCrossings===1&&s.railLinks===2);
assert.equal(s.wrapLinks,0);
const all=group.children.flatMap(m=>{
  assert(m.name==='terrain-roads'&&m.receiveShadow&&!m.castShadow);
  assert.equal(m.geometry.attributes.position.count,m.geometry.attributes.roadPaint.count);
  assert(m.geometry.attributes.roadPaint.array.every(Number.isFinite));
  const attr=m.geometry.attributes.position,p=m.geometry.attributes.roadPaint;
  return Array.from({length:attr.count},(_,i)=>[attr.getX(i),attr.getY(i),attr.getZ(i),p.getZ(i)]);
});
assert(all.length>100);
for(const [x,y,z,k]of all){
  assert(Number.isFinite(x+y+z+k));
  const lift=y-ground(x,z);
  assert(lift>.45&&lift<1.51,'decal stays on the sampled slope or raised bridge approach');
  if(k===2)assert(Math.abs(z-at(fixture[2]).y)<2.6);
  for(const id of [9,10,11]){
    const p=at(fixture[id]);
    assert(Math.hypot(x-p.x,z-p.y)>27,'not drawn onto hidden, pillaged, or water tile');
  }
}
const bridgeLeft=at(fixture[2]),bridgeRight=at(fixture[3]),mid=(bridgeLeft.x+bridgeRight.x)*.5;
assert(all.some(([x,y,z,k])=>k===2&&Math.abs(x-mid)<.001&&y-ground(x,z)>1.45));
assert(all.some(([x,y,z,k])=>k===1&&x>at(fixture[6]).x),'rail palette used on the same ground batch');
assert.notEqual(structureTileKey(fixture[2]),structureTileKey({...fixture[2],riverEdges:[]}));
assert.equal(structureTileKey(fixture[2]),structureTileKey({...fixture[2],variant:123}));

// A working road can be paved by a nearby modern district, but not by
// another owner's district, a remembered building or an unobserved one.
const accessRoad=tile(0,0,0,{owner:0}),gate=tile(1,1,0,{owner:0});
const factory=tile(2,0,1,{road:false,owner:0,district:{item:'industrial',city:3}});
const suburb=[accessRoad,gate,factory],city={visualEra:5,owner:0};
function paved(){
  const group=new THREE.Group();
  const art=createRoadArt({...renderer,index:new Map(suburb.map(t=>[`${t.q},${t.r}`,t])),
    citiesById:new Map([[3,city]])},{roadAllowed:()=>true},0,left);
  art.network(suburb);art.finish(group);
  return group.children.some(m=>m.geometry.attributes.roadPaint.getZ(0)===6);
}
assert(paved());
city.remembered=true;assert(!paved());city.remembered=false;
factory.visible=false;assert(!paved());factory.visible=true;
gate.owner=1;assert(!paved());
assert.notEqual(structureTileKey(accessRoad),structureTileKey({...accessRoad,visible:false}));
assert.notEqual(structureTileKey(accessRoad),structureTileKey({...accessRoad,owner:1}));

// buildTunnel marks the mountain as a road as well. Through traffic must
// disappear into both mouths instead of drawing a road across the summit.
const ridge=tile(0,4,4,{terrain:'mountain',tunnel:true});
const pass=[ridge,tile(1,4,5),tile(2,4,3),tile(3,5,4,{roadPillaged:true}),tile(4,3,4,{hidden:true})];
const alpine={...renderer,index:new Map(pass.map(t=>[`${t.q},${t.r}`,t]))};
const approach=createRoadArt(alpine,{roadAllowed:()=>true},0,left),slopes=new THREE.Group();
approach.network(pass);approach.finish(slopes);
const portals=tunnelMouths(alpine,ridge);
assert.equal(portals.length,2);
const approachPoints=slopes.children.flatMap(m=>{
  const p=m.geometry.getAttribute('position');
  return Array.from({length:p.count},(_,i)=>[p.getX(i),p.getZ(i)]);
});
assert(approachPoints.every(([x,z])=>Math.hypot(x-at(ridge).x,z-at(ridge).y)>20));
for(const mouth of portals){
  assert(approachPoints.some(([x,z])=>Math.hypot(x-mouth.x,z-mouth.z)<3));
}
console.log('PASS tunnel approaches reach both portals without painting over the summit');

// Confirm that gameplay direction d maps to the actual visual river edge
// and that road and river midpoints coincide on all six hex sides.
for(const [d,[dq,dr]]of DIRECTIONS.entries()){
  const a=tile(0,4,4,{riverEdges:[d]}),b=tile(1,4+dq,4+dr,{riverEdges:[(d+3)%6]});
  const {vertices,edges}=visibleRiverEdges({tiles:[a,b],riverVersion:2});
  assert.equal(edges.length,1);assert.equal(edges[0].tiles.length,2);
  const pa=at(a),pb=at(b),va=vertices.get(edges[0].a),vb=vertices.get(edges[0].b);
  assert(Math.abs((pa.x+pb.x)*.5-(75+35*(va.x+vb.x)*.5))<1e-6);
  assert(Math.abs((pa.y+pb.y)*.5-(90+35*(va.z+vb.z)*.5))<1e-6);
}

// Contact samples represent the real painted channel (including a wrapped
// nearby fragment), then shift the physical centre of the bridge deck.
const {createRiverContactIndex,roadRiverCrossing}=await import('../web/river-contact.js');
const contact=createRiverContactIndex(120);
contact.add({x:54,z:30,nx:4,nz:0},{x:54,z:46,nx:5,nz:0});
contact.add({x:43,z:39,nx:0,nz:4},{x:63,z:39,nx:0,nz:4});
assert.deepEqual(roadRiverCrossing(contact.query,{x:50,z:40},{x:1,z:0}),{x:54,z:40,halfDeck:6.125});
assert.deepEqual(roadRiverCrossing(contact.query,{x:170,z:40},{x:-1,z:0}),{x:174,z:40,halfDeck:6.125});
assert.equal(roadRiverCrossing(contact.query,{x:100,z:40},{x:1,z:0}),null);
assert.equal(contact.query(80,80,0,0,999),null,'search radius is bounded even with an invalid caller');

// The split edge sits at the map-copy boundary; projected endpoints coincide
// after undoing the cylindrical X shift, not across the middle of the board.
const pair=[tile(0,0,0),tile(1,width-1,0)];
const wrapIndex=new Map([['-1,0',pair[1]],[`${width},0`,pair[0]]]);
const wrapRenderer={position:at,index:wrapIndex,surfaceHeight:()=>0};
const wrapGroup=new THREE.Group(),wrap=createRoadArt(wrapRenderer,{roadAllowed:()=>true},period,left);
wrap.network(pair);wrap.finish(wrapGroup);
assert.equal(wrapRenderer.roadArtStats.wrapLinks,1);
const verts=wrapGroup.children.flatMap(m=>Array.from(m.geometry.attributes.position.array));
const xx=verts.filter((_,i)=>i%3===0);
assert(xx.some(x=>Math.abs(x-left)<.01)&&xx.some(x=>Math.abs(x-left-period)<.01));
assert(xx.every(x=>x<=left+spacing*.501||x>=left+period-spacing*.501));
console.log('PASS painted road junction/curves and rail, slope-following bridge, circular seam, and hidden/pillaged/water exclusions');
