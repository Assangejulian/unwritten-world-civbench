import {nuclearFootprint,NUCLEAR_FLIGHT_SECONDS} from '/rules.mjs';
import {strikeBody} from './strike-models.js';
import {strikeArc} from './strike-lens.js';
// Projected layers of the pre-integrated volumes from scripts/render-plume.cjs.
// The torus rolls upwards around the cap. Its front lip overlaps the rising column.
import {R,SQ,SY} from './map.js';

export const NUKE_SECONDS=5.65;
export const blastDuration=item=>item==='hydrogenbomb'?6.9:NUKE_SECONDS;
export const dustOnset=item=>.24*(item==='hydrogenbomb'?1.14:1);
const IGNITION=2,RISE_END=IGNITION-.5,TRAIL=2.45;

// Hold the visible map until the dust front forms. Order validation
// continues to use the authoritative snapshot.
export function stageStrike(r,game,before,events,starts,now,windup,reset){
  if(reset){r.strikeHolds=null;r.strikeState=null;return game;}
  const holds=(r.strikeHolds||[]).filter(h=>now<h.until);
  for(const e of events){
    if(e.kind!=='nuke'||!before||!e.target)continue;
    const impact=(starts.get(e.id)??now)+windup;
    const until=impact+dustOnset(e.item);
    if(until<=now)continue;
    const cells=new Set(nuclearFootprint(game,e.target.tile,e.item).filter(id=>{
      const t=before.map.tiles[id];return t&&!t.hidden&&t.visible!==false;
    }));
    holds.push({until,impact,tiles:[...cells].map(id=>before.map.tiles[id]),
      cities:before.cities.filter(c=>cells.has(c.tile)),units:before.units.filter(u=>cells.has(u.tile))});
  }
  r.strikeHolds=holds;
  if(!holds.length){r.strikeState=null;return game;}
  const tiles=game.map.tiles.slice(),cities=game.cities.slice(),units=game.units.slice();
  const seen=id=>tiles[id]&&!tiles[id].hidden&&tiles[id].visible!==false;
  const live=new Set(units.map(u=>u.id));
  let next=Infinity;
  for(const h of holds){
    next=Math.min(next,now<h.impact?h.impact:h.until);
    for(const c of h.cities){
      if(!seen(c.tile))continue;
      const i=cities.findIndex(v=>v.id===c.id);
      if(i>=0&&cities[i].owner===c.owner)cities[i]={...cities[i],hp:c.hp,walls:c.walls,population:c.population};
    }
    for(const t of h.tiles){
      const latest=tiles[t.id];
      if(seen(t.id)&&latest.owner===t.owner&&latest.pillaged&&!t.pillaged)
        tiles[t.id]={...latest,pillaged:false};
    }
    if(now<h.impact)for(const u of h.units){
      if(!live.has(u.id)&&seen(u.tile)&&game.units.every(v=>v.tile!==u.tile||v.owner===u.owner)){
        units.push({...u,strikeEcho:true});live.add(u.id);
      }
    }
  }
  r.strikeState={game,next};
  return {...game,units,cities,map:{...game.map,tiles}};
}

const tau=2*Math.PI,clamp=t=>Math.min(1,Math.max(0,t)),ease=t=>1-(1-clamp(t))**3;
function phase(t,a,b){const f=clamp((t-a)/(b-a));return f*f*(3-2*f);}
const atlas=typeof Image!=='undefined'?new Image():null;
if(atlas){atlas.decoding='async';atlas.src='/assets/air-warfare/plume.webp';}
const patterns=new Map();
function particles(id){
  if(patterns.has(id))return patterns.get(id);
  let seed=(id|0)^0x2cab8237;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const ring=(count,offset=0)=>Array.from({length:count},(_,i)=>{
    const a=tau*(i+.5*rand())/count+offset;
    return {x:Math.cos(a),y:Math.sin(a),phase:rand(),spin:rand()-.5,w:.75+rand()*.45,i:i%4};
  }).sort((a,b)=>a.y-b.y);
  const shape={rim:ring(19),crown:ring(11,.5),shaft:ring(14),base:ring(48),embers:ring(88),haze:ring(17)};
  if(patterns.size>=8)patterns.delete(patterns.keys().next().value);
  patterns.set(id,shape);return shape;
}
function glow(c,x,y,w,h,color,alpha){
  if(alpha<.004||w<=0||h<=0)return;
  c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha=clamp(alpha);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(.36,color+'99');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function volume(c,index,x,y,w,h,angle,heat,opacity,dust=false){
  if(opacity<.008||w<=0||h<=0)return;
  if(!atlas?.naturalWidth){
    glow(c,x,y,w,h,heat>1?'#ffc05b':heat>.5?'#ce5723':'#554439',opacity);return;
  }
  const size=atlas.naturalWidth/4,l=dust?3:Math.floor(heat),mix=dust?0:heat-l;
  c.save();c.translate(x,y);c.rotate(angle);
  const paint=(row,a)=>{
    c.globalAlpha=clamp(a);
    c.drawImage(atlas,index*size+1,row*size+1,size-2,size-2,-w,-h,2*w,2*h);
  };
  paint(l,opacity*(1-mix)/(1-opacity*mix+.00001));
  if(mix>.015)paint(l+1,mix*opacity);
  c.restore();
}
function focus(r,id){
  const tile=r.game?.map?.tiles[id];
  if(!tile||tile.hidden||tile.visible===false)return;
  return r.screenNear?r.screenNear(tile,{x:r.width/2,y:r.height/2}):r.screen(tile);
}
function wave(c,x,y,rx,ry,alpha,weight,arc=0){
  if(alpha<.005||rx<=0||ry<=0)return;
  c.save();c.lineCap='round';
  c.beginPath();c.ellipse(x,y,rx,ry,0,arc,Math.PI-arc);
  if(!arc)c.ellipse(x,y,rx,ry,0,Math.PI,tau);
  c.lineWidth=weight*3;c.strokeStyle='#f7dfbf';c.globalAlpha=.12*alpha;c.stroke();
  c.lineWidth=weight;c.strokeStyle='#fff6de';c.globalAlpha=.45*alpha;c.stroke();
  c.lineWidth=Math.max(1,weight*.18);c.globalAlpha=.8*alpha;c.stroke();c.restore();
}
// Keep the trail in world-relative coordinates so zooming or dragging the
// camera cannot detach the smoke from the launch site and the impact point.
function contrail(c,arc,until,time,scale,seconds){
  const fade=1-phase(time,seconds,seconds+TRAIL);
  if(fade<=0||until<=0)return;
  c.save();c.lineCap='round';c.lineJoin='round';
  for(let i=0;i<58;i++){
    const a=i/58;
    if(a>=until)break;
    const b=Math.min(until,(i+1)/58),start=arc.point(a),end=arc.point(b);
    const age=Math.max(0,time-Math.sqrt(a)*seconds);
    const spread=scale*(1+age*1.23),opacity=fade*(.18+.63*Math.exp(-age*1.4));
    const wind=age*scale*(1.1+.52*Math.sin(i*.47)),lift=age*scale*(.85+.44*Math.cos(i*.7));
    c.beginPath();c.moveTo(start.x+wind,start.y-lift);c.lineTo(end.x+wind,end.y-lift);
    c.globalAlpha=opacity*.48;c.lineWidth=spread*2.45;c.strokeStyle='#e7dfd0';c.stroke();
    c.globalAlpha=opacity;c.lineWidth=spread*.79+scale;c.strokeStyle='#fff3db';c.stroke();
    if(i%3===1)glow(c,start.x+wind,start.y-lift,spread*2.7,spread*1.9,'#eee7dc',opacity*.39);
  }
  c.restore();
}
export function drawIgnition(r,c,event,t){
  if(r.reduced||t<0)return;
  const from=r.game.map.tiles[event.actor.tile],to=r.game.map.tiles[event.target?.tile];
  if(!from||from.hidden||from.visible===false||!to||to.hidden||to.visible===false)return;
  const end=r.screen(to),period=r.wrapWorld?r.cameraBounds.period*r.zoom:0;
  const arc=strikeArc(r.screen(from),end,period);
  const scale=Math.min(1.85,Math.max(.75,Math.sqrt(r.zoom)));
  const length=(event.item==='hydrogenbomb'?40:34)*scale;
  const age=t*NUCLEAR_FLIGHT_SECONDS,elapsed=age-IGNITION,flight=NUCLEAR_FLIGHT_SECONDS-IGNITION;
  const u=clamp(elapsed/flight),silo=event.actor.type==='city';
  if(t>=1){contrail(c,arc,1,elapsed,scale,flight);return;}
  if(elapsed<0){
    const up=phase(age,.34,RISE_END);
    if(!up)return;
    glow(c,arc.x,arc.y,16*scale,6*scale,'#ffa333',.16+.13*up);
    if(silo)strikeBody(r,c,event.item,arc.x,arc.y+length*(.5-up),length,-Math.PI/2,.56,arc.y);
    return;
  }
  const body=arc.point(u*u),angle=body.angle;
  const lengthNow=length*(1-.42*phase(u,.84,1));
  const dx=Math.cos(angle)*lengthNow*.5,dy=Math.sin(angle)*lengthNow*.5;
  // Follow the tail at lift-off and the nose at impact, without a jump.
  const offset=1-2*phase(u,0,1),x=body.x+dx*offset,y=body.y+dy*offset;
  const trailEnd=Math.max(0,u*u-(1-offset)*lengthNow*.43/Math.max(arc.len,100));
  contrail(c,arc,trailEnd,elapsed,scale,flight);
  const flare=1-phase(elapsed,.05,.55);
  glow(c,arc.x,arc.y,32*scale,16*scale,'#ff9138',flare*.94);
  glow(c,arc.x,arc.y,14*scale,8*scale,'#fff7cc',flare);
  c.save();c.translate(x-dx,y-dy);c.rotate(angle);
  c.globalCompositeOperation='lighter';
  const jet=scale*(.94+.12*Math.sin(73*age))*(1+.5*flare);
  glow(c,-8*jet,0,21*jet,5*scale,'#ff6712',.93);
  glow(c,-4*jet,0,10*jet,2.5*scale,'#fff1b7',1);
  c.restore();
  strikeBody(r,c,event.item,x,y,lengthNow,angle,.56+u*3.9);
}
export function drawNuclearBlast(r,c,event,f){
  const p=focus(r,event.target?.tile);if(!p||f>=1||f<0)return;
  const large=event.item==='hydrogenbomb',still=r.reduced;
  const duration=blastDuration(event.item),elapsed=f*(event.duration??duration);
  if(!still&&elapsed<TRAIL)drawIgnition(r,c,event,1+elapsed/NUCLEAR_FLIGHT_SECONDS);
  const radius=R*SQ*(large?3.5:2.5)*(r.zoom||1);
  if(p.x<-radius*1.6||p.x>r.width+radius*1.6||p.y<-radius||p.y>r.height+radius*2.5)return;
  const shape=particles(event.id??event.target.tile);
  const age=still?2.35:f*duration,alpha=still?Math.sin(Math.PI*f):1-phase(f,.72,1);
  const t=age/(large?1.14:1),flash=still?0:1-phase(age,.025,.53);
  const heat=1-phase(t,.38,2.25),rise=ease((t-.11)/3.58),spread=ease(t/.97);
  // Reserve room for the crown below the resource strip, even at close zoom.
  const headroom=Math.min(r.height*.41,Math.max(195,p.y-48)/2.16);
  const size=Math.min(radius,headroom*(large?1:.84)),height=size*(.17+1.12*rise+.15*phase(t,1.2,5));
  const shift=size*.21*phase(t,1.05,5.6),W=size*spread*(.66+.48*rise+.17*phase(t,2.7,5.6));
  c.save();
  c.fillStyle='#301e24';c.globalAlpha=alpha*(still ? .08:.26)*phase(t,.18,1);c.fillRect(0,0,r.width,r.height);
  if(flash>0){
    glow(c,p.x,p.y,radius*3.3,radius*2.6,'#fff3c2',flash*.85);
    c.globalAlpha=flash*.36;c.fillStyle='#ffefc8';c.fillRect(0,0,r.width,r.height);
  }
  c.translate(p.x,p.y);
  glow(c,0,0,radius*1.3,radius*.78,'#2a1616',alpha*phase(t,.05,.9));
  glow(c,0,0,radius*1.07,radius*.54,'#e3480f',alpha*.88*(1-phase(t,1,4.3)));
  const front=ease((age-dustOnset(event.item))/1.21);
  if(!still){
    for(const delay of large?[0,.36]:[0]){
      const a=age-delay,d=ease(a/1.53);
      if(a>0)wave(c,0,0,radius*d*1.28,radius*d*1.28*SY,alpha*(1-phase(a,.35,1.41)),radius*(.009+.046*d));
    }
  }
  const dust=(near)=>{
    for(const b of shape.base){
      if((b.y>=0)!==near)continue;
      const reach=radius*front*(.754+.17*b.w+.17*phase(t,1,5)+b.spin*.18);
      const w=radius*(.096+.14*phase(t,.1,2.2))*b.w;
      volume(c,b.i,b.x*reach,b.y*reach*SY-w*.23,w*1.43,w*(.58+.25*b.phase),b.spin*.52,0,
        alpha*front*(1-phase(t,.85,3.7))*(.13+.39*b.phase),true);
    }
  };
  dust(false);
  for(const b of shape.haze){
    const w=size*(.14+.14*rise)*b.w;
    volume(c,b.i,b.x*size*.46*spread,b.y*size*.14*spread-w*.32,w*1.21,w*.75,b.spin+.12*t,
      Math.min(2,1.83*heat),alpha*spread*.84);
  }
  const capY=-height,steam=phase(t,.28,.76)*(1-phase(t,.95,1.71));
  // The narrow waist carries streaks of hot gas through a darker, cooler outer shell.
  for(let i=0;i<shape.shaft.length;i++){
    const b=shape.shaft[i],u=(i+.27*Math.sin(t*3+b.phase*tau))/shape.shaft.length;
    const w=size*(.162+.54*(u-.38)**2+.064*rise)*b.w*spread;
    volume(c,b.i,shift*u+size*(.048*b.x+.039*Math.sin(u*10+t)),capY*u,w,w*1.49,
      b.spin*.64+.28*Math.sin(5*u+t),clamp(heat+.08-b.phase*.27)*1.87,alpha*.95*phase(t,.12,.49));
  }
  if(!still&&steam>0)wave(c,shift*.53,capY*.53,size*(.19+.42*rise),size*.106,steam*.51,size*.055);
  glow(c,shift,capY+W*.23,W*1.51,W*.82,'#ff7b27',alpha*heat);
  const cap=(b,outer)=>{
    const roll=t*(.73+.16*b.w)+b.phase,turn=Math.cos(roll);
    const scale=outer ? .728+.047*turn:.333;
    const thick=W*b.w*(outer ? .403:.46);
    const x=shift+W*b.x*scale,y=capY+W*((outer ? .105:-.115)+b.y*.131-.067*Math.sin(roll)+b.spin*.15);
    const temp=2*(1-phase(t,.29+b.phase*.44,1.56+b.phase*1.08))*(outer ? .89:1);
    volume(c,b.i,x,y,thick*1.08,thick*(outer ? .83:.93),
      b.spin*.78-b.x*roll*.37,temp,alpha*phase(t,.1,.55));
  };
  for(const b of shape.rim)if(b.y<0)cap(b,true);
  for(const b of shape.crown)cap(b,false);
  for(const b of shape.rim)if(b.y>=0)cap(b,true);
  if(!still){
    const fire=1-phase(t,.45,1.15);
    c.globalCompositeOperation='lighter';
    glow(c,0,-height*.66,size*(.08+.86*spread),size*(.07+.85*spread),'#ff8f23',fire*.89);
    glow(c,0,-height*.57,size*(.09+.51*spread),size*(.09+.5*spread),'#fff7be',fire);
    if(large)glow(c,0,-size*.32,size*.97,size*.63,'#ffedbc',phase(age,.31,.38)*(1-phase(age,.38,.71)));
    for(const b of shape.embers){
      const a=t-.04-b.phase*.25;
      if(a<=0||a>2.35)continue;
      const dist=size*ease(a/2.1)*b.w,dx=b.x*dist,dy=dist*(b.y*.64-.81)+size*.28*a*a;
      if(dy>dist*b.y*.47)continue;
      c.globalAlpha=alpha*(1-phase(a,.51,2.28));c.strokeStyle=b.phase>.5?'#ffd97b':'#ff6c22';
      c.lineWidth=Math.max(.85,size*.007*b.w);
      c.beginPath();c.moveTo(dx,dy);c.lineTo(dx-b.x*size*.029,dy+size*(.026-a*.021));c.stroke();
    }
    c.globalCompositeOperation='source-over';
  }
  dust(true);c.restore();
}
