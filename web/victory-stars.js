// A tilted camera settles on three groups of stars. All lights have independent
// positions on the celestial sphere. The lines are illustrations, not an ephemeris.
const {sin,cos,PI,floor,sqrt,exp,pow}=Math;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
function generator(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function base(w,h){
  const rnd=generator(913),c=document.createElement('canvas');
  const cols=c.width=512,rows=c.height=Math.min(960,Math.ceil(cols*h/w));
  const ctx=c.getContext('2d'),image=ctx.createImageData(cols,rows),bytes=image.data;
  const grid=Float32Array.from({length:256*256},rnd);
  const read=(x,y)=>grid[(x&255)+((y&255)<<8)];
  function noise(x,y){
    const i=floor(x),j=floor(y),u=ease(x-i),v=ease(y-j);
    return (1-v)*((1-u)*read(i,j)+u*read(i+1,j))+v*((1-u)*read(i,j+1)+u*read(i+1,j+1));
  }
  const clouds=(x,y)=>noise(x,y)*.41+noise(2*x,2*y)*.23+noise(5*x,5*y)*.15+
    noise(13*x,13*y)*.11+noise(35*x,35*y)*.067+noise(137*x,137*y)*.033;
  for(let j=0,p=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=i/cols,y=j/rows;
    const a=x*6+48,b=y*5+70;
    const n=clouds(a,b),d=y-.74+x*.65+(n-.5)*.54;
    const band=exp(-d*d*25),core=exp(-d*d*292);
    const dust=clouds(a*2.4+2*n,b*3.8-n)*band;
    const s=pow(n,3.2)*(band*1.8+core*1.85)*(.7+rnd()*.7);
    const glow=exp(-((x-.47)**2+(y-.42)**2)*5);
    const gold=s*84*glow,speck=rnd()*3;
    bytes[p++]=4+gold+20*n*n+41*s+speck;
    bytes[p++]=9+gold*.68+26*n*n+31*dust+49*s+speck;
    bytes[p++]=23+gold*.49+50*n*n+44*dust+90*s+speck;
    bytes[p++]=255;
  }
  ctx.putImageData(image,0,0);
  return c;
}
const charts=[
  {at:11.1,x:.235,y:.44,nodes:[[-.52,-.26],[-.31,-.27],[-.15,-.13],[.02,-.11],[.46,-.12],[.35,.26],[.054,.19]],lines:[[0,1,2,3,4,5,6,3]]},
  {at:12.45,x:.505,y:.266,nodes:[[-.41,-.09],[-.25,.22],[-.015,-.03],[.22,.13],[.38,-.22]],lines:[[0,1,2,3,4]]},
  {at:13.6,x:.765,y:.43,nodes:[[-.07,-.52],[-.36,-.28],[.25,-.4],[.12,-.09],[-.01,-.04],[-.14,0],[-.23,.44],[.21,.39]],lines:[[0,1,5,4,3,2,0],[5,6,7,3]]}
];
function gleam(ctx,x,y,r,tint){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  for(const [p,a] of [[0,1],[.07,.96],[.18,.38],[.37,.105],[1,0]])g.addColorStop(p,'rgba('+tint+','+a+')');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}
export function heavens(w,h){
  const rnd=generator(433),galaxy=base(w,h),stars=[];
  const focal=.7*Math.max(w,h),unit=Math.min(w/970,h/535);
  for(let i=0;i<15600;i++){
    const x=rnd()*2-1,y=rnd()*2-1,z=rnd()*2-1,len=Math.hypot(x,y,z);
    if(!len||len>1)continue;
    stars.push({x:x/len,y:y/len,z:z/len,size:pow(rnd(),6)*1.54+.56,phase:rnd()*2*PI});
  }
  const points=charts.map((chart,i)=>{
    const portrait=w/h<1.1,size=portrait?w*.34:Math.min(w*.228,h*.391);
    const x=w*(portrait?[.275,.698,.44][i]:chart.x),y=h*(portrait?[.292,.432,.577][i]:chart.y);
    return chart.nodes.map(([dx,dy])=>[x+size*dx,y+size*dy]);
  });
  return {draw(ctx,t,opacity){
    ctx.save();ctx.globalAlpha=opacity;
    const pitch=.72*(1-ease((t-9.06)/1.96))+.021*(1-ease((t-11.02)/2.1));
    const dy=pitch*h*.55;
    ctx.drawImage(galaxy,0,-.46*h+dy,w,h*1.46);
    const c=cos(pitch),s=sin(pitch);
    for(const star of stars){
      const depth=star.z*c-star.y*s;
      if(depth<.58)continue;
      const x=w*.5+star.x*focal/depth,y=h*.5+(star.y*c+star.z*s)*focal/depth;
      if(x<0||x>w||y<0||y>h)continue;
      const r=Math.max(.7,star.size*unit);
      ctx.globalAlpha=opacity*(.56+.23*sin(star.phase+t*1.75)+.09*r);
      if(star.size>1.99)gleam(ctx,x,y,r*4.7,'177,211,255');
      ctx.fillStyle=star.phase>5?'#ffe0af':'#d3ebff';
      ctx.fillRect(x,y,r,r);
    }
    ctx.globalCompositeOperation='lighter';
    charts.forEach(({at,lines},i)=>{
      if(t<at)return;
      const pts=points[i],progress=clamp((t-at)/.98);
      ctx.lineWidth=Math.max(.8,1.14*unit);ctx.strokeStyle='#a6ddfc';
      ctx.globalAlpha=.72*opacity;
      for(const line of lines){
        ctx.beginPath();ctx.moveTo(...pts[line[0]]);
        for(let k=1;k<line.length;k++){
          const a=pts[line[k-1]],b=pts[line[k]],f=clamp(progress*(line.length-1)-k+1);
          ctx.lineTo(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f);
          if(f<1)break;
        }
        ctx.stroke();
      }
      pts.forEach(([x,y],j)=>{
        const age=t-at-j*.075;if(age<0)return;
        const r=(16+8*cos(j*3.6)+14*exp(-age*5))*Math.max(.69,unit);
        ctx.globalAlpha=opacity*ease(age*7);
        gleam(ctx,x,y,r,j%3?'155,202,255':'255,219,151');
        ctx.fillStyle='#d7ebff';ctx.fillRect(x-r*.42,y-.45,r*.84,.9);ctx.fillRect(x-.45,y-r*.47,.9,r*.94);
      });
    });
    ctx.restore();
  }};
}
