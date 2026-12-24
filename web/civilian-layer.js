import * as T from './vendor/three/three.module.js';
import {isWater} from '/rules.mjs';
import {drawTravelEffects} from './unit-animation.js';
import {battlePose,followThrough,greetClash,hasCharge} from './miniature-combat.js';

import {patrolDetail,formationDetail} from './patrol-detail.js';
import {streetRank,useFieldDetail} from './map-effects.js';
import {CompanyLayer,companyCharge,hasCompany,cacheStandingRig} from './company-models.js';
const profiles={
  builder:{events:['improve','chop','plantForest','clearMarsh','harvestResource','removeImprovement']},settler:{events:['found']},
  warrior:{events:['fortify'],stride:8.2,height:10.5,size:1.54,reach:5.34},
  spearman:{events:['fortify'],stride:7.3,height:12.7,size:1.53,reach:9.43},
  swordsman:{events:['fortify'],stride:7.9,height:11.1,size:1.56,reach:6.72},
  scout:{events:['fortify'],stride:9.3},missionary:{events:['spread'],stride:5.9},
  trader:{events:['lead'],height:13.62,size:1.293},
  horseman:{events:['fortify'],stride:14.7,height:14.8,size:1.36},
  galley:{events:['tack'],stride:13,height:14.1,size:1.4,sea:true}
};
export const hasMiniature=type=>Object.hasOwn(profiles,type)||hasCompany(type);
const ray=new T.Raycaster();
// Civilian escorts hold their map offsets. The closer infantry ranks
// wheel inside their hex, with distinct gait and gesture phases.
const company=[
  {dx:0,dz:0,height:1,turn:0,delay:0},
  {dx:-9.35,dz:-6.3,height:.941,turn:.38,delay:.406},
  {dx:9.5,dz:-4.2,height:.977,turn:-.32,delay:-.173}
];
const pair=[
  {...company[0],dx:4.5,dz:2.95},
  {...company[1],dx:-4.5,dz:-2.95,delay:.192}
];
const riders=[
  {...company[0],dx:5.1,dz:6.1},
  {...company[1],dx:-5.1,dz:-6.1,turn:.138,delay:.134}
];
const ranks=[
  {...company[0],dz:0},
  {...company[1],dx:-8.15,dz:-1.528,turn:.159,delay:.137},
  {...company[2],dx:8.15,dz:-1.528,turn:-.175,delay:-.069}
];

function drawWake(ctx,foot,pose,px){
  // Project the two foam trails in hull space so they follow the turn at inspection zoom.
  ctx.save();
  ctx.translate(foot.x,foot.y);
  ctx.scale(px,.6*px);
  ctx.rotate(pose.heading);
  ctx.globalAlpha=.59*pose.weight;
  ctx.lineCap='round';
  for(const side of [-1,1]){
    // This sprite is camera-facing. Start aft of the stern so the far
    // trail cannot project over the rowers at broadside.
    const fade=ctx.createLinearGradient(-9,0,-22,0);
    fade.addColorStop(0,'#e2fffb');
    fade.addColorStop(1,'#b3eee900');
    ctx.strokeStyle=fade;
    ctx.lineWidth=.47;
    ctx.beginPath();ctx.moveTo(-9.7,side*2.6);
    ctx.quadraticCurveTo(-15,side*4.8,-22,side*6.7);ctx.stroke();
    ctx.lineWidth=.227;
    for(let i=0;i<5;i++){
      const f=(i+pose.phase/Math.PI)%5;
      const x=-9.9-2.34*f,z=side*(3.3+.912*f+.32*Math.sin(5.1*f));
      ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(x-1.626,z+.423*side);ctx.stroke();
    }
  }
  ctx.restore();
}

function eddies(ctx,foot,phase,px){
  ctx.translate(foot.x,foot.y);
  ctx.scale(px,.6*px);
  ctx.strokeStyle='#d7fff6';ctx.lineCap='round';
  for(let i=0;i<3;i++){
    const f=phase*1.36-i*.174;
    if(f<=0||f>=1)continue;
    ctx.globalAlpha=.74*Math.sin(f*Math.PI);
    ctx.lineWidth=.27*(1-.6*f);
    for(let j=0;j<9;j++){
      const a=j*.698+f*.25+i*.53;
      ctx.beginPath();
      ctx.ellipse(0,0,6+10*f,4+7*f,0,a,a+.26+.16*Math.sin(7*j));
      ctx.stroke();
    }
  }
}

// The ray and the GPU depth lookup must sample the same pixel centre. A
// single depth at the character origin would reject its own outstretched arm.
export function civilianDepth(r,mesh,x,y,dx=0,dy=0){
  const {width,height}=r.contactPass.target;
  const u=(Math.floor(x/r.width*width)+.5+dx)/width;
  const v=(Math.floor((1-y/r.height)*height)+.5+dy)/height;
  ray.setFromCamera({x:2*u-1,y:2*v-1},r.camera);
  const hit=mesh.formation?.length?ray.intersectObjects([mesh,...mesh.formation],false)[0]:ray.intersectObject(mesh,false)[0];
  return hit?hit.point.project(r.camera).z*.5+.5:Infinity;
}

// At a grazing triangle edge, GPU raster rounding can put a sleeve in
// front of the CPU's torso hit. Only accept a second hit on this same
// mesh at the actual visible depth; never widen the depth tolerance.
export function matchesCivilianEdge(r,mesh,x,y,depth,tolerance,worldDepth){
  // Scale sub-pixel probes for the steeper depth gradients of a close-up
  // party. Keep the same depth tolerance and four-ray limit behind cover.
  const delta=worldDepth-depth<2*tolerance?1/128:1/32;
  for(const dx of [delta,-delta])for(const dy of [delta,-delta]){
    if(Math.abs(civilianDepth(r,mesh,x,y,dx,dy)-depth)<=tolerance)return true;
  }
  return false;
}

export class CivilianLayer{
  constructor(renderer){
    this.r=renderer;
    this.figures=new Map();
    this.working=new Set();
    this.companies=new CompanyLayer(renderer);
    this.companies.working=this.working;
    this.contacts=new Map();
    this.incoming=new Map();
  }
  begin(){
    this.companies.begin();
    this.companies.prepareFleet(this);
    this.working.clear();
    this.contacts.clear();
    this.incoming.clear();
    if(!this.r.reduced)for(const e of this.r.effects){
      if(e.kind==='attack'&&e.target&&(hasCharge(e.actor.type)||companyCharge(e.actor))&&this.r.actionTime>=e.started)
        this.incoming.set(e.target.id,e);
    }
    for(const mesh of this.figures.values())mesh.visible=false;
  }
  end(){
    this.companies.end();
    for(const [key,mesh] of this.figures)if(!mesh.visible){
      this.art.releaseCivilian(mesh);
      this.figures.delete(key);
    }
  }
  createFigure(art,type){
    const r=this.r,mesh=art.civilianFigure(type,true);
    mesh.detailedGeometry=mesh.geometry;
    const finish=mesh.material.onBeforeCompile;
    mesh.material.onBeforeCompile=shader=>{
      finish(shader);
      shader.uniforms.skyState=r.sky.state;
      shader.fragmentShader='#define FIGURE_SKY\nuniform vec4 skyState;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float sideLight=max(0.,dot(normal,vec3(-.62,.44,.649)));
        #ifdef FIGURE_LAND
          outgoingLight+=diffuseColor.rgb*skyTint*(vec3(.169,.185,.206)+.336*sideLight);
        #else
          outgoingLight+=diffuseColor.rgb*skyTint*(.241+.428*sideLight);
        #endif
        #include <opaque_fragment>`);
    };
    return mesh;
  }
  async prepareGalley(){
    const art=await import('./civilian-motion.js');
    await art.prepareParties(['galley']);
    if(!this.r.disposed)return this.createFigure(art,'galley');
  }
  ready(type){
    if(this.art){
      if(type!=='trader'||this.guideReady)return true;
      this.guidePending??=this.art.prepareParties(['trader']).then(()=>{
        this.guideReady=true;this.r.unitFrame=true;
      });
      return false;
    }
    if(!this.pending){
      // Collect the visible parties during this pass. The dynamic import
      // and its first batch of geometry share one readiness promise.
      this.requested=new Set();
      this.pending=import('./civilian-motion.js').then(async art=>{
        const initial=[...this.requested];
        await art.prepareParties(initial);
        this.guideReady=initial.includes('trader');
        this.art=art;this.r.unitFrame=true;
      }).catch(error=>{this.loadError=error;this.r.unitFrame=true;});
    }
    this.requested.add(type);
    return false;
  }
  place(u,pose,p,action,phase,work,ghost,active,scale,projection,attack,hit,opts={ground:pose.position}){
    if(opts.transport||hasCompany(u.type)&&(!profiles[u.type]||!this.companies.unavailable(u.type)))
      return this.companies.place(u,pose,p,action,phase,work,ghost,active,scale,projection,attack,hit,opts);
    const r=this.r;
    const death=ghost?.kind==='death'?ghost:null;
    if(ghost&&!death&&ghost.kind!=='work')return null;
    if(attack&&!hasCharge(u.type)&&!death)attack=null;
    const {events,stride=7,height:rise=10,size:base=1.55,sea=false}=profiles[u.type];
    // The carved galley is 20.93 units long. Keep it below the quadrireme.
    const size=base*Math.min(sea?1.18:1.45,Math.sqrt(Math.max(1,1.26/r.zoom)));
    if(sea&&!attack&&!death&&!work){
      attack=r.effects.find(e=>e.pursuit?.actor.id===u.id&&e.actor.tile===u.tile&&
        r.actionTime<e.started+.79*e.duration)?.pursuit;
    }
    const incoming=!attack&&hasCharge(u.type)&&(this.incoming.get(u.id)||
      (death?.received&&hasCharge(death.received.actor.type)?death.received:null));
    const battle=!r.reduced&&(attack||hit||death||incoming);
    if(work&&!battle&&!events.includes(work.action)){work=null;action='idle';}
    const {x:gx,y:gz}=pose.position;
    if(battle){
      pose=battlePose(r,u,pose,followThrough(r,u,attack,death),hit,death);
      if(incoming)greetClash(r,pose,incoming);
      action=pose.state;phase=pose.beat;
    }
    // Preserve exact world positions across a pan. Round-tripping through
    // screen coordinates produces tiny changes even on a stationary cart.
    const lane=opts.lane;
    const shifted=lane?null:r.world(p.x,p.y,r.surfaceHeight(gx,gz));
    let x=pose.position.x+(lane?lane.x:shifted.x-gx-(r.renderOffset||0));
    let z=pose.position.y+(lane?lane.z:shifted.y-gz);
    const offsetPlot=r.tileAtWorld(x,z);
    if(!offsetPlot||offsetPlot.hidden||offsetPlot.visible===false||isWater(offsetPlot)!==sea){x=gx;z=gz;}
    const tile=r.tileAtWorld(x,z);
    if(!tile||tile.hidden||tile.visible===false||isWater(tile)!==sea||!this.ready(u.type))return null;
    const off=r.renderOffset||0,key=`${off}:${u.id}:${u.type}:${!!ghost}`;
    if(work&&!battle)this.working.add(work);
    let mesh=this.figures.get(key);
    if(!mesh&&r.wheelZooming&&!active&&!battle&&!work&&!ghost)return null;
    if(!mesh){
      mesh=this.createFigure(this.art,u.type);
      if(!ghost&&!sea)cacheStandingRig(mesh);
      if(ghost)mesh.material.transparent=true;
      this.figures.set(key,mesh);
      // The sprite group is already excluded from the ground-only depth pass.
      r.worldSprites.group.add(mesh);
    }
    const foot=r.projectGround(x,z),y=r.surfaceHeight(x,z);
    if(action==='attack'&&attack){
      const reach=profiles[u.type].reach??(sea?9.92:u.type==='horseman'?7.11:4.537);
      const h=sea?1.67:u.type==='horseman'?8.83:6.22;
      const px=size*r.zoom,dx=Math.cos(pose.heading),dz=Math.sin(pose.heading);
      const point=r.project(x+off+size*reach*dx,z+size*reach*dz,y+size*h);
      const target=r.game.map.tiles[attack.target.tile];
      if(sea&&!target.hidden&&target.visible!==false){
        const source=r.screenNear(r.game.map.tiles[attack.actor.tile],foot);
        point.volley={px,from:r.project(x+off+size*7.86*dx,z+size*7.86*dz,y+size*5.45),
          to:r.screenNear(target,source)};
      }
      this.contacts.set(attack,point);
    }
    const walk=!r.reduced&&(action==='move'||action==='attack')?pose.weight:0;
    const forward=battle?pose.drive:walk;
    let yaw=Math.PI*.5-pose.heading-(sea?.296:.42)*Math.cos(pose.heading)*(1-forward);
    // Turn slightly into the plant so the pennant opens clear of the pack.
    if(u.type==='settler'&&action==='work'&&!r.reduced){
      const plant=T.MathUtils.smoothstep(phase,.04,.42)-T.MathUtils.smoothstep(phase,.78,1);
      yaw+=Math.atan2(Math.sin(.34-yaw),Math.cos(.34-yaw))*.55*plant;
    }
    mesh.visible=true;
    const far=useFieldDetail(r,mesh.geometry!==mesh.detailedGeometry);
    mesh.geometry=far?formationDetail(r,mesh,patrolDetail(mesh.detailedGeometry)):mesh.detailedGeometry;
    mesh.scale.setScalar(size);
    mesh.position.set(x+off,y,z);
    if(ghost)mesh.material.opacity=death&&action!=='death'?1:1-T.MathUtils.smoothstep(phase,.79,1);
    const shadow=projection||r.mapSurfaceLight&&!window.__noRelight&&!ghost;
    const formation=u.type==='horseman'?riders:mesh.party.length===2?pair:profiles[u.type].reach?ranks:company;
    // Sample breathing at 12 Hz during a pan. Camera projection, travel,
    // attacks and the actual contact shadows still advance every frame.
    const idle=!sea&&!ghost&&!battle&&!work&&!r.reduced&&action==='idle'&&pose.stage==='idle'&&
      (r.isDragging||r.wheelZooming);
    const sample=idle?Math.floor(phase*50)/50:null;
    mesh.reusePose=idle&&mesh.idlePhase===sample&&mesh.idleTerrain===r.terrainRevision&&mesh.idleFog===r.unitShadowFogRevision&&
      mesh.idleX===x&&mesh.idleZ===z&&mesh.idleSize===size&&mesh.idleYaw===yaw&&
      mesh.idleFrontage===opts.frontage&&mesh.idleAngle===r.viewAngle?.key;
    mesh.idlePhase=sample;
    if(idle){
      mesh.idleTerrain=r.terrainRevision;mesh.idleFog=r.unitShadowFogRevision;mesh.idleX=x;mesh.idleZ=z;
      mesh.idleSize=size;mesh.idleYaw=yaw;mesh.idleFrontage=opts.frontage;mesh.idleAngle=r.viewAngle?.key;
      phase=sample;
    }
    let top=foot.y;
    for(const [i,member] of mesh.party.entries()){
      const {root}=member,{height,turn,delay}=formation[i];
      let {dx,dz}=formation[i];
      if(formation===ranks&&i){
        const c=Math.cos(yaw),s=Math.sin(yaw);
        [dx,dz]=[dx*c+dz*s,dz*c-dx*s];
      }
      if(i&&opts.frontage&&opts.formation&&!battle)[dx,dz]=streetRank(r.viewAngle,opts.frontage,i===1?-1:1,dx,dz);
      const wx=x+dx,wz=z+dz,plot=dx||dz?r.tileAtWorld(wx,wz):tile;
      // Visibility belongs to the projected actor, not to decorative escorts.
      // Off-chart followers leave neither a shadow nor hittable geometry.
      if(!plot||plot.hidden||plot.visible===false||isWater(plot)!==sea){
        // All three skins share one draw. Collapse the off-chart member's
        // triangles, since root.visible alone would still skin its vertices.
        root.scale.setScalar(0);
        continue;
      }
      const floor=r.surfaceHeight(wx,wz),k=size*height;
      const lift=plot.road&&!plot.roadPillaged ? .43 : .08;
      root.position.set(dx/size,(floor+lift-y)/size,dz/size);
      root.scale.setScalar(height);
      root.rotation.y=yaw+turn*(1-forward);
      const c=Math.cos(root.rotation.y),s=Math.sin(root.rotation.y);
      const surface=(a,b)=>T.MathUtils.clamp((r.surfaceHeight(wx+k*(a*c+b*s),wz+k*(b*c-a*s))-floor)/k,-.63,.63);
      const state=r.reduced?'idle':action;
      // Recover world distance from the journey, including the cart's wheel circumference.
      const cycle=u.type==='trader'?this.art.trainStride:stride;
      const t=r.reduced?0:battle?phase:state==='work'?T.MathUtils.clamp((phase-Math.max(0,delay))/(1-Math.abs(delay)),0,1):
        (state==='move'?phase*61/(1.7*cycle*size):phase)+i*.361;
      if(!mesh.reusePose)this.art.animateCivilian(mesh,state,t,walk,surface,i,pose);
      if(shadow){
        const id=`party:${u.id}:${i}`;
        r.unitShadows.add(id,wx,wz,false,off,false,sea?
          {kind:'sea',height:0,heading:pose.heading,hull:10*k}:{kind:'walker',height:k*(rise-.2)});
        if(u.type==='trader'){
          const {coat,cart}=member.joints;
          for(const [suffix,{x:a,z:b},h] of [['driver',coat.position,10],['cart',cart.position,13]])
            r.unitShadows.add(id+suffix,wx+k*(a*c+b*s),wz+k*(b*c-a*s),false,off,false,{kind:'walker',height:k*h});
        }
      }
      top=Math.min(top,r.project(wx+off,wz,floor+lift+rise*k).y);
    }
    const hurt=u.hp<(u.maxHp||100);
    if(sea&&action==='death'){
      const radius=17*size*r.zoom;
      r.worldSprites.draw('dynamic','sink:'+u.id,{x,y:z},{
        x:foot.x-radius,y:foot.y-radius,width:radius*2,height:radius*2
      },ctx=>eddies(ctx,foot,phase,size*r.zoom),{bottom:1});
    }
    if(!ghost&&(active||hurt||walk||!shadow)){
      const radius=sea?Math.max(39*scale,25*size*r.zoom):39*scale;
      r.worldSprites.draw('dynamic','foot:'+u.id,{x,y:z},{
        x:foot.x-radius,y:foot.y-radius,width:radius*2,height:radius*2
      },ctx=>{
        if(walk&&sea)drawWake(ctx,foot,pose.retreat?{...pose,heading:pose.heading+Math.PI}:pose,size*r.zoom);
        else if(walk)drawTravelEffects(ctx,foot,u.type,pose,scale,false,r.combatSprites);
        ctx.translate(foot.x,foot.y);ctx.scale(scale,scale);
        if(!shadow){
          ctx.fillStyle='#24160768';ctx.beginPath();ctx.ellipse(0,0,9,3.8,0,0,Math.PI*2);ctx.fill();
        }
        if(active){
          ctx.lineWidth=1.57;ctx.strokeStyle='#ffe4a3';ctx.beginPath();ctx.ellipse(0,0,18,8,0,0,Math.PI*2);ctx.stroke();
        }
        if(hurt){
          ctx.fillStyle='#593d33';ctx.fillRect(-15,10,30,3);
          ctx.fillStyle='#bcdb91';ctx.fillRect(-15,10,30*Math.max(0,u.hp)/(u.maxHp||100),3);
        }
      },{bottom:3});
    }
    return {mesh,foot,px:size*r.zoom,top,pose,action};
  }
}
