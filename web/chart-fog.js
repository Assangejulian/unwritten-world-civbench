import {chartLegends,paintFrontier} from './chart-ink.js';

// A cached cartographic veil. Only projected, discovered hexagons enter the mask.
// The noise is anchored to world space. A sheet larger than the viewport is reused
// while panning or playing idle units; visibility, terrain and large zoom changes rebuild it.
const hash=(x,y)=>{let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
const mix=(a,b,t)=>a+(b-a)*t;
let fogRevisionSeq=0;
const isWaterSurface=tile=>tile.terrain==='coast'||tile.terrain==='ocean';
const tileFogState=t=>t.hidden?'0':t.visible===false?(isWaterSurface(t)?'3':'2'):isWaterSurface(t)?'4':'1';
function sheetVisibilityMatches(cache,tiles){
 if(!cache?.sheetIds||cache.tileCount!==tiles.length)return false;
 const ids=cache.sheetIds,rev=cache.sheetRev;
 for(let i=0;i<ids.length;i++){const t=tiles[ids[i]];if(!t||tileFogState(t)!==rev[i])return false;}
 return true;
}
function noise(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);return mix(mix(hash(ix,iy),hash(ix+1,iy),u),mix(hash(ix,iy+1),hash(ix+1,iy+1),u),v);}
export function paintChartPaper(c,w,h){
 if(!(w>0&&h>0))return;
 c.save();const image=c.createImageData(w,h),d=image.data;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,grain=(hash(x,y)-.5)*9,cloud=(noise(x/120,y/120)-.5)*20+(noise(x/31,y/31)-.5)*8,edge=Math.pow(Math.hypot((x-w/2)/w,(y-h/2)/h),2)*13;d[i]=218+cloud+grain-edge;d[i+1]=201+cloud+grain-edge;d[i+2]=161+cloud+grain-edge;d[i+3]=255;}c.putImageData(image,0,0);
 // Sparse navigation lines and paper folds, rather than a square screen grid.
 c.lineWidth=.65;c.strokeStyle='#69582f24';const cx=w*.19,cy=h*.72;
 for(let i=0;i<12;i++){const a=i*Math.PI/12;c.beginPath();c.moveTo(cx-Math.cos(a)*w*2,cy-Math.sin(a)*w*2);c.lineTo(cx+Math.cos(a)*w*2,cy+Math.sin(a)*w*2);c.stroke();}
 for(const x of [w*.32,w*.67]){const fold=c.createLinearGradient(x-8,0,x+9,0);fold.addColorStop(0,'#75603500');fold.addColorStop(.44,'#75603519');fold.addColorStop(.52,'#fff6d525');fold.addColorStop(1,'#fff6d500');c.fillStyle=fold;c.fillRect(x-8,0,17,h);}
 c.translate(cx,cy);c.strokeStyle='#69582f38';c.fillStyle='#69582f25';c.beginPath();c.arc(0,0,47,0,Math.PI*2);c.stroke();
 for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?30:59;c.beginPath();c.moveTo(Math.cos(a)*r,Math.sin(a)*r);c.lineTo(Math.cos(a+.35)*10,Math.sin(a+.35)*10);c.lineTo(0,0);c.closePath();c.fill();c.stroke();}c.restore();
}
const SCALE=.5,SY=.6,SHEET_PAD=.65,MAX_SHEET=2200;
function sheetSize(viewW,viewH){
 // Keep the same on-screen resolution. Limit the offscreen pixels read back
 // and blurred when visibility changes on a large display.
 let padX=Math.min(256,Math.ceil(viewW*SHEET_PAD)),padY=Math.min(192,Math.ceil(viewH*SHEET_PAD)),sheetW=viewW+padX*2,sheetH=viewH+padY*2;
 if(sheetW>MAX_SHEET){padX=Math.max(8,Math.floor((MAX_SHEET-viewW)/2));sheetW=viewW+padX*2;}
 if(sheetH>MAX_SHEET){padY=Math.max(8,Math.floor((MAX_SHEET-viewH)/2));sheetH=viewH+padY*2;}
 return {padX,padY,sheetW,sheetH};
}
function sheetWindow(cache,r,loose=false){
 const zoomRatio=cache.zoom/r.zoom;
 if(loose?zoomRatio<.5||zoomRatio>2:zoomRatio<.92||zoomRatio>1.08)return null;
 const srcW=cache.viewW*zoomRatio,srcH=cache.viewH*zoomRatio;
 const dx=r.cam.x-cache.camX,dz=r.cam.y-cache.camY;
 const {c,s,rise}=r.viewAngle||{c:1,s:0,rise:SY};
 if(r.viewAngle&&Math.hypot(dx,dz)*r.zoom>52)return null;
 const srcX=cache.sheetW/2+(dx*c-dz*s)*cache.zoom*SCALE-srcW/2;
 const srcY=cache.sheetH/2+(dx*s+dz*c)*cache.zoom*rise*SCALE-srcH/2;
 if(!loose&&(srcX<1||srcY<1||srcX+srcW>cache.sheetW-1||srcY+srcH>cache.sheetH-1))return null;
 return {x:srcX,y:srcY,w:srcW,h:srcH};
}
const insideSheet=(cache,src)=>src.x>=0&&src.y>=0&&src.x+src.w<=cache.sheetW&&src.y+src.h<=cache.sheetH;
function presentFog(r,c,cache,src){
 const frame=cache.frame;
 if(frame.width!==cache.viewW||frame.height!==cache.viewH){frame.width=cache.viewW;frame.height=cache.viewH;}
 const p=frame.getContext('2d');p.setTransform(1,0,0,1,0,0);p.globalCompositeOperation='source-over';p.clearRect(0,0,frame.width,frame.height);
 if(r.chartCanvas)p.drawImage(r.chartCanvas,0,0,frame.width,frame.height);
 else{if(cache.paper.width!==frame.width||cache.paper.height!==frame.height){cache.paper.width=frame.width;cache.paper.height=frame.height;paintChartPaper(cache.paper.getContext('2d'),frame.width,frame.height);}p.drawImage(cache.paper,0,0);}
 p.globalCompositeOperation='destination-in';p.drawImage(cache.soft,src.x,src.y,src.w,src.h,0,0,frame.width,frame.height);p.globalCompositeOperation='source-over';
 if(cache.hasMemory){
  p.globalCompositeOperation='source-atop';
  p.drawImage(cache.memory,src.x,src.y,src.w,src.h,0,0,frame.width,frame.height);
  p.globalCompositeOperation='source-over';
 }
 c.save();c.drawImage(frame,0,0,r.width,r.height);paintFrontier(r,c,cache.legends);c.restore();
}
// During an orbit, composite the current tile masks directly. Reading two
// blurred bitmaps back to the CPU per step can cost more than the scene.
// The normal textured sheet is restored by the camera's settle frame.
function drawMovingFog(r,c,w,h){
 const {paper,known,memory}=r.movingFog??={paper:document.createElement('canvas'),known:document.createElement('canvas'),memory:document.createElement('canvas')};
 for(const canvas of [paper,known,memory]){
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 }
 const m=known.getContext('2d'),dim=memory.getContext('2d'),p=paper.getContext('2d');
 for(const ctx of [m,dim]){
  ctx.setTransform(SCALE,0,0,SCALE,0,0);ctx.clearRect(0,0,r.width,r.height);
 }
 const saved=r.renderOffset;
 try{
  for(const copy of r.visibleCopies){
   r.renderOffset=copy*r.cameraBounds.period;
   for(const t of r.viewportTiles()){
    if(t.hidden)continue;
    r.fillTile(m,t.id,'white');
    if(t.visible===false)r.fillTile(dim,t.id,'#2431424e');
   }
  }
 }finally{r.renderOffset=saved;}
 p.clearRect(0,0,w,h);p.drawImage(r.chartCanvas,0,0,w,h);
 p.globalCompositeOperation='destination-out';
 p.filter='blur(3px)';p.drawImage(known,0,0);p.filter='none';
 p.globalCompositeOperation='source-over';p.drawImage(memory,0,0);
 c.drawImage(paper,0,0,r.width,r.height);
}
export function drawChartFog(r,c){
 const tiles=r.game.map.tiles;
 if(!tiles.some(t=>t.hidden||t.visible===false))return;
 const viewW=Math.max(1,Math.ceil(r.width*SCALE)),viewH=Math.max(1,Math.ceil(r.height*SCALE));
 if(r.viewAngle&&r.chartCanvas&&(r.orbitDrag||r.keys.has('KeyQ')||r.keys.has('KeyE')))return drawMovingFog(r,c,viewW,viewH);
 let cache=r.chartFog;
 const copies=(r.visibleCopies||[0]).join(','),view=r.game.visuals?.view,angle=r.viewAngle?.key;
 // fillTile projects shared hex corners. Roads and local earthworks leave
 // those corners intact, even when the terrain mesh has been replaced.
 const terrain=r.cornerRevision??r.terrainRevision;
 const cacheCompatible=cache&&cache.angle===angle&&cache.copies===copies&&cache.view===view&&cache.gameId===r.game.id&&cache.terrain===terrain&&cache.viewW===viewW&&cache.viewH===viewH;
 // Snapshots can patch visibility in place. A camera move can also add a
 // wrapped copy without replacing the tiles array.
 if(r.chartFogTiles!==tiles||cacheCompatible&&!sheetVisibilityMatches(cache,tiles)){
  r.chartFogTiles=tiles;
  if(cacheCompatible&&sheetWindow(cache,r,true)&&sheetVisibilityMatches(cache,tiles)){
   r.chartFogVisibility=cache.revision;
  }else{
   r.chartFogVisibility='fog:'+(++fogRevisionSeq);
  }
 }
 const revision=r.chartFogVisibility;
 const window=cacheCompatible&&cache.revision===revision?sheetWindow(cache,r):null;
 const moved=!r.chartFogCamera||r.chartFogCamera.x!==r.cam.x||r.chartFogCamera.y!==r.cam.y||r.chartFogCamera.zoom!==r.zoom;r.chartFogCamera={x:r.cam.x,y:r.cam.y,zoom:r.zoom};
 if(window){presentFog(r,c,cache,window);return;}
 // While the camera is still moving, stretch the previous sheet instead of rebuilding it every frame (the rebuild
 // reads back two sheets and walks every pixel); one rebuild follows as soon as the camera rests. A window that leaves
 // the sheet would paint parchment over known land (or drop the veil), so it rebuilds around the current camera instead.
 if(moved&&cacheCompatible&&cache.revision===revision){const loose=sheetWindow(cache,r,true);if(loose&&insideSheet(cache,loose)){presentFog(r,c,cache,loose);clearTimeout(r.chartFogSettle);r.chartFogSettle=setTimeout(()=>r.markCameraDirty?r.markCameraDirty():(r.dirty=true),120);cache.stretched=(cache.stretched||0)+1;return;}}
 const size=sheetSize(viewW,viewH);
 cache=r.chartFog||{frame:document.createElement('canvas'),paper:document.createElement('canvas'),mask:document.createElement('canvas'),memory:document.createElement('canvas'),soft:document.createElement('canvas'),builds:0};
 const {mask,soft,memory}=cache;
 for(const el of [mask,soft,memory])if(el.width!==size.sheetW||el.height!==size.sheetH){el.width=size.sheetW;el.height=size.sheetH;}
 const m=mask.getContext('2d',{willReadFrequently:true}),s=soft.getContext('2d',{willReadFrequently:true}),mc=memory.getContext('2d',{willReadFrequently:true});
 const savedWidth=r.width,savedHeight=r.height,savedOffset=r.renderOffset||0;
 r.width=savedWidth+size.padX/SCALE*2;r.height=savedHeight+size.padY/SCALE*2;
 const anchors=[],sheetIds=[],seenIds=new Set();let sheetRev='',hasMemory=false;
 try{
  m.setTransform(SCALE,0,0,SCALE,0,0);m.clearRect(0,0,r.width,r.height);m.fillStyle='#fff';mc.setTransform(SCALE,0,0,SCALE,0,0);mc.clearRect(0,0,r.width,r.height);
  s.setTransform(SCALE,0,0,SCALE,0,0);s.clearRect(0,0,r.width,r.height);
  for(const cycle of r.visibleCopies||[0]){r.renderOffset=cycle*(r.cameraBounds?.period||0);for(const t of r.viewportTiles()){
   if(!seenIds.has(t.id)){seenIds.add(t.id);sheetIds.push(t.id);sheetRev+=tileFogState(t);}
   if(t.hidden){
    const row=t.r,offset=(row%10===0?0:2);
    if(row%5===0&&(t.id%r.game.map.width+offset)%4===0)anchors.push([t,r.renderOffset]);
    continue;
   }
   if(t.visible===false)hasMemory=true;
   if(r.fillTile){
    r.fillTile(m,t.id,'#fff');
    if(t.visible===false)r.fillTile(s,t.id,'#fff');
   }else{
    const a=r.screen(t);
    for(const ctx of t.visible===false?[m,s]:[m]){
     ctx.beginPath();
     for(let k=0;k<6;k++){
      const angle=(k*60-30)*Math.PI/180,x=a.x+Math.cos(angle)*35*r.zoom,y=a.y+Math.sin(angle)*35*r.zoom*SY;
      if(k)ctx.lineTo(x,y);else ctx.moveTo(x,y);
     }
     ctx.closePath();ctx.fill();
    }
   }
  }}
  // Feather both sides of a sight boundary on one cached sheet. Keep
  // undiscovered tiles behind their own fully opaque parchment mask.
  if(hasMemory){
   mc.setTransform(1,0,0,1,0,0);
   mc.filter=`blur(${Math.max(1.6,Math.min(11,7.6*r.zoom*SCALE))}px)`;
   mc.drawImage(soft,0,0);mc.filter='none';
  }
  const blur=Math.max(3,Math.min(23,14*r.zoom))*SCALE;
  s.setTransform(1,0,0,1,0,0);s.clearRect(0,0,size.sheetW,size.sheetH);
  s.filter=`blur(${blur}px)`;s.drawImage(mask,0,0);s.filter='none';
  const image=s.getImageData(0,0,size.sheetW,size.sheetH),d=image.data,remembered=hasMemory?mc.getImageData(0,0,size.sheetW,size.sheetH).data:null;
  const invScaleZoom=1/(SCALE*r.zoom),invScaleZoomY=1/(SCALE*r.zoom*SY),wx0=r.cam.x-r.width/(2*r.zoom),wy0=r.cam.y-r.height/(2*r.zoom*SY);
  let edgePixels=0;
  for(let y=0;y<size.sheetH;y++){
   const wy=wy0+y*invScaleZoomY,wy17=wy/17,wy6=wy/6;
   for(let x=0;x<size.sheetW;x++){
    const i=(y*size.sheetW+x)*4,alphaByte=d[i+3],memoryAlpha=remembered?(remembered[i+3]*.54+.5)|0:0;
    if(alphaByte===0){d[i+3]=255;continue;}
    if(alphaByte===255){d[i+3]=memoryAlpha;continue;}
    const point=r.viewAngle?r.world(x/SCALE,y/SCALE):null;
    const a=alphaByte/255,wx=point?.x??wx0+x*invScaleZoom;
    const n=noise(wx/17,point?point.y/17:wy17)*.65+noise(wx/6,point?point.y/6:wy6)*.35;
    // Fully cover the original polygon boundary; feather entirely into known land.
    const feather=Math.max(0,Math.min(1,(a-(.55+n*.117))/.32));d[i+3]=Math.max(memoryAlpha,Math.round(255*(1-feather*feather*(3-2*feather))));if(d[i+3]>0&&d[i+3]<255)edgePixels++;
   }
  }
  s.putImageData(image,0,0);cache.edgePixels=edgePixels;cache.hasMemory=hasMemory;
  if(hasMemory){
   mc.globalCompositeOperation='source-in';mc.fillStyle='#24314290';
   mc.fillRect(0,0,size.sheetW,size.sheetH);mc.globalCompositeOperation='source-over';
  }
  cache.legends=chartLegends(r,anchors,hash);
  cache.illustrations=cache.legends.length;
 }finally{r.width=savedWidth;r.height=savedHeight;r.renderOffset=savedOffset;}
 Object.assign(cache,{angle,copies,view,gameId:r.game.id,revision,terrain,viewW,viewH,camX:r.cam.x,camY:r.cam.y,zoom:r.zoom,sheetIds,sheetRev,tileCount:tiles.length,...size,builds:cache.builds+1});
 r.chartFog=cache;presentFog(r,c,cache,{x:size.padX,y:size.padY,w:viewW,h:viewH});
}
