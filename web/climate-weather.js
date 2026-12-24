// The renderer only receives fog-projected footprints. Never look up private weather.
import {projectDam} from './dam-placement.js';
import {drawStorm} from './storm-art.js';
import {groundWeather} from './storm-ground.js';
const images = new Map();
const COLORS = {flood:'#367f9c', drought:'#ac793d', blizzard:'#d9e9ee', duststorm:'#ba8a50', hurricane:'#738d9e', eruption:'#b8653d'};
const R = 35, SY = .6;
function imageFor(renderer, key) {
  if (!images.has(key)) {
    const image = new Image(); image.decoding = 'async';
    image.onload = () => {renderer.dirty = true;};
    image.onerror = () => {images.set(key, null);};
    image.src = '/assets/climate/' + key + '.webp'; images.set(key, image);
  }
  const image = images.get(key);
  return image?.complete && image.naturalWidth ? image : null;
}
function hex(ctx, p, radius) {
  for (let i=0;i<6;i++) {
    const angle=(i*60-30)*Math.PI/180, x=p.x+Math.cos(angle)*radius, y=p.y+Math.sin(angle)*radius*SY;
    if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.closePath();
}
function drawable(renderer,id,copy=0,overhang=0) {
  const tile=renderer.game.map.tiles[id];
  if(!tile||tile.hidden||tile.visible===false)return null;
  const p=renderer.screen(tile),radius=R*renderer.zoom;
  if(renderer.game.map.wrapX){const period=R*Math.sqrt(3)*renderer.game.map.width*renderer.zoom;p.x+=(Math.round((renderer.width/2-p.x)/period)+copy)*period;}
  if(p.x+radius<0||p.x-radius>renderer.width||p.y+radius*1.8<0||p.y-radius-overhang>renderer.height)return null;
  return {tile,p,radius};
}
const drawables=(renderer,id,overhang=0)=>(renderer.game.map.wrapX?[-1,0,1]:[0]).map(copy=>drawable(renderer,id,copy,overhang)).filter(Boolean);
export function drawClimateWeather(renderer,ctx) {
  const climate=renderer.game?.climate;
  if(!climate?.enabled)return;
  const time=renderer.reduced?0:renderer.sky?.elapsed??renderer.time??0;
  ctx.save();
  // The WebGL terrain owns a depth-tested water surface. The canvas-only
  // fallback still needs an indication when no terrain mesh is available.
  if(!renderer.floodMesh)for(const id of climate.inundated||[]) {
    for(const entry of drawables(renderer,id)){ctx.beginPath();hex(ctx,entry.p,entry.radius*.94);ctx.fillStyle='#4a91a040';ctx.fill();}
  }
  for(const disaster of climate.disasters||[]) {
    const erupting=disaster.type==='eruption';
    const entries=disaster.tiles.flatMap(id=>drawables(renderer,id,erupting?renderer.zoom*80:0));
    if(!entries.length)continue;
    const detailed=renderer.sky&&renderer.zoom>=.82;
    const front=detailed&&groundWeather[disaster.type];
    const image=detailed&&(disaster.type==='hurricane'||erupting||front)?null:imageFor(renderer,disaster.type),color=COLORS[disaster.type]||'#8e8572';
    ctx.save();ctx.beginPath();for(const entry of entries)hex(ctx,entry.p,entry.radius*(detailed?1:.99));ctx.clip();
    if(!front)for(const {tile,p,radius}of entries) {
      if(detailed){
        // A flat hex at summit height cuts straight across the cone. Let
        // only a soft fringe of ash or rain sit under the weather art.
        ctx.save();ctx.translate(p.x,p.y);ctx.scale(1,SY);
        const haze=ctx.createRadialGradient(0,0,0,0,0,radius*.86);
        haze.addColorStop(0,erupting?'#c58c6a':color);haze.addColorStop(1,color+'00');
        ctx.fillStyle=haze;ctx.globalAlpha=erupting?.16:.14;
        ctx.fillRect(-radius,-radius,2*radius,2*radius);ctx.restore();
      }else{
        ctx.beginPath();hex(ctx,p,radius);ctx.globalAlpha=disaster.type==='drought'?.13:.17;ctx.fillStyle=color;ctx.fill();
      }
      if(image){
        const drift=Math.sin(time*.45+tile.id)*radius*.07;
        ctx.globalAlpha=detailed?.21:disaster.type==='blizzard'?.65:.43;
        ctx.drawImage(image,p.x-radius*1.55+drift,p.y-radius*1.05,radius*3.1,radius*2.1);
      }
      if(!detailed&&['blizzard','duststorm','hurricane'].includes(disaster.type)) {
        ctx.globalAlpha=.65;ctx.strokeStyle=disaster.type==='duststorm'?'#ead1a0':'#edf4f4';ctx.lineWidth=Math.max(.6,renderer.zoom*.65);
        for(let i=0;i<4;i++) {
          const offset=((time*.09+i*.263+tile.id*.173)%1),x=p.x+(offset-.5)*radius*1.8,y=p.y+Math.sin(i*5+tile.id)*radius*.3;
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+radius*.16,y+radius*.025);ctx.stroke();
        }
      }
    }
    if(detailed&&!erupting)drawStorm(renderer,ctx,disaster,entries,time);
    ctx.restore();
    if(detailed&&erupting)drawStorm(renderer,ctx,disaster,entries,time);
  }
  ctx.restore();
}

// Kept separate from weather, so world buildings cannot be painted over the HUD.
export function drawCityDam(renderer,ctx,site){
  const image=imageFor(renderer,'dam');if(!image)return null;
  const p=projectDam(renderer,site),width=site.width*renderer.zoom,height=width*image.naturalHeight/image.naturalWidth;
  ctx.save();ctx.translate(p.x,p.y);if(site.flip)ctx.scale(-1,1);
  if(site.pillaged)ctx.filter='sepia(.45) saturate(.55) brightness(.65)';
  ctx.drawImage(image,-width*.5,-height*.81,width,height);ctx.restore();
  return {source:image,key:`${site.width}:${site.flip?1:0}:${site.pillaged?1:0}`};
}

// Terrain-only apron and feathered spill. It does not enter the sprite
// texture or projected shadow, and cannot paint on top of the dam itself.
export function drawDamWaterContact(renderer,ctx,site){
  const reach=site.contact;if(!ctx||!reach||site.pillaged||!imageFor(renderer,'dam'))return false;
  const shown=t=>t&&!t.hidden&&t.visible!==false;
  const {x,z,tx,tz,halfWidth}=reach,zoom=renderer.zoom;
  const project=(f,w=0)=>renderer.projectGround(x+tx*f-tz*w,z+tz*f+tx*w);
  const points=[];
  for(let d=1.4;d<=15;d+=2.2){
    const pick=renderer.riverContact?.(x+tx*d,z+tz*d,tx,tz,5);
    if(!pick||!shown(renderer.tileAtWorld(pick.x,pick.z)))break;
    // Do not draw across a shoreline or beyond a diverging channel.
    if(pick.distance>2.9||pick.halfWidth<1.4)break;
    points.push({p:renderer.projectGround(pick.x,pick.z),dx:pick.tx,dz:pick.tz,w:pick.halfWidth,d});
  }
  if(!points.length)return false;
  ctx.save();
  for(const {p,dx,dz,w,d} of points){
    const strength=(1-d/17),acrossAngle=Math.atan2(dx*.60,-dz);
    const a=Math.max(1,w*.75*zoom),b=(.72+d*.015)*zoom,k=Math.max(a,b);
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(acrossAngle);
    const wash=ctx.createRadialGradient(0,0,0,0,0,k);
    wash.addColorStop(0,`rgba(193,231,215,${.55*strength})`);
    wash.addColorStop(.5,`rgba(149,198,189,${.37*strength})`);
    wash.addColorStop(1,'rgba(107,158,153,0)');
    ctx.scale(1,b/k);ctx.fillStyle=wash;ctx.beginPath();ctx.ellipse(0,0,a,k*.90,0,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  for(const side of [-1,1]){
    // A narrow masonry landing joins the dam's feet to the wet riverbank.
    const edge=side*(halfWidth*.82),toe=side*(halfWidth+2.7);
    const worldX=x-tz*toe,worldZ=z+tx*toe,tile=renderer.tileAtWorld(worldX,worldZ);
    if(!shown(tile)||['coast','ocean','lake'].includes(tile.terrain))continue;
    const q=[project(-2.2,edge),project(-3.6,toe),project(1.2,toe),project(2.5,edge)];
    const g=ctx.createLinearGradient(q[0].x,q[0].y,q[1].x,q[1].y);
    g.addColorStop(0,'rgba(114,113,88,.65)');g.addColorStop(.70,'rgba(152,133,94,.45)');g.addColorStop(1,'rgba(159,135,91,0)');
    ctx.beginPath();ctx.moveTo(q[0].x,q[0].y);for(const p of q.slice(1))ctx.lineTo(p.x,p.y);ctx.closePath();ctx.fillStyle=g;ctx.fill();
  }
  ctx.restore();return true;
}
