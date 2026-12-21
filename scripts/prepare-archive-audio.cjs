'use strict';

// Offline edit from local inputs only. For sources and distribution status
// see web/assets/audio/CREDITS.md. Never download on game startup.
const {spawnSync}=require('node:child_process');
const {join}=require('node:path');
const {readFileSync,writeFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const [interview,gagarin,speech]=process.argv.slice(2);
if(!speech)throw Error('Expected interview.mp4 gagarin.ogg rice.ogg');
const root=join(__dirname,'../web/assets/audio');
const manifest=join(root,'manifest.json'),catalogue=JSON.parse(readFileSync(manifest,'utf8'));
function index(category,original){
  const file='sfx/'+category+'.ogg',data=readFileSync(join(root,file));
  let record=catalogue.records.find(r=>r.file===file);
  if(!record){
    record={kind:'sfx',category,file,original};
    catalogue.records.splice(catalogue.records.findIndex(r=>r.kind==='music'),0,record);
  }
  if(original)record.original=original;
  record.bytes=data.length;record.sha256=createHash('sha256').update(data).digest('hex');
}
function cut(key,inputs,mix,duration,original){
  const category='archive-'+key,file=join(root,'sfx/'+category+'.ogg');
  const filters=mix+',loudnorm=I=-17:TP=-3:LRA=7,aresample=44100,afade=t=in:d=0.06,afade=t=out:st='+(duration-.26)+':d=0.26';
  const run=spawnSync('ffmpeg',['-v','error','-y',...inputs,'-filter_complex',filters,'-vn','-map_metadata','-1','-ac','1','-t',String(duration),'-c:a','libvorbis','-q:a','5',file],{stdio:'inherit'});
  if(run.status!==0)throw run.error||Error('Audio edit failed: '+key);
  index(category,original);
}
index('alert-launch');
if(interview!=='-')cut('atomicbomb',['-i',interview],'[0:a]asetpts=N/SR/TB,atrim=start=43.42:duration=4.45,asetpts=PTS-STARTPTS,highpass=f=90,lowpass=f=7300',4.45,
  'https://atomicarchive.com/media/videos/oppenheimer.html');
// Preserve both successive lines with the original pause and applause.
// Count decoded samples from 06:00 to avoid discontinuous source timestamps.
cut('moon',['-ss','360','-i',speech],'[0:a]asetpts=N/SR/TB,atrim=start=157.63:duration=5.56,asetpts=PTS-STARTPTS,highpass=f=95,lowpass=f=7400',5.56,
  'https://commons.wikimedia.org/wiki/File:Jfk_rice_university_we_choose_to_go_to_the_moon.ogg');
cut('satellite',['-i',gagarin],'[0:a]highpass=f=100,apad=pad_dur=0.18',1.66,
  'https://commons.wikimedia.org/wiki/File:Gagarin-Poyekhali.ogg');
writeFileSync(manifest,JSON.stringify(catalogue,null,2)+'\n');
