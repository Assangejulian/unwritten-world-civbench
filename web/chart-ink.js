// Sparse marginalia for the unexplored side of a chart. Infer the story from
// the nearest *discovered* shores. Never sample the terrain of a hidden tile.
const seaLegends=[2,0,1]; // Siren, Kraken, dragon.
const landLegends=[3,4,5]; // Wind, mountain pass, roc.
// Fade the quill marks into the parchment once, not on each camera frame.
// Keep the center legible and let waves, wing tips and slopes trail off.
let atlas;
function loadAtlas(r){
 if(atlas||typeof Image==='undefined')return;
 const image=new Image();
 atlas=document.createElement('canvas');
 atlas.width=0;
 image.onload=()=>{
  const cell=image.naturalWidth/3;
  atlas.width=image.naturalWidth;atlas.height=image.naturalHeight;
  const c=atlas.getContext('2d');
  for(let i=0;i<6;i++){
   const x=i%3*cell,y=Math.floor(i/3)*cell;
   c.save();
   c.translate(x+cell*.5,y+cell*.49);
   c.scale(cell*.51,cell*.425);
   const bleed=c.createRadialGradient(0,0,0,0,0,1);
   bleed.addColorStop(0,'#000');
   bleed.addColorStop(.43,'rgba(0,0,0,.96)');
   bleed.addColorStop(.70,'rgba(0,0,0,.65)');
   bleed.addColorStop(.89,'rgba(0,0,0,.2)');
   bleed.addColorStop(1,'transparent');
   c.fillStyle=bleed;c.fillRect(-.98,-1,1.96,2);
   c.restore();
  }
  c.globalCompositeOperation='source-in';
  c.drawImage(image,0,0);
  if(r.markCameraDirty)r.markCameraDirty();else r.dirty=true;
 };
 image.onerror=()=>{atlas=null;};
 image.src='/assets/ui/chart-legends.webp';
}

// Work in projected map units, independent of the camera and the fog mask's
// downsampling. Reserve the whole engraving plus room for raised coastlines.
function frontier(map,t,width){
 const {tiles,width:cols,height:rows,wrapX}=map,col=t.id%cols,row=t.r;
 let sea=0,land=0,nearest=Infinity;
 for(let dy=-10;dy<=10;dy++){
  if(row+dy<0||row+dy>=rows)continue;
  const y=Math.abs(dy)*31.5;
  for(let dx=-6;dx<=6;dx++){
   let x=col+dx;
   if(wrapX)x=(x+cols)%cols;
   if(x<0||x>=cols)continue;
   const cell=tiles[(row+dy)*cols+x];
   if(!cell||cell.hidden)continue;
   const offset=Math.abs(dx+(((row+dy)&1)-(row&1))*.5)*60.62;
   if(offset<width*.5+46&&y<width*.4+53)return null;
   const distance=offset*offset+y*y;
   if(distance>310*310)continue;
   nearest=Math.min(nearest,distance);
   const weight=1/(1+distance)**2;
   if(cell.terrain==='coast'||cell.terrain==='ocean')sea+=weight;
   else land+=weight;
  }
 }
 return Number.isFinite(nearest)?{sea:sea>land*.82,nearest}:null;
}

export function chartLegends(r,anchors,hash){
 const map=r.game.map;
 if(!anchors.length||!map.width||!r.position)return [];
 const candidates=[];
 for(const [t,offset] of anchors){
  const width=137+hash(t.id,77)*38,coast=frontier(map,t,width);
  if(!coast)continue;
  const p=r.position(t),x=p.x+offset,y=p.y*.6;
  // Keep positions, themes and orientation fixed while panning or zooming.
  const variation=Math.floor(hash(t.id,53)*3);
  const family=coast.sea?seaLegends:landLegends;
  const priority=hash(t.id,23)-coast.nearest/270000+(coast.sea?.1:0);
  candidates.push({x,y,width,family,variation,priority,flip:hash(t.id,91)<.5});
 }
 candidates.sort((a,b)=>b.priority-a.priority);
 const art=[];
 for(const candidate of candidates){
  const nearby=art.filter(a=>Math.abs(a.x-candidate.x)<980&&Math.abs(a.y-candidate.y)<700);
  if(nearby.some(a=>((a.x-candidate.x)/510)**2+((a.y-candidate.y)/368)**2<1))continue;
  // Skip a site entirely if all motifs from its family are already nearby.
  const {family,variation}=candidate;
  for(let i=0;i<family.length;i++){
   const motif=family[(variation+i)%family.length];
   if(nearby.some(a=>a.motif===motif))continue;
   art.push({...candidate,motif});
   break;
  }
 }
 if(art.length)loadAtlas(r);
 return art;
}

// Multiply only the ink over the full-resolution paper so its grain remains visible.
export function paintFrontier(r,c,art){
 if(!art?.length||!atlas?.width)return;
 const cell=atlas.width/3;
 c.save();
 c.globalCompositeOperation='multiply';
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 for(const {x,y,width,motif,flip} of art){
  const size=width*r.zoom*1.08,point=r.project?.(x,y/.6);
  const px=point?.x??(x-r.cam.x)*r.zoom+r.width/2,py=point?.y??(y-r.cam.y*.6)*r.zoom+r.height/2;
  if(px+size/2<0||px-size/2>r.width||py+size/2<0||py-size/2>r.height||size<28)continue;
  c.save();c.translate(px,py);if(flip)c.scale(-1,1);
  c.globalAlpha=(motif<3?.48:.37)*Math.min(1,(size-28)/54);
  c.drawImage(atlas,(motif%3)*cell+1,Math.floor(motif/3)*cell+1,cell-2,cell-2,-size/2,-size/2,size,size);
  c.restore();
 }
 c.restore();
}
