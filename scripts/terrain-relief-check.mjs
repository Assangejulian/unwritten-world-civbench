// Build the same Three.js terrain meshes as the game without a WebGL context,
// and compare production tile picking against raycasts on the actual geometry.
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
const root=pathToFileURL(process.cwd()+'/').href;
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){if(s.startsWith('/')&&!s.startsWith('//')&&s.endsWith('.mjs')&&!s.startsWith('/workspace'))return n(${JSON.stringify(root)}+'src'+s,c);return n(s,c);}`));
globalThis.Path2D=class Path2D{};
const {MapRenderer}=await import('../web/map3d.js'),THREE=await import('../web/vendor/three/three.module.js');
const {terrainProfile,interiorRelief,TERRAIN_TRIANGLES}=await import('../web/terrain-relief.js');
const {surfaceDetail}=await import('../web/terrain-art.js');
const mountain={terrain:'mountain',row:12};
const wet=surfaceDetail(mountain,[{terrain:'grass',feature:'forest'},{terrain:'grass'}],25);
const dry=surfaceDetail(mountain,[{terrain:'desert'},{terrain:'desert'}],25);
const cold=surfaceDetail(mountain,[{terrain:'snow'},{terrain:'tundra'}],25);
assert(wet[2]>.9&&dry[2]<.1&&dry[3]===0,'wet and desert mountains need different vegetation');
assert(cold[3]>.8&&cold[2]<.15,'snow/tundra foothills must lower the snowline');
assert(surfaceDetail({...mountain,row:0},[],25)[3]>.75,'high latitudes need a lower snowline without known foothills');
assert.deepEqual(surfaceDetail(mountain,[{terrain:'snow',hidden:true},{terrain:'desert'}],25),dry,'hidden terrain cannot affect mountain vegetation or snowline');
const W=10,H=8,R=35,SY=.6,COS=.8,TILE_X=R*Math.sqrt(3),PERIOD=W*TILE_X;
const tiles=Array.from({length:W*H},(_,id)=>{const row=Math.floor(id/W),col=id%W;return{id,row,col,q:col-Math.floor(row/2),r:row,terrain:'grass',visible:true,hill:false,variant:id};});
const at=(row,col)=>tiles[row*W+col];
for(const [r,c] of [[1,4],[2,3],[2,4],[2,6],[3,3],[2,9],[2,0],[4,5]])at(r,c).hill=true;
for(const [r,c] of [[2,5],[3,4],[3,5],[4,4],[1,9],[1,0]])at(r,c).terrain='mountain';
for(const [r,c] of [[0,3],[0,4],[1,3],[4,6]])at(r,c).terrain='coast';
at(6,7).hidden=true;
at(6,6).visible=false;
const renderer=Object.assign(Object.create(MapRenderer.prototype),{game:{map:{width:W,height:H,wrapX:true,tiles},cities:[]},width:1000,height:680,zoom:1.98,cam:{x:316,y:220},terrainGroup:new THREE.Group(),terrainTexture:new THREE.Texture(),waterTexture:new THREE.Texture(),waterDepths:new Map(),renderOffset:0,index:new Map(),gpu:{shadowMap:{}},mapFx:{water:2,contact:0,blend:2},wrapWorld:true,buildResources(){}});
tiles.forEach(t=>renderer.indexTile(t));
// Count each height evaluation in this treeless, river-free fixture.
// A sector of n² triangles needs (n+1)(n+2)/2 samples, not 3n².
let sampled=0;
const originalHeight=renderer.groundVertexHeight;
function measuredBuild(changes){
  sampled=0;
  renderer.groundVertexHeight=function(...args){sampled++;return originalHeight.apply(this,args);};
  try{renderer.buildTerrain(changes);}finally{delete renderer.groundVertexHeight;}
  let expected=0;
  for(const ranges of renderer.fogRanges.values()){
    const count=ranges.reduce((sum,{end,start})=>sum+end-start,0);
    const n=Math.sqrt(count/18);
    assert(Number.isInteger(n)&&n>=1&&n<=4,'incomplete triangle stream for a visible tile');
    expected+=6*(n+1)*(n+2)/2;
  }
  assert.equal(sampled,expected,'only one terrain evaluation per distinct sector vertex');
}
measuredBuild();
const meshes=renderer.terrainGroup.children.filter(m=>m.name==='terrain-ground');
assert(meshes.length);
assert(meshes.every(m=>m.geometry.getAttribute('surfaceDetail').itemSize===4),'terrain meshes must carry wetness and coldness');
const hillHeights=[at(2,3),at(2,4),at(2,6)].map(t=>renderer.heightAt(t));
const mountainHeights=[at(2,5),at(3,4),at(3,5),at(4,4)].map(t=>renderer.heightAt(t));
assert(Math.min(...hillHeights)>9&&Math.max(...hillHeights)-Math.min(...hillHeights)>1);
assert(Math.max(...mountainHeights)-Math.min(...mountainHeights)>8);
assert(Math.min(...mountainHeights)>Math.max(...hillHeights)+12);
assert.equal(renderer.heightAt(at(0,3)),0);
assert([...renderer.cornerVertices.values()].filter(v=>v.water).every(v=>v.height===0),'coastline no longer meets sea level');
const cornerKey=(x,z)=>`${Math.round(x*100)},${Math.round(z*100)}`;
const level=renderer.position(at(5,1));
assert.equal(renderer.cornerVertices.get(cornerKey(level.x+TILE_X/2,level.y+R/2)).height,3,'non-river lowlands should not be trench-cut');
const hillCenter=renderer.position(at(2,3)),crossX=hillCenter.x+TILE_X/2,crossZ=hillCenter.y;
const lift=renderer.surfaceHeight(crossX,crossZ);
assert(lift>8,'adjacent hills need a raised saddle between them, not separate flat-footed lumps');
renderer._surfaceCache.clear();
const h1=renderer.surfaceHeight(crossX-.005,crossZ);renderer._surfaceCache.clear();
const h2=renderer.surfaceHeight(crossX+.005,crossZ);
assert(Math.abs(h1-h2)<.025,'neighboring slopes split at their common edge');
assert.equal(renderer.fogRanges.get(at(6,7).id),undefined,'hidden terrain geometry leaked');
assert.ok(Math.abs(renderer.fogRanges.get(at(6,6).id)[0].mesh.geometry.getAttribute('surfaceLight').getX(renderer.fogRanges.get(at(6,6).id)[0].start)-.62)<1e-6);
assert.equal(TERRAIN_TRIANGLES[4].length*6,96);
const profile=terrainProfile(at(2,4),[at(2,5)]);
for(let i=0;i<=10;i++)assert.equal(interiorRelief(profile,i/10,1-i/10,1,2,R),0,'interior detail must vanish at shared borders');
assert.equal(interiorRelief(profile,0,0,0,0,R),0,'contact anchor must match center height');
// Seam edges and drainage align with the CPU surface used by roads/units.
let maxWrapDelta=0,samples=0;
for(let r=0;r<H;r++)for(const c of [0,W-1]){const t=at(r,c),p=renderer.position(t);for(const [dx,dz] of [[0,0],[-13,-14],[16,5],[-TILE_X/2+.03,2],[TILE_X/2-.03,2]]){
  const ground=renderer.surfaceHeight(p.x+dx,p.y+dz);
  maxWrapDelta=Math.max(maxWrapDelta,Math.abs(ground-renderer.surfaceHeight(p.x+dx+(c? -PERIOD:PERIOD),p.y+dz)));samples++;
}}
assert(maxWrapDelta<1e-8,`wrapped surface mismatch ${maxWrapDelta}`);
let maxCpuMeshDelta=0;
for(const mesh of meshes){
  const pos=mesh.geometry.getAttribute('position');
  for(let i=0;i<pos.count;i+=3){
    const cx=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3,cz=(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3,cy=(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3;
    // Query once per bin: this check compares the unquantized triangle surface.
    renderer._surfaceCache.clear();
    maxCpuMeshDelta=Math.max(maxCpuMeshDelta,Math.abs(cy-renderer.surfaceHeight(cx,cz)));
  }
}
assert(maxCpuMeshDelta<.002,`CPU sampling disagrees with mesh: ${maxCpuMeshDelta}`);
const camera=new THREE.OrthographicCamera(-renderer.width/(2*renderer.zoom),renderer.width/(2*renderer.zoom),renderer.height/(2*renderer.zoom),-renderer.height/(2*renderer.zoom),.1,5000);
camera.position.set(renderer.cam.x,2400*SY,renderer.cam.y+2400*COS);camera.lookAt(renderer.cam.x,0,renderer.cam.y);camera.updateProjectionMatrix();camera.updateMatrixWorld();
const ray=new THREE.Raycaster(),ptr=new THREE.Vector2();
let comparisons=0,ridgeHits=0;
for(let y=1.75;y<renderer.height;y+=13.7)for(let x=2.33;x<renderer.width;x+=17.39){
  ptr.set(x/renderer.width*2-1,1-y/renderer.height*2);ray.setFromCamera(ptr,camera);
  const hit=ray.intersectObjects(meshes,false)[0];if(!hit)continue;
  const actual=hit.object.geometry.getAttribute('tileId').getX(hit.face.a);
  assert.equal(renderer.pick(x,y)?.id,actual,`screen pixel ${x},${y} got the wrong foreground tile`);
  assert.equal(renderer.pick(x+PERIOD*renderer.zoom,y)?.id,actual,'wrapped pick differs');
  comparisons++;
  if(tiles[actual].terrain==='mountain')ridgeHits++;
}
assert(comparisons>1200&&ridgeHits>110);
// All fixture tiles fit in a single chunk. An unchanged partial rebuild
// must return every channel in its original primitive order, not just height.
const original=meshes[0].geometry.attributes;
assert.equal(meshes.length,1);
measuredBuild([at(2,4).id]);
const partial=renderer.terrainGroup.children.find(m=>m.name==='terrain-ground').geometry.attributes;
assert.deepEqual(Object.keys(partial),Object.keys(original));
for(const [name,attr] of Object.entries(original))assert.deepEqual(partial[name].array,attr.array,name);
renderer.mapFx.water=0;
measuredBuild();
assert.equal(renderer.fogRanges.get(at(0,3).id)[0].end-renderer.fogRanges.get(at(0,3).id)[0].start,6*4*3);
assert(!renderer.fogRanges.has(at(6,7).id));
console.log(JSON.stringify({hillHeights,mountainHeights,sharedSaddle:lift,wrapSamples:samples,maxWrapDelta,maxCpuMeshDelta,comparisons,ridgeHits}));
