import {DIRECTIONS} from '/rules.mjs';

export const groundWeather={drought:1,duststorm:2,blizzard:3};

// Reuse the terrain's tile ranges. Four bytes per vertex, uploaded only
// for the affected plots when a front moves, visibility changes or a chunk
// is replaced. Adjacent affected plots share a continuous wind/crack field.
export function updateStormGround(r){
  const {climate,map}=r.game,ranges=r.fogRanges;
  if(!ranges)return;
  const fronts=climate?.enabled&&r.zoom>=.82?climate.disasters:null;
  const last=r.stormPlots;
  if(!fronts?.length&&!last?.size)return;
  const plots=new Map();
  for(const event of fronts||[]){
    const kind=groundWeather[event.type];
    if(!kind)continue;
    const center=map.tiles[event.center];
    if(!center||center.hidden||center.visible===false||!event.tiles.includes(center.id))continue;
    for(const id of event.tiles){
      const t=map.tiles[id];
      if(!t||t.hidden||t.visible===false)continue;
      plots.set(id,kind*4+(event.severity||1));
    }
  }
  const next=new Map();
  for(const [id,code] of plots){
    const t=map.tiles[id];
    let exposed=0;
    for(let i=0;i<6;i++){
      const [q,s]=DIRECTIONS[i],n=r.index.get(`${t.q+q},${t.r+s}`);
      if(plots.get(n?.id)!==code)exposed|=1<<i;
    }
    next.set(id,code+16*exposed);
  }
  for(const id of new Set([...next.keys(),...(last?.keys()||[])])){
    const value=next.get(id)||0;
    if(r.stormRanges===ranges&&last?.get(id)===value)continue;
    const p=value?r.position(map.tiles[id]):null;
    for(const {mesh,start,end} of ranges.get(id)||[]){
      const {position,storm}=mesh.geometry.attributes;
      if(!value)storm.array.fill(0,start*4,end*4);
      else for(let i=start;i<end;i++){
        storm.setXYZW(i,Math.round((position.getX(i)-p.x)*3),Math.round((position.getZ(i)-p.y)*3),value&15,value>>4);
      }
      // Chunks outside the frustum may not upload for many turns.
      const pending=storm.updateRanges[0];
      if(pending){
        const lo=Math.min(pending.start,start*4),hi=Math.max(pending.start+pending.count,end*4);
        pending.start=lo;pending.count=hi-lo;
      }else storm.addUpdateRange(start*4,(end-start)*4);
      storm.needsUpdate=true;
    }
  }
  r.stormPlots=next;
  r.stormRanges=next.size?ranges:null;
}

export const stormSurface=`
  // Distance between the nearest pair of soil cells, warped by capillary
  // noise. The bright lip and dark fissure have different widths.
  float mudGap(vec2 p){
    vec2 cell=floor(p),uv=fract(p),nearest=vec2(8.);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 q=vec2(float(i),float(j));
      vec2 delta=q+.15+.7*vec2(bhash(cell+q),bhash(cell+q+vec2(13.,39.)))-uv;
      float d=dot(delta,delta);
      nearest=vec2(min(nearest.x,d),min(nearest.y,max(nearest.x,d)));
    }
    return sqrt(nearest.y)-sqrt(nearest.x);
  }
  vec3 stormSoil(vec3 base,vec2 q,vec4 site,float grain,float up){
    float age=mod(floor(site.z+.5),4.),edge=31.;
    vec2 axis=vec2(1.,0.);
    for(int i=0;i<6;i++){
      if(mod(floor((site.w+.5)/exp2(float(i))),2.)>.5)edge=min(edge,30.31-dot(site.xy/3.,axis));
      axis=mat2(.5,-.8660254,.8660254,.5)*axis;
    }
    float strength=(.52+age*.16)*smoothstep(.4,20.,edge+5.*(grain-.5));
    if(site.z<7.5){
      vec2 clay=q*.163+.21*vec2(grain,bnoise(q*.214))+.23*bnoise(q*.087);
      float gap=mudGap(clay);
      float dry=smoothstep(.16,.68,bnoise(q*.034)+.24*grain);
      float seam=(1.-smoothstep(.019,.083,gap))*dry;
      float lip=smoothstep(.023,.068,gap)*(1.-smoothstep(.07,.177,gap));
      float fine=(1.-smoothstep(.012,.087,mudGap(clay*2.394)))*smoothstep(.49,.8,grain);
      vec3 dust=mix(vec3(.27,.091,.027),vec3(.88,.549,.23),.56*dry+.31*grain);
      dust*=1.-seam*.89-fine*.35+.21*lip*dry;
      return mix(base,dust,strength*mix(.76,.99,seam)*up);
    }
    vec2 drift=vec2(q.x*.021-skyTime*.319,q.y*.22+.78*sin(q.x*.108+grain));
    float wave=bnoise(drift)*.57+bnoise(drift*.34)*.43;
    if(site.z<11.5){
      vec3 ochre=vec3(.76,.328,.086)*(.38+.58*grain+.54*wave);
      return mix(base,ochre,strength*.8)*(1.-strength*.37*smoothstep(.36,.74,wave));
    }
    vec3 ice=mix(vec3(.083,.193,.32),vec3(.91,.98,1.),smoothstep(.18,.83,wave+.27*grain));
    return mix(base,ice,strength*mix(.28,.98,up));
  }
`;
