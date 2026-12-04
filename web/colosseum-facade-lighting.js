// The intact first frame only. Fit a cylindrical normal to the existing
// outer elevation; never shade the roof lip, arena bowl, ground or alpha.
const variants=new WeakMap();
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export function colosseumFacadeWeight(x,y,lightX,lightZ){
  const nx=(x-.519)/.403;
  if(Math.abs(nx)>=1)return 0;
  const nz=Math.sqrt(Math.max(0,1-nx*nx));
  const roofLip=.284+.200*nz, foot=.561+.215*nz;
  const facade=smooth(roofLip+.011,roofLip+.039,y)*(1-smooth(foot-.025,foot+.002,y))*(1-smooth(.965,1,Math.abs(nx)));
  if(!facade)return 0;
  const light=Math.hypot(lightX,lightZ);
  if(!light)return 0;
  const backlight=Math.max(0,-(nx*lightX+nz*lightZ)/light);
  return facade*smooth(.20,1,backlight)*(.50+.50*smooth(-.35,.55,nx));
}
export function applyColosseumFacadeLighting(rgba,w,h,sun){
  const [lightX,,lightZ]=sun;
  for(let iy=Math.floor(h*.27);iy<Math.ceil(h*.79);iy++){
    const y=(iy+.5)/h;
    for(let ix=0;ix<w;ix++){
      const k=(iy*w+ix)*4;if(rgba[k+3]<16)continue;
      const weight=colosseumFacadeWeight((ix+.5)/w,y,lightX,lightZ);
      if(!weight)continue;
      const luminance=rgba[k]*.2126+rgba[k+1]*.7152+rgba[k+2]*.0722;
      // Keep very dark openings, window recesses and the texture’s contrast.
      const amount=weight*smooth(44,123,luminance)*smooth(.08,.85,rgba[k+3]/255);
      rgba[k]*=1-.42*amount;rgba[k+1]*=1-.38*amount;rgba[k+2]*=1-.31*amount;
    }
  }
}
export function colosseumFacadeFrame(image,sun,enabled){
  const width=image?.naturalWidth?Math.floor(image.naturalWidth/3):image?.width,height=image?.naturalHeight||image?.height;
  if(!width||!height)return image;
  let bank=variants.get(image);if(!bank){bank=new Map();variants.set(image,bank);}
  const key=enabled?sun.join(','):'untinted';
  if(bank.has(key))return bank.get(key);
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  try{
    const c=canvas.getContext('2d',{willReadFrequently:true}),{width:w,height:h}=canvas;
    c.drawImage(image,0,0,w,h,0,0,w,h);
    const pixels=c.getImageData(0,0,w,h);
    if(enabled)applyColosseumFacadeLighting(pixels.data,w,h,sun);
    c.putImageData(pixels,0,0);
  }catch{return image;}
  bank.set(key,canvas);
  if(bank.size>3)bank.delete(bank.keys().next().value);
  return canvas;
}
