// Build the same Three.js terrain meshes as the game without a WebGL context,
// and compare production tile picking against raycasts on the actual geometry.
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
const root=pathToFileURL(process.cwd()+'/').href;
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){if(s.startsWith('/')&&!s.startsWith('//')&&s.endsWith('.mjs')&&!s.startsWith('/workspace'))return n(${JSON.stringify(root)}+'src'+s,c);return n(s,c);}`));
globalThis.Path2D=class Path2D{};
const {MapRenderer}=await import('../web/map3d.js'),THREE=await import('../web/vendor/three/three.module.js');
const {terrainProfile,interiorRelief,TERRAIN_TRIANGLES,TERRAIN_FANS,wetlandSite,headlandHeight,reliefSteps}=await import('../web/terrain-relief.js');
const {surfaceDetail,pineGeometry,leafGeometry,screeGeometry,vergeGeometry}=await import('../web/terrain-art.js');
const {soilReliefTexture}=await import('../web/soil-relief.js');
{
  for(const biome of ['grass','plains','tundra']){
    const ring=Array.from({length:6},(_,id)=>({id,terrain:biome}));
    const tile=Array.from({length:20},(_,id)=>({id,terrain:biome})).find(t=>terrainProfile(t,ring).fold);
    assert.ok(tile,'missing lowland variation in '+biome);
    const p=terrainProfile(tile,ring);
    assert.equal(reliefSteps(p),2);
    assert.equal(interiorRelief(p,0,0,0,0,24),0);
    for(let i=0;i<=10;i++)assert.equal(interiorRelief(p,i/10,1-i/10,12,12,24),0);
    const samples=[0,1,2,3,4,5].map(i=>interiorRelief(p,.5,0,12*Math.sin(i*Math.PI/3),12*Math.cos(i*Math.PI/3),24));
    assert(Math.max(...samples)-Math.min(...samples)>.1,'lowland relief must vary across the mesh');
    for(const extra of [{cityId:0},{improvement:'farm'},{riverEdges:[2]},{feature:'marsh'}])
      assert.equal(reliefSteps(terrainProfile({...tile,...extra},ring)),1,'keep occupied plains flat');
    assert(!terrainProfile(tile,[{hidden:true},...ring.slice(1)]).fold);
  }
}
{
  const triangles=g=>(g.index?.count??g.attributes.position.count)/3;
  for(const profile of [{rock:true},{cliff:true}]){
    const fan=TERRAIN_FANS[reliefSteps(profile)];
    assert.equal(fan.indices.reduce((n,indices)=>n+indices.length,0)/3,864);
    assert.equal(fan.count,469,'reuse internal vertices across all six sectors');
  }
  const pine=pineGeometry(),mid=pineGeometry(6),leaf=leafGeometry(),scree=screeGeometry();
  assert.deepEqual([pine,mid,leaf,scree].map(triangles),[80,48,80,36],'preserve per-instance triangle budgets');
  assert.equal(pine.attributes.position.count,4*(20+1),'each pine tier has twenty rim samples and one tip');
  const edges=new Map(),p=leaf.attributes.position;
  const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e5)).join(',');
  for(let i=0;i<p.count;i+=3)for(let j=0;j<3;j++){
    const edge=[key(i+j),key(i+(j+1)%3)].sort().join('|');
    edges.set(edge,(edges.get(edge)||0)+1);
  }
  assert([...edges.values()].every(n=>n===2),'warped broadleaf shell must stay closed');
  const grass=vergeGeometry(),flowers=vergeGeometry(true);
  assert.deepEqual([grass,flowers].map(triangles),[26,52]);
  for(const g of [pine,mid,leaf,scree,grass,flowers]){
    assert.equal(g.attributes.color.count,g.attributes.position.count);
    assert.equal(g.attributes.normal.count,g.attributes.position.count);
    if(g.index)assert(g.index.array.every(i=>i<g.attributes.position.count));
    for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
    g.dispose();
  }
}
// Expand each fan in order. Its triangles must agree with the original
// barycentric coordinates used by CPU picking at every subdivision level.
for(let n=1;n<TERRAIN_FANS.length;n++){
  const fan=TERRAIN_FANS[n],xy=[[0,0]],triangles=TERRAIN_TRIANGLES[n].flat();
  const sample=(side,[u,v])=>{
    const a=side*Math.PI/3,b=(side+1)*Math.PI/3;
    return [u*Math.cos(a)+v*Math.cos(b),u*Math.sin(a)+v*Math.sin(b)];
  };
  for(let i=0;i<6;i++)for(const uv of fan.samples)xy.push(sample(i,uv));
  assert.equal(fan.count,1+3*n*(n+1));
  for(let i=0;i<6;i++){
    assert.equal(fan.indices[i].length,triangles.length);
    for(const [k,uv] of triangles.entries()){
      const [x,z]=sample(i,uv),[a,b]=xy[fan.indices[i][k]];
      assert(Math.hypot(x-a,z-b)<1e-10,'fan winding or position changed');
    }
  }
}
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
{
  // A uniform strip of grass can form both sheltered strands and high capes.
  const plots=Array.from({length:64},(_,q)=>({id:q+512,q,r:0,terrain:'grass',variant:q*97%1000}));
  const coast=t=>terrainProfile(t,[shore,shore],plots.length);
  const cape=plots.find(t=>coast(t).bank>.85);
  assert(cape&&plots.some(t=>coast(t).bank<.15),'coast needs varied exposures even without hills');
  const profile=coast(cape);
  assert(profile.cliff&&profile.height===3);
  assert(Math.abs(coast({...cape,q:cape.q+plots.length}).bank-profile.bank)<1e-10,'bedrock must wrap with the world');
  assert(headlandHeight(profile,22.73,0,.75,.75,0,1)>4,'a cape needs a raised lip');
  assert.equal(headlandHeight(profile,0,0,0,0,0,3),3);
  assert.equal(headlandHeight(profile,30.31,0,1,1,0,0),0);
  // On a flat coast a wet corner must never stand above the centre of
  // its rock face. Test every fan ring and orientation, including tundra.
  for(const terrain of ['grass','tundra']){
    for(const bank of plots.map(t=>coast({...t,terrain})).filter(p=>p.cliff)){
      const n=reliefSteps(bank);
      for(let i=0;i<6;i++)for(let j=1;j<n;j++){
        const d=j/n,angle=i*Math.PI/3;
        const sample=(a,r)=>headlandHeight(bank,r*d*Math.cos(a),r*d*Math.sin(a),d,d,0,3*(1-d));
        const face=sample(angle,35*Math.cos(Math.PI/6));
        assert(face<=5,'a low coast must stay below hill height');
        for(const side of [-1,1]){
          const corner=sample(angle+side*Math.PI/6,35);
          assert(corner<=face+1e-6&&corner<=3.5,'a wet corner cannot grow a spire');
        }
      }
    }
  }
  // The last five map units should descend to the water, not form a step.
  for(const bank of plots.map(coast).filter(p=>p.strand)){
    assert.equal(reliefSteps(bank),6);
    for(let i=0;i<6;i++){
      const sample=d=>headlandHeight(bank,30.31*d*Math.cos(i*Math.PI/3),30.31*d*Math.sin(i*Math.PI/3),d,d,0,3*(1-d));
      assert.equal(sample(0),3);
      assert.equal(sample(1),0);
      const toe=sample(5/6);
      assert(toe>0&&toe<2.55&&sample(4/6)>toe,'a beach must taper down over the outer two rings');
    }
  }
  const unknown={hidden:true,get terrain(){throw new Error('unexplored coastline exposed');}};
  assert.equal(terrainProfile(cape,[unknown]).bank,0);
  assert.equal(terrainProfile(cape,[shore,shore,unknown],plots.length).bank,profile.bank);
  assert.equal(terrainProfile(cape,[shore,{...shore,district:{item:'harbor'}}]).bank,0);
  for(const patch of [{riverEdges:[1]},{feature:'marsh'},{cityId:0},{district:{item:'campus'}},{tunnel:true}])
    assert(!coast({...cape,...patch}).cliff,'cliff intrudes on a protected plot '+JSON.stringify(patch));
}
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
const renderer=Object.assign(Object.create(MapRenderer.prototype),{game:{map:{width:W,height:H,wrapX:true,tiles},cities:[]},width:1000,height:680,zoom:1.98,cam:{x:316,y:220},terrainGroup:new THREE.Group(),terrainTexture:new THREE.Texture(),waterTexture:new THREE.Texture(),waterDepths:new Map(),renderOffset:0,index:new Map(),gpu:{shadowMap:{},properties:new WeakMap()},mapFx:{water:2,contact:0,blend:2},wrapWorld:true,buildResources(){}});
tiles.forEach(t=>renderer.indexTile(t));
renderer.volcanoes=new Set([at(1,0).id]);
renderer.buildTerrain();
const soil=renderer.soilTexture,referenceSoil=soilReliefTexture();
assert.equal(soil.wrapS,THREE.RepeatWrapping);
assert.equal(soil.wrapT,THREE.RepeatWrapping);
assert.equal(soil.minFilter,THREE.LinearMipmapLinearFilter);
assert(soil.generateMipmaps);
assert.deepEqual(soil.image.data,referenceSoil.image.data);
referenceSoil.dispose();
const {width:n,data}=soil.image;
const height=(x,z)=>data[4*(((z+n)%n)*n+(x+n)%n)+2];
let edgeSlopes=0;
for(let i=0;i<n;i++)for(const [x,z] of [[0,i],[n-1,i],[i,0],[i,n-1]]){
  const dx=height(x-1,z)-height(x+1,z),dz=height(x,z-1)-height(x,z+1);
  if(Math.abs(dx)<12||Math.abs(dz)<12)continue;
  const k=4*(z*n+x);
  assert((data[k]-127.5)*dx>0&&(data[k+1]-127.5)*dz>0,'Soil slopes must wrap at texture edges');
  edgeSlopes++;
}
assert(edgeSlopes>100);
console.log('PASS deterministic, mip-filtered soil slopes at all four texture edges');
const vent=renderer.position(at(1,0)),floor=renderer.heightAt(at(1,0));
assert(renderer.surfaceHeight(vent.x+10,vent.y)>floor+4,'a vent needs a raised rim, including at the wrap seam');
assert.equal(renderer.surfaceHeight(vent.x,vent.y),floor);
const meshes=renderer.terrainGroup.children.filter(m=>m.name==='terrain-ground');
assert(meshes.length);
const packed=meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
const expanded=meshes.reduce((n,m)=>n+m.geometry.index.count,0);
assert(packed<expanded*.5,'shared vertices must halve the terrain vertex count');
assert.equal(expanded,tiles.filter(t=>!t.hidden).reduce((sum,t)=>{
  const p=renderer.reliefProfiles.get(t.id);
  return sum+18*(p.shoreSteps??reliefSteps(p))**2;
},0),'no rendered triangles can disappear during indexing');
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
  assert.equal(waterData.itemSize,3);
  for(let i=0;i<waterData.count;i++)assert(waterData.getZ(i)>=0&&waterData.getZ(i)<=1,'invalid shore blend');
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
assert.ok(Math.abs(renderer.fogRanges.get(at(6,6).id)[0].mesh.geometry.getAttribute('surfaceLight').getX(renderer.fogRanges.get(at(6,6).id)[0].start)-.88)<1e-6);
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
  const pos=mesh.geometry.toNonIndexed().getAttribute('position');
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
// Exceed the sample budget twice. Hash collisions must only cause misses.
for(let i=0;i<18000;i++){
  const all=renderer.game.map.tiles,t=all[i%all.length];
  if(t.hidden)continue;
  const p=renderer.position(t),x=p.x+Math.sin(i*.53)*12,z=p.y+Math.cos(i*.87)*12;
  const expected=renderer.surfaceHeightOn(t,x,z);
  assert.equal(renderer.surfaceHeight(x,z),expected);
  assert.equal(renderer.surfaceHeight(x,z,t),expected);
}
renderer._surfaceCache.clear();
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
    const {position,tileId,fishData}=mesh.geometry.toNonIndexed().attributes;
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
assert.equal(renderer.soilTexture,soil,'Map rebuilds reuse the detail texture');
console.log('PASS river interiors follow steep folds through partial and full terrain rebuilds');

// The sanctuary cuts the terrain itself. Test a live change and destruction
// against a full rebuild, including the shore-facing sides of the rock.
{
  const site=at(2,5),p=renderer.position(site),before=renderer.heightAt(site);
  const origin=renderer.reliefProfiles.get(site.id);
  const sample=(x,z)=>renderer.surfaceHeightOn(site,p.x+x,p.y+z);
  const edges=()=>Array.from({length:6},(_,i)=>{
    const angle=i*Math.PI/3;
    return sample(Math.cos(angle)*35*Math.sqrt(3)/2,Math.sin(angle)*35*Math.sqrt(3)/2);
  });
  const rim=edges();
  const project={kind:'wonder',item:'machu_picchu'};
  site.construction={...project,stage:'started'};
  renderer.buildTerrain([site.id]);
  const cut=renderer.heightAt(site);
  assert(!terrainProfile({...site,visible:false}).sanctuary);
  site.construction=null;
  site.district=project;
  renderer.buildTerrain([site.id]);
  assert.equal(renderer.heightAt(site),cut);
  assert(cut>15&&cut<before-10);
  assert.equal(renderer.reliefProfiles.get(site.id).shoulder,origin.shoulder);
  assert(Math.abs(sample(0,0)-cut)<.001);
  assert(sample(7,-17)>cut+10&&sample(-2,12)<cut);
  assert(edges().every((y,i)=>Math.abs(y-rim[i])<.001));
  const shelf=sample(-2,12);
  renderer.buildTerrain();
  assert.equal(sample(-2,12),shelf);
  site.district=null;
  renderer.buildTerrain([site.id]);
  assert.equal(renderer.heightAt(site),before);
  assert(terrainProfile({...bend,improvement:null,fort:{style:'suleiman'}}).footing);
  console.log('PASS citadel terraces retain the mountain perimeter and restore the original crest');
}
