// Prints a coarse loudness envelope (50 ms bins) and onset times for a sound file, to pick trim points.
const {execFileSync}=require('node:child_process');
const f=process.argv[2],bin=+(process.argv[3]||50),max=+(process.argv[4]||30);
const raw=execFileSync('ffmpeg',['-v','error','-i',f,'-ac','1','-ar','16000','-f','f32le','-'],{maxBuffer:1<<28,windowsHide:true});
const s=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4),n=Math.floor(16000*bin/1000),rms=[];
for(let i=0;i<s.length;i+=n){let a=0,p=0;for(let j=i;j<Math.min(s.length,i+n);j++){a+=s[j]*s[j];p=Math.max(p,Math.abs(s[j]));}rms.push([Math.sqrt(a/n),p]);}
const top=Math.max(...rms.map(r=>r[0]));const chars=' .:-=+*#%@';
let line='';for(let i=0;i<Math.min(rms.length,max*1000/bin);i++){line+=chars[Math.min(9,Math.round(rms[i][0]/top*9))];}
console.log(f,'dur',(s.length/16000).toFixed(2)+'s','peak',Math.max(...rms.map(r=>r[1])).toFixed(2));
for(let i=0;i<line.length;i+=100)console.log(String((i*bin/1000).toFixed(1)).padStart(5),line.slice(i,i+100));
const on=[];for(let i=1;i<rms.length;i++)if(rms[i][0]>top*.35&&rms[i][0]>rms[i-1][0]*2.2)on.push((i*bin/1000).toFixed(2));console.log('onsets',on.slice(0,40).join(' '));
