// Build the same Three.js terrain meshes as the game without a WebGL context,
// and compare production tile picking against raycasts on the actual geometry.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
const root=pathToFileURL(process.cwd()+'/').href;
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){if(s.startsWith('/')&&!s.startsWith('//')&&s.endsWith('.mjs')&&!s.startsWith('/workspace'))return n(${JSON.stringify(root)}+'src'+s,c);return n(s,c);}`));
globalThis.Path2D=class Path2D{};
const {MapRenderer}=await import('../web/map3d.js'),THREE=await import('../web/vendor/three/three.module.js');
const {terrainProfile,interiorRelief,TERRAIN_TRIANGLES,wetlandSite,reliefSteps}=await import('../web/terrain-relief.js');
const {surfaceDetail}=await import('../web/terrain-art.js');
const mountain={terrain:'mountain',row:12};
const wet=surfaceDetail(mountain,[{terrain:'grass',feature:'forest'},{terrain:'grass'}],25);
const dry=surfaceDetail(mountain,[{terrain:'desert'},{terrain:'desert'}],25);
const cold=surfaceDetail(mountain,[{terrain:'snow'},{terrain:'tundra'}],25);
assert(wet[2]>.9&&dry[2]<.1&&dry[3]===0,'wet and desert mountains need different vegetation');
assert(cold[3]>.8&&cold[2]<.15,'snow/tundra foothills must lower the snowline');
assert(surfaceDetail({...mountain,row:0},[],25)[3]>.75,'high latitudes need a lower snowline without known foothills');
assert.deepEqual(surfaceDetail(mountain,[{terrain:'snow',hidden:true},{terrain:'desert'}],25),dry,'hidden terrain cannot affect mountain vegetation or snowline');
const fen={id:44,terrain:'grass',riverEdges:[0]};
const shore={terrain:'coast'};
assert(wetlandSite(fen,[shore]));
assert.equal(wetlandSite(fen,[{...shore,hidden:true}]),wetlandSite(fen,[]),'an undiscovered coast cannot feed a pond');
for(const change of [{road:true},{district:{item:'campus'}},{improvement:'farm'},{resource:'wheat'},{cityId:0},{hill:true},{hidden:true}]){
  assert(!wetlandSite({...fen,...change},[shore]),'sedge overlaps a reserved site '+JSON.stringify(change));
}
const W=10,H=8,R=35,SY=.6,COS=.8,TILE_X=R*Math.sqrt(3),PERIOD=W*TILE_X;
const tiles=Array.from({length:W*H},(_,id)=>{const row=Math.floor(id/W),col=id%W;return{id,row,col,q:col-Math.floor(row/2),r:row,terrain:'grass',visible:true,hill:false,variant:id};});
const at=(row,col)=>tiles[row*W+col];
for(const [r,c] of [[1,4],[2,3],[2,4],[2,6],[3,3],[2,9],[2,0],[4,5]])at(r,c).hill=true;
for(const [r,c] of [[2,5],[3,4],[3,5],[4,4],[1,9],[1,0]])at(r,c).terrain='mountain';
for(const [r,c] of [[0,3],[0,4],[1,3],[4,6]])at(r,c).terrain='coast';
for(const c of [0,1,W-1])at(6,c).terrain='desert';
at(2,3).ruin=true;
at(3,6).archaeology='antiquity';
Object.assign(at(5,5),{feature:'forest',road:true});
at(6,7).hidden=true;
at(6,6).visible=false;
const renderer=Object.assign(Object.create(MapRenderer.prototype),{game:{map:{width:W,height:H,wrapX:true,tiles},cities:[]},width:1000,height:680,zoom:1.98,cam:{x:316,y:220},terrainGroup:new THREE.Group(),terrainTexture:new THREE.Texture(),waterTexture:new THREE.Texture(),waterDepths:new Map(),renderOffset:0,index:new Map(),gpu:{shadowMap:{}},mapFx:{water:2,contact:0,blend:2},wrapWorld:true,buildResources(){}});
tiles.forEach(t=>renderer.indexTile(t));
renderer.volcanoes=new Set([at(1,0).id]);
const groundMeshes=()=>renderer.terrainGroup.children.filter(m=>m.name==='terrain-ground');
function measuredBuild(changes,localSurface=false){
  const before=new Set(groundMeshes()),samples=new Map();
  // Only measure mesh construction. Trees also sample the surface after the
  // renderer has indexed the ground ranges.
  renderer.groundVertexHeight=function(tile,...args){
    samples.set(tile.id,(samples.get(tile.id)||0)+1);
    return MapRenderer.prototype.groundVertexHeight.call(this,tile,...args);
  };
  renderer.indexFogRanges=function(){
    delete this.groundVertexHeight;
    return MapRenderer.prototype.indexFogRanges.call(this);
  };
  try{renderer.buildTerrain(changes,false,localSurface);}
  finally{delete renderer.groundVertexHeight;delete renderer.indexFogRanges;}

  for(const t of tiles){
    if(t.hidden){
      assert(!renderer.fogRanges.has(t.id)&&!samples.has(t.id),'hidden terrain geometry leaked');
      continue;
    }
    const ranges=renderer.fogRanges.get(t.id),profile=renderer.reliefProfiles.get(t.id);
    const n=profile.shoreSteps??reliefSteps(profile);
    const count=ranges.reduce((sum,{end,start})=>sum+end-start,0);
    assert.equal(count,18*n*n,'incomplete triangle stream for tile '+t.id);
    // A partial rebuild can sample extra neighbors for normal smoothing.
    // Check those too. A sector of n² triangles has (n+1)(n+2)/2 vertices.
    if(!changes||samples.has(t.id)||ranges.some(({mesh})=>!before.has(mesh))){
      assert.equal(samples.get(t.id),6*(n+1)*(n+2)/2,'one evaluation per distinct sector vertex on tile '+t.id);
    }
  }
}
measuredBuild();
const vent=renderer.position(at(1,0)),floor=renderer.heightAt(at(1,0));
assert(renderer.surfaceHeight(vent.x+10,vent.y)>floor+4,'a vent needs a raised rim, including at the wrap seam');
assert.equal(renderer.surfaceHeight(vent.x,vent.y),floor);
const meshes=groundMeshes();
assert.equal(meshes.length,4,'fixture spans four ground chunks');

assert(meshes.every(m=>m.geometry.getAttribute('surfaceDetail').itemSize===4),'terrain meshes must carry wetness and coldness');
// A shared edge can be watertight and still draw a dark comb if the
// high-resolution side shades intermediate vertices independently.
function eastEdge(t,x){
  const line=new Map();
  for(const mesh of meshes){
    const {position,normal,tileId}=mesh.geometry.attributes;
    for(let i=0;i<position.count;i++){
      if(tileId.getX(i)!==t.id||Math.abs(position.getX(i)-x)>.001)continue;
      line.set(position.getZ(i),new THREE.Vector3().fromBufferAttribute(normal,i));
    }
  }
  return [...line].sort((a,b)=>a[0]-b[0]);
}
const boundary=renderer.position(at(2,5)).x+TILE_X/2;
const fine=eastEdge(at(2,5),boundary),coarse=eastEdge(at(2,6),boundary);
assert(fine.length>coarse.length&&coarse.length>1);
for(const [z,normal] of fine){
  const j=Math.max(1,coarse.findIndex(([end])=>end>=z));
  const [a,n]=coarse[j-1],[b,m]=coarse[j];
  assert(normal.distanceTo(n.clone().lerp(m,(z-a)/(b-a)).normalize())<.0001,'normal seam at a mountain foot');
}
for(const mesh of meshes){
  const {normal,waterData}=mesh.geometry.attributes;
  for(let i=0;i<normal.count;i++)if(waterData.getX(i)===1)
    assert(normal.getY(i)>.9999,'the cliff normal must not tilt the sea at the coast');
}
const hillHeights=[at(2,3),at(2,4),at(2,6)].map(t=>renderer.heightAt(t));
const mountainHeights=[at(2,5),at(3,4),at(3,5),at(4,4)].map(t=>renderer.heightAt(t));
assert(Math.min(...hillHeights)>9&&Math.max(...hillHeights)-Math.min(...hillHeights)>1);
assert(Math.max(...mountainHeights)-Math.min(...mountainHeights)>8);
assert(Math.min(...mountainHeights)>Math.max(...hillHeights)+12);
assert.equal(renderer.heightAt(at(0,3)),0);
for(const site of [at(2,3),at(3,6)]){
  const p=renderer.position(site),center=renderer.heightAt(site);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,y=renderer.surfaceHeight(p.x+16*Math.cos(a),p.y+14*Math.sin(a));
    assert(y<center+1.6&&y>center-4,'land must clear the stone arch and meet the buried skirt');
  }
}
const road=at(5,5),roadCenter=renderer.position(road);
const trees=renderer.lightingCasters.trees.get(road.id);
assert(trees.length>0,'leave roadside cover');
for(const tree of trees)for(let i=0;i<3;i++){
  const a=i*Math.PI/3;
  assert(Math.abs((tree.x-roadCenter.x)*Math.sin(a)-(tree.z-roadCenter.y)*Math.cos(a))>5,'tree trunk on a road');
}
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
    maxCpuMeshDelta=Math.max(maxCpuMeshDelta,Math.abs(cy-renderer.surfaceHeight(cx,cz)));
  }
}
assert(maxCpuMeshDelta<.002,`CPU sampling disagrees with mesh: ${maxCpuMeshDelta}`);
for(const site of [at(1,0),at(6,0)]){
  const p=renderer.position(site);
  for(let j=0;j<20;j++){
    const x=p.x+8+j*.022,z=p.y+3;
    assert(Math.abs(renderer.surfaceHeight(x,z)-renderer.surfaceHeightOn(site,x,z))<1e-8,'nearby roots on a slope must not share a quantised height');
  }
}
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

// A no-op rebuild must preserve primitive order and every attribute, including
// seam normals. Chunk order in the scene can change when a mesh is replaced.
const original=new Map(meshes.map(mesh=>[mesh.userData.spatialChunk,mesh]));
assert.equal(original.size,meshes.length);
for(const local of [true,false]){
  measuredBuild([at(2,4).id],local);
  const rebuilt=groundMeshes();
  assert.deepEqual(new Set(rebuilt.map(m=>m.userData.spatialChunk)),new Set(original.keys()));
  assert.equal(rebuilt.length,original.size);
  assert.equal(rebuilt.filter(m=>!meshes.includes(m)).length,local?1:original.size);
  for(const mesh of rebuilt){
    const key=mesh.userData.spatialChunk,attrs=mesh.geometry.attributes;
    const expected=original.get(key).geometry.attributes;
    assert.deepEqual(Object.keys(attrs),Object.keys(expected));
    for(const [name,attr] of Object.entries(expected)){
      assert(isDeepStrictEqual(attrs[name].array,attr.array),`changed ${name} in chunk ${key} (local=${local})`);
    }
  }
}
renderer.mapFx.water=0;
measuredBuild();
assert.equal(renderer.fogRanges.get(at(0,3).id).reduce((sum,{end,start})=>sum+end-start,0),6*4*3);
assert(!renderer.fogRanges.has(at(6,7).id));
renderer.mapFx.water=2;
console.log(JSON.stringify({hillHeights,mountainHeights,sharedSaddle:lift,wrapSamples:samples,maxWrapDelta,maxCpuMeshDelta,comparisons,ridgeHits}));

// A bank-to-bank quad can pass the vertex test and still disappear under a
// convex ridge. Sample the interiors again after adding a local foundation.
const bend=at(3,3);
bend.riverEdges=[0,1,2];
renderer.game.map.riverVersion=2;
function riverFit(){
  let count=0,area=0;
  for(const mesh of renderer.terrainGroup.children){
    if(mesh.name!=='river-channel-and-banks')continue;
    const a=mesh.geometry.attributes.position;
    for(let i=0;i<a.count;i+=3){
      const x=(a.getX(i)+a.getX(i+1)+a.getX(i+2))/3,z=(a.getZ(i)+a.getZ(i+1)+a.getZ(i+2))/3;
      const y=(a.getY(i)+a.getY(i+1)+a.getY(i+2))/3;
      renderer._surfaceCache.clear();
      const gap=y-renderer.surfaceHeight(x,z);
      assert(Math.abs(gap-.28)<.002,`river leaves the ground at ${x},${z}: ${gap}`);
      area+=Math.abs((a.getX(i+1)-a.getX(i))*(a.getZ(i+2)-a.getZ(i))-
        (a.getX(i+2)-a.getX(i))*(a.getZ(i+1)-a.getZ(i)))/2;
      count++;
    }
  }
  assert(count>0&&area>400,'the bend must not lose its water');
  return {count,area};
}
renderer.buildTerrain();
const initial=riverFit();
bend.improvement='farm';
renderer.buildTerrain([bend.id]);
const partial=riverFit();
const terraces=renderer.reliefProfiles.get(bend.id).terrace;
assert(terraces,'a cultivated river hillside must be terraced');
const benchShape=()=>{
  const heights=[];
  for(const mesh of renderer.terrainGroup.children)if(mesh.name==='terrain-ground'){
    const {position,tileId,fishData}=mesh.geometry.attributes;
    for(let i=0;i<position.count;i+=3)if(tileId.getX(i)===bend.id){
      assert(fishData.getZ(i)<=-101);
      const center=axis=>(position[axis](i)+position[axis](i+1)+position[axis](i+2))/3;
      const y=center('getY');
      assert(Math.abs(y-renderer.surfaceHeightOn(bend,center('getX'),center('getZ')))<.002);
      heights.push(y);
    }
  }
  return heights;
};
const shelves=benchShape();
assert(shelves.length>200&&Math.max(...shelves)-Math.min(...shelves)>3);
renderer.buildTerrain();
assert.deepEqual(riverFit(),partial);
assert.deepEqual(benchShape(),shelves);
bend.pillaged=true;renderer.buildTerrain([bend.id]);
assert(!renderer.reliefProfiles.get(bend.id).terrace);
bend.pillaged=false;renderer.buildTerrain([bend.id]);
assert.deepEqual(benchShape(),shelves);
assert(Math.abs(initial.area-partial.area)<.01,'changing a bank must not move the river');
console.log('PASS river interiors follow steep folds through partial and full terrain rebuilds');
