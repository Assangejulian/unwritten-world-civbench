import {BUILDINGS,WONDERS,IMPROVEMENTS} from '/rules.mjs';
import {workshopGlyph} from './city-workshop.js';
import {PICTO_SYMBOLS,pictoId} from './ui-b/ui-b-picto.js';
import {MAX_TACKS,MAX_LABEL,tackScope,readTacks,cleanLabel} from './map-tacks-store.js';

const groups=[
  {id:'plan',name:'规划',color:'#e6bd72'}, {id:'district',name:'区域',color:'#83c0cc'},
  {id:'wonder',name:'奇观',color:'#e3a570'},{id:'imp',name:'改良',color:'#a0c187'},
  {id:'ops',name:'行动',color:'#cea1b3'}
];
const svg=body=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>';
const shapes={
  pin:'<path d="M8 3h8l-1 5 4 4v2h-6l-2 7-1-7H5v-2l4-4z"/>',
  city:'<path d="M3 21h18M5 19V9l3 2V7l4-4 4 4v4l3-2v10M10 19v-4h4v4"/>',
  resource:'<path d="m4 9 3-5h10l3 5-8 12zM4 9h16M8 5l4 16 4-16"/>',
  star:'<path d="m12 2 2.8 6.3 6.8.8-5 4.8 1.3 6.8-5.9-3.5-5.9 3.5 1.3-6.8-5-4.8 6.8-.8z"/>',
  note:'<path d="M5 3h14v13l-5 5H5zM14 21v-5h5M8 8h8M8 11h6"/>',
  scout:'<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  defense:'<path d="M12 2 4 5v7c0 4 4 7 8 10 4-3 8-6 8-10V5zM12 6v11"/>',
  rally:'<path d="M5 21V4m0 1c4-5 9 5 15 0l-2 8c-6 4-9-5-13-1"/>',
  danger:'<path d="m12 3 10 18H2zM12 9v5"/><circle cx="12" cy="17" r=".65" fill="currentColor"/>',
  route:'<circle cx="5" cy="18" r="2"/><path d="M7 18h7c6 0 6-6 .5-6h-5c-5 0-5-6 0-6H19m-3-3 3 3-3 3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  off:'<path d="m3 3 18 18M3 12s3-5 7-6m5 0c4 1 7 6 7 6l-2 3m-3 2c-1 1-3 2-5 2-6 0-10-7-10-7"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>', remove:'<path d="M4 6h16M9 6V3h6v3M6.5 6l1 14h9l1-14M10 10v6m4-6v6"/>',
  quill:'<path d="m4 20 3-7L17 3l4 4L11 17zM7 13l4 4M3 21h11"/>'
};
const picture=(kind,id)=>{const v=PICTO_SYMBOLS[pictoId(kind,id)];return v?svg(v):svg(shapes.pin);};
const cat=new Map(),byGroup=new Map(groups.map(g=>[g.id,[]]));
function add(group,id,name,glyph){const item={id:group+':'+id,name,group,glyph};cat.set(item.id,item);byGroup.get(group).push(item);}
for(const [id,name] of [['city','规划城市'],['resource','资源备忘'],['star','优先地点'],['note','自定义备注']])add('plan',id,name,()=>svg(shapes[id]));
for(const [id,s] of Object.entries(BUILDINGS))if(s.kind==='district')add('district',id,s.name,()=>workshopGlyph(id));
for(const [id,s] of Object.entries(WONDERS))add('wonder',id,s.name,()=>workshopGlyph(id));
for(const [id,s] of Object.entries(IMPROVEMENTS))add('imp',id,s.name,()=>picture('imp',id));
for(const [id,name] of [['scout','探索'],['defense','防守'],['rally','集结'],['danger','危险'],['route','路线']])add('ops',id,name,()=>svg(shapes[id]));
const groupOf=id=>groups.find(g=>g.id===id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const badge=t=>'<i class="mt-badge" style="--mt-color:'+groupOf(t.group).color+'">'+t.glyph()+'</i>';
const control=(act,icon,title)=>'<button type="button" class="mt-tool" data-mt-act="'+act+'" aria-label="'+title+'" title="'+title+'">'+svg(shapes[icon])+'</button>';

export function mountMapTacks({root,canvas,renderer,context,cancelOrder}){
  const tool=document.createElement('button'),panel=document.createElement('section'),layer=document.createElement('div');
  tool.type='button';tool.id='toggle-map-tacks';tool.title='地图钉 · 规划与备注';tool.setAttribute('aria-label','地图钉');tool.setAttribute('aria-controls','map-tacks-panel');
  tool.setAttribute('aria-expanded','false');tool.innerHTML=svg(shapes.pin);
  root.querySelector('.map-tools').append(tool);
  panel.id='map-tacks-panel';panel.hidden=true;panel.setAttribute('aria-label','地图钉手册');panel.setAttribute('role','region');
  layer.id='map-tacks-layer';layer.hidden=true;layer.setAttribute('aria-label','地图上的规划标记');
  canvas.after(layer);root.append(panel);
  let scope=null,book={shown:true,pins:[]},snapshot=null,draft=null,state='closed',notice='',err=false;
  let nodes=[],camera='',visibleSig='',lastSeen=new Map();
  const currentGame=()=>context().game,known=t=>!!t&&!t.hidden;
  const knownPins=()=>book.pins.filter(row=>known(currentGame()?.map?.tiles[row.tile]));
  function persist(){
    lastSeen.set(scope,book);
    try{localStorage.setItem(scope,JSON.stringify(book));err=false;}catch{err=true;}
  }
  function close(focus=false){
    if(state==='closed')return;
    state='closed';draft=null;panel.hidden=true;canvas.classList.remove('mt-placing');tool.setAttribute('aria-expanded','false');
    layer.classList.remove('mt-open');if(focus)tool.focus({preventScroll:true});
  }
  function suspend(){close();scope=null;snapshot=null;nodes=[];camera='';visibleSig='';layer.replaceChildren();layer.hidden=true;renderer.presentMapTacks=null;tool.disabled=true;}
  function sync(){
    const {game,session,view,menuShown}=context(),key=tackScope(game,session,view);
    if(!key){if(scope)suspend();return;}
    if(key!==scope){
      suspend();scope=key;tool.disabled=false;err=false;
      try{book=readTacks(localStorage.getItem(scope),id=>cat.has(id));}catch{book=lastSeen.get(scope)||{shown:true,pins:[]};err=true;}
      // Keep only a fallback notebook when browser storage actually fails.
      if(!err)lastSeen.clear();
      rebuild();
    }else if(snapshot!==game){if(draft&&!known(game.map.tiles[draft.tile]))close();const sig=knownPins().map(p=>p.tile).join(',');if(visibleSig!==sig){rebuild();if(state==='list')draw();}else camera='';}
    if(menuShown)close();snapshot=game;
  }
  function project(m){
    const key=[m.cam.x,m.cam.y,m.zoom,m.width,m.height].join(':');if(camera===key)return;camera=key;
    const center={x:m.width/2,y:m.height/2};
    for(const n of nodes){const tile=m.game?.map.tiles[n.tile];if(!known(tile)){n.el.hidden=true;continue;}
      const p=m.screenNear?m.screenNear(tile,center):m.screen(tile),show=p.x>-25&&p.x<m.width+25&&p.y>0&&p.y<m.height+28;
      n.el.hidden=!show;if(show)n.el.style.transform='translate('+Math.round(p.x)+'px,'+Math.round(p.y)+'px) translate(-50%,-100%)';
    }
  }
  function rebuild(){
    const pins=knownPins();visibleSig=pins.map(p=>p.tile).join(',');layer.replaceChildren();nodes=[];camera='';
    layer.hidden=!book.shown||!pins.length;renderer.presentMapTacks=layer.hidden?null:project;
    if(layer.hidden)return;
    for(const row of pins){
      const t=cat.get(row.type),el=document.createElement('button');el.type='button';el.className='mt-marker';el.hidden=true;
      el.dataset.mtTile=row.tile;el.title=row.label?t.name+' · '+row.label:t.name;el.setAttribute('aria-label','编辑地图钉：'+el.title);
      el.style.setProperty('--mt-color',groupOf(t.group).color);el.innerHTML='<i>'+t.glyph()+'</i><span>'+esc(row.label||t.name)+'</span>';
      el.onclick=()=>{if(context().menuShown)return;open();edit(row.tile);};el.oncontextmenu=e=>e.preventDefault();
      nodes.push({tile:row.tile,el});layer.append(el);
    }
    if(renderer.instance)project(renderer.instance);
  }
  function positionPanel(){
    if(panel.hidden)return;
    const r=tool.closest('.map-tools').getBoundingClientRect();
    const below=Math.max(0,innerHeight-r.bottom),above=Math.max(0,r.top);
    // Sit immediately above the map toolbar; on very short screens use the taller side.
    const useBelow=above<235&&below>above;
    const width=Math.min(296,innerWidth-16);panel.style.width=width+'px';
    panel.style.left=Math.max(8,Math.min(innerWidth-width-8,r.left))+'px';
    panel.style.setProperty('--mt-height',Math.max(130,(useBelow?below:above)-16)+'px');
    panel.style.bottom=useBelow?'auto':(innerHeight-r.top+6)+'px';panel.style.top=useBelow?(r.bottom+6)+'px':'auto';
  }
  function open(){
    sync();if(!scope||context().menuShown)return false;
    if(state==='closed'){cancelOrder();state='list';notice='';tool.setAttribute('aria-expanded','true');panel.hidden=false;layer.classList.add('mt-open');}
    draw();return true;
  }
  function edit(tileId){
    const tile=currentGame()?.map.tiles[tileId];if(!known(tile)){notice='请先探索这块土地。';draw();return;}
    const row=book.pins.find(p=>p.tile===tileId);
    if(!row&&book.pins.length>=MAX_TACKS){notice='这本手册已满，请先移除一个地图钉。';draw();return;}
    draft=row?{...row}:{tile:tileId,type:'plan:city',label:''};state='edit';notice='';draw();panel.querySelector('[data-mt-label]')?.focus({preventScroll:true});
  }
  function pick(e){
    if(state==='closed')return false;
    const tile=renderer.pick(e.clientX,e.clientY);if(state!=='edit'&&tile)edit(tile.id);return true;
  }
  function listHTML(){
    const pins=knownPins(),rows=groups.map(g=>{
      const group=pins.filter(p=>cat.get(p.type).group===g.id);
      return !group.length?'':'<section class="mt-section"><h4>'+g.name+' <small>'+group.length+'</small></h4>'+group.map(row=>{
        const t=cat.get(row.type),tile=currentGame().map.tiles[row.tile];
        return '<button class="mt-entry" type="button" data-mt-entry="'+row.tile+'">'+badge(t)+'<span><strong>'+esc(row.label||t.name)+'</strong><small>'+esc(t.name)+' · '+tile.col+', '+tile.row+'</small></span>'+svg(shapes.quill)+'</button>';
      }).join('')+'</section>';
    }).join('');
    return '<div class="mt-body">'+(rows||'<p class="mt-empty">在地图上点一格，记下你的第一项计划。</p>')+'</div><button class="mt-primary" type="button" data-mt-act="add">'+svg(shapes.plus)+'添加地图钉</button>';
  }
  function editorHTML(){
    const t=cat.get(draft.type),tile=currentGame().map.tiles[draft.tile],existing=book.pins.some(p=>p.tile===draft.tile);
    return '<div class="mt-edit-body"><div class="mt-target">'+badge(t)+'<span><strong>'+esc(t.name)+'</strong><small>地块 '+tile.col+'，'+tile.row+'</small></span></div>'+
      '<label class="mt-field"><span>种类</span><select data-mt-group>'+groups.map(g=>'<option value="'+g.id+'" '+(t.group===g.id?'selected':'')+'>'+g.name+'</option>').join('')+'</select></label>'+
      '<label class="mt-field"><span>图标</span><select data-mt-type>'+byGroup.get(t.group).map(i=>'<option value="'+i.id+'" '+(i.id===t.id?'selected':'')+'>'+esc(i.name)+'</option>').join('')+'</select></label>'+
      '<label class="mt-field mt-note"><span>备注 <small>可选</small></span><input data-mt-label maxlength="'+MAX_LABEL+'" placeholder="例如：解锁后在此开采" value="'+esc(draft.label)+'"></label></div>'+
      '<div class="mt-actions">'+(existing?control('delete','remove','删除地图钉'):'')+'<button type="button" data-mt-act="back">取消</button><button class="mt-primary" type="button" data-mt-act="save">保存地图钉</button></div>';
  }
  function draw(){
    if(state==='closed')return;
    canvas.classList.toggle('mt-placing',state!=='edit');
    const msg=notice||(err?'浏览器存储不可用，本次修改可能仅在当前页面保留。':'');
    panel.innerHTML='<header><i class="mt-logo">'+svg(shapes.pin)+'</i><div><small>FIELD NOTES</small><h3>地图钉</h3></div><div class="mt-controls">'+control('visible',book.shown?'eye':'off',book.shown?'隐藏所有地图钉':'显示所有地图钉')+control('close','close','关闭地图钉')+'</div></header>'+
      '<div class="mt-sub">'+(state==='edit'?'编辑标记':state==='place'?'点击已探索的地块 · 右键或 Esc 取消':'地图规划 · 仅自己可见')+'</div>'+
      (msg?'<div class="mt-notice" role="status">'+esc(msg)+'</div>':'')+
      (state==='edit'?editorHTML():state==='place'?'<p class="mt-empty">选择一个地块，再选图标和备注。</p><button type="button" data-mt-act="back">返回手册</button>':listHTML());positionPanel();
  }
  function act(action){
    if(action==='close'){close(true);return;}
    if(action==='visible'){book.shown=!book.shown;persist();rebuild();draw();return;}
    if(action==='add'){state='place';draft=null;notice='';draw();return;}
    if(action==='back'){state='list';draft=null;notice='';draw();return;}
    if(action==='save'&&draft&&known(currentGame()?.map.tiles[draft.tile])){
      const row={...draft,label:cleanLabel(draft.label)},i=book.pins.findIndex(p=>p.tile===row.tile);
      if(i>=0)book.pins[i]=row;else if(book.pins.length<MAX_TACKS)book.pins.push(row);
      else return;
      book.shown=true;persist();rebuild();state='list';draft=null;notice='';draw();return;
    }
    if(action==='delete'&&draft){book.pins=book.pins.filter(p=>p.tile!==draft.tile);persist();rebuild();state='list';draft=null;notice='';draw();}
  }
  panel.addEventListener('input',e=>{if(e.target.matches('[data-mt-label]')&&draft)draft.label=e.target.value;});
  panel.addEventListener('change',e=>{
    if(!draft)return;
    if(e.target.matches('[data-mt-group]')){draft.type=byGroup.get(e.target.value)[0].id;draw();panel.querySelector('[data-mt-type]').focus();}
    else if(e.target.matches('[data-mt-type]')&&cat.has(e.target.value)){draft.type=e.target.value;draw();panel.querySelector('[data-mt-type]').focus();}
  });
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-mt-act'))act(b.dataset.mtAct);
    else if(b.hasAttribute('data-mt-entry')){const id=Number(b.dataset.mtEntry);renderer.focus(id);edit(id);}
  });
  tool.onclick=()=>state==='closed'?open():close(true);
  canvas.addEventListener('contextmenu',e=>{if(state!=='closed'){e.preventDefault();e.stopImmediatePropagation();if(state==='list')close(true);else act('back');}},true);
  document.addEventListener('pointerdown',e=>{if(state!=='closed'&&!panel.contains(e.target)&&!layer.contains(e.target)&&e.target!==canvas&&!tool.contains(e.target)&&!e.target.closest('.minimap-wrap'))close();},true);
  document.addEventListener('keydown',e=>{
    if(state==='closed')return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(state==='list')close(true);else act('back');}
    else if(panel.contains(e.target)){
      if(e.key==='Enter'&&e.target.matches('[data-mt-label]')&&!e.isComposing){e.preventDefault();act('save');}
      e.stopPropagation(); // Typing labels/using form controls must never pan the map or advance a turn.
    }
  },true);
  addEventListener('resize',positionPanel,{passive:true});
  return {sync,suspend,close,pick};
}
