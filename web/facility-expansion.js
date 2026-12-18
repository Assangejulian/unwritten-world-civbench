// These facilities use painted alpha sprites, not the interim world meshes.
export const FACILITY_FRAMES=['farm','pasture','camp','plantation','mine','quarry','fishery','well','lumbermill','campus','library','university','lab','holy','shrine','temple','industrial','workshop','factory','powerplant','commercial','bank','harbor','theater'];
export const MODERNIZATION_FRAMES=['spaceport','nuclear','market','exchange','lighthouse','shipyard','seaport','amphitheater','museum','opera','broadcast','coalplant','oilplant','powerplant','entertainment','stadium','city-ancient','city-classical','city-medieval','city-industrial','city-modern','city-information','horse-ranch','sericulture'];
export const EXPANSION_FACILITY_PATH='/assets/modernization/facility-expansion.webp';
export const EXPANSION_FACILITY_METADATA='/assets/modernization/facility-expansion.json';
export const EXPANSION_FACILITY_FRAMES=Object.freeze(['hydroplant','windplant','solarplant','neighborhood','nationalpark']);
const frames=new Set(EXPANSION_FACILITY_FRAMES);
export const isExpansionFacility=frame=>frames.has(frame);
export const expansionFacilityPlacement=(frame,density=0)=>({
  width:density===2?32:density===1?35:frame==='nationalpark'?41:38,
  anchorY:frame==='nationalpark'?.86:.83
});

export function checkedExpansionBounds(metadata,image){
  if(!image?.width||!image?.height||metadata?.width!==image.width||metadata?.height!==image.height||
      !Array.isArray(metadata?.frames)||metadata.frames.length!==EXPANSION_FACILITY_FRAMES.length)throw Error('Invalid painted facility atlas');
  for(const [i,b] of metadata.frames.entries()){
    if(b?.frame!==EXPANSION_FACILITY_FRAMES[i]||![b.left,b.top,b.right,b.bottom].every(Number.isSafeInteger)||
      b.left<0||b.top<0||b.right>image.width||b.bottom>image.height||b.right-b.left<32||b.bottom-b.top<24)
      throw Error('Invalid painted facility bounds: '+EXPANSION_FACILITY_FRAMES[i]);
    for(const a of metadata.frames.slice(0,i))if(a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom)
      throw Error('Overlapping painted facility sprites');
  }
  return metadata.frames;
}

// Canvas fallback uses the very same cutouts. It never substitutes solid 3-D
// boxes on machines that do not support WebGL.
const canvasAtlases=new WeakMap();
export function drawExpansionFacility2D(renderer,context,tile,frame,density=0){
  if(!isExpansionFacility(frame)||tile.hidden)return false;
  let state=canvasAtlases.get(renderer);
  if(state?.retryAt&&performance.now()>=state.retryAt)state=null;
  if(!state){
    const image=new Image();
    state={image,bounds:null};canvasAtlases.set(renderer,state);
    const loaded=new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;});
    image.src=EXPANSION_FACILITY_PATH;
    Promise.all([loaded,fetch(EXPANSION_FACILITY_METADATA).then(r=>{if(!r.ok)throw Error('Painted facility metadata failed');return r.json();})])
      .then(([,data])=>{state.bounds=checkedExpansionBounds(data,{width:image.naturalWidth,height:image.naturalHeight});renderer.dirty=true;})
      .catch(()=>{state.retryAt=performance.now()+5000;});
  }
  if(!state.bounds)return true;
  const b=state.bounds[EXPANSION_FACILITY_FRAMES.indexOf(frame)],screen=renderer.screen(tile),zoom=renderer.zoom;
  const {width:footprint,anchorY}=expansionFacilityPlacement(frame,density),width=footprint*zoom;
  const sw=b.right-b.left,sh=b.bottom-b.top,h=width*sh/sw;
  context.save();
  if(tile.visible===false){context.globalAlpha*=.65;context.filter=tile.pillaged?'grayscale(1) brightness(.60)':'grayscale(1)';}
  else {context.shadowColor='rgba(34,31,22,.28)';context.shadowOffsetX=2.2*zoom;context.shadowOffsetY=1.6*zoom;context.shadowBlur=2.8*zoom;}
  context.drawImage(state.image,b.left,b.top,sw,sh,screen.x-width/2,screen.y-h*anchorY,width,h);
  context.restore();
  return true;
}

// Four separate cutouts share the same origins as the corresponding GLBs.
export const PARK_SHEET='/assets/modernization/waterpark.webp';
export const PARK_FRAMES=['waterpark','ferriswheel','aquarium','aquaticscenter'];
export const parkBounds=PARK_FRAMES.map((frame,i)=>{
  const x=i%2*384,y=Math.floor(i/2)*384;
  return {frame,left:x,top:y,right:x+384,bottom:y+384};
});
export const parkPlacement=(key,density)=>({
  width:density===2?40:density===1?45:49,
  anchorY:[.614,.703,.679,.643][PARK_FRAMES.indexOf(key)]
});
const sheets=new WeakMap();
export function drawPark2D(r,ctx,t,frame,density){
  let image=sheets.get(r);
  if(!image){
    image=new Image();sheets.set(r,image);
    image.onload=()=>{r.dirty=true;};
    image.src=PARK_SHEET;
  }
  if(!image.naturalWidth)return;
  const p=r.screen(t),b=parkBounds[PARK_FRAMES.indexOf(frame)],placement=parkPlacement(frame,density),w=r.zoom*placement.width;
  ctx.save();
  ctx.setTransform(r.dpr,0,0,r.dpr,0,0);
  if(t.visible===false){ctx.globalAlpha*=.68;ctx.filter='grayscale(1)';}
  if(t.pillaged)ctx.filter='grayscale(.92) brightness(.63)';
  ctx.drawImage(image,b.left,b.top,384,384,p.x-w/2,p.y-w*placement.anchorY,w,w);
  ctx.restore();
}
