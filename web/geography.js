import {language} from './i18n.js';

// Walk projected arc length, not world X. A bend keeps the same tracking
// after a change of pitch, and the baseline is readable from either bank.
export function fitLegend(points,widths,gap,offset,at){
  if(points.length<2)return;
  let length=0;
  const distances=[0];
  for(let i=1;i<points.length;i++){
    length+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
    distances.push(length);
  }
  const span=widths.reduce((s,w)=>s+w,0)+(widths.length-1)*gap;
  if(length<span+12)return;
  const sample=d=>{
    let l=0,h=points.length-1;
    while(h-l>1){const m=(l+h)>>1;if(distances[m]<d)l=m;else h=m;}
    const f=(d-distances[l])/(distances[h]-distances[l]||1);
    return {x:points[l].x+(points[h].x-points[l].x)*f,y:points[l].y+(points[h].y-points[l].y)*f};
  };
  const start=6+(length-span-12)*at;
  const a=sample(start),b=sample(start+span),dir=b.x>=a.x?1:-1;
  let d=dir===1?start:start+span;
  const positions=[];
  for(const w of widths){
    const m=d+dir*w*.5,r=Math.min(15,w*.6+gap*.44);
    const p=sample(m),lo=sample(Math.max(0,m-r)),hi=sample(Math.min(length,m+r));
    const angle=Math.atan2(dir*(hi.y-lo.y),dir*(hi.x-lo.x));
    if(Math.abs(angle)>1.52||positions.length&&Math.abs(angle-positions.at(-1).angle)>.76)return;
    const x=p.x+Math.sin(angle)*offset,y=p.y-Math.cos(angle)*offset;
    if(positions.length&&Math.hypot(x-positions.at(-1).x,y-positions.at(-1).y)<w*.87)return;
    positions.push({x,y,angle});d+=dir*(w+gap);
  }
  return positions;
}
export function drawGeography(r,c,tiles){
  const map=r.game.map,labels=r.game.geography;
  r.visibleGeographicNames=[];
  if(!labels?.length||r.zoom<.62||r.strikeLens||r.placementLabels?.length||r.mapLens&&r.mapLens!=='none')return;
  const names=new Map(),runs=[],blocks=r.labelBlocks.slice(),seen=new Set();
  for(const t of tiles){
    if(t.hidden)continue;
    if(t.cityState||r.unitIndex?.has(t.id)){
      const p=r.screen(t);
      blocks.push({x:p.x-21,y:p.y-37,width:42,height:49});
    }
    if(r.showResources&&t.resource){
      const p=r.resourceAnchor(t,r.screen(t));blocks.push({x:p.x-15,y:p.y-15,width:30,height:30});
    }
  }
  for(const row of labels){
    if(row.kind){
      const peaks=row.path.map(id=>map.tiles[id]);
      if(peaks.some(t=>!t||t.hidden))continue;
      const pts=peaks.map(t=>r.screen(t));
      // Ease the text over the ridge instead of following every summit.
      runs.push({name:row.name,mountain:true,points:pts.map((p,i)=>{
        const a=pts[i-1]||p,b=pts[i+1]||p;
        return {x:(a.x+3*p.x+b.x)/5,y:(a.y+3*p.y+b.y)/5};
      })});
    }else for(const e of row.path)names.set(e,row.name);
  }
  for(const reach of r.namedReaches||[]){
    const key=reach.edges?.find(id=>names.has(id));
    if(key==null||reach.samples.length<10)continue;
    runs.push({name:names.get(key),points:reach.samples.map(p=>r.project(p.x+(r.renderOffset||0),p.z,p.y))});
  }
  const english=language()==='en';
  // Prefer an in-frame reach over a longer branch hidden by the HUD.
  const inFrame=p=>p.x>24&&p.y>65&&p.x<r.width-54&&p.y<r.height-81&&
    !(p.y<98&&p.x<400)&&!(p.y<125&&p.x>r.width-260)&&
    !(p.y>r.height-148&&p.x>r.width*.29&&p.x<r.width*.71)&&
    !(p.x<r.width*.19&&(p.y<r.height*.34||p.y>r.height*.67))&&
    !(p.x>r.width*.73&&p.y>r.height*.74);
  for(const run of runs)run.score=run.points.reduce((sum,p)=>sum+Number(inFrame(p)),0);
  c.save();c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  const drawn=[];
  for(const {name,mountain,points,score} of runs.sort((a,b)=>b.score-a.score)){
    if(seen.has(name)||!score)continue;
    const text=name.split('|')[english?1:0],letters=[...text];
    const size=Math.min(20,11+r.zoom*2.6)+(mountain?1:0);
    c.font=(english?'italic ':'')+'bold '+size+'px Georgia,"Noto Serif SC","SimSun",serif';
    const widths=letters.map(ch=>c.measureText(ch).width);
    let fit;
    for(const at of [.5,.32,.68,.16,.84,.04,.96]){
      fit=fitLegend(points,widths,english?size*.085:size*(mountain?.45:.34),mountain?0:size*.65,at);
      if(fit?.every(p=>inFrame(p)&&
        !blocks.some(b=>p.x>b.x-size*.75&&p.x<b.x+b.width+size*.75&&p.y>b.y-size*.75&&p.y<b.y+b.height+size*.75)))break;
      fit=null;
    }
    if(!fit)continue;
    seen.add(name);drawn.push(text);
    c.strokeStyle=mountain?'rgba(45,32,21,.82)':'rgba(15,46,51,.86)';
    c.fillStyle=mountain?'#fff0c4':'#d4ffff';c.lineWidth=size*.19;
    fit.forEach(({x,y,angle},i)=>{
      c.save();c.translate(x,y);c.rotate(angle);
      c.strokeText(letters[i],0,0);c.fillText(letters[i],0,0);c.restore();
      blocks.push({x:x-19,y:y-19,width:38,height:38});
    });
  }
  r.visibleGeographicNames=drawn;
  c.restore();
}
