// Painted once in the existing static structure pass (both canvas and WebGL).
// Everything here is scenery, never a picking target or transport obstacle.
// The WebGL static sprite batch sees (and caches) image sources, not standalone path strokes.
const siteStamps=new Map(),stampSize=64,stampGround=32;
export function drawConstructionFoundation(renderer,ctx,tile){
  const site=tile?.construction;
  if(!site||tile.district||tile.hidden||tile.visible===false)return false;
  const {x,y}=renderer.screen(tile),z=renderer.zoom??1,large=site.kind==='wonder',built=site.stage==='building';
  const key=(large?'w':'d')+(built?'2':'1');let stamp=siteStamps.get(key);
  if(!stamp){
    stamp=document.createElement('canvas');stamp.width=stamp.height=stampSize*3;
    const brush=stamp.getContext('2d');brush.scale(3,3);brush.translate(stampGround,stampGround);paintSite(brush,large,built);
    siteStamps.set(key,stamp);
  }
  const scale=z*(large?1.19:1);ctx.drawImage(stamp,x-stampGround*scale,y+3*z-stampGround*scale,stampSize*scale,stampSize*scale);return true;
}
function paintSite(ctx,large,built){
  const shape=(points,fill,stroke)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}};
  const line=(a,b,color,width=1)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();};
  ctx.lineJoin='round';ctx.lineCap='round';
  // Low shadow, surveyed earth and the visible cut face of the foundation trench.
  shape([[-22,1],[-3,-12],[23,-2],[24,4],[3,17],[-19,10]],'#2c211a68');
  shape([[-22,-1],[-3,-13],[22,-3],[23,1],[2,14],[-20,6]],'#8d714d','#564c38');
  shape([[-17,-1],[-3,-10],[17,-2],[1,8]],'#3f3930','#b19b70');
  shape([[-17,-1],[1,6],[17,-3],[17,0],[1,10],[-17,3]],'#9b8c75','#4b4438');
  for(let i=0;i<4;i++){const x=-16+4*i,y=-1+1.55*i;line([x,y+1],[x,y+3],'#635947',.8);const j=2+4*i,k=6-i*2.3;line([j,k],[j,k+2.2],'#5c5343',.8);}
  line([-16,-1],[1,6],'#e1ce9e',1.35);line([1,6],[17,-3],'#d0c19a',1.15);
  // Timber bents, taut survey line and stacked beams read even with no authored sprites loaded.
  const posts=[[-15,-1],[-2,-9],[15,-3]],h=built?15:9;
  for(const [px,py] of posts){line([px+1,py],[px+1,py-h],'#4c3b2a',2.9);line([px,py-2],[px,py-h-1],'#d6ad73',1.35);}
  line([-15,-h-1],[-2,-h-9],'#e1cda2',1.1);
  if(built){line([-2,-h-9],[15,-h-3],'#ad8d60',1.9);line([-15,-1],[-2,-h-9],'#b99366',1.7);line([-2,-9],[15,-h-3],'#a8885c',1.6);}
  shape([[-2,-h-10],[5,-h-9],[1,-h-6],[-2,-h-6]],large?'#ce7d48':'#bd5944','#69482f');
  for(let i=0;i<3;i++){const bx=5+i*2.8,by=9-i*1.5;line([bx,by],[bx+7,by-4],'#514231',2.7);line([bx,by-.8],[bx+7,by-4.8],'#c8a473',1.3);}
}
