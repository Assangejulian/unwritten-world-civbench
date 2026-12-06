// Builds the title-reel transition cues (one per photographic/painterly medium) from CC0 Freesound previews in src/.
// Each cue: trim -> filter -> peak-normalise -> Ogg Vorbis 44.1 kHz mono into web/assets/audio/sfx/menu-*.ogg.
// Writes manifest.json with source page, licence, trim, filters and sha256 of source and runtime files.
const {execFileSync}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../../..'),out=path.join(root,'web/assets/audio/sfx'),tmp=path.join(require('node:os').tmpdir(),'hex-menu-cues');fs.mkdirSync(tmp,{recursive:true});
const ff=(args)=>execFileSync('ffmpeg',['-v','error','-y',...args],{windowsHide:true,stdio:['ignore','pipe','pipe']});
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const SRC={
 'stone-mallet':{id:675978,title:'S10-03 Chiseling; Striking chisel with wooden hammer.wav',author:'craigsmith'},
 'brush-bendrain1':{id:487810,title:'Paint Brush 1',author:'BenDrain'},
 'cam-flashpowder':{id:232130,title:'Vintage Camera Flash Powder and Shutter',author:'Werra'},
 'cam-zenit':{id:569223,title:'Old Camera ZENIT.wav',author:'LemenusTheOriginal'},
 'cam-pentax':{id:645335,title:'Pentax MZ-7 Shutter',author:'AudioSea'},
 'cam-nikon':{id:412543,title:'Nikon D750 single shoot.wav',author:'hmilleo'},
 'cam-a55':{id:249750,title:'Camera shutter in Sony A55',author:'matthiastidlund'}
};
// peak: target dBFS. filter: extra ffmpeg audio filters applied after the trim.
const CUES=[
 {file:'menu-stone.ogg',use:'ancient / classical plates',src:'stone-mallet',ss:3.45,t:1.75,filter:'highpass=f=90,afade=t=in:d=0.01,afade=t=out:st=1.3:d=0.45',peak:-3},
 {file:'menu-brush.ogg',use:'medieval / renaissance paintings',src:'brush-bendrain1',ss:0.75,t:1.3,filter:'highpass=f=260,afade=t=in:d=0.06,afade=t=out:st=0.9:d=0.4',peak:-5},
 {file:'menu-flash.ogg',use:'industrial albumen print (flash powder + plate shutter)',src:'cam-flashpowder',ss:0.45,t:2.0,filter:'afade=t=out:st=1.35:d=0.65',peak:-4},
 {file:'menu-heavy.ogg',use:'modern silver print (heavy SLR shutter + film advance)',src:'cam-zenit',ss:11.2,t:1.9,filter:'highpass=f=60,afade=t=in:d=0.01,afade=t=out:st=1.6:d=0.3',peak:-3},
 {file:'menu-slr.ogg',use:'atomic-age slide film (crisp SLR shutter)',src:'cam-pentax',ss:0,t:0.57,filter:'afade=t=out:st=0.45:d=0.12',peak:-3},
 {file:'menu-digicam.ogg',use:'information-age digicam (focus-confirm beeps + compact shutter)',src:'cam-nikon',ss:0.18,t:0.36,mix:'beeps',filter:'afade=t=out:st=0.55:d=0.1',peak:-4},
 {file:'menu-phone.ogg',use:'future (phone shutter: two light clicks, pitched up and thinned)',src:'cam-a55',ss:0,t:0.34,filter:'asetrate=44100*1.22,aresample=44100,highpass=f=1100,treble=g=4:f=6000,afade=t=out:st=0.22:d=0.06',peak:-5}
];
const records=[];
for(const cue of CUES){
 const srcFile=path.join(__dirname,'src',cue.src+'.mp3'),stage=path.join(tmp,cue.file.replace('.ogg','.wav'));
 if(cue.mix==='beeps'){
  // Two 2.9 kHz focus-confirm beeps (55 ms, 40 ms apart), then the shutter 280 ms after the start.
  ff(['-i',srcFile,'-f','lavfi','-i','sine=f=2900:d=0.055:sample_rate=44100','-f','lavfi','-i','sine=f=2900:d=0.055:sample_rate=44100','-filter_complex',`[0:a]atrim=start=${cue.ss}:duration=${cue.t},asetpts=PTS-STARTPTS,aresample=44100,pan=mono|c0=c0,adelay=280[s];[1:a]volume=0.16,afade=t=out:st=0.045:d=0.01[b1];[2:a]volume=0.16,afade=t=out:st=0.045:d=0.01,adelay=95[b2];[b1][b2][s]amix=inputs=3:normalize=0,${cue.filter}[o]`,'-map','[o]','-ac','1','-ar','44100',stage]);
 }else ff(['-ss',String(cue.ss),'-t',String(cue.t),'-i',srcFile,'-af',cue.filter,'-ac','1','-ar','44100',stage]);
 const probe=require('node:child_process').spawnSync('ffmpeg',['-hide_banner','-i',stage,'-af','volumedetect','-f','null','-'],{windowsHide:true,encoding:'utf8'}),max=+(probe.stderr.match(/max_volume: ([-\d.]+)/)?.[1]??0);
 const target=path.join(out,cue.file);
 ff(['-i',stage,'-af',`volume=${(cue.peak-max).toFixed(2)}dB,alimiter=limit=0.95:level=false`,'-c:a','libvorbis','-q:a','5','-ac','1','-ar','44100',target]);
 const s=SRC[cue.src];
 records.push({file:'sfx/'+cue.file,use:cue.use,source:{title:s.title,author:s.author,page:`https://freesound.org/s/${s.id}/`,license:'CC0 1.0',licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/',retrieved:'Openverse/Freesound HQ preview',file:'art-source/ui-revamp-20261207/audio/src/'+cue.src+'.mp3',sha256:sha(srcFile)},trim:{start:cue.ss,duration:cue.t},filter:cue.filter+(cue.mix==='beeps'?' + two synthesized 2.9 kHz beeps':''),normalizedPeakDb:cue.peak,sha256:sha(target),bytes:fs.statSync(target).size});
 console.log(cue.file,fs.statSync(target).size,'bytes, source peak',max,'dB');
}
fs.writeFileSync(path.join(__dirname,'manifest.json'),JSON.stringify({date:'2026-12-07',encoding:'Ogg Vorbis q5, 44.1 kHz mono',records},null,2));
