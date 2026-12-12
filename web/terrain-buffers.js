// Keep the unindexed triangle stream: normals, fog and chunk boundaries all
// depend on its order. Only share a sample inside one sector of one tile.
import * as THREE from './vendor/three/three.module.js';
import {isWater} from '/rules.mjs';
import {TERRAIN_TRIANGLES,RELIEF_SUBDIVISIONS} from './terrain-relief.js';
import {surfaceWeights} from './terrain-art.js';
import {resourceSceneryVisible} from './resource-art.js';

const sectors=TERRAIN_TRIANGLES.map(triangles=>{
  if(!triangles)return null;
  const vertices=new Map();
  let count=0;
  for(const triangle of triangles)for(const [u,v] of triangle){
    const key=u+':'+v;
    if(!vertices.has(key))vertices.set(key,{u,v,w:1-u-v,slots:[]});
    vertices.get(key).slots.push(count++);
  }
  return {count,vertices:[...vertices.values()]};
});

export function buildGroundGeometry(renderer,tiles,{climateDetails,shore,palette,cornerKey,hexSectors,radius}){
  // Determine the exact allocation once, including partial terrain refreshes.
  // Hidden tiles never enter the mesh. The shoreline still uses the same LOD.
  const fine=(renderer.mapFx?.water||0)>0;
  const levels=new Uint8Array(tiles.length);
  let count=0;
  for(let i=0;i<tiles.length;i++){
    const t=tiles[i];
    if(t.hidden)continue;
    const p=renderer.position(t),water=isWater(t);
    const n=water&&shore.distanceAt(p.x,p.y,true)<radius*2?(fine?4:2):
      renderer.reliefProfiles.get(t.id).amplitude?RELIEF_SUBDIVISIONS:
      fine&&!water&&shore.distanceAt(p.x,p.y,false)>-radius*1.15?3:1;
    levels[i]=n;
    count+=6*sectors[n].count;
  }

  const geometry=new THREE.BufferGeometry();
  const field=(name,size)=>{
    const attr=new THREE.Float32BufferAttribute(count*size,size);
    geometry.setAttribute(name,attr);
    return attr.array;
  };
  const position=field('position',3),color=field('color',3);
  const surfaceA=field('surfaceA',3),surfaceB=field('surfaceB',3);
  const hard=field('shoreDistance',1),rounded=field('roundedShoreDistance',1),passage=field('shorePassage',1);
  const fish=field('fishData',3),waterData=field('waterData',2),surfaceLight=field('surfaceLight',1);
  const details=new THREE.Float32BufferAttribute(count*4,4),ids=new THREE.Uint16BufferAttribute(count,1);
  const weights=new Float64Array(6),detail=new Float64Array(4);
  let offset=0;
  for(let i=0;i<tiles.length;i++){
    if(!levels[i])continue;
    const t=tiles[i],p=renderer.position(t),profile=renderer.reliefProfiles.get(t.id),sector=sectors[levels[i]];
    const water=isWater(t),light=t.visible===false&&!water?.62:1;
    const tint=new THREE.Color(palette[t.terrain]).multiplyScalar(light);
    const centerWeights=surfaceWeights(t),centerDetail=climateDetails.get(t.id);
    const depth=renderer.waterDepths.get(t.id)??1,hasFish=t.resource==='fish'&&resourceSceneryVisible(t)?1:0;
    for(const [ax,az,bx,bz] of hexSectors){
      const a=renderer.cornerVertices.get(cornerKey(p.x+ax,p.y+az)),b=renderer.cornerVertices.get(cornerKey(p.x+bx,p.y+bz));
      const depthA=a.waterCount?a.waterDepth/a.waterCount:depth,depthB=b.waterCount?b.waterDepth/b.waterCount:depth;
      for(const {u,v,w,slots} of sector.vertices){
        const x=p.x*w+a.x*u+b.x*v,z=p.y*w+a.z*u+b.z*v,y=renderer.groundVertexHeight(t,p,a,b,u,v,profile);
        const shoreDistance=shore.distanceAt(x,z,water),roundedDistance=shore.roundedAt(x,z,water);
        const channel=water?shore.passageAt(x,z):0,localDepth=depth*w+depthA*u+depthB*v;
        const red=tint.r*w+a.color.r*(u*light)+b.color.r*(v*light);
        const green=tint.g*w+a.color.g*(u*light)+b.color.g*(v*light);
        const blue=tint.b*w+a.color.b*(u*light)+b.color.b*(v*light);
        for(let j=0;j<6;j++)weights[j]=water?centerWeights[j]:centerWeights[j]*w+a.weights[j]*u+b.weights[j]*v;
        for(let j=0;j<4;j++)detail[j]=water?centerDetail[j]:centerDetail[j]*w+a.detail[j]*u+b.detail[j]*v;
        // Expand in place into final typed attributes, without per-vertex arrays
        // or a second copy of all channels at the end of a map rebuild.
        for(const slot of slots){
          const k=offset+slot,j=k*3;
          position[j]=x;position[j+1]=y;position[j+2]=z;
          color[j]=red;color[j+1]=green;color[j+2]=blue;
          surfaceA[j]=weights[0];surfaceA[j+1]=weights[1];surfaceA[j+2]=weights[2];
          surfaceB[j]=weights[3];surfaceB[j+1]=weights[4];surfaceB[j+2]=weights[5];
          hard[k]=shoreDistance;rounded[k]=roundedDistance;passage[k]=channel;
          fish[j]=p.x;fish[j+1]=p.y;fish[j+2]=hasFish;
          waterData[k*2]=water?1:0;waterData[k*2+1]=localDepth;
          surfaceLight[k]=light;ids.array[k]=t.id;
          for(let d=0;d<4;d++)details.array[k*4+d]=detail[d];
        }
      }
      offset+=sector.count;
    }
  }
  geometry.computeVertexNormals();
  geometry.setAttribute('surfaceDetail',details);
  geometry.setAttribute('tileId',ids);
  return geometry;
}
