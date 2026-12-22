import * as T from './vendor/three/three.module.js';
import {DIRECTIONS,civilizationEra,cityWallTier,isWater} from '/rules.mjs';
import {roadRiverCrossing} from './river-contact.js';
import {cityBodyCondition} from './facility-condition.js';
import {MODEL_ZOOM} from './structure-layout.js';

// Wheel centres at ±0.92 must track the rails at ±1.21.
export const TRAIN_SCALE=1.32;

const clear=t=>t&&!t.hidden&&t.visible!==false;
const road=t=>clear(t)&&t.road&&!t.roadPillaged&&!isWater(t);
const occupied=t=>t.village||t.ruin||t.archaeology||t.naturalWonder||t.construction||t.cityState!=null||t.camp||t.fort;
const annexes={
  govplaza:['ancestralhall','warlords_throne','foreignministry'],
  diplomatic_quarter:['consulate','chancery'],
  preserve:['grove','sanctuary']
};

// Decorations have no sprite masks or pick depths of their own. The parent's
// GLB can arrive or disappear independently (damage, fog, failed request).
export class Wayside{
  constructor(library){
    this.library=library;
    this.models=library.models;
    this.sites=new Map();
    this.batches=new Map();
  }
  add(key,t,x,z,y,yaw=0,s=1,h=s,d=s,slope=0){
    const l=this.library,r=l.renderer,model=this.models.get(key);
    if(!model){l.request(key);return false;}
    const matrix=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(s,h,d));
    matrix.elements[1]=slope*s;
    matrix.setPosition(x+(r.renderOffset||0),y,z);
    if(!this.sites.has(key))this.sites.set(key,[]);
    this.sites.get(key).push({id:t.id,matrix});
    if(model.geometry.hasAttribute('motionTag')&&r.inView(t,0))l.animated=true;
    return true;
  }
  dam(site){
    const r=this.library.renderer;
    if(r.zoom<MODEL_ZOOM||!site.contact)return false;
    const {x,z,contact:c}=site;
    if(!this.models.has('dam')){this.library.request('dam');return false;}
    const key=site.pillaged?this.library.stage('dam','ruin'):'dam';
    return this.add(key,r.game.map.tiles[site.tile],x,z,r.surfaceHeight(x,z),Math.atan2(c.tx,c.tz),
      Math.min(site.width/27,(2*c.halfWidth+6)/26),.76,.77);
  }
  roadLink(t,n,x,z,i,era){
    const r=this.library.renderer,angle=i*Math.PI/3,dx=Math.cos(angle),dz=-Math.sin(angle);
    const mx=x+dx*35*Math.sqrt(3)/2,mz=z+dz*35*Math.sqrt(3)/2;
    const rail=t.railroad&&n.railroad,link=t.riverEdges?.includes(i)||n.riverEdges?.includes((i+3)%6);
    const reach=link&&roadRiverCrossing(r.riverContact,{x:mx,z:mz},{x:dx,z:dz});
    const px=reach?reach.x:mx,pz=reach?reach.z:mz,len=link?(reach?.halfDeck??6.6):13;
    const height=u=>r.surfaceHeight(px+dx*u,pz+dz*u);
    const a=height(-len),b=height(len),slope=(b-a)/(2*len),base=height(0);
    if(link){
      if(n.cityId!=null)era=r.citiesById.get(n.cityId)?.visualEra??era;
      const type=rail?'rail-span':era>=7?'cable-span':era>=5?'viaduct':era===4?'rail-span':era?'stone-span':'timber-span';
      // The decal is the running surface. Embed both piers below the banks.
      if(Math.abs(a-b)<6&&Math.abs((a+b)*.5-base)<2.8)
        this.add(type,t,px,pz,base+1.43,angle,len/7,1,rail?1.09:1,slope);
      return;
    }
    if(rail&&r.zoom>=1.6&&t.owner===n.owner&&t.cityId==null&&n.cityId==null&&
       !t.improvement&&!n.improvement&&!t.feature&&!n.feature&&!t.district&&!n.district&&
       !t.resource&&!n.resource&&!occupied(t)&&!occupied(n)&&Math.abs(b-a)<1.1){
      const terminal=[t,n].some(tile=>DIRECTIONS.some(([q,s])=>{
        const stop=r.index.get(`${tile.q+q},${tile.r+s}`);
        return road(stop)&&stop.railroad&&stop.cityId!=null&&stop.owner===t.owner;
      }));
      if(terminal){
        const u=px-dz*6,v=pz+dx*6;
        if(!r.riverContact?.(u,v,0,0,6)&&Math.abs(r.surfaceHeight(u,v)-base)<.88)
          this.add('station',t,u,v,r.surfaceHeight(u,v),angle,1);
        return;
      }
    }
    if(r.zoom<1.85||Math.abs(b-a)>1.6||(!rail&&era<5)||t.owner!==n.owner||
        t.improvement||n.improvement||occupied(t)||occupied(n)||!rail&&!(t.district&&n.district))return;
    // Don't send a rigid carriage down the chord of a curved two-way junction.
    const straight=(tile,side)=>{
      const dirs=DIRECTIONS.map(([q,s])=>road(r.index.get(`${tile.q+q},${tile.r+s}`)));
      return dirs.filter(Boolean).length!==2||dirs[(side+3)%6];
    };
    if(!straight(t,i)||!straight(n,(i+3)%6))return;
    for(const u of [-12,-8,-4,0,4,8,12])if(Math.abs(height(u)-base-slope*u)>.36)return;
    // Consecutive horizontal edges have consecutive ids. Don't use a sum
    // divisible by the period, or an entire straight line gets a train.
    const seed=t.id+3*t.r+5*i;
    const freight=rail&&r.game.routes?.some(route=>route.path?.some((node,j,path)=>
      j>0&&((node===t.id&&path[j-1]===n.id)||(node===n.id&&path[j-1]===t.id))));
    if(rail&&!freight&&seed%7===4)this.add('train',t,px,pz,base+.59,angle,TRAIN_SCALE,TRAIN_SCALE,TRAIN_SCALE,slope);
    if(!rail&&seed%5===1)this.add('shuttle',t,px,pz,base+.59,angle,.94,.98,.94,slope);
    if(rail&&!t.feature&&!n.feature&&!t.district&&!n.district&&t.cityId==null&&n.cityId==null&&!t.resource&&!n.resource&&(seed%11===10||freight&&seed%7===4)){
      const u=px-dz*6,v=pz+dx*6;
      if(Math.abs(r.surfaceHeight(u,v)-base)<1&&!r.riverContact?.(u,v,0,0,6))
        this.add('station',t,u,v,r.surfaceHeight(u,v),angle,.84);
    }
  }
  dress(t,model,city){
    const l=this.library,r=l.renderer;
    if(!clear(t)||r.zoom<1.6||t.pillaged)return;
    const p=r.position(t),x=p.x,z=p.y;
    const neighbor=i=>r.index.get(`${t.q+DIRECTIONS[i][0]},${t.r+DIRECTIONS[i][1]}`);
    const home=t.cityId!=null?r.citiesById.get(t.cityId):null;
    const era=home?.visualEra??city?.visualEra??civilizationEra(r.game.players[t.owner]);
    if(road(t))for(let i=0;i<6;i++){
      const n=neighbor(i);
      if(road(n)&&n.id>t.id)this.roadLink(t,n,x,z,i,era);
    }
    if(occupied(t)||t.terrain==='mountain')return;
    if(road(t)&&t.id%13===0&&!t.feature&&!t.improvement&&!home&&!t.district&&!t.resource&&!t.hill){
      const flank=DIRECTIONS.findIndex((_,i)=>road(neighbor(i))&&!road(neighbor((i+1)%6))&&!road(neighbor((i+2)%6)));
      if(flank>=0){
        const a=flank*Math.PI/3,xx=x-Math.sin(a)*10,zz=z-Math.cos(a)*10;
        if(!r.riverContact?.(xx,zz,0,0,11)&&this.add('cottage',t,xx,zz,r.surfaceHeight(xx,zz),a,.74)){
          // Join the steps to the existing road, without a floating decal
          // or a path left behind when the cottage model fails to load.
          const c=r.groundCtx;
          c.save();c.beginPath();
          for(let j=0;j<=5;j++){
            const side=-1.83*(1-j/5)+.58*Math.sin(j*.73);
            const q=r.projectGround(xx+(x-xx)*j/5+Math.cos(a)*side,zz+(z-zz)*j/5-Math.sin(a)*side);
            if(!j)c.moveTo(q.x,q.y);else c.lineTo(q.x,q.y);
          }
          c.lineWidth=4*r.zoom;c.strokeStyle='#6d512570';c.stroke();
          c.lineWidth=2.2*r.zoom;c.strokeStyle='#bd955bb3';c.stroke();c.restore();
        }
      }
    }
    if(model&&city&&!city.remembered&&!cityBodyCondition(city)){
      const keys=annexes[t.district.item]?.filter(k=>city.buildings?.includes(k));
      if(keys?.length){
        const placed=new Set();
        // Fill a single forecourt. Two annexes share the widening edge of
        // the hex, and legacy saves can contain all three plaza buildings.
        const scale=keys.length===1?.81:keys.length===2?.7:.52;
        const pitch=keys.length===2?15.9:13;
        for(const [j,key] of keys.entries()){
          const u=x+(j-(keys.length-1)/2)*pitch;
          if(this.add(key==='grove'?'woodland-path':key,t,u,z+18.2,r.surfaceHeight(u,z+18.2),0,scale))placed.add(key);
        }
        if(placed.size)l.attachments.set(t.id,placed);
      }
    }
    if(home&&model&&!home.remembered&&!cityBodyCondition(home)){
      // The inner bank belongs to ramparts and unique annexes. An open
      // shoreline still has room for a shorter quay or a sea defence.
      const occupiedBank=!!cityWallTier(home)||l.attachments.has(t.id);
      const keys=occupiedBank?[]:['monument','granary'].filter(k=>home.buildings?.includes(k));
      const placed=l.attachments.get(t.id)||new Set();
      for(const [i,k] of keys.entries()){
        const u=x+(i?9:-9),v=z+21;
        if(!r.riverContact?.(u,v,0,0,10)&&this.add(k,t,u,v,r.surfaceHeight(u,v),0,.47))placed.add(k);
      }
      if(placed.size)l.attachments.set(t.id,placed);
      const has=k=>home.buildings?.includes(k);
      const riverside=has('watermill')||has('reservoir');
      if(has('floodbarrier')||era>=2||riverside){
        let mill=false,basin=false;
        for(let i=0;i<6;i++){
          const n=neighbor(i);
          if(!clear(n)||occupied(n)||n.district||n.cityId!=null||n.improvement||n.resource||road(n))continue;
          // Walled towns can use a clear, owned far bank. Never infer a
          // structure on a neighbour hidden by fog or across a border.
          const outer=occupiedBank&&!isWater(n);
          if(outer&&(!riverside||t.owner==null||n.owner!==t.owner||n.hill||n.feature||
            n.terrain==='mountain'||n.depot||n.railroad||!t.riverEdges?.includes(i)))continue;
          const a=i*Math.PI/3,dx=Math.cos(a),dz=-Math.sin(a),reach=occupiedBank?30.2:29,u=x+dx*reach,v=z+dz*reach;
          const wet=r.riverContact?.(u,v,-dz,dx,7);
          if(outer){
            if(!wet)continue;
            const wheel=!mill&&has('watermill');
            if(!wheel&&(basin||!has('reservoir')))continue;
            const inset=wet.halfWidth+(wheel?1.3:4.2);
            const xx=wet.x+dx*inset,zz=wet.z+dz*inset;
            const depth=(xx-x)*dx+(zz-z)*dz;
            if(depth<(wheel?33:35)||depth>41||r.tileAtWorld(xx,zz)?.id!==n.id)continue;
            const h=r.surfaceHeight(xx,zz);
            if(Math.abs(h-r.surfaceHeight(xx+dx*4,zz+dz*4))>1.25)continue;
            if(wheel){
              mill=this.add('watermill',t,xx,zz,h,a-Math.PI/2,.53);
              if(mill)l.attachments.set(t.id,placed.add('watermill'));
            }else basin=this.add('reservoir',t,xx,zz,h,a-Math.PI/2,.49);
            continue;
          }
          if(occupiedBank&&wet)continue;
          if(wet&&!mill&&has('watermill')){
            const b=wet.halfWidth+1.4,xx=wet.x-dx*b,zz=wet.z-dz*b;
            // Local +Z carries the wheel. Point it at the river, not uphill.
            mill=this.add('watermill',t,xx,zz,r.surfaceHeight(xx,zz),a+Math.PI/2,.63);
            if(mill)l.attachments.set(t.id,placed.add('watermill'));
          }else if(wet&&!basin&&has('reservoir')){
            basin=this.add('reservoir',t,u-dx*4,v-dz*4,r.surfaceHeight(u-dx*4,v-dz*4),a+Math.PI/2,.56);
          }else if(isWater(n)&&!wet){
            const key=has('floodbarrier')?'floodbarrier':'quay';
            // Clear both corner towers and the outer face of the wall at 27.83.
            const width=key==='quay'?.88:occupiedBank?.72:.99;
            this.add(key,t,u,v,r.surfaceHeight(u,v),a+Math.PI/2,width,.56,occupiedBank?.5:.79);
          }
        }
      }
    }
    if(t.improvement||t.district||home||t.resource||t.road)return;
    if(t.id%47===0&&!t.hill&&DIRECTIONS.every((_,i)=>clear(neighbor(i)))){
      if(t.terrain==='coast')this.add('birds',t,x,z,13,0,.88);
      else if(r.mapFx?.detail>0&&(t.feature==='forest'||t.feature==='jungle'||t.riverEdges?.length))
        this.add('birds',t,x,z,r.surfaceHeight(x,z)+28,0,.97);
    }
    if(r.zoom<1.89||t.feature||isWater(t))return;
    if(t.id%3===0)for(let i=0;i<6;i++){
      const n=neighbor(i);
      if(!clear(n)||!isWater(n)||n.improvement||n.naturalWonder||n.district||n.resource)continue;
      const a=i*Math.PI/3,warm=t.terrain==='grass'&&!t.hill&&t.id%4===0;
      const u=x+Math.cos(a)*(warm?22:29),v=z-Math.sin(a)*(warm?22:29);
      if(!r.riverContact?.(u,v,0,0,11))this.add(warm?'shore-palm':'skerries',t,u,v,r.surfaceHeight(u,v),a+.31,.87);
      break;
    }
  }
}
