const mod=(v,n)=>((v%n)+n)%n;
export function worldBounds(map,r=35){const pitch=r*Math.sqrt(3);return {left:75-pitch/2,right:75+pitch*(map.width-.5),top:90-r,bottom:90+r*1.5*(map.height-1)+r,period:pitch*map.width};}
// Only projected, discovered tiles define a player's chart. Full observers keep the globe.
export function exploredBounds(game,r=35){
  const map=game.map,full=worldBounds(map,r);
  if(game.visuals?.view===-1||!map.tiles.some(t=>t.hidden))return full;
  const known=map.tiles.filter(t=>!t.hidden),pitch=r*Math.sqrt(3),margin=pitch*2;
  if(!known.length)return {...full,left:75-margin,right:75+margin,top:90-margin,bottom:90+margin,explored:true,worldLeft:full.left,wrapX:!!map.wrapX};
  const xs=[...new Set(known.map(t=>75+pitch*(t.q+t.r/2)))].sort((a,b)=>a-b);
  let left=xs[0],right=xs.at(-1);
  if(map.wrapX&&xs.length>1){
    let gap=-1,start=0;
    for(let i=0;i<xs.length;i++){const next=xs[(i+1)%xs.length]+(i===xs.length-1?full.period:0),size=next-xs[i];if(size>gap){gap=size;start=(i+1)%xs.length;}}
    left=xs[start];right=left+full.period-gap;
  }
  const ys=known.map(t=>90+r*1.5*t.r);
  return {...full,left:left-margin,right:right+margin,top:Math.min(...ys)-r*3,bottom:Math.max(...ys)+r*3,explored:true,worldLeft:full.left,wrapX:!!map.wrapX};
}
export function chartX(x,bounds){return bounds.explored&&bounds.wrapX?x+Math.round(((bounds.left+bounds.right)/2-x)/bounds.period)*bounds.period:x;}
export function chartMargin(height){return Math.min(24,height*.03);}
export function wholeWorldZoom(bounds,width,height,sy=.6){return bounds.explored?Math.max(.03,Math.min(1.45,width/(bounds.right-bounds.left),height/((bounds.bottom-bounds.top)*sy))):Math.max(.01,width/bounds.period);}
export function constrainCamera(cam,zoom,width,height,bounds,wrap,sy=.6,insets={top:0,bottom:0}){
  const axis=(v,lo,hi,half)=>hi-lo<=half*2?(lo+hi)/2:Math.max(lo+half,Math.min(hi-half,v));
  const top=(chartMargin(height)+insets.top)/(zoom*sy),bottom=(chartMargin(height)+insets.bottom)/(zoom*sy);
  return {x:wrap&&!bounds.explored?bounds.left+mod(cam.x-bounds.left,bounds.period):axis(chartX(cam.x,bounds),bounds.left,bounds.right,width/(2*zoom)),y:axis(cam.y,bounds.top-top,bounds.bottom+bottom,height/(2*zoom*sy))};
}
export function visibleWorldCopies(cam,zoom,width,bounds,wrap){
  if(!wrap)return [0];
  const origin=bounds.worldLeft??bounds.left,lo=Math.floor((cam.x-width/(2*zoom)-origin)/bounds.period+1e-9),hi=Math.ceil((cam.x+width/(2*zoom)-origin)/bounds.period-1e-9)-1;
  return Array.from({length:hi-lo+1},(_,i)=>lo+i);
}
export function canonicalColumn(col,width){return mod(col,width);}

// Coordinates on the board are X/Z. Elevation is the Three.js Y coordinate.
// Keep the focal length in CSS pixels, independent of DPR and padded ink canvases.
export const DEFAULT_PITCH=32;
export function boardView(angle=0,pitch=DEFAULT_PITCH){
  const yaw=Math.atan2(Math.sin(angle),Math.cos(angle));
  pitch=Math.max(26,Math.min(54,pitch));
  const a=pitch*Math.PI/180;
  return {yaw,pitch,c:Math.cos(yaw),s:Math.sin(yaw),rise:Math.sin(a),run:Math.cos(a),key:yaw+'|'+pitch};
}
const flat={c:1,s:0,rise:.6,run:.8};
export function projectBoard(r,x,z,h=0){
  const {c,s,rise,run}=r.viewAngle||flat;
  const dx=x-r.cam.x,dz=z-r.cam.y,along=s*dx+c*dz;
  const k=r.zoom/(Math.max(.001,1-(along*run+h*rise)*r.zoom/(r.focal||Infinity)));
  return {x:r.width/2+(dx*c-dz*s)*k,y:r.height/2+(along*rise-h*run)*k};
}
// Translation in camera coordinates, in CSS pixels at the focal plane.
// Points at other depths divide by 1 - depthShift * (focal distance / depth).
export function cameraPan(r,origin){
  const {c,s,rise,run}=r.viewAngle||flat;
  const dx=(origin.x-r.cam.x)*r.zoom,dz=(origin.y-r.cam.y)*r.zoom;
  const along=s*dx+c*dz;
  return {x:c*dx-s*dz,y:rise*along,depth:run*along/(r.focal||Infinity)};
}
// Intersect the pixel ray with a horizontal plane. Two intersections also
// supply the exact ray slope for the CPU relief triangle hit test.
export function boardPoint(r,x,y,h=0){
  const {c,s,rise,run}=r.viewAngle||flat;
  const v=(y-r.height/2)/r.zoom,f=r.zoom/(r.focal||Infinity);
  const along=(v+h*(run-v*rise*f))/Math.max(.06,rise+v*run*f);
  const across=(x-r.width/2)/r.zoom*(1-(run*along+rise*h)*f);
  return {x:r.cam.x+c*across+s*along,y:r.cam.y-s*across+c*along};
}
export function boardCorners(r,pad=0){
  const w=r.width+pad,h=r.height+pad;
  return [boardPoint(r,-pad,-pad),boardPoint(r,w,-pad),boardPoint(r,w,h),boardPoint(r,-pad,h)];
}
export function boardExtents(r,pad=0){
  const points=boardCorners(r,pad),xs=points.map(p=>p.x),zs=points.map(p=>p.y);
  return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...zs),bottom:Math.max(...zs)};
}
export function boardCopies(r,pad=0){
  if(!r.wrapWorld)return [0];
  const b=boardExtents(r,pad),w=b.right-b.left;
  return visibleWorldCopies({x:(b.left+b.right)/2},1,w,r.cameraBounds,true);
}
