// Translate presentation only. Never write localized strings to game data, commands or saved games.
const languageKey = 'hex.language';
const han = /[\u3400-\u9fff\uf900-\ufaff]/;
let current = 'zh-CN', dictionary, buckets, observer, version = 0;
const cache = new Map();
const originals = new WeakMap();
const attributes = ['title','aria-label','aria-description','aria-valuetext','placeholder','alt','label'];
const ignore = 'script,style,noscript,template,textarea,[translate="no"],[contenteditable="true"]';

// These labels and compact titles are specific to the settings and HUD layout.
const interfaceTerms = {
  '下一名':'Next unit','下次':'Next',
  '全国累计招募。生产、金币和信仰共用计数，初始和俘获的单位不计。':'Training and gold or faith purchases count across all cities. Starting and captured units are excluded.',
  '全国累计招募。生产和购买分别计数。':'Training and purchases use separate nationwide counts.',
  '下次报价按当前回合和本城加成估算。':'The next price uses this turn’s rates and local modifiers.',
  '使用总督头衔':'Governor title','派驻总督':'Assign governor','晋升总督':'Promote governor','商人改驻':'Move trader',
  '仅测绘地形':'Terrain survey only','超出射程':'Out of range','射程内暂无可选目标':'No targets in range',
  '未发现交战目标':'No hostile target','未取得视野':'No line of sight','涉及中立方':'Neutral in area',
  '发射后绘制全球地形，无人机射程提升至 24 格。敌军仍需侦察。':'Maps the world and extends drone range to 24 tiles. Enemy forces still require reconnaissance.',
  '渲染分辨率':'Render resolution','自动（原生）':'Auto (native)','语言':'Language',
  '世界进程':'Progress','驿传':'Post','晨报':'Press','快讯':'News','邸报':'Gazette',
  '国家劳动力':'State Workforce','中世纪后召开':'From Medieval','世界议会':'Congress',
  '商路':'Trade Routes','阅读世界纪事':'Read the chronicle','皮拉美西斯':'Pi-Ramesses',
  '选择城市、单位或地块':'Select a city, unit or tile','查看它们的命运与计划':'to view its details.',
  '建城':'Found City','设置':'Settings','自由城市':'Free City','忠诚':'Loyalty',
  'C++ 驱动':'C++ Drivers','列国':'Nations','菜单':'Menu','全屏':'Fullscreen',
  '诸文明 · 六角纪元':'Unwritten World · Hex Epochs','诸文明':'Unwritten World',
  '打开曲库':'Music Library','恢复默认画质':'Reset Quality','住房受限':'Housing cap',
  '普通时代':'Normal Age','黑暗时代':'Dark Age','黄金时代':'Golden Age','英雄时代':'Heroic Age',
  '未建成':'Unbuilt','地图记录':'Last seen','文明':'Civilization',
  '搜索单位、资源、地形、城市':'Find units, terrain, cities…','文字':'Writing','远古':'Ancient','古典':'Classical','中古':'Medieval','中世纪':'Medieval',
  '文艺复兴':'Renaissance','工业':'Industrial','现代':'Modern','原子能':'Atomic','信息':'Information','未来':'Future',
  '中世纪后开启':'From Medieval','普通':'Normal','回合':'turns','回合制':'Turn-based','伟人名录':'Great People',
  '行位':'Slot','列国进度':'Progress','仅已相遇':'Met only',
  '不额外调整产出。':'No additional yield modifiers.','不额外调整产出':'No additional yield modifiers',
  '不额外调整':'No change to','回放':'Replay','新增':'New',
  '回合结束':'End Turn','商路容量':'Trade Route Capacity','首都':'Capital'
};

export function language(){return current;}

async function loadEnglish(){
  if(dictionary)return;
  const response=await fetch('/i18n/en.json');
  if(!response.ok)throw new Error('English language pack unavailable');
  const data=await response.json();
  if(!data||typeof data!=='object'||Array.isArray(data)||!Object.keys(data).length)throw new Error('Invalid language pack');
  const entries=new Map(),index=new Map();
  for(const [key,value] of Object.entries({...data,...interfaceTerms})){
    if(!han.test(key)||typeof value!=='string')continue;
    const term=key.trim();
    // Chinese aspect markers and classifiers intentionally have an empty English reading.
    if(entries.has(term)&&term!==key)continue;
    entries.set(term,value.trim());
    const prefix=term[0];
    if(!index.has(prefix))index.set(prefix,[]);
    index.get(prefix).push(term);
  }
  for(const keys of index.values())keys.sort((a,b)=>b.length-a.length);
  dictionary=entries;buckets=index;
}

function translateLine(s){
  if(!han.test(s))return s;
  const recruit=s.match(/^全国第 (\d+) 名$/);
  if(recruit)return 'Nationwide #'+recruit[1];
  const year=s.match(/^公元(前)?\s*(\d+)\s*年$/);
  if(year)return year[2]+(year[1]?' BC':' AD');
  const turn=s.match(/^第\s*(\d+)\s*(?:回合|周期)$/);
  if(turn)return 'Turn '+turn[1];
  const turns=s.match(/^(\d+)\s*(?:回合|周期)$/);
  if(turns)return turns[1]+(turns[1]==='1'?' turn':' turns');
  const exact=dictionary.get(s);
  if(exact!==undefined)return exact;
  // Reorder the actors instead of joining translated pieces in Chinese word order.
  const peace=s.match(/^(.+?) 向 (.+?) 提议和谈。$/);
  if(peace)return `${t(peace[1])} proposed peace talks with ${t(peace[2])}.`;
  const envoy=s.match(/^(.+?) 向 城邦派遣使节：(.+?)。$/);
  if(envoy)return `${t(envoy[1])} sent an envoy to ${t(envoy[2])}.`;
  const wonder=s.match(/^(.+?) 在 (.+?) 建成了世界奇观：(.+?)！$/);
  if(wonder)return `${t(wonder[1])} completed ${t(wonder[3])} in ${t(wonder[2])}!`;
  const remaining=s.match(/^剩余\s*(\d+)\s*回合$/);
  if(remaining)return t(remaining[1]+' 回合')+' left';
  let out='',lastTerm=false;
  for(let i=0;i<s.length;){
    const match=buckets.get(s[i])?.find(term=>s.startsWith(term,i));
    const value=match?dictionary.get(match):s[i];
    if((lastTerm||match)&&/[a-z0-9%):.!?]$/i.test(out)&&/^[a-z0-9(+]/i.test(value))out+=' ';
    out+=value;
    lastTerm=!!match;
    i+=match?.length||1;
  }
  return out.replace(/([，、。！？；：（）《》“”])/g,c=>({
    '，':', ','、':', ','。':'. ','！':'! ','？':'? ','；':'; ','：':': ',
    '（':' (','）':')','《':'“','》':'”','“':'“','”':'”'
  })[c]).replace(/\s+'s\b/g,"'s").replace(/\b1 turns\b/g,'1 turn').replace(/ {2,}/g,' ').trim();
}

export function t(text){
  if(current!=='en'||typeof text!=='string'||!han.test(text))return text;
  if(cache.has(text))return cache.get(text);
  const core=text.trim();
  const result=text.replace(core,()=>dictionary.get(core)??core.split('\n').map(translateLine).join('\n'));
  if(cache.size>=8192)cache.clear();
  cache.set(text,result);
  return result;
}

// Some HUD panels mirror shared controls and parse their original labels.
export function sourceText(element){
  if(!element)return '';
  if(current!=='en')return element.textContent||'';
  if(element.nodeType===3){
    const prev=originals.get(element)?.[''];
    return prev?.shown===element.data?prev.source:element.data;
  }
  return Array.from(element.childNodes,sourceText).join('');
}

export function matchesText(value,query){
  if(typeof value!=='string')return false;
  const q=query.toLowerCase();
  return value?.toLowerCase().includes(q)||(current==='en'&&t(value)?.toLowerCase().includes(q));
}

// A render can replace the contents of an already translated node. Only undo our own last write.
function localize(node,key){
  const value=key?node.getAttribute(key):node.data;
  const record=originals.get(node),prev=record?.[key];
  if(current==='en'){
    if(prev?.shown===value)return;
    if(prev)delete record[key];
    if(!value||!han.test(value))return;
    let shown=t(value);
    if(!key && value.includes('周期') && node.parentElement.closest('.b5-st')){
      const count=node.parentElement.querySelector('b')?.textContent;
      shown=shown.replace(/cycles?/i, count==='1'?'turn':'turns');
    }
    if(!key&&node.parentElement.id==='b-turn'){
      if(value.trim()==='第')shown='Turn ';
      if(/^(周期|回合)$/.test(value.trim()))shown='';
    }
    if(shown===value)return;
    if(!record)originals.set(node,Object.create(null));
    originals.get(node)[key]={source:value,shown};
    // A translated display name must never change the form value.
    if(!key&&node.parentElement?.matches('option:not([value])'))node.parentElement.value=node.parentElement.value;
    if(key)node.setAttribute(key,shown);else node.data=shown;
  }else if(prev){
    if(value===prev.shown){
      if(key)node.setAttribute(key,prev.source);else node.data=prev.source;
    }
    delete record[key];
  }
}
function visit(node){
  if(node.nodeType===3){localize(node,'');return;}
  if(node.nodeType!==1||node.matches(ignore))return;
  for(const attr of attributes)if(node.hasAttribute(attr))localize(node,attr);
  for(let child=node.firstChild;child;child=child.nextSibling)visit(child);
}
function changes(records){
  for(const m of records){
    if(!m.target.isConnected)continue;
    if(m.type==='characterData'&&(!han.test(m.target.data)&&!originals.has(m.target)))continue;
    const el=m.target.nodeType===1?m.target:m.target.parentElement;
    if(!el||el.closest(ignore))continue;
    if(m.type==='childList'){
      for(const child of m.addedNodes)if(child.isConnected)visit(child);
    }else localize(m.target,m.attributeName||'');
  }
}

export async function setLanguage(next){
  if(!['zh-CN','en'].includes(next))throw new Error('Unsupported language');
  const request=++version;
  if(next==='en')await loadEnglish();
  if(request!==version)return;
  observer?.disconnect();
  current=next;
  document.documentElement.lang=next;
  visit(document.documentElement);
  if(next==='en'){
    observer??=new MutationObserver(changes);
    observer.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributeFilter:attributes});
  }
  try{localStorage.setItem(languageKey,next);}catch{}
  window.dispatchEvent(new CustomEvent('hex:language',{detail:next}));
}

export async function restoreLanguage(){
  try{
    if(localStorage.getItem(languageKey)==='en')await setLanguage('en');
  }catch(error){console.warn('Using the original language:',error);}
}
