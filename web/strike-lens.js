import {DIRECTIONS,dist,nuclearRange,nuclearOrigin,nuclearRadius,nuclearFootprint} from '/rules.mjs';
import {chartX} from './world-camera.js';
import {language} from './i18n.js';

// Build geometry once per order. Only the server's actions can authorize a strike.
function region(map,ids){
  const included=new Set(ids),edges=[];
  for(const id of ids){
    const t=map.tiles[id];
    for(let i=0;i<6;i++){
      const [dq,dr]=DIRECTIONS[(6-i)%6],r=t.r+dr;
      let col=t.q+dq+Math.floor(r/2);
      if(map.wrapX)col=(col+map.width)%map.width;
      if(col<0||col>=map.width||!included.has(r*map.width+col))edges.push([id,i]);
    }
  }
  return {ids,edges};
}

export function createStrikeLens(game,carrier,item,actions){
  const {map}=game,origin=nuclearOrigin(game,carrier);
  if(origin==null)return null;
  const range=nuclearRange(carrier.type&&carrier.type!=='city'?carrier.type:'missilesilo');
  const cells=map.tiles.filter(t=>dist(t,map.tiles[origin],map)<=range).map(t=>t.id);
  const targets=new Map(actions.map(a=>[a.tile,a.hint]));
  return {origin,item,range,targets,reach:region(map,cells),focus:null};
}

export function aimStrike(game,lens,t){
  const en=language().startsWith('en'),fusion=lens.item==='hydrogenbomb';
  const name=fusion?(en?'Thermonuclear':'氢弹'):(en?'Atomic':'原子弹');
  const d=t?dist(game.map.tiles[lens.origin],t,game.map):null;
  const stats=[name,(en?'Range ':'射程 ')+(d===null?'':d+' / ')+lens.range];
  const hint=lens.targets.get(t?.id),canAim=t&&!t.hidden&&d<=lens.range;
  if(!canAim)lens.focus=null;
  else if(lens.focus?.id!==t.id){
    const cells=hint?.footprint??nuclearFootprint(game,t.id,lens.item);
    lens.focus={id:t.id,live:!!hint&&!hint.neutral,area:region(game.map,cells),
      core:region(game.map,nuclearFootprint(game,t.id,lens.item,true))};
  }
  if(!t){
    stats.push((en?'Blast radius ':'爆炸半径 ')+nuclearRadius(lens.item)+(en?'':' 格'));
    if(![...lens.targets.values()].some(h=>!h.neutral))stats.push(en?'No targets in range':'射程内暂无可选目标');
  }else if(d>lens.range)stats.push(en?'Out of range':'超出射程');
  else if(!hint)stats.push(t.hidden||t.visible===false?(en?'No line of sight':'未取得视野'):(en?'No valid target':'无可选目标'));
  else if(hint.neutral)stats.push(en?'Neutral in area':'涉及中立方');
  else {
    const friendly=hint.friendlyCities+hint.friendlyFacilities+hint.friendlyUnits;
    stats.push((en?'Radius ':'半径 ')+nuclearRadius(lens.item)+(en?' · ':' 格 · ')+lens.focus.area.ids.length+(en?' tiles':' 格受影响'));
    stats.push(en?'Enemy '+hint.enemyCities+' cities / '+hint.enemyUnits+' units':'敌方 '+hint.enemyCities+' 城 · '+hint.enemyUnits+' 部队');
    if(friendly)stats.push(en?'⚠ Friendly '+friendly:'⚠ 己方 '+friendly);
    if(hint.interception)stats.push((en?'Interceptors ':'拦截 ')+hint.interception);
  }
  return stats.join('  ·  ');
}

function boundary(c,region,corner,color,width,dashes=[]){
  c.beginPath();
  for(const [id,i] of region.edges){
    const a=corner(id,i),b=corner(id,(i+1)%6);
    c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
  }
  c.lineCap='round';c.strokeStyle='#24170ea0';c.lineWidth=width+2;c.stroke();
  c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dashes);c.stroke();c.setLineDash([]);
}

function tint(c,region,corner,ink){
  c.beginPath();
  for(const id of region.ids){
    for(let i=0;i<6;i++){
      const v=corner(id,i);
      if(i)c.lineTo(v.x,v.y);else c.moveTo(v.x,v.y);
    }
    c.closePath();
  }
  c.fillStyle=ink;c.fill();
}

function marker(c,p,r,ink,locked){
  c.save();c.translate(p.x,p.y);
  c.beginPath();
  for(let i=0;i<4;i++){
    c.moveTo(0,-r*1.16);c.lineTo(0,-r*.73);
    c.moveTo(r*Math.cos(.26),r*Math.sin(.26));c.arc(0,0,r,.26,Math.PI/2-.26);
    c.rotate(Math.PI/2);
  }
  c.strokeStyle='#24160ed4';c.lineWidth=4;c.stroke();c.strokeStyle=ink;c.lineWidth=2;c.stroke();
  if(locked){c.beginPath();c.arc(0,0,3.2,0,2*Math.PI);c.fillStyle=ink;c.fill();}
  c.restore();
}

// Screen-space arc with vertical lift, tangential turn and a steep dive.
// Anchor on the target copy and select the nearest launch site.
export function strikeArc(a,b,period=0){
  const x=a.x+(period?Math.round((b.x-a.x)/period)*period:0);
  const dx=b.x-x,dy=b.y-a.y,len=Math.hypot(dx,dy);
  const rise=Math.min(262,37+len*.35);
  const offset=Math.abs(dx)<1?Math.sign(dy)*Math.min(92,len*.25):0;
  const cx=x+.81*dx+offset,cy=Math.min(a.y,b.y)-rise;
  return {x,y:a.y,cx,cy,len,point(t){
    const s=1-t;
    return {x:s*s*(1+2*t)*x+3*s*t*t*cx+t*t*t*b.x,
      y:s*s*s*a.y+3*s*t*cy+t*t*t*b.y,
      angle:Math.atan2(s*s*(cy-a.y)+t*t*(b.y-cy),2*s*t*(cx-x)+t*t*(b.x-cx))};
  }};
}

export function drawStrikeLens(r,c,vertex){
  const {origin,targets,reach,focus}=r.strikeLens,tiles=r.game.map.tiles;
  const center=id=>r.screen(tiles[id]),scale=Math.max(.72,Math.min(1.3,r.zoom));
  c.save();
  boundary(c,reach,vertex,'#ffe5a1',1.8,[6,5]);
  const a=center(origin);
  if(focus){
    const b=center(focus.id),period=r.wrapWorld?r.cameraBounds.period*r.zoom:0;
    const arc=strikeArc(a,b,period);
    const live=focus.live,ink=live?'#ffbf77':'#ecdbb7';
    tint(c,focus.area,vertex,live?'#ff772c38':'#f9db9218');
    tint(c,focus.core,vertex,live?'#d2282568':'#cb853029');
    boundary(c,focus.area,vertex,ink,1.8,live?[]:[5,5]);
    boundary(c,focus.core,vertex,live?'#ff7159':'#e2ba80',1.35,[4,4]);
    // A measured spoke shows the blast radius, with one stop per hex.
    const dx=arc.x<=b.x?-1:1;
    const radius=nuclearRadius(r.strikeLens.item),v=vertex(focus.id,0),w=vertex(focus.id,2);
    const pitch=Math.abs(v.x-w.x);
    c.save();c.translate(b.x,b.y);c.scale(dx,1);
    c.strokeStyle=ink;c.lineWidth=1.3;c.fillStyle=ink;
    c.beginPath();c.moveTo(0,0);c.lineTo(radius*pitch,0);c.stroke();
    for(let n=1;n<=radius;n++){
      c.beginPath();c.arc(n*pitch,0,n===radius?3.4:2,0,Math.PI*2);c.fill();
    }
    c.restore();
    if(arc.len>22){
      c.beginPath();c.moveTo(arc.x,arc.y);
      c.bezierCurveTo(arc.x,arc.cy,arc.cx,arc.cy,b.x,b.y);
      c.strokeStyle='#21140f88';c.lineWidth=3.6;c.stroke();
      c.strokeStyle=ink;c.lineWidth=1.9;c.setLineDash([7,5]);c.stroke();c.setLineDash([]);
      const arrow=arc.point(.68);
      c.save();c.translate(arrow.x,arrow.y);c.rotate(arrow.angle);
      c.beginPath();c.moveTo(7,0);c.lineTo(-5,5);c.lineTo(-2,0);c.lineTo(-5,-5);c.closePath();
      c.fillStyle=ink;c.fill();c.restore();
    }
  }
  marker(c,a,12*scale,'#a3f2eb',true);
  for(const [id,hint] of targets){
    if(!hint.neutral)marker(c,center(id),(id===focus?.id?24:17)*scale,id===focus?.id?'#fff0c7':'#ff8869',id===focus?.id);
  }
  c.restore();
}

// Keep the full reach visible even when the map camera is close to the carrier.
export function drawStrikeInset(r,c,radius,corners){
  const {reach,origin,focus,targets}=r.strikeLens,scale=r.miniScale;
  const center=id=>{const p=r.position(r.game.map.tiles[id]);p.x=chartX(p.x,r.chartBounds);return p;};
  const point=(id,i)=>{const p=center(id),[dx,dy]=corners[i];return {x:p.x+dx*radius*Math.sqrt(3)/2,y:p.y+dy*radius/2};};
  c.save();
  tint(c,reach,point,'#ffd26626');
  c.beginPath();
  for(const [id,i] of reach.edges){const a=point(id,i),b=point(id,(i+1)%6);c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);}
  c.lineWidth=1.7/scale;c.strokeStyle='#ffe598';c.stroke();
  if(focus)tint(c,focus.area,point,focus.live?'#ec432bc7':'#ad7d5277');
  const dot=(id,color)=>{const p=center(id);c.fillStyle=color;c.beginPath();c.ellipse(p.x,p.y,2.6/scale,4/scale,0,0,Math.PI*2);c.fill();c.strokeStyle='#201715';c.lineWidth=1/scale;c.stroke();};
  for(const [id,h] of targets)if(!h.neutral)dot(id,'#ff705b');
  dot(origin,'#8ffff5');c.restore();
}
