import {UNIT_ANIMATION_HINTS} from './unit-etchings.js';
const TAU=Math.PI*2,clamp=v=>Math.max(0,Math.min(1,v));
const point=(a,b,f,arc)=>({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f-Math.sin(f*Math.PI)*arc});
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
export function meleeApproach(f){return f<.38?smooth(f/.38):f<.64?1:1-smooth((f-.64)/.36);}
export function attackTiming(type,family,events){
  const release=events?.releasePhase??(['tank','battleship'].includes(type) ? .125 : .375);
  const duration=family==='bullet' ? .18 : family==='arrow' ? .27 : family==='siege' ? .40 : .32;
  const close=['melee','cavalry','naval'].includes(family);
  const impact=events?.impactPhase??(close ? .50 : release+duration);
  const flight=!close&&events?.impactPhase!=null&&impact>release?impact-release:duration;
  return {release,flight,impact};
}
const projectileModel=type=>UNIT_ANIMATION_HINTS[type]?.projectileModel||({qin_crossbow:'crossbow',sea_dog:'frigate',warakaq:'slinger'}[type]||type);
export function projectileKind(type,family){type=projectileModel(type);return family==='torpedo'?'torpedo':family==='bomb'?'bomb':family==='missile'?'missile':['cannon','bombard','frigate'].includes(type)?'cannonball':type==='catapult'||type==='slinger'||family==='siege'?'stone':type==='crossbow'?'bolt':family==='arrow'?'arrow':family==='bullet'?'bullet':family==='shell'?'shell':null;}
function muzzle(c,p,angle,age,scale,vfx){
  if(age<0||age>.18)return;
  if(vfx?.draw(c,'muzzle',p,38*scale,age/.18,angle,[.2,.55]))return;
  c.save();c.translate(p.x,p.y);c.rotate(angle);c.globalAlpha*=1-age/.18;
  c.fillStyle='#ffca74';c.beginPath();c.moveTo(-2,-3*scale);c.lineTo(17*scale,0);c.lineTo(-2,3*scale);c.closePath();c.fill();
  c.fillStyle='#fff3c5';c.beginPath();c.ellipse(2*scale,0,4*scale,3*scale,0,0,TAU);c.fill();c.restore();
}
function impact(c,p,age,scale,water,heavy,vfx,solid=false){
  if(age<0||age>.35)return;
  const f=age/.35;c.save();c.globalAlpha*=1-f*.55;
  if(vfx?.draw(c,water?'splash':solid?'dust':heavy?'explosion':'sparks',p,(heavy?58:solid?32:24)*scale,f,0,[.5,.88])){c.restore();return;}
  c.strokeStyle=water?'#def4ed':'#f4bb72';c.lineWidth=2*scale;c.beginPath();c.ellipse(p.x,p.y,(3+f*19)*scale,(2+f*7)*scale,0,0,TAU);c.stroke();
  for(let i=0;i<(heavy?10:5);i++){const a=i*2.4,x=p.x+Math.cos(a)*f*21*scale,y=p.y+Math.sin(a)*f*8*scale-Math.sin(f*Math.PI)*(9+i%3*5)*scale;c.fillStyle=water?'#d3e9e7':i%2?'#6c6960':'#edc37f';c.beginPath();c.arc(x,y,(heavy?3:1.3)*(1-f)*scale,0,TAU);c.fill();}
  if(heavy&&!water){c.globalAlpha*=.4;c.fillStyle='#555b56';c.beginPath();c.ellipse(p.x-4*f*scale,p.y-13*f*scale,7*f*scale,11*f*scale,0,0,TAU);c.fill();}c.restore();
}
// The opening flourish uses the existing painted atlas. It is part of a
// single naval clip; only the logged collision produces a damage number.
function volley(c,{from,to,px},f,vfx,water){
  if(f<.112||f>.682)return;
  c.save();
  c.globalAlpha=1;
  for(let i=0;i<6;i++){
    const rank=i%3,side=i%2?1:-1;
    const flight=.283+rank*.017,age=f-.112-.018*i;
    const origin={x:from.x+side*.69*px,y:from.y+side*.48*px};
    const end={x:to.x+(rank-1)*px*3.48,y:to.y+px*(side*1.83-.61)};
    if(age>=0&&age<flight){
      const t=age/flight,arc=(7.61+rank*2.28+side*.509)*px;
      const tip=point(origin,end,t,arc),tail=point(origin,end,Math.max(0,t-.234),arc);
      const angle=Math.atan2(end.y-origin.y-Math.PI*arc*Math.cos(t*Math.PI),end.x-origin.x);
      const fade=c.createLinearGradient(tail.x,tail.y,tip.x,tip.y);
      fade.addColorStop(0,'#ffe9ac00');fade.addColorStop(.65,'#fff4c99c');fade.addColorStop(1,'#ffefc9ec');
      c.strokeStyle=fade;c.lineWidth=Math.max(1.15,px*.188);
      c.beginPath();c.moveTo(tail.x,tail.y);
      for(let j=1;j<=5;j++){
        const q=point(origin,end,Math.max(0,t-.234*(1-j/5)),arc);
        c.lineTo(q.x,q.y);
      }
      c.stroke();
      vfx?.draw(c,'arrow',tip,Math.max(17,5.68*px),0,angle);
    }else if(age>=flight&&age<flight+.158){
      const p=(age-flight)/.158;
      c.save();c.globalAlpha=1-p;
      vfx?.draw(c,water?'splash':'dust',end,px*(2.84+4.32*p),p,0,[.5,.875]);c.restore();
    }
  }
  c.restore();
}

// Trail samples are relative to the attacker's ground anchor. Reproject
// them with the current camera so a pan cannot drag a streak across the map.
const mountedTrails=new WeakMap();
function mountedEdge(c,contact,event,a,zoom,scale,f,age){
  if(!event||!contact.tip||!contact.grip||age<-.23||age>.19)return;
  const tip=contact.tip,grip=contact.grip,slash=contact.kind==='slash';
  const dx=tip.x-grip.x,dy=tip.y-grip.y,len=Math.hypot(dx,dy);
  if(len<3)return;
  const power=Math.sin(Math.PI*Math.max(0,Math.min(1,(age+.23)/.42)));
  c.save();c.lineCap='round';c.lineJoin='round';
  const alpha=c.globalAlpha*power;
  if(slash){
    let history=mountedTrails.get(event);
    if(!history||history.at(-1)?.f>f){
      history=[];mountedTrails.set(event,history);
    }
    const px=(tip.x-a.x)/zoom,py=(tip.y-a.y)/zoom;
    if(history.at(-1)?.f!==f)history.push({f,px,py,dx:dx/zoom,dy:dy/zoom});
    while(history.length>12||f-history[0].f>.108)history.shift();
    const edge=(s,k)=>[a.x+(s.px-k*s.dx)*zoom,a.y+(s.py-k*s.dy)*zoom];
    for(let i=1;i<history.length;i++){
      const u=history[i-1],v=history[i],s=1-(f-u.f)/.108,t=1-(f-v.f)/.108;
      c.globalAlpha=alpha*.33*t*t;
      c.fillStyle='#fff0bd';c.beginPath();
      c.moveTo(...edge(u,0));c.lineTo(...edge(v,0));c.lineTo(...edge(v,t*.39));c.lineTo(...edge(u,s*.39));c.closePath();c.fill();
      c.globalAlpha=alpha*.79*t;c.lineWidth=Math.max(.7,scale*.72*t);
      c.strokeStyle='#fffbe5';c.beginPath();c.moveTo(...edge(u,0));c.lineTo(...edge(v,0));c.stroke();
    }
  }
  const line=(k,w,color,intensity)=>{
    c.globalAlpha=alpha*intensity;c.strokeStyle=color;c.lineWidth=w;
    c.beginPath();c.moveTo(tip.x-k*dx,tip.y-k*dy);c.lineTo(tip.x,tip.y);c.stroke();
  };
  const k=slash?.52:Math.min(.23,scale*11/len);
  line(k,2.6*scale,'#ffe5a6',.23);line(k,.73*scale,'#fffcde',.92);
  if(age>=0&&age<.135){
    const t=age/.135;
    c.translate(contact.x,contact.y);
    c.globalAlpha=alpha*(1-t);c.lineWidth=.74*scale;c.strokeStyle='#fff1bf';
    c.beginPath();
    for(let i=0;i<6;i++){
      const angle=i*2.4+(slash?.38:1.22),d=(3+12*t)*(1+i%3*.22)*scale;
      const x=d*Math.cos(angle),y=d*Math.sin(angle);
      c.moveTo(x*(.3+.68*t),y*(.3+.68*t));c.lineTo(x,y);
    }
    c.stroke();
  }
  c.restore();
}

export function drawAttack(c,{a,b,f,family,type,scale=1,water=false,vfx=null,painted=false,contact=null,event=null,zoom=1}){
  type=projectileModel(type);
  if(family==='torpedo'){
    const {release,flight}=attackTiming(type,family),age=f-release,angle=Math.atan2(b.y-a.y,b.x-a.x);
    if(age>=0&&age<flight)vfx?.draw(c,'torpedo',point(a,b,age/flight,0),36*scale,age/flight,angle,[.7,.5]);
    impact(c,b,age-flight,scale,true,true,vfx);return;
  }
  if(family==='bomb'){const age=f-.375,flight=.32;if(age>=0&&age<flight){const drop=age/flight,p=type==='drone'?point(a,b,drop,12*scale):{x:b.x,y:b.y-(1-drop)*55*scale},angle=type==='drone'?Math.atan2(b.y-a.y,b.x-a.x):Math.PI/2;vfx?.draw(c,'bomb',p,17*scale,drop,angle);}impact(c,b,age-flight,scale,water,true,vfx);return;}
  if(contact?.origin)a=contact.origin;
  const direction=Math.atan2(b.y-a.y,b.x-a.x),arrow=family==='arrow',bullet=family==='bullet',shell=family==='shell'||family==='missile',siege=family==='siege';
  if(!arrow&&!bullet&&!shell&&!siege){
    if(contact?.volley)volley(c,contact.volley,f,vfx,water);
    // The weapon stays on its sprite; a short painted edge follows the contact swing.
    const p=Number.isFinite(contact?.x)?contact:point(a,b,.78,0);
    const age=f-(contact?.events?.impactPhase??.50);
    if(contact?.kind==='slash'||contact?.kind==='thrust')mountedEdge(c,contact,event,a,zoom,scale,f,age);
    else if(family!=='naval'&&age>=-.07&&age<=.10){c.save();c.globalAlpha*=Math.sin((age+.07)/.17*Math.PI);vfx?.draw(c,'slash',p,22*scale,0,direction);c.restore();}
    impact(c,p,age,scale,water,false,vfx);return;
  }
  const naval=['frigate','destroyer','battleship'].includes(type),count=naval||type==='hwacha'?3:UNIT_ANIMATION_HINTS[type]?.burst||1;
  const projectile=projectileKind(type,family),solid=['cannonball','stone'].includes(projectile);
  for(let i=0;i<count;i++){
    const timing=attackTiming(type,family,contact?.events),release=timing.release+i*.07,flight=timing.flight,age=f-release,shot=clamp(age/flight),arc=siege?45*scale:arrow?18*scale:shell?25*scale:0;
    const origin={x:a.x+Math.cos(direction)*(painted||contact?.origin?0:8)*scale,y:a.y+i*3*scale};
    if((shell||bullet)&&!painted)muzzle(c,origin,direction,age,scale,vfx);
    if(age>=0&&age<flight){
      const p=point(origin,b,shot,arc),previous=point(origin,b,Math.max(0,shot-.035),arc),angle=Math.atan2(p.y-previous.y,p.x-previous.x);
      if((shell||type==='hwacha')&&age<.14){c.save();c.globalAlpha*=.28*(1-age/.14);vfx?.draw(c,'smoke',origin,15*scale,age/.14,0,[.5,.85]);c.restore();}
      if(family==='missile'){c.save();c.globalAlpha*=.65;vfx?.draw(c,'smoke',{x:p.x-Math.cos(angle)*8*scale,y:p.y-Math.sin(angle)*8*scale},18*scale,shot,angle,[.9,.5]);c.restore();}
      const name=projectile==='shell'?(naval?'navalShell':'tankShell'):projectile,width=({cannonball:8,bullet:9,missile:22,bolt:18,arrow:22,stone:9,shell:16})[projectile]||16;
      // Projectile bodies always use authored pixels; primitives are reserved
      // for light/impact fallbacks while the existing effect sheet loads.
      vfx?.draw(c,name,p,width*scale,0,angle);
    }
    impact(c,b,age-flight,scale,water,shell||siege,vfx,solid);
  }
}
