import * as THREE from './vendor/three/three.module.js';

// Periodic height field. Bake slopes instead of differencing screen pixels:
// camera rotation and mip filtering then preserve the direction of the light.
export function soilReliefTexture(){
  const n=256,mask=n-1,heights=new Float32Array(n*n),pixels=new Uint8Array(4*n*n);
  let seed=73911;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296-.5;
  }
  const mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t);
  for(const [cells,gain] of [[8,.32],[16,.46],[32,.55],[64,.42],[128,.29]]){
    const grid=Float32Array.from({length:cells*cells},random),step=cells/n;
    for(let y=0;y<n;y++){
      const row=Math.floor(y*step),a=row*cells,b=((row+1)%cells)*cells,v=ease(y*step-row);
      for(let x=0;x<n;x++){
        const i=Math.floor(x*step),j=(i+1)%cells,u=ease(x*step-i);
        heights[y*n+x]+=gain*mix(mix(grid[a+i],grid[a+j],u),mix(grid[b+i],grid[b+j],u),v);
      }
    }
  }
  const pack=x=>Math.round(Math.max(0,Math.min(1,x+.5))*255);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,h=heights[i],l=heights[y*n+((x-1)&mask)],r=heights[y*n+((x+1)&mask)];
    const b=heights[((y-1)&mask)*n+x],t=heights[((y+1)&mask)*n+x];
    pixels[4*i]=pack((l-r)*1.84);
    pixels[4*i+1]=pack((b-t)*1.84);
    pixels[4*i+2]=pack(h);
    pixels[4*i+3]=pack((4*h-l-r-b-t)*1.15);
  }
  const map=new THREE.DataTexture(pixels,n,n);
  map.name='Soil slope, height and curvature';
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.magFilter=THREE.LinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}
