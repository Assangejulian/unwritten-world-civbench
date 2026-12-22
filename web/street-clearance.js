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
  if(t.cityId!=null||t.cityState||t.district?.kind==='wonder')return 26;
  if(t.village||t.fort||t.depot||t.district)return 23;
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
  const lateral=side+bend;
  const safe=(a,b)=>{
    const q=r.tileAtWorld(x+a,z+b);
    return q&&!q.hidden&&q.visible!==false&&!isWater(q)&&q.terrain!=='mountain';
  };
  if(safe(lateral,front))return {x:lateral,z:front};
  for(const s of [.75,.5,.25])if(safe(lateral*s,front*s))return {x:lateral*s,z:front*s};
  return {x:0,z:0};
}

// Keep a single world transform for every component of an occupied block,
// including walls and attachments. Reset from the source matrices, never
// multiply the previous frame. Only touched instances require an upload.
export class StreetClearance{
  constructor(r){
    this.r=r;this.links=new Map();this.prev=new Map();this.next=new Map();
    this.tmp=new Matrix4();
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
    const r=this.r;
    const visit=t=>{
      if(!developed(t))return;
      const p=r.position(t),dx=Math.abs(localX(r,x,p.x)),dz=z-p.y;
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
      const n=r.tileAtWorld(x+a,z+29);
      if(n!==t)visit(n);
    }
  }
  end(rebuilt){
    if(rebuilt)this.index();
    let changed=false;
    const apply=(id,w)=>{
      for(const {batch,i,s,dx,dz,h} of this.links.get(id)||[]){
        // Keep the yard readable. Move the whole plot towards its back edge
        // instead of squeezing each cottage into the troop's footprint.
        const tile=this.r.game.map.tiles[id],large=tile.cityId!=null||tile.cityState||tile.district;
        const slide=w*(large?10:12),shrink=w*(large?.44:.19),k=1-shrink;
        const m=this.tmp.copy(s.matrix),e=m.elements;
        for(let j=0;j<12;j++)e[j]*=k;
        e[12]-=shrink*dx;e[13]-=shrink*(e[13]-h);e[14]-=shrink*dz+slide;
        batch.setMatrixAt(i,m);batch.instanceMatrix.needsUpdate=true;
        changed=true;
      }
    };
    for(const id of this.prev.keys())if(!this.next.has(id))apply(id,0);
    for(const [id,w] of this.next)if(rebuilt||Math.abs(w-(this.prev.get(id)||0))>1e-6)apply(id,w);
    if(changed)this.r.gpu.shadowMap.needsUpdate=true;
    [this.prev,this.next]=[this.next,this.prev];this.next.clear();
  }
}
