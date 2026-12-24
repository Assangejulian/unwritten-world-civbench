// Unit routes still refer to the centres of hexes. Project the same route onto
// the street in front of each occupied plot, independent of camera zoom.
import {Matrix4} from './vendor/three/three.module.js';
import {isWater} from '/rules.mjs';

const pitch=35*Math.sqrt(3);
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const tallResources=new Set(['horses','ivory','bananas','olives','citrus','cocoa','incense','honey','sheep','furs','truffles','sugar']);
const developed=t=>t&&!t.hidden&&t.visible!==false&&!isWater(t)&&(
  t.cityId!=null||t.district||t.improvement||t.construction||t.village||t.camp||t.fort||t.depot||t.cityState||t.ruin||t.archaeology||tallResources.has(t.resource));
function lane(r,t){
  if(!developed(t))return 0;
  if(t.cityId!=null||t.cityState||t.camp||t.village||t.fort||t.depot||t.district)return 23;
  if(t.archaeology)return 18;
  if(t.improvement==='farm'||tallResources.has(t.resource))return 19;
  return Math.min(23,Math.max(17,(r.riverlands?.structures.get(t.id)?.width??34)*.5+3));
}
function localX(r,x,origin){
  if(!r.wrapWorld)return x-origin;
  const w=r.cameraBounds.period;
  return x-origin-Math.round((x-origin)/w)*w;
}

// The moving actor's logical tile may already be the destination. Recover
// the two adjacent route vertices from the actual interpolated position.
export function streetOffset(r,x,z,side=0){
  const t=r.tileAtWorld(x,z);
  if(!t||t.hidden||t.visible===false||isWater(t))return {x:side,z:0};
  const p=r.position(t),dx=localX(r,x,p.x),dz=z-p.y,d=Math.hypot(dx,dz);
  let front=lane(r,t),bend=0;
  if(d>.001&&d<pitch*.56){
    const k=pitch/d;
    const n=r.tileAtWorld(x+dx*(k-1),z+dz*(k-1));
    const other=lane(r,n);
    if(n&&n!==t&&(front||other)){
      const f=d/pitch;
      // North-facing arrivals and departures use the nearer corner of the
      // block. The same offset applies in reverse, including at the seam.
      if(Math.abs(dz)>.5*d){
        const south=dz<0?front:other;
        const a=dz<0?f:1-f;
        bend=-Math.sign(dx*dz)*south*.54*Math.sin(Math.PI*a)**2;
      }
      front+=(other-front)*f;
    }
  }
  const {s=0,c=1}=r.viewAngle||{};
  const lateral=side+bend;
  const across=lateral*c+front*s,along=front*c-lateral*s;
  const safe=(a,b)=>{
    const q=r.tileAtWorld(x+a,z+b);
    return q&&!q.hidden&&q.visible!==false&&!isWater(q)&&q.terrain!=='mountain';
  };
  for(const k of [1,.75,.5,.25])if(safe(across*k,along*k)){
    const offset={x:across*k,z:along*k};
    if(front>0)offset.frontage=ease((front*k-8)/13);
    return offset;
  }
  return {x:0,z:0};
}

// Keep a single world transform for every component of an occupied block,
// including walls and attachments. Reset from the source matrices, never
// multiply the previous frame. Only touched instances require an upload.
export class StreetClearance{
  constructor(r){
    this.r=r;this.links=new Map();this.prev=new Map();this.next=new Map();
    this.tmp=new Matrix4();
    this.groves=new Map();this.lowered=new Set();this.covered=new Set();
  }
  // Culling sorts each instance buffer in place. Restore the original transforms
  // before it reorders the visible prefix or clones a wrapped world copy.
  resetTrees(){
    for(const tree of this.lowered)this.scaleTree(tree,0);
    this.lowered.clear();this.groves.clear();
  }
  indexTrees(mesh){
    const a=mesh.instanceMatrix.array,offset=mesh.matrixWorld.elements[12];
    for(let i=0;i<mesh.count;i++){
      const j=i*16,x=a[j+12]+offset,z=a[j+14];
      const key=Math.floor(x/32)*4096+Math.floor(z/32);
      let bucket=this.groves.get(key);
      if(!bucket)this.groves.set(key,bucket=[]);
      bucket.push({mesh,j,x,z,weight:0});
    }
  }
  scaleTree(tree,weight){
    const {mesh,j}=tree,matrices=mesh.instanceMatrix,a=matrices.array;
    const original=tree.original??=a.slice(j,j+16);
    // Stems and crowns share a root but have different vertical pivots.
    const root=original[13]-original[5]*mesh.userData.treePivot;
    const k=1-weight;
    for(let i=0;i<12;i++)a[j+i]=original[i]*k;
    a[j+13]=root+(original[13]-root)*k;
    matrices.needsUpdate=true;
    tree.weight=weight;
  }
  clearCanopy(x,z,radius){
    const {s,c}=this.r.viewAngle;
    // Clear a little further towards the camera than behind the formation.
    const reach=radius+10;
    for(let i=Math.floor((x-30)/32);i<=Math.floor((x+30)/32);i++){
      for(let j=Math.floor((z-30)/32);j<=Math.floor((z+30)/32);j++){
        const bucket=this.groves.get(i*4096+j);
        if(!bucket)continue;
        for(const tree of bucket){
          const dx=tree.x-x,dz=tree.z-z;
          const distance=Math.hypot(dx*c-dz*s,dx*s+dz*c-4);
          if(distance>=reach)continue;
          tree.next=Math.max(tree.next||0,.76*ease((reach-distance)/10));
          this.covered.add(tree);
        }
      }
    }
  }
  index(){
    this.links.clear();
    const land=this.r.riverlands;
    for(const layer of [land,land.streets,land.wayside]){
      for(const batch of layer.batches.values()){
        if(!batch.visible||!batch.placements)continue;
        for(let i=0;i<batch.count;i++){
          const s=batch.placements[i],t=this.r.game.map.tiles[s.id];
          if(!developed(t))continue;
          const p=this.r.position(t);
          const x=s.matrix.elements[12],z=s.matrix.elements[14];
          const dx=localX(this.r,x,p.x),dz=z-p.y;
          if(Math.abs(dx)>34||Math.abs(dz)>34)continue;
          if(!this.links.has(t.id))this.links.set(t.id,[]);
          this.links.get(t.id).push({batch,i,s,dx,dz,h:this.r.heightAt(t)});
        }
      }
    }
  }
  protect(x,z,radius){
    const r=this.r,{c=1,s=0}=r.viewAngle||{};
    if(this.groves.size)this.clearCanopy(x+(r.renderOffset||0),z,radius);
    const visit=t=>{
      if(!developed(t))return;
      const p=r.position(t),vx=localX(r,x,p.x),vz=z-p.y;
      const dx=Math.abs(vx*c-vz*s),dz=vx*s+vz*c;
      const size=lane(r,t),reach=size+radius;
      const back=size*1.94+10;
      if(dx>reach+6||dz>reach+6||dz< -back)return;
      const weight=ease((reach+6-dx)/13)*ease((reach+6-dz)/14)*ease((dz+back)/18);
      if(weight>0){
        const near=ease((size+radius-Math.hypot(dx,dz))/Math.max(9,size));
        const coverage=weight*(.25+near*.37);
        if(coverage>(this.next.get(t.id)||0))this.next.set(t.id,coverage);
      }
    };
    const t=r.tileAtWorld(x,z);visit(t);
    // A tall structure in the foreground can cover a unit on the next hex.
    for(const a of [-13,13]){
      const n=r.tileAtWorld(x+a*c+29*s,z-a*s+29*c);
      if(n!==t)visit(n);
    }
  }
  end(rebuilt){
    if(rebuilt)this.index();
    let changed=false;
    for(const tree of this.lowered)if(!this.covered.has(tree)){this.scaleTree(tree,0);changed=true;}
    for(const tree of this.covered){
      if(Math.abs(tree.next-tree.weight)>.002){this.scaleTree(tree,tree.next);changed=true;}
      tree.next=0;
    }
    [this.lowered,this.covered]=[this.covered,this.lowered];this.covered.clear();
    const {c=1,s:sin=0}=this.r.viewAngle||{};
    const apply=(id,w)=>{
      for(const {batch,i,s,dx,dz,h} of this.links.get(id)||[]){
        // Keep the yard readable. Move the whole plot towards its back edge
        // instead of squeezing each cottage into the troop's footprint.
        const tile=this.r.game.map.tiles[id],large=tile.cityId!=null||tile.cityState||tile.district;
        const slide=w*(large?16:tile.camp?15:12),shrink=w*(large?.48:tile.camp?.32:.19),k=1-shrink;
        const m=this.tmp.copy(s.matrix),e=m.elements;
        for(let j=0;j<12;j++)e[j]*=k;
        e[12]-=shrink*dx+slide*sin;e[13]-=shrink*(e[13]-h);e[14]-=shrink*dz+slide*c;
        batch.setMatrixAt(i,m);batch.instanceMatrix.needsUpdate=true;
        changed=true;
      }
    };
    for(const id of this.prev.keys())if(!this.next.has(id))apply(id,0);
    for(const [id,w] of this.next)if(rebuilt||this.angle!==this.r.viewAngle?.key||Math.abs(w-(this.prev.get(id)||0))>1e-6)apply(id,w);
    this.angle=this.r.viewAngle?.key;
    if(changed)this.r.gpu.shadowMap.needsUpdate=true;
    [this.prev,this.next]=[this.next,this.prev];this.next.clear();
  }
}
