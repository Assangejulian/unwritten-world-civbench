// The camera stays on an empty valley. Bake an irregular, backlit cloud
// silhouette once, then time its rise and the dust front to the percussion.
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const {pow,exp,abs,sqrt,floor,max,min}=Math;
function plume(){
  const sheet=document.createElement('canvas'),w=sheet.width=672,h=sheet.height=448;
  const ctx=sheet.getContext('2d'),im=ctx.createImageData(w,h);
  let seed=185;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const grid=Float32Array.from({length:65536},rand),at=(x,y)=>grid[(x&255)+256*(y&255)];
  function field(x,y){
    const i=floor(x),j=floor(y),a=ease(x-i),b=ease(y-j);
    return ((1-a)*at(i,j)+a*at(i+1,j))*(1-b)+((1-a)*at(i,j+1)+a*at(i+1,j+1))*b;
  }
  function cloud(x,y){
    let z=0;
    for(let f=1;f<=32;f*=2)z+=abs(field(x*f,y*f)-.5)*pow(f,-.53);
    return z;
  }
  for(let v=0,n=0;v<h;v++)for(let u=0;u<w;u++,n+=4){
    const x=u/w*2-1,y=v/h;
    const a=x*11,b=y*14;
    const l=cloud(a,b),p=cloud(a+l*.84,b+.41*l),fuzz=.56*(l-.46)+.44*(p-.44);
    const dx=x+.113*fuzz+.08*(y-.3),dy=y-.083*fuzz;
    const cap=1-(dx/.648)**2-((dy-.257)/.188)**2;
    const curl=1-(dx/.553)**2-((dy-.359)/.108)**2;
    const radius=(.102+.165*exp(-((dy-.4)**2)*72)+.136*exp(-((dy-.935)**2)*132))*(.83+.42*field(x*7,dy*13));
    const column=min((dy-.28)*14,1-(dx/radius)**2);
    const foot=1-(dx/.82)**2-((dy-.932)/.069)**2;
    const shape=max(cap,curl,column,foot)+fuzz*.86+.22*(field(x*9,y*9)-.5);
    if(shape<-.21)continue;
    const core=exp(-((dy-.45)**2)*100)*exp(-dx*dx*3.1);
    const roll=field(21*x+4*p,26*y+3*l);
    const debris=ease((dy-.59)/.35);
    const shade=clamp(.31+fuzz*.59+roll*.29+core*.73-.23*sqrt(max(0,shape))+.32*exp(-((dy-.1)**2)*95));
    const fire=clamp(core*1.7+shade*.76-.11)*(1-debris);
    const rim=pow(1-clamp(shape*4),2);
    im.data[n]=51+shade*157+fire*111+rim*41;
    im.data[n+1]=27+shade*100+fire*85+rim*32+debris*26;
    im.data[n+2]=29+shade*64+fire*16+rim*18+debris*23;
    im.data[n+3]=255*ease((shape+.21)/.38)*ease((1-y)/.09)*ease(y/.047)*(.98-.32*debris);
  }
  ctx.putImageData(im,0,0);return sheet;
}

export function distantFlash(){
  const cloud=plume();
  return (ctx,t,w,h)=>{
    const rh=min(h,w/1.31),r=min(rh,w/1.56);
    const x=w*.522,y=h*.5+rh*.26;
    const age=clamp(t/2.3),rise=1-exp(-t*2.27);
    ctx.save();
    ctx.beginPath();ctx.rect(0,(h-rh)/2,w,rh);ctx.clip();
    ctx.fillStyle='rgba(46,15,7,'+(.41*rise)+')';ctx.fillRect(0,0,w,h);
    const size=r*(.29+.53*rise+.12*age),height=r*(.08+.65*rise);
    ctx.globalAlpha=ease(t*5);
    ctx.drawImage(cloud,x-size/2,y-height,size,height);
    ctx.globalCompositeOperation='screen';
    const front=r*(.09+.61*t);
    ctx.save();ctx.translate(x,y);ctx.scale(1,.103);
    const wave=ctx.createRadialGradient(0,0,0,0,0,front);
    wave.addColorStop(0,'#e2a76500');wave.addColorStop(.79,'#e2a76500');
    wave.addColorStop(.92,'#ffbc728c');wave.addColorStop(.978,'#ffe2b5a8');wave.addColorStop(1,'#e2a76500');
    ctx.globalAlpha=exp(-t*1.54);
    ctx.fillStyle=wave;ctx.fillRect(-front,-front,2*front,2*front);ctx.restore();
    const lightY=y-height*.59,lightR=r*(.53+.12*Math.sin(4*t));
    const light=ctx.createRadialGradient(x,lightY,0,x,lightY,lightR);
    light.addColorStop(0,'#ffe4b0');light.addColorStop(.16,'#ffa32ad6');
    light.addColorStop(.45,'#fa54155a');light.addColorStop(1,'#ffa32a00');
    ctx.globalAlpha=.51+.49*exp(-2*t);
    ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
    ctx.restore();
  };
}
