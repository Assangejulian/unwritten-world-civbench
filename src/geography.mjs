// Derived once per world. No map RNG, ownership changes or save migration.
const places=[
  ['cleopatra hatshepsut ramesses','尼罗河|Nile','红海山脉|Red Sea Hills'],
  ['qin han-wudi','黄河|Yellow River','秦岭|Qinling'],
  ['taizong wu-zetian','长江|Yangtze','太行山脉|Taihang'],
  ['sejong','汉江|Han River','太白山脉|Taebaek'],
  ['tokugawa','信浓川|Shinano','飞驒山脉|Hida'],
  ['alexander','阿克西奥斯河|Axios','奥林匹斯山|Olympus'],
  ['pericles','基菲索斯河|Kifisos','品都斯山脉|Pindus'],
  ['caesar augustus','台伯河|Tiber','亚平宁山脉|Apennines'],
  ['cyrus darius','卡伦河|Karun','扎格罗斯山脉|Zagros'],
  ['ashoka chandragupta','恒河|Ganges','喜马拉雅山脉|Himalayas'],
  ['saladin','底格里斯河|Tigris','黎巴嫩山脉|Mount Lebanon'],
  ['suleiman','幼发拉底河|Euphrates','托罗斯山脉|Taurus'],
  ['genghis','斡难河|Onon','阿尔泰山脉|Altai'],
  ['mansa-musa','尼日尔河|Niger','曼丁高原|Manding Hills'],
  ['shaka','图盖拉河|Tugela','德拉肯斯山脉|Drakensberg'],
  ['elizabeth','泰晤士河|Thames','奔宁山脉|Pennines'],
  ['peter','伏尔加河|Volga','乌拉尔山脉|Urals'],
  ['pachacuti','乌鲁班巴河|Urubamba','安第斯山脉|Andes'],
];
const pools=[
  ['莱茵河|Rhine','多瑙河|Danube','塞纳河|Seine','密西西比河|Mississippi','湄公河|Mekong','亚马孙河|Amazon','刚果河|Congo','鄂毕河|Ob','伊洛瓦底江|Irrawaddy','奥里诺科河|Orinoco','马更些河|Mackenzie','阿穆尔河|Amur','科罗拉多河|Colorado','乌拉圭河|Uruguay','育空河|Yukon','赞比西河|Zambezi'],
  ['阿尔卑斯山脉|Alps','落基山脉|Rockies','高加索山脉|Caucasus','天山|Tian Shan','比利牛斯山脉|Pyrenees','喀尔巴阡山脉|Carpathians','喀喇昆仑山脉|Karakoram','横断山脉|Hengduan','斯堪的纳维亚山脉|Scandes','大分水岭|Great Dividing Range'],
];
const cache=new WeakMap();
const steps=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
const corners=[[1,-1],[1,1],[0,2],[-1,1],[-1,-1],[0,-2]];
function components(map,mountain){
  const nodes=new Map(),touch=new Map(),groups=[];
  for(const t of map.tiles){
    if(mountain){
      if(t.terrain==='mountain'&&!t.naturalWonder)nodes.set(t.id,{tile:t,links:[]});
      continue;
    }
    for(const dir of t.riverEdges||[]){
      const id=t.id*6+dir,node={tile:t,links:[]};
      nodes.set(id,node);
      // Integer axial corner coordinates share endpoints across both banks.
      for(const i of [6-dir,7-dir]){
        const [x,z]=corners[i%6],k=(2*t.q+t.r+x)+':'+(3*t.r+z);
        if(!touch.has(k))touch.set(k,[]);
        const around=touch.get(k);
        for(const prev of around){nodes.get(prev).links.push(id);node.links.push(prev);}
        around.push(id);
      }
    }
  }
  if(mountain){
    const byPos=new Map([...nodes].map(([id,{tile:t}])=>[t.q+':'+t.r,id]));
    for(const {tile:t,links} of nodes.values())for(const [x,y] of steps){
      const id=byPos.get((t.q+x)+':'+(t.r+y));
      if(id!==undefined)links.push(id);
    }
  }
  const seen=new Set();
  function walk(first){
    const prev=new Map([[first,null]]),queue=[first];
    for(let i=0;i<queue.length;i++)for(const id of nodes.get(queue[i]).links)if(!prev.has(id)){
      prev.set(id,queue[i]);queue.push(id);
    }
    return {prev,queue};
  }
  for(const id of nodes.keys()){
    if(seen.has(id))continue;
    const {queue}=walk(id);
    for(const k of queue)seen.add(k);
    if(queue.length<(mountain?3:5))continue;
    let path=queue;
    if(mountain){
      const chain=walk(queue.at(-1));path=[];
      for(let i=chain.queue.at(-1);i!==null;i=chain.prev.get(i))path.push(i);
      if(path.length<3)continue;
    }
    groups.push({path,tiles:queue.map(i=>nodes.get(i).tile)});
  }
  return groups;
}
function catalogue(g){
  const result=[];
  for(const kind of [0,1]){
    const groups=components(g.map,kind).sort((a,b)=>b.path.length-a.path.length);
    const used=new Set(),pairs=[];
    for(const p of g.players){
      const start=g.map.tiles[g.map.starts?.[p.id]],name=places.find(r=>r[0].split(' ').includes(p.leaderKey))?.[kind+1];
      if(!start||!name)continue;
      for(const group of groups){
        let d=Infinity;
        for(const t of group.tiles){
          const q=t.q-start.q,r=t.r-start.r;
          const dist=x=>Math.max(Math.abs(x),Math.abs(r),Math.abs(x+r));
          d=Math.min(d,dist(q),g.map.wrapX?Math.min(dist(q-g.map.width),dist(q+g.map.width)):Infinity);
        }
        if(d<=(kind?7:4))pairs.push({d,group,name,owner:p.id});
      }
    }
    for(const p of pairs.sort((a,b)=>a.d-b.d))if(!used.has(p.name)&&!p.group.name){
      p.group.name=p.name;p.group.owner=p.owner;used.add(p.name);
    }
    let i=0;
    for(const group of groups){
      const name=group.name||pools[kind][i++];
      if(name)result.push({kind,name,owner:group.owner,path:group.path});
    }
  }
  return result;
}
export function visibleGeography(g,view,tiles){
  if(!cache.has(g.map))cache.set(g.map,catalogue(g));
  const result=[],me=g.players[view];
  for(const {kind,name,owner,path} of cache.get(g.map)){
    if(me&&owner!=null&&owner!==view&&!me.met?.includes(owner))continue;
    let visible=[];
    const flush=()=>{if(visible.length>=(kind?3:2))result.push({kind,name,path:visible});visible=[];};
    for(const id of path){
      const t=tiles[kind?id:Math.floor(id/6)];
      if(t&&!t.hidden&&(kind?t.terrain==='mountain':t.riverEdges?.includes(id%6)))visible.push(id);
      else if(kind)flush();
    }
    flush();
  }
  return result;
}
