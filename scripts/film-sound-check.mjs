// Measure the actual compressed game assets, then play them in an isolated page.
import {spawnSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {listen} from '../src/environment/http.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {timelineFor} from '../web/victory-chronicle.js';
import runtime from './browser-runtime.cjs';

const dir=new URL('../output/playwright/anthem/',import.meta.url);
await mkdir(dir,{recursive:true});
const cues=['satellite',...['science','culture','domination','score','diplomacy','religion'].map(type=>'victory-'+type)];
const plan=cue=>cue==='satellite'?{duration:11.6,shots:[2.74,4.1]}:timelineFor(cue.split('-')[1]);
const fileOf=cue=>fileURLToPath(new URL('../web/assets/film-score/'+cue+'.ogg',import.meta.url));
const wavOf=cue=>fileURLToPath(new URL(cue+'.wav',dir));
const data=[];
for(const cue of cues.slice(1)){
  const mix=spawnSync('ffmpeg',['-v','error','-y','-i',fileOf(cue),'-i',fileOf(cue+'-fx'),
    '-filter_complex',"[0:a][1:a]amix=inputs=2:weights='0.55 1':normalize=0[m]",'-map','[m]','-c:a','pcm_s16le',wavOf(cue+'-mix')],{encoding:'utf8'});
  assert.equal(mix.status,0,mix.stderr);
}
for(const cue of [...cues,...cues.slice(1).flatMap(c=>[c+'-fx',c+'-mix'])]){
  const mix=cue.endsWith('-mix');
  const file=mix?wavOf(cue):fileOf(cue);
  const probe=spawnSync('ffmpeg',['-hide_banner','-y','-i',file,...(mix?[]:['-c:a','pcm_s16le',wavOf(cue)]),
    '-af','loudnorm=print_format=json','-f','null','-'],{encoding:'utf8'});
  assert.equal(probe.status,0,probe.stderr);
  const raw=probe.stderr;
  const info=JSON.parse(raw.slice(raw.lastIndexOf('{'),raw.lastIndexOf('}')+1));
  const pcm=spawnSync('ffmpeg',['-v','error','-i',file,'-f','f32le','-'],{maxBuffer:8*1024*1024}).stdout;
  const frames=pcm.length/8;
  const energy=new Float64Array(frames+1);
  let l=0,r=0,lr=0;
  for(let i=0;i<frames;i++){
    const a=pcm.readFloatLE(i*8),b=pcm.readFloatLE(i*8+4);
    l+=a*a;r+=b*b;lr+=a*b;
    energy[i+1]=energy[i]+(a*a+b*b)*.5;
  }
  const db=(from,to)=>{
    const i=Math.max(0,Math.round(from*48000)),j=Math.min(frames,Math.round(to*48000));
    return +(10*Math.log10(Math.max(1e-12,(energy[j]-energy[i])/(j-i)))).toFixed(1);
  };
  const cuts=[...plan(cue).shots];
  if(cue.startsWith('victory-religion'))cuts.push(11.1,12.45,13.6);
  data.push({cue,duration:frames/48000,lufs:+info.input_i,dbtp:+info.input_tp,lra:+info.input_lra,
    stereoCorrelation:+(lr/Math.sqrt(l*r)).toFixed(3),
    cuts:cuts.map(time=>({time,before:time?db(time-.16,time-.04):null,after:db(time,time+.16)})),
    halfSecondDb:Array.from({length:Math.ceil(frames/24000)},(_,i)=>db(i/2,(i+1)/2))});
}
console.table(data.map(({halfSecondDb,cuts,...metrics})=>metrics));
await writeFile(new URL('loudness.json',dir),JSON.stringify(data,null,2));
for(const row of data){
  assert(Math.abs(row.duration-plan(row.cue).duration)<.02,row.cue+' length');
  assert(row.lufs>(row.cue.endsWith('-fx')?-35:-23)&&row.lufs<-12&&row.dbtp<-.8,row.cue+' loudness');
  assert(row.stereoCorrelation>-.1&&row.stereoCorrelation<1,row.cue+' stereo');
}
const bins=data[0].halfSecondDb;
assert(bins[8]>bins[3]+9&&bins[8]>bins[20]+6);
const impact=data.find(row=>row.cue==='victory-domination-fx').cuts.find(cut=>cut.time===8.64);
assert(impact.after-impact.before>25,'Pre-impact silence');
for(const cue of cues.slice(1)){
  const music=data.find(row=>row.cue===cue),fx=data.find(row=>row.cue===cue+'-fx');
  assert(10**(music.dbtp/20)+10**(fx.dbtp/20)<.9,'Full-volume peak headroom '+cue);
}
for(const chime of data.find(row=>row.cue==='victory-religion-fx').cuts.slice(-3)){
  assert(chime.after-chime.before>4,'Star connection at '+chime.time);
}
const match=await MatchRuntime.create({players:2,size:'small',autosaveEnabled:false});
const server=await listen(match,{port:0});
let browser;
try{
  browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
    args:['--autoplay-policy=no-user-gesture-required']});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/sound-test.html',route=>route.fulfill({contentType:'text/html',body:'<!DOCTYPE html><title>Film sound test</title>'}));
  await page.goto(server.url+'/sound-test.html');
  const result=await page.evaluate(async cues=>{
    const {GameAudio}=await import('/audio.js');
    const audio=new GameAudio(),sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const check=(ok,label)=>{if(!ok)throw Error(label);};
    const wait=async pred=>{for(let i=0;i<100;i++){if(pred())return;await sleep(25);}throw Error('Audio callback timeout');};
    await audio.unlock();
    const starts=[];
    const cancel=audio.startFilm('satellite',11.6);
    cancel();cancel();await sleep(80);
    check(!audio.film,'Skip while decoding');
    for(const [cue,duration] of cues){
      const stop=audio.startFilm(cue,duration);
      check(audio.startFilm(cue,duration)===stop,'Duplicate film');
      await wait(()=>audio.film?.source);
      const film=audio.film;
      const layers=[...film.layers].map(([name,{source}])=>({
        name,channels:source.buffer.numberOfChannels,duration:source.buffer.duration,rate:source.playbackRate.value
      }));
      check(layers.length===(film.music?2:1),'All layers decoded '+cue);
      check(layers.every(l=>l.channels===2&&Math.abs(l.duration-duration)<.02&&Math.abs(l.rate-1)<.002),'Stereo timing '+cue);
      starts.push({cue,duration,layers});
      // A cold output device can report "running" before its first audio block.
      // Measure the gain ramp in audio time, with the same bounded wait as decode.
      const rampStart=audio.context.currentTime;
      audio.setPreferences(film.music?{music:.46}:{effects:.46});
      await wait(()=>audio.context.currentTime>=rampStart+.16);
      const level=(film.music?film.gain:audio.effectsBus).gain.value;
      check(Math.abs(level-.46)<.015,'Live level '+cue+' '+level+' '+audio.context.state);
      stop();stop();
      check(!audio.film,'Release after skip');
      await wait(()=>!film.layers.size);
    }
    audio.setPreferences({muted:true});
    audio.startFilm('satellite',11.6)();check(!audio.film,'Muted');
    audio.setPreferences({muted:false,effects:0,music:.33});
    await audio.unlock();
    // Probe both sides of the effects slider during the actual nuclear cut.
    const meters=[];
    const meter=node=>{
      const analyser=audio.context.createAnalyser(),samples=new Float32Array(analyser.fftSize);
      node.connect(analyser);meters.push([node,analyser]);
      return ()=>{
        analyser.getFloatTimeDomainData(samples);
        return samples.reduce((acc,x)=>Math.max(acc,Math.abs(x)),0);
      };
    };
    const started=performance.now();
    audio.startFilm('victory-domination',18);
    await wait(()=>audio.film?.source);
    const film=audio.film,pre=meter(film.layers.get('effects').output),post=meter(audio.effectsBus),score=meter(film.gain);
    await sleep(350);
    check(score()>0&&post()===0,'Music only');
    audio.setPreferences({effects:.55,music:0});await sleep(300);
    check(score()===0&&post()>0&&audio.film===film,'Effects only');
    audio.setPreferences({effects:0,music:.33});
    await sleep(Math.max(0,8820-(performance.now()-started)));
    const impact={time:(performance.now()-started)/1000,raw:pre(),effects:post(),music:score()};
    check(impact.raw>.025&&impact.effects===0&&impact.music>0,'Impact muted independently '+JSON.stringify(impact));
    for(const [node,analyser] of meters)node.disconnect(analyser);
    audio.setPreferences({music:0});check(!audio.film,'Both sliders disabled');
    audio.setPreferences({effects:.5});await audio.unlock();
    check(await audio.play('launch'),'Non-film launch');
    const stop=audio.startFilm('satellite',11.6);
    await wait(()=>audio.film?.source&&!audio.eventLaunch);
    audio.setPreferences({muted:true});check(!audio.film,'Mute during launch');stop();
    audio.setPreferences({muted:false,effects:.55,music:.25});await audio.unlock();
    const fullStart=performance.now();
    audio.startFilm('victory-culture',10);
    await wait(()=>audio.film?.layers.size===2);
    const complete=audio.film;
    await sleep(9500);
    check(audio.film===complete,'Early stop');
    await wait(()=>!audio.film&&!complete.layers.size);
    const ended=(performance.now()-fullStart)/1000;
    check(Math.abs(ended-10)<.35,'Natural end timing '+ended);
    await audio.context.close();
    return {starts,impact,ended};
  },cues.map(cue=>[cue,plan(cue).duration]));
  assert.deepEqual(errors,[]);
  await writeFile(new URL('browser.json',dir),JSON.stringify(result,null,2));
  console.log('PASS stereo, volume routing, skip, duplicate prevention, normal launch, mute and cleanup');
}finally{await browser?.close();server.server.closeAllConnections();await new Promise(done=>server.server.close(done));match.simulation.dispose();}
