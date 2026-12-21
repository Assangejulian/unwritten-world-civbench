// Client-only projection of the authored research graph. Era and branch lanes
// give cards their bearings without hard-wiring them to theme rows; gutter
// tracks route their actual dependencies.
export const TREE_CARD_MEDAL=22;
const GUTTER=58,PAD_X=28,ROW_COUNT=5;
const PORT_GAP=3;
const BRANCHES={
  tech:[['sea','航海 · 航空',/^(sailing|celestial|shipbuilding|cartography|flight|advflight|rocketry|satellites)$/],
        ['mil','军事',/^(archery|horseback|bronze|ironwork|stirrups|militarytactics|castles|siege|gunpowder|ballistics|militaryscience|rifling|steel|combinedarms|advballistics|composites|guidance)$/],
        ['ind','生产 · 工程',/^(mining|masonry|wheel|engineering|construction|buttress|machinery|massproduction|metalcasting|industrial|steam|combustion|refining|robotics|nanotech)$/],
        ['sci','科学 · 信息',null],
        ['eco','经济 · 民生',/^(pottery|animal|irrigation|currency|apprenticeship|banking|economics|sanitation|genetics|smartcity)$/]],
  civic:[['mil','军事',/^(militarytradition|training|defensive|mercenaries|navaltradition|nationalism|mobilization|coldwar|rapiddeployment)$/],
         ['pol','政治 · 政体',/^(code|empire|state|civilservice|monarchy|divine|feudalism|ideology|suffrage|classstruggle|totalitarian|nearfuture|futurecivic|algorithmic|posthuman)$/],
         ['dip','外交 · 探索',/^(exploration|diplomacy|colonialism|globalization|digitalsovereignty|climateaccord)$/],
         ['eco','经济 · 社会',/^(craftsmanship|workforce|trade|guilds|economy|urbanization|engineeringcorps|conservation|environmentalism|ubi|attention|opensource)$/],
         ['cul','文化 · 信仰',null]]
};
const memo=new WeakMap();
const overlap=(a,b,c,d)=>Math.max(0,Math.min(Math.max(a,b),Math.max(c,d))-Math.max(Math.min(a,b),Math.min(c,d)));
const half=n=>Math.round(n*2)/2;
const laneIndex=(branches,k)=>{const i=branches.findIndex(([, ,re])=>re?.test(k));return i<0?branches.findIndex(([, ,re])=>!re):i;};

// A short barycentric sweep, with exact row permutations inside each small
// column: favour nearby dependencies, not hard semantic swimlanes. The theme
// is only a stable tie-break; knowing an item never changes its position.
function placeRows(columns,links,positions){
  const neighbours=new Map(Object.values(positions).map(p=>[p,[]]));
  for(const {from,to} of links){
    const a=positions[from],b=positions[to];
    neighbours.get(a).push(b);neighbours.get(b).push(a);
  }
  for(const cells of columns)if(cells){
    const taken=new Set();
    for(const p of cells){
      p.l=Array.from({length:ROW_COUNT},(_,i)=>i).sort((a,b)=>Math.abs(a-p.prefer)-Math.abs(b-p.prefer)||a-b).find(x=>!taken.has(x));
      taken.add(p.l);
    }
  }
  for(let sweep=0;sweep<5;sweep++){
    const forward=sweep%2===0;
    for(let i=0;i<columns.length;i++){
      const cells=columns[forward?i:columns.length-1-i];if(!cells)continue;
      const costs=cells.map(p=>Array.from({length:ROW_COUNT},(_,row)=>.35*Math.abs(row-p.prefer)+neighbours.get(p).reduce((cost,peer)=>
        cost+Math.abs(row-peer.l)/(Math.max(1,Math.abs(peer.c-p.c))**.68),0)));
      const draft=[];let best=Infinity,picks;
      function assign(at,taken,cost){
        if(cost>=best)return;
        if(at===cells.length){best=cost;picks=draft.slice();return;}
        for(let row=0;row<ROW_COUNT;row++){
          if(taken&(1<<row))continue;
          draft[at]=row;assign(at+1,taken|(1<<row),cost+costs[at][row]);
        }
      }
      assign(0,0,0);
      cells.forEach((p,k)=>p.l=picks[k]);
    }
  }
}


function roundedLine(raw){
  const ordered=[];
  for(const p of raw){
    const b=ordered.at(-1),a=ordered.at(-2);
    if(b&&p[0]===b[0]&&p[1]===b[1])continue;
    if(a&&((a[0]===b[0]&&b[0]===p[0])||(a[1]===b[1]&&b[1]===p[1])))ordered.pop();
    ordered.push(p);
  }
  const [first]=ordered;
  let d=`M${first[0]} ${first[1]}`;
  for(let i=1;i<ordered.length-1;i++){
    const [ax,ay]=ordered[i-1],[x,y]=ordered[i],[bx,by]=ordered[i+1],size=Math.min(5,(Math.abs(x-ax)+Math.abs(y-ay))/2,(Math.abs(bx-x)+Math.abs(by-y))/2);
    d+=`L${x-Math.sign(x-ax)*size} ${y-Math.sign(y-ay)*size}Q${x} ${y} ${x+Math.sign(bx-x)*size} ${y+Math.sign(by-y)*size}`;
  }
  const last=ordered.at(-1);
  return d+`L${last[0]} ${last[1]}`;
}

function assignPorts(links,props,cardH){
  const incoming=new Map(),outgoing=new Map();
  for(const link of links){
    if(!outgoing.has(link.from))outgoing.set(link.from,[]);
    if(!incoming.has(link.to))incoming.set(link.to,[]);
    outgoing.get(link.from).push(link);incoming.get(link.to).push(link);
  }
  function place(byKey,other,port){
    for(const [k,edges] of byKey){
      edges.sort((a,b)=>props[a[other]].y-props[b[other]].y||props[a[other]].c-props[b[other]].c||a[other].localeCompare(b[other]));
      const range=Math.min(5,(cardH-12)/Math.max(1,edges.length-1));
      edges.forEach((link,i)=>link[port]=half(props[k].y+cardH/2+(i-(edges.length-1)/2)*range));
    }
  }
  place(outgoing,'to','sy');place(incoming,'from','ty');
}

function routeLinks(links,props,columns,rows,cardH,reverseY,padX,CARD_W){
  const COLUMN_W=CARD_W+GUTTER;
  const vertical=new Map(),horizontal=[];
  const tracks=(column,a,b)=>{
    if(a===b)return {x:padX+column*COLUMN_W+CARD_W+GUTTER/2,penalty:0,column,a,b};
    const found=vertical.get(column)||[],left=padX+column*COLUMN_W+CARD_W;
    let best;
    for(let offset=12;offset<=GUTTER-12;offset+=4){
      const x=left+offset,cross=found.reduce((n,s)=>n+(s.x===x?overlap(Math.min(a,b)-2,Math.max(a,b)+2,s.a,s.b):0),0);
      const penalty=cross*40+Math.abs(offset-GUTTER/2)*.16;
      if(!best||penalty<best.penalty)best={x,penalty,column,a,b};
    }
    return best;
  };
  function reserveSegment(track){
    if(track.a===track.b)return;
    if(!vertical.has(track.column))vertical.set(track.column,[]);
    vertical.get(track.column).push(track);
  }
  const corridors=rows.flatMap((y,i)=>{
    if(i===rows.length-1)return [y+cardH/2];
    const gap=rows[i+1]-y-cardH;
    return [y+cardH/2,y+cardH+gap*.28,y+cardH+gap*.5,y+cardH+gap*.72].map(half);
  });
  function free(y,left,right){
    for(let c=left;c<=right;c++)for(const p of columns[c]||[])if(y>=p.y-5&&y<=p.y+cardH+5)return false;
    return true;
  }
  assignPorts(links,props,cardH);
  links.sort((a,b)=>Math.abs(props[a.to].c-props[a.from].c)-Math.abs(props[b.to].c-props[b.from].c)||
    Math.abs(a.ty-a.sy)-Math.abs(b.ty-b.sy)||a.from.localeCompare(b.from)||a.to.localeCompare(b.to));
  for(const link of links){
    const a=props[link.from],b=props[link.to],sy=link.sy,ty=link.ty;
    const xs=a.x-TREE_CARD_MEDAL+CARD_W,xt=b.x-TREE_CARD_MEDAL-PORT_GAP;
    link.backward=b.c<=a.c;link.long=Math.abs(b.c-a.c)>2;
    let bends;
    if(b.c===a.c+1){
      const track=tracks(a.c,sy,ty);reserveSegment(track);
      bends=[[xs,sy],[track.x,sy],[track.x,ty],[xt,ty]];
    }else{
      const candidates=link.backward?[reverseY]:[...new Set([sy,ty,...corridors])].filter(y=>free(y,a.c+1,b.c-1));
      let best;
      for(const y of candidates){
        const start=tracks(a.c,sy,y),end=tracks(b.c-1,y,ty);
        const crowded=horizontal.reduce((sum,m)=>sum+(Math.abs(m.y-y)<3?overlap(m.x1,m.x2,start.x,end.x):0),0);
        const cost=Math.abs(y-sy)+Math.abs(y-ty)+start.penalty+end.penalty+crowded*.75+(y===sy||y===ty?0:8);
        if(!best||cost<best.cost)best={y,start,end,cost};
      }
      const {y,start,end}=best;reserveSegment(start);reserveSegment(end);horizontal.push({y,x1:start.x,x2:end.x});
      bends=[[xs,sy],[start.x,sy],[start.x,y],[end.x,y],[end.x,ty],[xt,ty]];
    }
    link.points=bends;link.d=roundedLine(bends);
  }
  return links;
}

export function progressionTreeLayout(catalogue,eraNames,civic,budget,CARD_W=228){
  const COLUMN_W=CARD_W+GUTTER;
  const mode=civic?'civic':'tech',branches=BRANCHES[mode],cacheKey=mode+':'+budget+':'+CARD_W;
  if(!memo.has(catalogue))memo.set(catalogue,new Map());
  const cache=memo.get(catalogue);if(cache.has(cacheKey))return cache.get(cacheKey);
  const keys=Object.keys(catalogue),ord=new Map(keys.map((k,i)=>[k,i])),req=k=>catalogue[k].requires.filter(r=>Object.hasOwn(catalogue,r));
  const grouped=new Map(),localDepth=new Map(),visiting=new Set();
  // A backwards connection may enter the first card from the extra left gutter.
  const padX=keys.some(k=>req(k).some(r=>catalogue[r].era>catalogue[k].era))?GUTTER+16:PAD_X;
  function depth(k){
    if(localDepth.has(k))return localDepth.get(k);
    if(visiting.has(k))return 0;
    visiting.add(k);
    const d=Math.max(0,...req(k).filter(r=>catalogue[r].era===catalogue[k].era).map(r=>depth(r)+1));
    visiting.delete(k);localDepth.set(k,d);return d;
  }
  for(const k of keys){const e=catalogue[k].era;if(!grouped.has(e))grouped.set(e,[]);grouped.get(e).push(k);}
  const pos=Object.create(null),columns=[],eras=[],pending=[];
  let base=0;
  for(const [era,members] of [...grouped].sort(([a],[b])=>a-b)){
    const first=base;
    for(const k of members.sort((a,b)=>depth(a)-depth(b)||catalogue[a].cost-catalogue[b].cost||ord.get(a)-ord.get(b))){
      const lane=laneIndex(branches,k),min=Math.max(first,...req(k).filter(r=>catalogue[r].era===era&&pos[r]).map(r=>pos[r].c+1));
      let c=min;
      while((columns[c]?.length||0)>=ROW_COUNT)c++;
      base=Math.max(base,c+1);
      pos[k]={x:padX+c*COLUMN_W+TREE_CARD_MEDAL,c,prefer:lane,l:0};
      (columns[c]??=[]).push(pos[k]);
      for(const p of req(k))pending.push({from:p,to:k});
    }
    eras.push({e:era,name:eraNames[era],x:padX+first*COLUMN_W,w:(base-first)*COLUMN_W});
  }
  placeRows(columns,pending,pos);
  const backward=pending.some(e=>pos[e.to].c<=pos[e.from].c),head=49,bottom=backward?24:10;
  const cardH=Math.max(38,Math.min(58,Math.floor((budget-head-bottom-4*16)/branches.length)));
  const gap=Math.max(16,Math.min(42,Math.floor((budget-head-bottom-branches.length*cardH)/4)));
  const innerHeight=branches.length*cardH+4*gap,height=Math.max(head+innerHeight+bottom,budget);
  const lead=Math.min(46,Math.floor(Math.max(0,budget-head-innerHeight-bottom)/2));
  const rows=branches.map((_,i)=>head+lead+i*(cardH+gap));
  for(const p of Object.values(pos))p.y=rows[p.l];
  const width=padX+base*COLUMN_W+34;
  if(eras.length)eras.at(-1).w=width-eras.at(-1).x;
  const lanes=rows.map((_,i)=>({k:'row-'+i,name:'0'+(i+1),y:i?rows[i]-gap/2:rows[0],h:cardH+(i===0||i===branches.length-1?gap/2:gap)}));
  const result={pos,links:routeLinks(pending,pos,columns,rows,cardH,rows.at(-1)+cardH+13,padX,CARD_W),cardW:CARD_W,eras,lanes,width,height,cardH,compact:cardH<58,budget,scrollVertically:height>budget+1};
  if(cache.size>=8)cache.clear();
  cache.set(cacheKey,result);
  return result;
}

export function bindProgressionTreeFocus(codex){
  function mark(node){
    const paths=codex.querySelectorAll('.b5-route');
    for(const path of paths)path.classList.toggle('pf',!!node&&(path.dataset.f===node.dataset.b4Item||path.dataset.t===node.dataset.b4Item));
  }
  const node=e=>e?.closest?.('.b5-node[data-b4-item]');
  codex.addEventListener('focusin',e=>mark(node(e.target)));
  codex.addEventListener('focusout',e=>{if(!node(e.relatedTarget))mark(null);});
}
