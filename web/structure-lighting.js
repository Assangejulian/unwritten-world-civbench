// The trial keeps art/alpha and projects only a local, biome-specific bounce
// into the lower stone and base. No raster assets are changed.
const frames=new WeakMap();
const palettes={
  grass:{tone:[.79,1.10,.88],lift:[0,4,1],strength:.74},
  desert:{tone:[1.28,1.12,.79],lift:[10,8,2],strength:.69},
  snow:{tone:[.91,1.065,1.27],lift:[13,18,26],strength:.76}
};
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const WALL_REAR_END=.55;

export function structureLightingProfile(renderer,tile){
  if(!renderer.gpu||!renderer.structureLightingTrial||!tile||tile.hidden)return null;
  return Object.hasOwn(palettes,tile.terrain)?tile.terrain:null;
}

export function applyStructureLighting(pixels,w,h,kind,profile){
  const palette=palettes[profile];
  if(!palette||(kind!=='wall'&&kind!=='colosseum'))return;
  const rearBoundary=Math.round(h*WALL_REAR_END),fullFloor=new Int32Array(w).fill(-1),
    rearFloor=new Int32Array(w).fill(-1),rearCeiling=new Int32Array(w).fill(h);
  for(let x=0;x<w;x++)for(let y=0;y<h;y++){
    if(pixels[(y*w+x)*4+3]<50)continue;
    fullFloor[x]=y;
    if(y<rearBoundary){rearFloor[x]=y;rearCeiling[x]=Math.min(rearCeiling[x],y);}
  }
  for(let y=0;y<h;y++){
    const yn=y/h;
    for(let x=0;x<w;x++){
      const i=(y*w+x)*4,alpha=pixels[i+3]/255;
      if(!alpha)continue;
      const xn=x/w,deep=y<rearBoundary&&kind==='wall';
      if(deep&&rearFloor[x]<0||fullFloor[x]<0)continue;
      const floor=deep?rearFloor[x]:fullFloor[x];
      const nearFloor=1-smooth(.015,deep?.16:.24,(floor-y)/h);
      const flank=smooth(.08,.44,Math.abs(xn-.5));
      const relative=deep?(y-rearCeiling[x])/Math.max(1,floor-rearCeiling[x]):yn;
      const mask=kind==='wall'?nearFloor*smooth(deep?.29:.59,deep?.88:.86,relative)
        *(deep&&fullFloor[x]>rearBoundary+3?1-smooth(.43,.55,yn)*.86:1)
        :smooth(.44,.75,yn)*(.80*nearFloor+.24*flank);
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2],lum=.27*r+.58*g+.15*b;
      // Leave dark openings and chromatic flags/crest paint alone, and keep
      // their underlying texture contrast through the bounce.
      const cool=Math.max(0,b-r),sat=Math.max(r,g,b)-Math.min(r,g,b);
      const ornament=1-Math.max(smooth(8,26,cool),smooth(69,116,sat))*.88;
      const strength=palette.strength*mask*ornament*smooth(29,109,lum)*smooth(.03,.84,alpha)*(.88+.12*(1-xn));
      for(let c=0;c<3;c++){
        const old=pixels[i+c],target=lum*palette.tone[c]+palette.lift[c]+(old-lum)*.64;
        pixels[i+c]=old+(target-old)*strength;
      }
    }
  }
}

export function structureLightingFrame(image,kind,profile){
  if(!profile||!image?.naturalWidth||!image.naturalHeight)return image;
  let bank=frames.get(image);
  if(!bank){bank=new Map();frames.set(image,bank);}
  const key=kind+':'+profile;
  if(bank.has(key))return bank.get(key);
  // Wonders always use the intact first frame. Keep the other atlas panels
  // out of the trial cache, and preserve the existing source coordinates.
  const canvas=document.createElement('canvas');
  canvas.width=kind==='colosseum'?Math.floor(image.naturalWidth/3):image.naturalWidth;
  canvas.height=image.naturalHeight;
  try{
    const ctx=canvas.getContext('2d',{willReadFrequently:true}),{width,height}=canvas;
    ctx.drawImage(image,0,0,width,height,0,0,width,height);
    const bitmap=ctx.getImageData(0,0,width,height);
    applyStructureLighting(bitmap.data,width,height,kind,profile);
    ctx.putImageData(bitmap,0,0);
  }catch{return image;}
  bank.set(key,canvas);
  return canvas;
}
