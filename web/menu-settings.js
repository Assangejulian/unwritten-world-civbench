// The title screen must not import either map engine to edit preferences.
import {resolutions,resolution,setResolution} from './display-settings.js';
import {language,setLanguage} from './i18n.js';
import {MAP_FX_DEFAULTS} from './map-effects.js';

const illustrations={
  '3d':`<path d="m2 28 19-8 19 7 18-6 16 8-34 14Zm0 0v6l38 15 34-14v-6M40 43v6"/>
    <path fill="var(--paper)" d="m8 26 12-16 6 6 9-13 11 15 8-9 15 18-28 11Z"/>
    <path d="m20 10 4 11 11-18 5 15 5 2 9-11 4 12m-30-8 5 1 3-4 5 5 4 1M18 30l9-13 13 16 5-11 11 10M35 3l-2 11"/> `,
  '2d':`<path d="m4 11 21-7 25 7 22-7v36l-22 7-25-7-21 7Zm21-7v36m25-29v36"/>
    <path d="M8 21q9-9 16-5t16 2q6-1 6 3t-6 5q-7 0-7 6t14 6M56 38q-2-8 4-10l9-4M11 31l5-8 5 8Zm44-11 5-8 6 8Z"/>
    <path stroke-dasharray="2 4" d="M12 38q8-7 18-12t11 5 18-8"/> `
};

const moods=[['auto','自动'],['soft','柔和'],['majestic','壮阔'],['heroic','激昂']];
const volumes=[['music','音乐音量'],['effects','音效音量']];
const toggle=(id,label,on)=>`<label class="pref-row">${label}<input type="checkbox" id="settings-${id}" ${on?'checked':''}></label>`;
const heading=(icon,title)=>`<h3><svg aria-hidden="true"><use href="#i-${icon}"/></svg>${title}</h3>`;

export function mountMenuSettings(host,{audio,renderer,mapOptions,setMapOption,setBorders,setRendererMode,fxRows,fxLevels,fx,setMapFx,openLibrary}){
  const prefs=audio.preferences;
  host.innerHTML=`<div id="menu-preferences">
    <div class="pref-columns pref-display">
      <label class="pref-row">渲染分辨率<select id="settings-resolution">
        ${resolutions.map(r=>`<option value="${r}" ${resolution()===r?'selected':''}>${r==='auto'?'自动（原生）':r.replace('x',' × ')}</option>`).join('')}
      </select></label>
      <label class="pref-row">语言<select id="settings-language" translate="no">
        <option value="zh-CN">简体中文</option><option value="en">English</option>
      </select></label>
      <small id="settings-language-error" role="alert" hidden></small>
    </div>
    <fieldset class="pref-modes">
      <legend>地图模式</legend>
      ${[['3d','3D','建筑与单位模型'],['2d','2D','建筑与单位贴图']].map(([key,mode,label])=>`
        <label>
          <input id="settings-${key}-mode" type="radio" name="renderer" value="${key}">
          <svg aria-hidden="true" viewBox="0 0 78 52">${illustrations[key]}</svg>
          <span><strong>${mode}</strong>${label}</span>
        </label>`).join('')}
    </fieldset>
    <div class="pref-columns">
      <section>
        ${heading('world','地图显示')}
        ${mapOptions.map(([id,flag,label])=>toggle(id.slice(7),label,renderer[flag])).join('')}
        ${toggle('borders','国家边界',renderer.showBorders)}
      </section>
      <section>
        ${heading('m-lyre','音乐与声音')}
        ${volumes.map(([key,label])=>`<label class="pref-row pref-volume">${label}
          <input id="settings-${key}" type="range" min="0" max="100" value="${Math.round(prefs[key]*100)}">
          <output for="settings-${key}">${Math.round(prefs[key]*100)}%</output>
        </label>`).join('')}
        <label class="pref-row">乐曲气韵<select id="settings-mood">${moods.map(([key,label])=>
          `<option value="${key}" ${prefs.mood===key?'selected':''}>${label}</option>`).join('')}</select></label>
        ${toggle('muted','全部静音',prefs.muted)}
        <div class="pref-sound-actions">
          <button type="button" class="button-secondary" id="settings-preview">试听音效</button>
          <button type="button" class="button-secondary" id="settings-library">打开曲库</button>
        </div>
      </section>
    </div>
    <section id="settings-3d">
      ${heading('m-settings','地图画质')}
      <div class="pref-effects">${fxRows.map(([key,label,levels=fxLevels])=>`
        <label>${label}<select id="settings-fx-${key}">
          ${levels.map((choice,index)=>`<option value="${index}" ${fx[key]===index?'selected':''}>${choice}</option>`).join('')}
        </select></label>`).join('')}
        <button id="settings-fx-reset" type="button">恢复默认画质</button>
      </div>
    </section>
  </div>`;

  const find=id=>host.querySelector('#settings-'+id);
  find('resolution').onchange=e=>{
    setResolution(e.target.value);
    renderer.resize?.();
  };
  const locale=find('language'),error=find('language-error');
  locale.value=language();
  locale.onchange=async()=>{
    locale.disabled=true;
    error.hidden=true;
    try{
      await setLanguage(locale.value);
      renderer.dirty=true;
    }catch{
      error.textContent='英文资源加载失败，请重试。 / English unavailable. Please retry.';
      error.hidden=false;
    }finally{ locale.value=language();locale.disabled=false; }
  };
  const modes=host.querySelector('.pref-modes');
  function syncMode(){
    const mode=renderer.mode==='2d'?'2d':'3d';
    find(mode+'-mode').checked=true;
    find('fx-detail').closest('label').hidden=mode==='2d';
  }
  syncMode();
  modes.onchange=async event=>{
    const input=event.target;
    if(input.value===renderer.mode)return;
    await setRendererMode(input.value);
    if(modes.isConnected)syncMode();
  };
  for(const [id,flag] of mapOptions)find(id.slice(7)).onchange=e=>setMapOption(id,flag,e.target.checked);
  find('borders').onchange=e=>setBorders(e.target.checked);
  for(const [key] of fxRows)find('fx-'+key).onchange=e=>setMapFx(key,Number(e.target.value));
  find('fx-reset').onclick=()=>{
    for(const [key] of fxRows){
      const input=find('fx-'+key);
      if(Number(input.value)===MAP_FX_DEFAULTS[key])continue;
      input.value=String(MAP_FX_DEFAULTS[key]);
      setMapFx(key,MAP_FX_DEFAULTS[key]);
    }
  };
  for(const [key] of volumes)find(key).oninput=e=>{
    audio.setPreferences({[key]:Number(e.target.value)/100});
    e.target.nextElementSibling.value=e.target.value+'%';
  };
  find('mood').onchange=e=>audio.setPreferences({mood:e.target.value});
  find('muted').onchange=e=>audio.setPreferences({muted:e.target.checked});
  find('preview').onclick=()=>audio.feedback('confirm');
  find('library').onclick=openLibrary;
}
