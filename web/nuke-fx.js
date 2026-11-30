// Code-rendered nuclear detonation for the 2D action layer: flash, fireball, twin ground shock rings,
// rising stem and rolling cap, condensation collar, embers and a cooling scorch. No image assets.
import {R,SQ,SY} from './map.js';

export const NUKE_SECONDS=4.6;
const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=t=>1-(1-t)**3,smooth=t=>t*t*(3-2*t);
const span=(f,a,b)=>clamp((f-a)/(b-a));
// Stable per-detonation noise so the cloud keeps its shape from frame to frame.
function noise(seed){let x=(seed|0)*0x9e3779b1^0x85ebca6b;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return ((x>>>0)%100000)/100000;};}
const shapes=new Map();
function shapeFor(seed){
  let shape=shapes.get(seed);if(shape)return shape;
  const rnd=noise(seed+17),puffs=[],stem=[],embers=[],dust=[];
  for(let i=0;i<26;i++){const ring=i<16?1:i<23?.58:.18,angle=(i/(i<16?16:i<23?7:3))*TAU+rnd()*.5;puffs.push({angle,ring,size:.3+rnd()*.2+(1-ring)*.22,lift:(rnd()-.5)*.16,phase:rnd()*TAU,heat:rnd()});}
  for(let i=0;i<9;i++)stem.push({at:i/8,wobble:(rnd()-.5)*.1,size:.2+rnd()*.07,phase:rnd()*TAU});
  for(let i=0;i<34;i++)embers.push({angle:rnd()*TAU,reach:.35+rnd()*.95,height:.35+rnd()*.9,delay:rnd()*.12,size:.8+rnd()*1.6});
  for(let i=0;i<20;i++)dust.push({angle:(i/20)*TAU+rnd()*.2,size:.16+rnd()*.12,drift:.85+rnd()*.3});
  shape={puffs,stem,embers,dust};shapes.set(seed,shape);if(shapes.size>12)shapes.delete(shapes.keys().next().value);return shape;
}
let master=1;
function blob(c,x,y,rx,ry,stops,alpha){
  alpha*=master;if(rx<=.5||ry<=.5||alpha<=.003)return;
  c.save();c.translate(x,y);c.scale(1,ry/rx);const g=c.createRadialGradient(0,0,0,0,0,rx);for(const [at,color] of stops)g.addColorStop(at,color);
  c.globalAlpha=clamp(alpha);c.fillStyle=g;c.beginPath();c.arc(0,0,rx,0,TAU);c.fill();c.restore();
}
const FIRE=[[0,'rgba(255,255,244,1)'],[.22,'rgba(255,238,170,.98)'],[.5,'rgba(255,162,58,.86)'],[.78,'rgba(196,62,22,.5)'],[1,'rgba(90,18,8,0)']];
const smoke=heat=>{const hot=clamp(heat),r=Math.round(96+hot*158),g=Math.round(84+hot*62),b=Math.round(78-hot*34);return [[0,`rgba(${r},${g},${b},.97)`],[.6,`rgba(${Math.round(r*.78)},${Math.round(g*.72)},${Math.round(b*.76)},.93)`],[.86,`rgba(${Math.round(r*.5)},${Math.round(g*.46)},${Math.round(b*.5)},.55)`],[1,'rgba(28,22,20,0)']];};
const LIT=[[0,'rgba(255,240,214,.62)'],[.55,'rgba(238,206,170,.24)'],[1,'rgba(230,190,150,0)']],SHADE=[[0,'rgba(22,14,14,.5)'],[.7,'rgba(22,14,14,.22)'],[1,'rgba(22,14,14,0)']];
// One billow: body, a sunlit shoulder and a shaded belly, so the cloud reads as volume instead of fog.
function puff(c,x,y,size,squash,heat,alpha){blob(c,x,y,size,size*squash,smoke(heat),alpha);blob(c,x-size*.26,y-size*squash*.34,size*.56,size*squash*.5,LIT,alpha*(.55+heat*.3));blob(c,x+size*.16,y+size*squash*.42,size*.7,size*squash*.42,SHADE,alpha*.8);}

export function drawNuclearBlast(renderer,c,event,f){
  const map=renderer.game?.map,tile=map?.tiles[event.target?.tile];if(!tile)return;
  const zoom=renderer.zoom||1,radius=R*SQ*2.5*zoom,flat=SY,width=renderer.width,height=renderer.height;
  // On a wrapped world draw the copy of the target that is nearest the middle of the view.
  const p=renderer.screenNear?renderer.screenNear(tile,{x:width/2,y:height/2}):renderer.screen(tile);
  if(p.x<-radius*2||p.x>width+radius*2||p.y<-radius||p.y>height+radius*3)return;
  const shape=shapeFor(event.id??event.target.tile),still=!!renderer.reduced;
  c.save();c.lineCap='round';
  // Motion-reduced: one still plate of the risen cloud that fades in and out; no flash, rings or sparks.
  master=still?Math.sin(clamp(f)*Math.PI):1;if(still)f=.62;
  const fade=1-span(f,.82,1),flash=still?0:f<.02?f/.02:1-span(f,.02,.2);
  // 1. the whole chart is bleached for an instant, then keeps a warm cast while the fireball burns
  if(flash>0){c.globalCompositeOperation='lighter';c.globalAlpha=flash*.82;c.fillStyle='#fff6e2';c.fillRect(0,0,width,height);c.globalCompositeOperation='source-over';}
  const cast=still?0:span(f,.02,.1)*(1-span(f,.2,.6));
  if(cast>0){const g=c.createRadialGradient(p.x,p.y,radius*.2,p.x,p.y,Math.max(width,height)*.8);g.addColorStop(0,'rgba(255,170,70,.34)');g.addColorStop(1,'rgba(255,120,40,0)');c.globalAlpha=cast;c.fillStyle=g;c.fillRect(0,0,width,height);}
  // 2. scorched ground with a cooling ember rim
  const burn=span(f,.04,.22)*fade;
  blob(c,p.x,p.y,radius*1.02,radius*1.02*flat,[[0,'rgba(18,10,8,.78)'],[.62,'rgba(32,16,10,.6)'],[.9,'rgba(60,24,10,.28)'],[1,'rgba(60,24,10,0)']],burn);
  c.globalCompositeOperation='lighter';
  blob(c,p.x,p.y,radius*.86,radius*.86*flat,[[0,'rgba(255,150,50,.0)'],[.7,'rgba(255,110,30,.26)'],[.92,'rgba(255,70,20,.2)'],[1,'rgba(255,60,10,0)']],burn*(1-span(f,.3,.9))*(0.75+.25*Math.sin(f*90)));
  // 3. twin shock rings racing over the ground
  for(const [start,end,reach,line] of [[.03,.34,1.45,5],[.1,.5,1.9,3]]){
    const t=still?0:span(f,start,end);if(t<=0||t>=1)continue;const rr=radius*reach*ease(t),alpha=(1-t)**1.4;
    c.save();c.translate(p.x,p.y);c.scale(1,flat);c.globalAlpha=alpha*.9;c.strokeStyle='#fff3d6';c.lineWidth=Math.max(1.5,line*zoom*(1-t*.6));c.beginPath();c.arc(0,0,rr,0,TAU);c.stroke();
    c.globalAlpha=alpha*.3;c.strokeStyle='#ffb45e';c.lineWidth=Math.max(4,18*zoom*(1-t));c.beginPath();c.arc(0,0,rr*.96,0,TAU);c.stroke();c.restore();
  }
  // 4. fireball
  const ball=span(f,.01,.2),cool=span(f,.16,.5),ballR=radius*(.2+.62*ease(ball)),lift=radius*.55*smooth(span(f,.06,.5));
  blob(c,p.x,p.y-ballR*.42-lift,ballR,ballR*.88,FIRE,(1-cool)*1.1);
  blob(c,p.x,p.y-lift*.4,ballR*1.5,ballR*1.5*flat,[[0,'rgba(255,214,140,.5)'],[1,'rgba(255,120,40,0)']],(1-cool)*.7);
  c.globalCompositeOperation='source-over';
  // 5. ground dust skirt thrown outward by the blast wave
  const skirt=span(f,.08,.6);
  if(skirt>0&&fade>0)for(const d of shape.dust){const rr=radius*(.3+.95*ease(skirt)*d.drift),x=p.x+Math.cos(d.angle)*rr,y=p.y+Math.sin(d.angle)*rr*flat-radius*.05*skirt,s=radius*d.size*(.6+skirt*.9);blob(c,x,y,s,s*.62,[[0,'rgba(120,98,74,.62)'],[.6,'rgba(94,76,58,.38)'],[1,'rgba(70,56,44,0)']],(1-span(f,.45,.95))*.8);}
  // 6. stem and rolling cap
  // The ground marks keep the true five-by-five footprint; the column is capped so it stays inside the view.
  const tall=Math.min(radius,Math.min(width,height)*.27),rise=smooth(span(f,.1,.66)),top=tall*1.42*rise,heat=1-span(f,.14,.62),cloud=span(f,.1,.22)*fade;
  if(cloud>0){
    for(const s of shape.stem){const y=p.y-top*s.at*.92,taper=1-.34*Math.sin(s.at*Math.PI),size=tall*s.size*(1.1-s.at*.25)*taper*(.7+rise*.5),x=p.x+Math.sin(f*7+s.phase)*tall*.012+tall*s.wobble*s.at;puff(c,x,y,size,1.2,heat*(.35+s.at*.3),cloud*.94);}
    blob(c,p.x,p.y-tall*.05,tall*.34*(.6+rise*.6),tall*.15*(.6+rise*.6),smoke(heat*.3),cloud*.9);
    const capY=p.y-top,capR=tall*(.24+.5*ease(span(f,.14,.74))),roll=f*4.2;
    for(const q of shape.puffs){
      const a=q.angle+roll*(q.ring>.5?.12:-.2),x=p.x+Math.cos(a)*capR*q.ring,y=capY+Math.sin(a)*capR*q.ring*.36+capR*q.lift-capR*.1*Math.sin(roll+q.phase)*(1-q.ring),size=capR*q.size*(.92+.08*Math.sin(roll*1.7+q.phase));
      puff(c,x,y,size,.82,heat*(.25+q.heat*.75)*(q.ring<.4?1.25:1),cloud*.95);
    }
    // glowing throat under the cap while it is still burning
    c.globalCompositeOperation='lighter';blob(c,p.x,capY+capR*.18,capR*.62,capR*.3,[[0,'rgba(255,196,96,.7)'],[.6,'rgba(255,110,36,.34)'],[1,'rgba(255,80,20,0)']],heat*cloud);
    // 7. condensation collar
    const collar=still?0:span(f,.2,.62);if(collar>0&&collar<1){c.save();c.translate(p.x,p.y-top*.52);c.scale(1,.26);c.globalAlpha=Math.sin(collar*Math.PI)*.5;c.strokeStyle='#f4efe6';c.lineWidth=Math.max(2,tall*.05*(1-collar*.5));c.beginPath();c.arc(0,0,tall*(.26+.5*collar),0,TAU);c.stroke();c.restore();}
    // 8. embers on ballistic arcs
    for(const e of shape.embers){const t=still?0:span(f,.05+e.delay,.6+e.delay);if(t<=0||t>=1)continue;const reach=radius*e.reach*t,x=p.x+Math.cos(e.angle)*reach,y=p.y+Math.sin(e.angle)*reach*flat-radius*e.height*4*t*(1-t);c.globalAlpha=(1-t)*.95;c.fillStyle=t<.4?'#fff0b8':'#ff9a3c';c.beginPath();c.arc(x,y,Math.max(.8,e.size*zoom*(1-t*.5)),0,TAU);c.fill();}
    c.globalCompositeOperation='source-over';
  }
  master=1;c.restore();
}
