import {bindPaintedSurface} from './map-surface-light.js';
import * as THREE from './vendor/three/three.module.js';
import {billboardDepthLift} from './facility-art.js';

// Painted world objects share terrain depth; information labels stay on the HUD.

const clipScratch=new THREE.Vector3();
function textureFor(canvas){
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.generateMipmaps=false;texture.minFilter=texture.magFilter=THREE.LinearFilter;return texture;
}
export class WorldSprites{
  constructor(renderer){
    this.renderer=renderer;this.group=new THREE.Group();this.group.name='painted-world';
    this.entries=new Map();this.sources=new WeakMap();this.nextSource=0;renderer.scene.add(this.group);
  }
  begin(kind){this.seen??={};this.seen[kind]=new Set();}
  draw(kind,key,anchor,bounds,paint,{bottom=6,lift=0,minDepth=-Infinity,preKey=null,onHit=null,rasterScale=0,paintShadow=true,shadowPaint=null,surfaceLight=0}={}){
    const r=this.renderer,id=kind+':'+(r.renderOffset||0)+':'+key;this.seen[kind].add(id);
    let e=this.entries.get(id);
    if(!e){
      const canvas=document.createElement('canvas'),geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(18),3));
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,1,1,0,1,1],2));
      const material=new THREE.MeshBasicMaterial({transparent:true,alphaTest:.08,depthTest:true,depthWrite:true,toneMapped:false,side:THREE.DoubleSide,forceSinglePass:true});
      const lighting=kind==='static'?bindPaintedSurface(material):null;
      const mesh=new THREE.Mesh(geometry,material);mesh.name='painted-'+key;
      e={canvas,mesh,geometry,kind,key,lighting,variants:new Map()};this.entries.set(id,e);this.group.add(mesh);
    }
    if(e.lighting)e.lighting.value=surfaceLight;
    // An idle painted figure can reuse the next larger pixel size while
    // zooming. Its world quad and picking still follow the continuous scale.
    const bucket=Math.ceil(rasterScale*4)/4;
    const ratio=Math.min(r.dpr||1,2)*(bucket?bucket/rasterScale:1);
    const w=Math.max(1,Math.ceil(bounds.width*ratio-1e-6)),h=Math.max(1,Math.ceil(bounds.height*ratio-1e-6));
    if(e.canvas.width!==w||e.canvas.height!==h){e.texture?.dispose();e.texture=null;for(const variant of e.variants.values())variant.texture.dispose();e.variants.clear();e.canvas.width=w;e.canvas.height=h;}
    const preToken=preKey?[w,h,bucket||ratio,bucket?'idle':r.zoom,preKey].join(':'):null;
    let appearance=null,variant=preToken?e.variants.get(preToken):null;
    if(variant){
      e.variants.delete(preToken);e.variants.set(preToken,variant);
      e.mesh.visible=true;e.mesh.material.map=variant.texture;e.crop=variant.crop;
    }else{
      const ctx=e.canvas.getContext('2d',{willReadFrequently:true});ctx.setTransform(ratio,0,0,ratio,-bounds.x*ratio,-bounds.y*ratio);ctx.clearRect(bounds.x,bounds.y,w/ratio,h/ratio);
      const images=[],drawImage=ctx.drawImage;
      ctx.drawImage=(source,...args)=>{if(!this.sources.has(source))this.sources.set(source,++this.nextSource);images.push(this.sources.get(source));return drawImage.call(ctx,source,...args);};
      try{appearance=paint(ctx);}finally{ctx.drawImage=drawImage;}
      e.mesh.visible=kind!=='static'||images.length>0;
      if(appearance&&e.mesh.visible){
        if(appearance.source&&!this.sources.has(appearance.source))this.sources.set(appearance.source,++this.nextSource);
        const token=preToken||[w,h,ratio,r.zoom,images.join(','),this.sources.get(appearance.source)||0,appearance.key].join(':');
        variant=e.variants.get(token);
        if(!variant){
          const cropKey=[images.join(','),this.sources.get(appearance.source)||0,appearance.cropKey??appearance.key,(w/h).toFixed(1)].join(':');this.crops??=new Map();let norm=this.crops.get(cropKey),crop;
          if(norm){const x0=Math.max(0,Math.floor(norm.l*w)-2),y0=Math.max(0,Math.floor(norm.t*h)-2);crop={x:x0,y:y0,width:Math.min(w,Math.ceil(norm.r*w)+2)-x0,height:Math.min(h,Math.ceil(norm.b*h)+2)-y0};}
          else{
          const pixels=ctx.getImageData(0,0,w,h).data;let left=w,top=h,right=0,bottom=0;
          for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>8){left=Math.min(left,x);right=Math.max(right,x+1);top=Math.min(top,y);bottom=Math.max(bottom,y+1);}
          if(left>=right){left=top=0;right=bottom=1;}
          crop={x:Math.max(0,left-1),y:Math.max(0,top-1),width:Math.min(w,right+1)-Math.max(0,left-1),height:Math.min(h,bottom+1)-Math.max(0,top-1)};
          this.crops.set(cropKey,{l:left/w,t:top/h,r:right/w,b:bottom/h});if(this.crops.size>4096)this.crops.delete(this.crops.keys().next().value);
          }
          const copy=document.createElement('canvas');copy.width=crop.width;copy.height=crop.height;copy.getContext('2d',{willReadFrequently:true}).drawImage(e.canvas,crop.x,crop.y,crop.width,crop.height,0,0,crop.width,crop.height);
          variant={texture:textureFor(copy),crop,meta:appearance.meta??null};e.variants.set(token,variant);
        }else{e.variants.delete(token);e.variants.set(token,variant);if(appearance.meta&&!variant.meta)variant.meta=appearance.meta;}
        while(e.variants.size>(kind==='static'?1:4)){const oldest=e.variants.keys().next().value;e.variants.get(oldest).texture.dispose();e.variants.delete(oldest);}
        e.mesh.material.map=variant.texture;e.crop=variant.crop;
      }else if(e.mesh.visible){
        e.texture??=textureFor(e.canvas);e.texture.needsUpdate=true;e.mesh.material.map=e.texture;
      }
      // Map FX grounding: painted structures cast a soft silhouette shadow onto the ground ink layer (terrain only;
      // the contact pass never paints ground ink over a nearer structure), away from the shared sun direction.
      const shadowKey=appearance?[images.join(','),this.sources.get(appearance.source)||0,appearance.key].join(':'):images.join(',');
      if(kind==='static'&&e.mesh.visible&&r.groundCtx&&(r.mapFx?.contact||0)>0){
        if(paintShadow)this.castShadow(r,e,bounds,ratio,w,h,shadowKey);
        else if(shadowPaint){
          // A composite sprite can contain a wall and unrelated city art:
          // feed only the latter to the old shadow pass without changing pixels
          // or the real depth geometry of the displayed composite.
          const crop=e.crop||{x:0,y:0,width:w,height:h},source=document.createElement('canvas');
          source.width=crop.width;source.height=crop.height;
          const sc=source.getContext('2d'),draw=sc.drawImage;let painted=false;
          sc.setTransform(ratio,0,0,ratio,-bounds.x*ratio-crop.x,-bounds.y*ratio-crop.y);
          sc.drawImage=(...args)=>{painted=true;return draw.call(sc,...args);};
          shadowPaint(sc);
          if(painted)this.castShadow(r,e,bounds,ratio,w,h,shadowKey+':partial',source);
        }
      }
    }
    const p=r.projectGround(anchor.x,anchor.y),zoom=r.zoom,off=r.renderOffset||0;
    const crop=e.crop||{x:0,y:0,width:w,height:h},drawBounds={x:bounds.x+crop.x/ratio,y:bounds.y+crop.y/ratio,width:crop.width/ratio,height:crop.height/ratio};
    const left=(drawBounds.x-p.x)/zoom,right=(drawBounds.x+drawBounds.width-p.x)/zoom;
    const top=(p.y-drawBounds.y)/zoom,low=(p.y-drawBounds.y-drawBounds.height)/zoom;
    // World-space quad geometry is invariant under pure camera panning; skip vertex uploads when unchanged.
    const geoKey=(r.viewAngle?.key||'')+`${anchor.x.toFixed(2)}:${anchor.y.toFixed(2)}:${off}:${zoom.toFixed(5)}:${r.surfaceRevision||0}:${left.toFixed(2)}:${right.toFixed(2)}:${top.toFixed(2)}:${low.toFixed(2)}:${bottom}:${lift.toFixed(2)}:${Number.isFinite(minDepth)?minDepth.toFixed(2):'n'}`;
    if(e.geoKey!==geoKey){
      const height=r.surfaceHeight(anchor.x,anchor.y);
      const {c,s,rise,run}=r.viewAngle;
      // The painted atlas stores relative clearances in its original basis.
      const base=height*.6+anchor.y*.8;
      let depth=billboardDepthLift(r,anchor.x,height,anchor.y,Math.min(70,bounds.width/zoom),bottom)+lift;
      if(Number.isFinite(minDepth)){const worldD=base+depth;if(minDepth>worldD)depth+=minDepth-worldD;}
      // Reconstruct an upright billboard in the current view plane. Its
      // vertices share depth with the hit record, even at the map seam.
      const positions=e.geometry.attributes.position;
      const ax=anchor.x+off,dx=ax-r.cam.x,dz=anchor.y-r.cam.y;
      const along=s*dx+c*dz,distance=along*run+height*rise+depth;
      const k=1/zoom-distance/(r.focal||Infinity);
      const set=(i,right,up)=>{
        const x=(p.x-r.width/2+right*zoom)*k;
        const y=(r.height/2-p.y+up*zoom)*k;
        const z=distance*run-y*rise;
        positions.setXYZ(i,r.cam.x+c*x+s*z,distance*rise+y*run,r.cam.y-s*x+c*z);
      };
      set(0,left,low);set(1,right,low);set(2,left,top);
      set(3,left,top);set(4,right,low);set(5,right,top);
      positions.needsUpdate=true;e.geometry.computeBoundingSphere();
      e.geoKey=geoKey;e.height=height;e.depth=depth;e.worldDepth=base+depth;
    }
    e.anchor={...anchor};e.bounds={...bounds};e.ratio=ratio;
    e.clipDepth=clipScratch.fromBufferAttribute(e.geometry.attributes.position,0).project(r.camera).z*.5+.5;
    const order=Math.max(0,Math.min(1,1-(Number.isFinite(e.clipDepth)?e.clipDepth:.5)));
    e.mesh.renderOrder=kind==='dynamic'?60+order*30:30+order*20;
    if(variant?.meta&&onHit)onHit(variant.meta,e.clipDepth);
    return e;
  }
  castShadow(r,e,bounds,ratio,w,h,shadowKey='',sourceOverride=null){
    // The sheared, softened silhouette is rendered once per painted variant; static-layer rebuilds then only blit it
    // axis-aligned. Start the shadow under the base of the artwork.
    const src=sourceOverride||e.mesh.material.map?.image||e.canvas,crop=e.crop||{x:0,y:0,width:w,height:h};if(!src?.width)return;
    const dw=crop.width/ratio,dh=crop.height/ratio,x0=bounds.x+crop.x/ratio,y0=bounds.y+crop.y/ratio,K=.34,S=.30;
    this.shadows??=new Map();const key=e.kind+':'+e.key+':'+shadowKey;let cast=this.shadows.get(key);
    if(cast&&dw<=cast.dw*1.25&&dh<=cast.dh*1.25&&dw>=cast.dw*.45){this.shadows.delete(key);this.shadows.set(key,cast);}
    else{
      const q=Math.min(1,ratio)/2.5,sw=Math.max(1,Math.ceil((dw+K*dh)*q)),sh=Math.max(1,Math.ceil(S*dh*q)),canvas=document.createElement('canvas');canvas.width=sw;canvas.height=sh;
      const c=canvas.getContext('2d',{willReadFrequently:true});c.setTransform(q,0,-K*q,-S*q,0,0);c.drawImage(src,0,-dh,dw,dh);c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-in';c.fillStyle='#000';c.fillRect(0,0,sw,sh);
      cast={canvas,dw,dh};this.shadows.delete(key);this.shadows.set(key,cast);
      if(this.shadows.size>512)this.shadows.delete(this.shadows.keys().next().value);
    }
    const g=r.groundCtx;g.globalAlpha=r.mapFx.contact>1?.30:.22;g.drawImage(cast.canvas,x0+dw*.01,y0+dh*.81,dw+K*dh,S*dh);g.globalAlpha=1;
  }
  end(kind){
    if(kind!=='dynamic'){
      for(const [key,e]of this.entries)if(e.kind===kind&&!this.seen[kind].has(key)){
        this.group.remove(e.mesh);e.geometry.dispose();e.mesh.material.dispose();e.texture?.dispose();for(const variant of e.variants.values())variant.texture.dispose();this.entries.delete(key);
      }
      return;
    }
    this.hiddenDynamic??=new Set();
    for(const key of this.seen[kind])this.hiddenDynamic.delete(key);
    for(const [key,e]of this.entries)if(e.kind==='dynamic'&&!this.seen[kind].has(key)){
      e.mesh.visible=false;this.hiddenDynamic.delete(key);this.hiddenDynamic.add(key);
    }
    while(this.hiddenDynamic.size>128){
      const oldest=this.hiddenDynamic.values().next().value;this.hiddenDynamic.delete(oldest);
      const e=this.entries.get(oldest);
      if(e){this.group.remove(e.mesh);e.geometry.dispose();e.mesh.material.dispose();e.texture?.dispose();for(const variant of e.variants.values())variant.texture.dispose();this.entries.delete(oldest);}
    }
  }
  clear(kind){
    for(const [key,e]of this.entries)if(!kind||e.kind===kind){
      this.group.remove(e.mesh);e.geometry.dispose();e.mesh.material.dispose();e.texture?.dispose();for(const variant of e.variants.values())variant.texture.dispose();this.entries.delete(key);this.hiddenDynamic?.delete(key);
    }
  }
}
