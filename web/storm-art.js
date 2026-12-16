// Transient weather on the projected map. Ground weather is clipped to the
// public footprint. A vent has its own projected air column above the summit.
const tau=2*Math.PI;
const rand=n=>{const v=Math.sin(n*17.13+9.15)*31327.31;return v-Math.floor(v);};
const clamp=x=>Math.max(0,Math.min(1,x));
const fade=x=>x*x*(3-2*x);
const lattice=Float32Array.from({length:4096},(_,i)=>rand(i));
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),a=fade(x-i),b=fade(y-j),k=i+67*j;
  return (1-b)*((1-a)*lattice[k&4095]+a*lattice[(k+1)&4095])+
    b*((1-a)*lattice[(k+67)&4095]+a*lattice[(k+68)&4095]);
}

// Bake cloud thickness and relief once. Rotating two transparent decks is
// considerably cheaper than evaluating the spiral noise on every HUD tick.
let vortex;
function cloudDeck(){
  if(vortex)return vortex;
  const n=384,c=document.createElement('canvas');
  c.width=c.height=n;
  const ctx=c.getContext('2d'),image=ctx.createImageData(n,n),pixels=image.data;
  const depth=new Float32Array(n*n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i+.5)/n*2-1,y=(j+.5)/n*2-1,r=Math.hypot(x,y);
    if(r>=1)continue;
    const a=Math.atan2(y,x),s=a-5.2*r+.45*Math.sin(3*r);
    const u=Math.cos(s)*r,v=Math.sin(s)*r;
    const cloud=.45*noise(u*11,v*11)+.31*noise(u*28,v*28)+.16*noise(x*72,y*72)+.08*noise(x*149,y*149);
    const band=Math.sin(s*4+.72*Math.sin(s*3)+3*cloud)+.42*Math.sin(s*9+12*r+cloud*3);
    const eye=fade(clamp((r-.094+(cloud-.5)*.062)/.041));
    const eyewall=Math.exp(-(((r-.191)/.117)**2));
    const strength=clamp(.68-r*.74+band*.24+1.27*(cloud-.49)+.48*eyewall);
    depth[j*n+i]=eye*strength*(1-fade(clamp((r-.63)/.37)));
  }
  for(let k=n;k<depth.length-n;k++){
    const d=depth[k],shade=clamp(.31+.58*d+.89*(d-depth[k-n-1])+.31*(d-depth[k-1]));
    pixels[k*4]=83+172*shade;pixels[k*4+1]=116+139*shade;
    pixels[k*4+2]=141+113*shade;pixels[k*4+3]=244*Math.sqrt(d);
  }
  ctx.putImageData(image,0,0);
  vortex=c;
  return c;
}

const puffs=new Map();
function mist(ctx,x,y,w,h,color,alpha){
  if(!puffs.has(color)){
    const c=document.createElement('canvas');c.width=c.height=96;
    const g=c.getContext('2d'),fill=g.createRadialGradient(42,39,0,48,48,48);
    fill.addColorStop(0,color);fill.addColorStop(.46,color+'ba');fill.addColorStop(1,color+'00');
    g.fillStyle=fill;g.fillRect(0,0,96,96);puffs.set(color,c);
  }
  ctx.globalAlpha=alpha;
  ctx.drawImage(puffs.get(color),x-w,y-h,w*2,h*2);
}

function cyclone(ctx,time,power){
  ctx.scale(1,.61);
  mist(ctx,0,9,117,117,'#0c233f',.73);
  mist(ctx,0,5,80,80,'#173854',.54);
  const cloud=cloudDeck();
  for(const [scale,speed,opacity] of [[121,-.105,.42],[97,-.16,.59],[92,-.25,.88],[67,-.36,.31]]){
    ctx.save();ctx.rotate(time*speed);
    ctx.globalAlpha=opacity*(.73+.09*power);
    ctx.drawImage(cloud,-scale,-scale,2*scale,2*scale);ctx.restore();
  }
  ctx.strokeStyle='#f3feff';
  for(let j=0;j<125;j++){
    const r=9+rand(j*8)*58,a=tau*rand(j+2)-time*(.35+6/r);
    ctx.beginPath();ctx.arc(0,0,r,a,a+.031+rand(j)*.139);
    ctx.globalAlpha=.42*(1-r/74);ctx.lineWidth=.23+rand(j+19)*.29;ctx.stroke();
  }
  mist(ctx,0,0,7.4,7.4,'#247c91',.73);
}

// Authored main vent centres in Blender (the tall back cone on Bromo is
// not its crater). Apply the same -0.11 radian plan rotation as build.py.
const vents={
  mount_vesuvius:[-1.6,-.5,19],mount_bromo:[2.4,-.5,13],
  mount_etna:[-1.6,-.5,26],mount_fuji:[-.48,4.69,21.7]
};
function eruption(ctx,time,power,renderer,center,site){
  // The drawn vent must actually be a known volcano. A filtered projection
  // may substitute an arbitrary visible tile for the private centre.
  const vent=vents[center.naturalWonder];
  if(!renderer.volcanoes?.has(center.id)&&!vent)return;
  const base=renderer.heightAt(center),p=renderer.position(center);
  let u=0,v=0;
  if(center.naturalWonder){
    if(!site)return;
    const m=site.matrix.elements,[x,y,h]=vent;
    u=(x*Math.cos(.11)+y*Math.sin(.11))*m[5];
    v=-.6*(y*Math.cos(.11)-x*Math.sin(.11))*m[5]-.8*(m[13]-base+h*m[5]);
  }
  ctx.translate(u,v);
  // A column above an elevated summit can overlap several flat rows. At
  // the fog frontier keep a low fountain instead of printing ash over fog.
  let clearance=70;
  for(let z=0;z<150;z+=14){
    const fringe=[-28,0,28].some(dx=>{
      const t=renderer.tileAtWorld(p.x+u+dx,p.y-z);
      return !t||t.hidden||t.visible===false;
    });
    if(fringe){clearance=Math.min(clearance,z*.6);break;}
  }
  const rise=clamp((clearance-7)/57);
  const intensity=.89+.085*Math.sin(time*5.34);
  mist(ctx,0,0,19,11,'#f45113',.89);
  ctx.scale(.54+.46*rise,.29+.71*rise);
  for(let j=0;j<78;j++){
    const f=(rand(j)+time*.192)%1,r=2+f*(8+14*rand(j+61));
    const x=26*f*f+(rand(j+7)-.5)*r*2.07,y=-f*(41+5*power);
    mist(ctx,x,y,r,r*.85,j%5===0?'#b8a196':j%3===1?'#2b2530':'#695c5d',.84*(1-f*f));
  }
  mist(ctx,0,-4,8,16,'#ff641a',intensity);
  mist(ctx,0,0,6.9,3.5,'#fff037',.98);
  for(let j=0;j<74;j++){
    const f=(rand(j+15)+time*(.51+rand(j)))%1;
    const x=f*(rand(j+54)-.5)*41,y=-(10+rand(j+30)*19)*4*f*(1-f);
    mist(ctx,x,y,.71,1.33,j%2?'#ffd94d':'#ff5409',1-f*.54);
  }
}

// Bake turbulent density, then light the relief from the upper left. Three
// profiles share the same wind, but their crests and shadows roll separately.
const rolls=new Map();
function billow(snow,seed){
  const key=seed+(snow?3:0);
  if(rolls.has(key))return rolls.get(key);
  const n=168,c=document.createElement('canvas');
  c.width=c.height=n;
  const g=c.getContext('2d'),img=g.createImageData(n,n),a=img.data,depth=new Float32Array(n*n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(2*i+1)/n-1,y=(2*j+1)/n-1;
    if(x*x+y*y>1)continue;
    const u=x+seed*8+.25*noise(3*x,4*y),v=y+.15*noise(x*7,y*5+seed*3);
    const rough=noise(u*2.4,v*2.4)*.51+noise(u*5.9,v*5.9)*.28+noise(u*14,v*14)*.14+
      noise(u*34,v*34)*.05+noise(u*71,v*71)*.02;
    depth[j*n+i]=clamp((1-x*x-y*y)*.96+1.26*(rough-.62))*fade(clamp((1-x*x-y*y)*4));
  }
  const low=snow?[41,66,98]:[69,24,12],high=snow?[243,253,255]:[255,199,118];
  for(let k=n+1;k<depth.length-n;k++){
    const d=depth[k];
    if(!d)continue;
    const y=k/(n*n),gradient=d-depth[k-n-1];
    const light=clamp(.84-1.17*y+.36*d+1.29*gradient+.68*(d-depth[k-1]));
    for(let i=0;i<3;i++)a[4*k+i]=low[i]+(high[i]-low[i])*light;
    a[4*k+3]=255*fade(clamp(d*1.62));
  }
  g.putImageData(img,0,0);rolls.set(key,c);return c;
}

function gale(ctx,time,snow,power){
  const intensity=.58+.14*power;
  ctx.rotate(snow?-.207:.098);
  const wind=time*(snow?1.39:.83);
  mist(ctx,-5,4,92,47,snow?'#173655':'#562211',.76*intensity);
  // Skim over the surface, lift at the turbulent front, trail back into dust.
  for(let layer=0;layer<3;layer++){
    for(let i=0;i<9;i++){
      const k=i+layer*17,phase=wind*(.61+rand(k)*.59)+k*2.91;
      const x=(i-4)*14.73+6.6*Math.sin(phase);
      const fall=clamp(1-(x/73)**2);
      const crest=6*Math.sin(x*.061-wind*.57)+3.4*Math.sin(x*.163+wind*.82);
      const y=crest-13+layer*12+5.1*Math.cos(phase)+.048*x;
      const radius=(18+rand(k+27)*12)*(.55+.46*fall)*(1+.148*Math.sin(phase+.32));
      const w=radius*(snow?1.94:1.28),h=radius*(snow?.58:1.04);
      ctx.save();ctx.translate(x,y);ctx.rotate((snow?-.12:0)+Math.sin(phase)*.27);
      ctx.globalAlpha=intensity*fall*(snow?.57:.97);
      ctx.drawImage(billow(snow,k%3),-w,-h,2*w,2*h);
      ctx.restore();
    }
  }
  for(let i=0;i<(snow?31:12);i++){
    const f=(rand(i*9)+wind*(.17+rand(i+75)*.15))%1,x=f*154-77;
    const y=(rand(i+47)-.5)*72+4.6*Math.sin(x*.067+wind+i);
    ctx.globalAlpha=(snow?.58:.21)*Math.sin(f*Math.PI)*intensity;
    ctx.drawImage(billow(snow,i%3),x-32,y-4,48+32*rand(i),3+rand(i+19)*9);
  }
  // Streamers with a bright windward tip, in front of the dark cloud base.
  for(let i=0;i<(snow?58:23);i++){
    const f=(rand(i*19)+wind*(.14+.21*rand(i)))%1,x=f*150-75,y=(rand(i+71)-.5)*69;
    const length=13+rand(i+14)*37;
    ctx.beginPath();
    for(let j=0;j<=9;j++){
      const t=j/9,u=x+t*length-length*.65;
      const v=y+Math.sin(.073*u+i+wind)*2.77+.066*u;
      if(!j)ctx.moveTo(u,v);else ctx.lineTo(u,v);
    }
    ctx.globalAlpha=(snow?.44:.33)*intensity*Math.sin(f*Math.PI);
    ctx.strokeStyle=snow?'#defaff':'#ffce75';ctx.lineWidth=.16+.26*rand(i+64);ctx.stroke();
  }
  for(let i=0;i<(snow?680:364);i++){
    const speed=.28+rand(i+18)*.43,f=(rand(i+231)+wind*speed)%1;
    const x=f*161-80,y=(rand(i+311)-.5)*79+Math.sin(i+x*.066+wind)*3.7;
    const edge=clamp((43-Math.abs(y))/13)*Math.sin(f*Math.PI);
    ctx.globalAlpha=(.25+.72*rand(i+32))*edge*intensity;
    const size=.17+rand(i*11)**3*(snow?1.02:.59);
    if(i%4===0){
      ctx.fillStyle=snow?'#f7ffff':'#603416';
      ctx.beginPath();ctx.arc(x,y,size,0,tau);ctx.fill();
    }else{
      const dx=(snow?1.2:2)+speed*rand(i+8)*(snow?8:11);
      ctx.strokeStyle=snow?'#ffffff':i%3?'#ffdd99':'#9a481d';ctx.lineWidth=size;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+.14*dx+.45*Math.cos(i+x*.066+wind));ctx.stroke();
    }
  }
}

// Feather *inside* the projected footprint. A clipped screen-space cloud
// alone cuts ruler-straight edges through the darkest part of a dust wall.
const masks=new Map();
let air;
function cloudMask(plots){
  const key=plots.join(';');
  if(masks.has(key))return masks.get(key);
  const c=document.createElement('canvas');
  c.width=216;c.height=148;
  const ctx=c.getContext('2d'),mask=ctx.createImageData(c.width,c.height);
  const normals=Array.from({length:6},(_,i)=>[Math.cos(i*tau/6),Math.sin(i*tau/6)]);
  for(const [x,y] of plots){
    const open=normals.filter(([u,v])=>!plots.some(([a,b])=>
      Math.abs(x+60.62*u-a)<1.5&&Math.abs(y+31.5*v/.866-b)<6));
    for(let j=Math.max(0,y+52);j<=Math.min(147,y+96);j++)for(let i=Math.max(0,x+77);i<=Math.min(215,x+139);i++){
      const u=i-x-108,v=(j-y-74)/.6;
      if(Math.max(Math.abs(u),Math.abs(u)*.5+Math.abs(v)*.866)>31)continue;
      let d=31;
      for(const [a,b] of open)d=Math.min(d,30.31-a*u-b*v);
      const k=(j*216+i)*4+3,fray=noise(i*.115,j*.142)*6-3;
      mask.data[k]=Math.max(mask.data[k],255*fade(clamp((d+fray)/18)));
    }
  }
  ctx.putImageData(mask,0,0);
  if(masks.size>=8)masks.delete(masks.keys().next().value);
  masks.set(key,c);
  return c;
}

function front(r,ctx,entries,ox,oy,draw){
  if(!air){
    const c=document.createElement('canvas');c.width=648;c.height=444;
    air=c.getContext('2d');
  }
  const plots=[];
  for(const {p} of entries){
    const x=Math.round((p.x-ox)/r.zoom),y=Math.round((p.y-oy)/r.zoom);
    if(Math.abs(x)<140&&Math.abs(y)<95)plots.push([x,y]);
  }
  air.clearRect(0,0,648,444);
  air.save();air.setTransform(3,0,0,3,324,222);draw(air);air.restore();
  air.save();
  const night=r.sky.state?.value?.y||0;
  if(night){
    air.globalCompositeOperation='source-atop';air.globalAlpha=night*.62;
    air.fillStyle='#162641';air.fillRect(0,0,648,444);air.globalAlpha=1;
  }
  air.globalCompositeOperation='destination-in';
  air.drawImage(cloudMask(plots),0,0,648,444);air.restore();
  ctx.drawImage(air.canvas,-108,-74,216,148);
}

function flood(ctx,time){
  mist(ctx,0,0,69,34,'#4e96ad',.71);
  for(let i=0;i<109;i++){
    const x=rand(i)*107-54,y=((rand(i+56)+time*.087)%1-.5)*60;
    ctx.strokeStyle=i%4?'#bedad6':'#266883';ctx.lineWidth=.21+rand(i+75)*.47;
    ctx.globalAlpha=.25+rand(i+8)*.44;
    ctx.beginPath();ctx.ellipse(x,y,2+rand(i+15)*5,1,0,.42,2.18);ctx.stroke();
  }
}

function drought(ctx,time,power){
  // The ground shader owns the parched soil. Only suspended dust and
  // columns of rising hot air belong above houses and crops.
  const energy=.53+.15*power;
  for(let i=0;i<49;i++){
    const f=(time*.09+rand(i*17))%1,x=f*154-77,y=rand(i+9)*67-33;
    mist(ctx,x,y+2*Math.sin(time+i),11+rand(i)*19,.49+2*rand(i+6),'#fff2b0',.29*energy*Math.sin(f*Math.PI));
  }
  for(let i=0;i<19;i++){
    const x=rand(i+61)*122-61,y=rand(i+74)*51-24;
    for(let j=0;j<7;j++){
      const f=(j/7+time*.31+rand(i))%1;
      const d=2*Math.sin(f*8.1+time*.81+i);
      mist(ctx,x+d,y-f*16,1.63+f*2.1,3.2,'#ffefab',.133*energy*Math.sin(f*Math.PI));
    }
  }
  for(let i=0;i<112;i++){
    const f=(rand(i)+time*.19)%1,x=rand(i+17)*134-67+11*f,y=rand(i+55)*59-25-7*f;
    ctx.globalAlpha=.84*energy*Math.sin(f*Math.PI);
    ctx.fillStyle=i%3?'#ffdc7e':'#ad6431';
    ctx.fillRect(x,y,.27+rand(i)*.63,.44);
  }
}

export function drawStorm(r,ctx,disaster,entries,time){
  const {type,severity=1}=disaster;
  const center=r.game.map.tiles[disaster.center];
  if(!center||center.hidden||center.visible===false||!disaster.tiles.includes(center.id))return;
  const p=r.screen(center),period=r.game.map.wrapX?Math.sqrt(3)*35*r.game.map.width*r.zoom:0;
  const copies=new Set(entries.map(e=>period?Math.round((e.p.x-p.x)/period):0));
  const site=center.naturalWonder&&r.riverlands?.sites.get(center.naturalWonder)?.find(s=>s.id===center.id);
  for(const copy of copies){
    ctx.save();ctx.translate(p.x+period*copy,p.y);ctx.scale(r.zoom,r.zoom);
    if(type==='hurricane')cyclone(ctx,time,severity);
    else if(type==='eruption')eruption(ctx,time,severity,r,center,site);
    else if(type==='duststorm'||type==='blizzard'||type==='drought')
      front(r,ctx,entries,p.x+period*copy,p.y,g=>type==='drought'?drought(g,time,severity):gale(g,time,type==='blizzard',severity));
    else if(type==='flood')flood(ctx,time);
    ctx.restore();
  }
}
