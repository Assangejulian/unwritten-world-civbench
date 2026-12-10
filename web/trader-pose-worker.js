import {TRADER_POSES} from './trader-poses.js';

// Rig coordinates are on a 320 × 320 panel. Moving only the painted parts,
// not their entire rectangular card, keeps planted feet and the hull legible.
const clamp = x => Math.max(0, Math.min(1, x));
function smooth(a,b,x) {const u=clamp((x-a)/(b-a));return u*u*(3-2*u);}
function limb(x,y,cx,top,foot,width) {
  return smooth(top,foot,y)*(1-smooth(width*.34,width,Math.abs(x-cx)));
}
export function sourceAt(x,y,naval,s,c,cycle) {
  if (naval) {
    // Both sails are fastened at their luffs. The fabric breathes; mast, deck
    // and hull stay rigid. Let the loose ends of both pennants flutter.
    const main=(1-smooth(0,100,Math.abs(x-126)))*(1-smooth(0,87,Math.abs(y-104)));
    const jib=(1-smooth(0,53,Math.abs(x-235)))*(1-smooth(0,68,Math.abs(y-140)));
    const pennant=smooth(153,210,x)*(1-smooth(228,252,x))*(1-smooth(5,21,Math.abs(y-25)));
    return [x-13*s*main+8*c*jib,y-6*c*main-8*s*pennant];
  }
  // Rotate the spokes in the ellipse of the wagon wheel. The outer wooden rim
  // and everything outside it are left intact. Spokes repeat every 1/8 turn.
  const u=(x-36-(y-160)*.17)/17.4,v=(y-160)/34.5;
  if (u*u+v*v < .81) {
    // The next spoke takes its place every cycle, for continuous forward travel.
    const angle=(Math.PI/4)*cycle*(1-smooth(.64,.81,u*u+v*v)),ca=Math.cos(angle),sa=Math.sin(angle);
    const sy=160+34.5*(v*ca-u*sa);
    return [36+(sy-160)*.17+17.4*(u*ca+v*sa),sy];
  }
  const a=limb(x,y,82,198,243,18)+limb(x,y,132,206,267,19)+limb(x,y,226,270,292,19);
  const b=limb(x,y,107,198,241,16)+limb(x,y,191,196,248,18)+limb(x,y,272,272,311,25);
  const rear=limb(x,y,174,185,234,13);
  // Alternating diagonal pairs, a light lift on recovery and a separate guide stride.
  const legs=a-b+rear*.8,body=(1-smooth(10,80,Math.abs(x-145)))*(1-smooth(10,53,Math.abs(y-160)));
  return [x-11*s*legs,y+4.5*(Math.max(0,s)*a+Math.max(0,-s)*b)-2*c*body];
}

export function bakeTraderAtlas(source, size, put) {
  const stride=2*size;
  for(let side=0;side<2;side++)for(let frame=0;frame<TRADER_POSES;frame++){
    const phase=frame*Math.PI*2/TRADER_POSES,s=Math.sin(phase),c=Math.cos(phase);
    const out=new Uint8ClampedArray(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const [sx,sy]=sourceAt((x+.5)*320/size,(y+.5)*320/size,side,s,c,frame/TRADER_POSES);
      const fx=sx*size/320-.5,fy=sy*size/320-.5,ix=Math.floor(fx),iy=Math.floor(fy);
      // Alpha-weighted bilinear interpolation leaves no dark outline at the silhouette.
      let r=0,g=0,b=0,a=0;
      for(let j=0;j<2;j++)for(let i=0;i<2;i++){
        const px=ix+i,py=iy+j;if(px<0||py<0||px>=size||py>=size)continue;
        const k=(py*stride+side*size+px)*4;
        const w=source[k+3]*(i?fx-ix:1-fx+ix)*(j?fy-iy:1-fy+iy);
        a+=w;r+=source[k]*w;g+=source[k+1]*w;b+=source[k+2]*w;
      }
      const k=(y*size+x)*4;if(a){out[k]=r/a;out[k+1]=g/a;out[k+2]=b/a;out[k+3]=a;}
    }
    put(out,frame,side);
  }
}

if (typeof self!=='undefined' && typeof WorkerGlobalScope!=='undefined' && self instanceof WorkerGlobalScope) self.onmessage=({data})=>{
  try {
    const n=96,src=new OffscreenCanvas(2*n,n),ctx=src.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(data,0,0,2*n,n);
    const atlas=new OffscreenCanvas(TRADER_POSES*n,2*n),brush=atlas.getContext('2d');
    bakeTraderAtlas(ctx.getImageData(0,0,2*n,n).data,n,(pixels,col,row)=>brush.putImageData(new ImageData(pixels,n,n),n*col,n*row));
    const bitmap=atlas.transferToImageBitmap();self.postMessage(bitmap,[bitmap]);
  } catch {self.postMessage(null);}
  finally {data.close();}
};
