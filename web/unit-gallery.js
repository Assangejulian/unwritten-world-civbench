import * as T from './vendor/three/three.module.js';
import {GREAT_PERSON_MODELS} from './great-person-art.js';
import {companyView} from './company-views.js';
import {radiance} from './company-radiance.js';
import {figureGround} from './figure-ground.js';
import {UNITS} from '/rules.mjs';
import {hasCompany,loadCompany,castCompany,poseCompany,proceduralBackup} from './company-models.js';
import {civilianFigure,animateCivilian,releaseCivilian,preparePortrait} from './civilian-motion.js';

function makeStage(scene){
  const base=new T.Group();
  scene.add(base,new T.HemisphereLight(0xe7edf4,0xe9bc92,1.39));
  const key=new T.DirectionalLight(0xffe1b5,2.52),rim=new T.DirectionalLight(0xb7d8ff,2.65);
  key.position.set(-11,14,12);rim.position.set(8,10,-9);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-15,right:15,bottom:-15,top:15,near:.1,far:60});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1536,1536);key.shadow.normalBias=.022;key.shadow.bias=-.00013;
  scene.add(key,rim);
  base.add(figureGround());
  return {base,dispose(){
    for(const child of base.children){child.geometry.dispose();child.material.dispose();}
    key.shadow.dispose();
  }};
}

export function inspectUnit(type){
  if(document.getElementById('unit-gallery')||(!Object.hasOwn(UNITS,type)&&!hasCompany(type)))return;
  const panel=document.createElement('dialog');
  panel.id='unit-gallery';panel.setAttribute('aria-label','单位模型');
  panel.innerHTML=`<canvas tabindex="0" aria-label="拖动旋转，滚轮缩放，双击特写，也可以使用方向键和加减键"></canvas>
    <div class="ug-top"><select aria-label="单位"></select><button type="button" data-close aria-label="关闭">×</button></div>
    <output role="status">载入中…</output>
    <div class="ug-track">
      <button data-clip="idle" aria-pressed="true">待机</button>
      <button data-clip="move" aria-pressed="false">行进</button>
      <button data-clip="turn" data-authored hidden>转身</button>
      <button data-clip="strike" aria-pressed="false" hidden>重拳</button>
      <button data-clip="work" aria-pressed="false">行动</button>
      <button data-clip="work_pick" data-authored hidden>挥镐</button>
      <button data-clip="attack" data-authored hidden>攻击</button>
      <button data-clip="hurt" data-authored hidden>受击</button>
      <button data-clip="death" data-authored hidden>倒下</button>
      <button data-play></button>
    </div>`;
  const canvas=panel.querySelector('canvas'),picker=panel.querySelector('select');
  const output=panel.querySelector('output'),play=panel.querySelector('[data-play]');
  for(const [key,spec] of Object.entries(UNITS))picker.add(new Option(spec.name,key));
  if(hasCompany('journalist_operator'))picker.add(new Option('新闻摄影师','journalist_operator'));
  const people=document.createElement('optgroup');people.label='伟人';
  for(const [key,name] of Object.entries(GREAT_PERSON_MODELS))if(hasCompany(key))people.append(new Option(name,key));
  if(people.children.length)picker.append(people);
  picker.value=type;
  document.body.append(panel);panel.showModal();
  panel.querySelector('[data-close]').onclick=()=>panel.close();
  panel.addEventListener('click',e=>{if(e.target===panel)panel.close();e.stopPropagation();});
  panel.addEventListener('keydown',e=>e.stopPropagation());
  panel.addEventListener('close',()=>panel.remove(),{once:true});
  let renderer;
  try{
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  }catch{
    output.textContent='此设备暂时无法显示三维模型';return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,200);
  const stage=makeStage(scene),turntable=new T.Group();
  scene.add(turntable);
  let mesh=null,ticket=0,yaw,pitch,zoom,radius=5,height=10,aspect=1;
  const portrait=new T.Vector3(),cameraFace=new T.Vector3(),focus=new T.Vector3();
  let focusOperator=false;
  let action='idle',phase=0,request=0,last=0,drag=null,dirty=true;
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function playback(){
    play.textContent=playing?'Ⅱ':'▶';
    play.setAttribute('aria-label',playing?'暂停':'播放');
  }
  playback();
  play.onclick=()=>{playing=!playing;playback();};
  function choose(clip){
    const still={turn:.5,attack:mesh?.swing ? .5 : .32,hurt:.35,death:.83,work:mesh?.joints.radiance ? .594 : .5};
    const event=mesh?.events?.[clip];
    action=clip;phase=playing?0:(event?.releasePhase??event?.impactPhase??still[clip]??.36);dirty=true;
    for(const button of panel.querySelectorAll('[data-clip]'))
      button.setAttribute('aria-pressed',String(button.dataset.clip===clip));
  }
  for(const button of panel.querySelectorAll('[data-clip]'))button.onclick=()=>choose(button.dataset.clip);
  function frame(){
    // Leave room along the beam in portrait windows. Fade the adjustment
    // out when inspecting details, and keep the camera fixed while it fires.
    const firing=action==='work'&&mesh.joints.radiance;
    const room=firing?(1-T.MathUtils.smoothstep(aspect,.64,1.23))*(1-T.MathUtils.smoothstep(zoom,1,1.65)):0;
    let size=Math.max(height*.637+radius*.118,radius*1.19/aspect);
    let middle=height*.47,offset=0;
    const sweep=mesh.swing?.bounds[action];
    if(sweep){
      // Frame the swept volume once per viewing angle. Sampling the
      // current blade tip would move the camera with every cut.
      const {x,y,z}=mesh.position,c=Math.cos(yaw),s=Math.sin(yaw);
      const left=c*(x+sweep[c<0?3:0])+s*(z+sweep[s<0?5:2]);
      const right=c*(x+sweep[c<0?0:3])+s*(z+sweep[s<0?2:5]);
      const min=Math.min(-radius,left),max=Math.max(radius,right);
      const lift=Math.max(0,sweep[4]+y-height);
      const fit=1-T.MathUtils.smoothstep(zoom,1,1.84);
      middle+=lift*.51*fit;
      offset=(min+max)*.5*(1-T.MathUtils.smoothstep(aspect,.72,1.54))*fit;
      const width=Math.max(max-offset,offset-min)*1.06/aspect;
      size=T.MathUtils.lerp(size,Math.max(size,(height+lift)*.646,width),fit);
    }
    const interview=mesh.operator?.rigSource;
    const both=interview&&aspect>=1.1;
    if(both)size=Math.max(size,radius*Math.min(zoom,2.41)/aspect);
    const span=size*(1+.114*room)/zoom;
    const edge=span*aspect;
    const shift=edge*.207*room*Math.sin(yaw+.77)+offset;
    Object.assign(camera,{left:shift-edge,right:shift+edge,top:span,bottom:-span});
    camera.updateProjectionMatrix();
    // Use a reference position, so walking and gesturing never shake the
    // lens. Rotate it with the turntable to keep off-centre riders in view.
    turntable.rotation.y=yaw;
    focus.copy(portrait);
    if(interview)focus.lerp(cameraFace,both?.5:focusOperator?1:0);
    focus.applyQuaternion(turntable.quaternion);
    focus.lerp(new T.Vector3(0,middle,0),1-T.MathUtils.smoothstep(zoom,1,2.739));
    camera.position.set(0,Math.sin(pitch)*72,Math.cos(pitch)*72).add(focus);
    camera.lookAt(focus);
  }
  const observer=new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(w&&h){aspect=w/h;renderer.setSize(w,h,false);dirty=true;}
  });
  observer.observe(canvas);
  async function select(){
    const key=picker.value,own=++ticket;
    output.textContent='载入中…';output.hidden=false;
    if(mesh){releaseCivilian(mesh);mesh=null;}
    dirty=true;stage.base.visible=false;
    try{
      let source=null;
      if(key==='trader'||key==='galley')await preparePortrait(key);
      if(hasCompany(key)){
        try{source=await loadCompany(key,false,{inspection:true});}
        catch(error){
          if(key!=='horseman'&&!proceduralBackup(key))throw error;
          console.warn('[unit-gallery fallback]',error);
        }
      }
      if(own!==ticket||!panel.open)return;
      mesh=source?castCompany(key,source):civilianFigure(key);
      if(mesh.operator?.parts)for(const part of mesh.operator.parts)part.castShadow=true;
      else if(mesh.operator)mesh.operator.castShadow=true;
      if(mesh.parts)for(const part of mesh.parts)part.castShadow=true;
      if(!source&&companyView(key)?.[2]===-1)mesh.scale.x=-1;
      mesh.castShadow=true;mesh.updateMatrixWorld(true);
      const box=new T.Box3().setFromObject(mesh,true),size=box.getSize(new T.Vector3());
      const center=box.getCenter(new T.Vector3());
      height=size.y;radius=Math.max(size.x*.55,size.z*.56,height*.41);
      const flying=mesh.company?.family==='air'&&!mesh.joints.station0;
      const lift=flying?radius*.33:.01;
      mesh.position.set(-center.x,lift-box.min.y,-center.z);height+=lift;
      stage.base.scale.setScalar(radius*1.074);stage.base.visible=true;
      turntable.rotation.y=0;turntable.add(mesh);
      const head=mesh.joints.head;
      focusOperator=false;
      portrait.set(0,height*.47,0);
      if(head){
        head.getWorldPosition(portrait);
        portrait.y=Math.max(height*.47,portrait.y-.266);
        if(mesh.operator?.rigSource){
          mesh.operator.joints.head.getWorldPosition(cameraFace);
          cameraFace.y-=.266;
        }
      }
      yaw=size.z>size.y?.966:mesh.joints.mount?.891:mesh.company?.family==='foot'?.589:-.617;pitch=flying?.39:.137;zoom=1;
      if(companyView(key))[yaw,pitch]=companyView(key);
      // Keep the right-shoulder lens outside the operator's face, including
      // the first view of the two-person interview party.
      if(mesh.rigSource&&(mesh.operator||key==='journalist_operator')){yaw=.30;pitch=.047;}
      const strip=panel.querySelector('.ug-track');
      const formation=!!(mesh.joints.battery||mesh.joints.foreLHoof);
      strip.classList.toggle('ug-authored',!!mesh.clips||formation);
      const actions=Object.keys(mesh.clips??{});
      strip.hidden=!!mesh.rigSource&&!actions.length;
      for(const button of panel.querySelectorAll('[data-clip]')){
        const key=button.dataset.clip;
        button.hidden=key==='strike'?!mesh.joints.radiance:
          formation?!['idle','move','work','attack','hurt','death'].includes(key):
          mesh.rigSource||button.hasAttribute('data-authored')?!mesh.clips?.[key]:false;
      }
      panel.querySelector('[data-clip="work"]').textContent=mesh.clips?.work_pick?'敲锤':mesh.joints.radiance?'光束':'行动';
      choose(mesh.rigSource&&!mesh.clips.idle&&actions.length?actions[0]:'idle');output.hidden=true;
    }catch(err){
      if(own===ticket){output.textContent='载入失败，请重新选择单位';console.warn('[unit-gallery]',err);}
    }
  }
  picker.onchange=select;
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    yaw+=(e.clientX-drag.x)*.012;pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.y)*.007,.015,1.27);
    drag.x=e.clientX;drag.y=e.clientY;dirty=true;
  };
  function scale(d){zoom=T.MathUtils.clamp(zoom*Math.exp(d),.68,3);dirty=true;}
  function targetFace(e){
    // A narrow portrait view has room for one face. Pick the nearer
    // subject on the rotated stage, even after a half turn.
    if(!mesh?.operator?.rigSource||zoom>1.6)return;
    const separation=(cameraFace.x-portrait.x)*Math.cos(yaw)+(cameraFace.z-portrait.z)*Math.sin(yaw);
    focusOperator=(e.offsetX-canvas.clientWidth*.5)*separation>0;
  }
  canvas.ondblclick=e=>{targetFace(e);zoom=zoom>1.6?1:2.41;pitch=.093;dirty=true;};
  canvas.onwheel=e=>{e.preventDefault();targetFace(e);scale(T.MathUtils.clamp(-e.deltaY*.0012,-.24,.24));};
  canvas.onkeydown=e=>{
    if(['+','=','-'].includes(e.key))scale(e.key==='-'?-.12:.12);
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')yaw+=e.key==='ArrowLeft'?-.21:.21;
    else if(e.key==='ArrowUp'||e.key==='ArrowDown')pitch=T.MathUtils.clamp(pitch+(e.key==='ArrowUp'?.1:-.1),.015,1.27);
    else return;
    e.preventDefault();dirty=true;
  };
  function draw(now){
    const delta=Math.min(64,now-last);last=now;
    if(mesh&&playing&&(!mesh.rigSource||mesh.clips[action])){
      const duration=mesh.clips?.[action]?.duration*1000||(action==='move'?1092:action==='idle'?3450:2150);
      phase=(phase+delta/duration)%1;dirty=true;
    }
    if(dirty){
      if(mesh){
        if(mesh.company)poseCompany(mesh,action,phase,1,false,null,0,playing?now/1000:undefined);
        else animateCivilian(mesh,action,phase);
        frame();
        if(mesh.joints.radiance)radiance(mesh,action==='work'?phase:0);
      }
      renderer.render(scene,camera);dirty=false;
    }
    request=requestAnimationFrame(draw);
  }
  panel.addEventListener('close',()=>{
    ticket++;cancelAnimationFrame(request);observer.disconnect();
    if(mesh)releaseCivilian(mesh);
    stage.dispose();renderer.dispose();renderer.forceContextLoss();
  },{once:true});
  select();request=requestAnimationFrame(draw);
}
