// Bake four independently seeded volumes at four lighting temperatures.
// No runtime ray marches. Each row has the same opacity and different illumination.
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const size=288,side=size*4,rgba=Buffer.alloc(side*side*4);
let seed=48219;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const grid=Float32Array.from({length:64**3},()=>random()*2-1);
const smooth=t=>t*t*(3-2*t);
const clamp=t=>Math.max(0,Math.min(1,t));
function n(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
  x=smooth(x-i);y=smooth(y-j);z=smooth(z-k);
  const a=i&63,b=(i+1)&63,c=(j&63)<<6,d=((j+1)&63)<<6,e=(k&63)<<12,f=((k+1)&63)<<12;
  return ((grid[e+c+a]*(1-x)+grid[e+c+b]*x)*(1-y)+(grid[e+d+a]*(1-x)+grid[e+d+b]*x)*y)*(1-z)
    +((grid[f+c+a]*(1-x)+grid[f+c+b]*x)*(1-y)+(grid[f+d+a]*(1-x)+grid[f+d+b]*x)*y)*z;
}
const depth=104,plane=size*size,density=new Float32Array(plane*depth);
const palettes=[
  [[24,19,23],[53,44,44],[87,73,65],[151,132,114],[213,195,174]],
  [[43,24,26],[90,42,27],[176,67,24],[255,139,42],[255,223,138]],
  [[124,32,13],[230,66,10],[255,153,24],[255,224,123],[255,255,237]],
  [[70,56,50],[114,95,77],[178,150,118],[219,198,163],[252,239,215]]
];
for(let column=0;column<4;column++){
  const u=column*13.41,v=column*4.31+12;
  density.fill(0);
  for(let k=0;k<depth;k++){
    const z=2*k/depth-1;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const X=x*2/size-1,Y=y*2/size-1,r=X*X+Y*Y+z*z;
      if(r>.99)continue;
      const dx=X+.13*n(3*X+u,Y*3,z*3),dy=Y+.13*n(Y*3+v,z*3,X*3),dz=z+.14*n(z*3+u,3*X,3*Y+v);
      let f=2.45,amp=.37,billow=0;
      for(let octave=0;octave<6;octave++){
        const t=n(dx*f+u,dy*f+v,dz*f);
        billow+=amp*(Math.abs(t)-.28);
        f*=2.09;amp*=.565;
      }
      const a=.69-Math.sqrt(r)+billow+.08*n(5*dx+v,5*dy,5*dz);
      density[k*plane+y*size+x]=smooth(clamp((a+.04)*5))*clamp((1-r)*7);
    }
  }
  const light=new Float32Array(4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const pixel=y*size+x;
    light.fill(0);
    let alpha=0;
    for(let k=depth-1;k>=0&&alpha<.998;k--){
      const d=density[k*plane+pixel];if(d<=.001)continue;
      let tau=0;
      for(const j of [2,4,7,11,16,23,32]){
        const a=x-(j>>1),b=y-j,c=k+Math.ceil(j*.32);
        if(a<0||b<0||c>=depth)break;
        tau+=density[c*plane+b*size+a]*(.32+.018*j);
      }
      const scatter=Math.exp(-tau),heat=clamp(1.14-y/size-.12*(k/depth)+.45*n(x/38+v,y/38,k/17+u)+.16*n(x/9+u,y/9,k/4));
      const weight=(1-alpha)*(1-Math.exp(-.45*d));
      light[0]+=weight*(.09+.66*scatter+.13*(1-y/size));
      light[1]+=weight*(.05+.55*heat+.32*scatter);
      light[2]+=weight*(.13+.65*heat+.21*scatter);
      light[3]+=weight*(.27+.68*scatter);
      alpha+=weight;
    }
    if(alpha<.003)continue;
    for(let row=0;row<4;row++){
      const pos=((y+row*size)*side+x+column*size)*4,p=palettes[row];
      const brightness=clamp(light[row]/alpha)*3.999,idx=Math.floor(brightness),t=brightness-idx;
      for(let j=0;j<3;j++)rgba[pos+j]=Math.round(p[idx][j]*(1-t)+p[idx+1][j]*t);
      rgba[pos+3]=Math.round(alpha*255);
    }
  }
}
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','rawvideo','-s',side+'x'+side,'-pix_fmt','rgba','-i','pipe:0','-frames:v','1','-c:v','libwebp','-quality','90',path.resolve(__dirname,'../web/assets/air-warfare/plume.webp')],{input:rgba,windowsHide:true});
