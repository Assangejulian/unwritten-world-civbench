import {createHash} from 'node:crypto';
import {execFile,spawn} from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {Readable} from 'node:stream';
import {promisify} from 'node:util';
import {deltaName,stageDelta} from './release-delta.mjs';

const execFileAsync=promisify(execFile);

export const DEFAULT_SOURCES=Object.freeze([
  Object.freeze({
    id:'github',
    label:'GitHub（主源）',
    kind:'github',
    apiUrl:'https://api.github.com/repos/Assangejulian/unwritten-world-civbench/releases?per_page=10',
    webUrl:'https://github.com/Assangejulian/unwritten-world-civbench/releases',
    gitUrl:'https://github.com/Assangejulian/unwritten-world-civbench.git',
  }),
  Object.freeze({
    id:'atomgit',
    label:'AtomGit / GitCode（备用镜像）',
    kind:'gitcode',
    apiUrl:'https://api.gitcode.com/api/v5/repos/2401_82599375/CivBench-civbench-releases/releases',
    webUrl:'https://gitcode.com/2401_82599375/CivBench-civbench-releases/releases',
    gitUrl:'https://gitcode.com/2401_82599375/CivBench-civbench-releases.git',
  }),
]);

const PRE_RANK={alpha:1,beta:2,preview:3,pre:3,rc:4};

export function parseVersionTag(tag){
  if(typeof tag!=='string')return null;
  const trimmed=tag.trim();
  const match=/^v?(\d+)\.(\d+)\.(\d+)(?:-([a-z]+)(?:\.(\d+))?)?$/i.exec(trimmed);
  if(!match)return null;
  const major=Number(match[1]),minor=Number(match[2]),patch=Number(match[3]);
  const preTag=(match[4]||'').toLowerCase(),preNum=match[5]!==undefined?Number(match[5]):0;
  return {raw:trimmed,major,minor,patch,core:`${major}.${minor}.${patch}`,preTag,preNum};
}

export function compareVersionTags(a,b){
  const pa=parseVersionTag(a),pb=parseVersionTag(b);
  if(!pa&&!pb)return 0;
  if(!pa)return -1;
  if(!pb)return 1;
  for(const k of ['major','minor','patch'])if(pa[k]!==pb[k])return pa[k]-pb[k];
  if(!pa.preTag&&!pb.preTag)return 0;
  if(!pa.preTag)return 1;
  if(!pb.preTag)return -1;
  const ra=PRE_RANK[pa.preTag]??0,rb=PRE_RANK[pb.preTag]??0;
  if(ra!==rb)return ra-rb;
  if(pa.preTag!==pb.preTag)return pa.preTag.localeCompare(pb.preTag);
  return pa.preNum-pb.preNum;
}

export function selectWindowsAsset(release){
  const assets=Array.isArray(release?.assets)?release.assets:[];
  const files=assets.filter(a=>a&&a.type!=='source'&&!/^CivBench-Bridge-/i.test(a.name)&&typeof (a.browser_download_url||a.url)==='string');
  const winZip=files.find(a=>/win[-_]?x64.*\.zip$/i.test(a.name||''))
    ||files.find(a=>/UnwrittenWorld-CivBench.*\.zip$/i.test(a.name||''))
    ||files.find(a=>/\.zip$/i.test(a.name||'')&&!/\.sha256$/i.test(a.name||''));
  if(!winZip)return null;
  const shaSidecar=files.find(a=>(a.name||'')===`${winZip.name}.sha256`);
  return {
    name:winZip.name,
    size:Number(winZip.size)||0,
    downloadUrl:winZip.browser_download_url||winZip.url,
    digest:winZip.digest||null,
    sha256Url:shaSidecar?(shaSidecar.browser_download_url||shaSidecar.url):null,
  };
}

export function extractSha256(release,asset){
  const digest=typeof asset?.digest==='string'?asset.digest.trim():'';
  const dm=/^sha256:([a-f0-9]{64})$/i.exec(digest);
  if(dm)return dm[1].toLowerCase();
  const body=typeof release?.body==='string'?release.body:'';
  const bm=/SHA-?256[：:\s]+([a-f0-9]{64})/i.exec(body);
  if(bm)return bm[1].toLowerCase();
  return null;
}

function loadConfiguredSources(){
  if(process.env.HEX_UPDATE_SOURCES_JSON){
    try{
      const parsed=JSON.parse(process.env.HEX_UPDATE_SOURCES_JSON);
      if(Array.isArray(parsed)&&parsed.length)return parsed;
    }catch{}
  }
  return DEFAULT_SOURCES;
}

function sanitizeTagForPath(tag){
  return String(tag||'release').replace(/[^A-Za-z0-9._-]/g,'_').slice(0,64)||'release';
}

function normalizeRelease(source,item,local,forceFull){
  if(!item||item.draft)return null;
  const tag=String(item.tag_name||'').trim();
  if(!tag||!parseVersionTag(tag))return null;
  const full=selectWindowsAsset(item);
  const base=local?.mode==='release'&&local.manifestTag===local.installedTag&&local.installedTag;
  const assets=Array.isArray(item.assets)?item.assets:[];
  const patch=!forceFull&&base&&compareVersionTags(tag,base)>0&&assets.find(a=>a?.name===deltaName(base,tag)&&a.type!=='source');
  const sidecar=patch&&assets.find(a=>a?.name===patch.name+'.sha256');
  const checksum=patch&&extractSha256(null,patch);
  const delta=patch&&(checksum||sidecar?.browser_download_url||sidecar?.url)&&(patch.browser_download_url||patch.url)&&
    patch.size>0&&patch.size<=192*1024*1024&&(!full?.size||patch.size<full.size);
  // A delta-only release remains the current release after installation.
  // Do not offer an older full ZIP as a repair for it.
  const current=!full&&tag===base&&assets.find(a=>a?.name?.startsWith('CivBench-win-x64-'+tag+'-from-')&&
    a.name.endsWith('.civpatch')&&(a.browser_download_url||a.url));
  const asset=delta?{name:patch.name,size:Number(patch.size),downloadUrl:patch.browser_download_url||patch.url,
    sha256Url:sidecar?.browser_download_url||sidecar?.url,delta:true,fullSize:full?.size||0}:
    current?{name:current.name,size:0,downloadUrl:current.browser_download_url||current.url,currentOnly:true}:full;
  if(!asset)return null;
  const htmlUrl=item.html_url||`${source.webUrl}/tag/${encodeURIComponent(tag)}`;
  return {
    tag,
    name:String(item.name||tag),
    body:String(item.body||''),
    prerelease:Boolean(item.prerelease),
    publishedAt:item.published_at||item.created_at||null,
    htmlUrl,
    asset,
    sha256:delta?checksum:extractSha256(item,asset),
  };
}

async function readJsonOptional(filePath){
  try{return JSON.parse(await fsp.readFile(filePath,'utf8'));}
  catch{return null;}
}

async function gitCommand(cwd,args){
  try{
    const {stdout}=await execFileAsync('git',args,{cwd,windowsHide:true,timeout:4000,maxBuffer:256*1024});
    return stdout.trim();
  }catch{
    return null;
  }
}

function validateArchiveEntry(entry){
  const clean=String(entry||'').replace(/\r?\n$/,'');
  if(!clean)return;
  if(clean.startsWith('/')||clean.startsWith('\\')||/^[A-Za-z]:/.test(clean)){
    throw new Error(`压缩包包含非法绝对路径：${clean}`);
  }
  const parts=clean.split(/[\\/]/).filter(Boolean);
  if(parts.includes('..'))throw new Error(`压缩包包含非法越界路径：${clean}`);
}

async function ensureNoSymlinks(dir){
  const entries=await fsp.readdir(dir,{withFileTypes:true});
  for(const entry of entries){
    const full=path.join(dir,entry.name);
    if(entry.isSymbolicLink())throw new Error(`更新包内不允许包含符号链接：${entry.name}`);
    if(entry.isDirectory())await ensureNoSymlinks(full);
  }
}

async function locateExtractedRoot(extractDir){
  const hasRootFiles=async dir=>{
    try{
      await Promise.all([
        fsp.access(path.join(dir,'server.mjs')),
        fsp.access(path.join(dir,'package.json')),
        fsp.access(path.join(dir,'web','index.html')),
      ]);
      return true;
    }catch{return false;}
  };
  if(await hasRootFiles(extractDir))return extractDir;
  const entries=(await fsp.readdir(extractDir,{withFileTypes:true})).filter(e=>e.isDirectory());
  if(entries.length===1){
    const nested=path.join(extractDir,entries[0].name);
    if(await hasRootFiles(nested))return nested;
  }
  throw new Error('解压后的更新包缺少核心游戏文件（server.mjs / package.json / web/index.html）。');
}

export class GameUpdater{
  constructor({root,sources,fetchImpl,probeTimeoutMs=8000,downloadTimeoutMs=600000}={}){
    this.root=path.resolve(root||process.cwd());
    this.sources=(sources&&sources.length?sources:loadConfiguredSources()).map(s=>({...s}));
    this.fetchImpl=fetchImpl||globalThis.fetch;
    this.probeTimeoutMs=probeTimeoutMs;
    this.downloadTimeoutMs=downloadTimeoutMs;
    this.stage='idle';
    this.lastCheck=null;
    this.error=null;
    this.progress=null;
    this.staged=null;
    this.activeSource=null;
    this.fallbackNotice=null;
    this._abort=null;
    this._downloadTask=null;
  }

  async detectLocalState(){
    const pkg=await readJsonOptional(path.join(this.root,'package.json'));
    const updateState=await readJsonOptional(path.join(this.root,'UPDATE-STATE.json'));
    const manifest=await readJsonOptional(path.join(this.root,'RELEASE-MANIFEST.json'));
    const hasGit=fs.existsSync(path.join(this.root,'.git'));
    const mode=hasGit?'git':(manifest||updateState)?'release':'source-archive';
    let gitBranch=null,gitCommit=null,gitOrigin=null,gitDirty=false,gitCanSync=false,applyBlockReason=null;
    if(mode==='git'){
      const [branch,commit,origin,porcelain]=await Promise.all([
        gitCommand(this.root,['rev-parse','--abbrev-ref','HEAD']),
        gitCommand(this.root,['rev-parse','--short','HEAD']),
        gitCommand(this.root,['remote','get-url','origin']),
        gitCommand(this.root,['status','--porcelain']),
      ]);
      gitBranch=branch;gitCommit=commit;gitOrigin=origin;
      gitDirty=porcelain===null||porcelain.length>0;
      const isPublicOrigin=Boolean(origin&&/github\.com[:/]Assangejulian\/unwritten-world-civbench(?:\.git)?$/i.test(origin));
      gitCanSync=Boolean(isPublicOrigin&&!gitDirty&&branch==='main');
      if(gitDirty)applyBlockReason='当前为源码开发目录且存在未提交改动，已禁用自动覆盖以防丢失工作。';
      else if(!isPublicOrigin)applyBlockReason='当前 Git 仓库并非公开主仓库，已禁用自动覆盖；请通过桌面发行包更新或手动同步。';
      else if(branch!=='main')applyBlockReason=`当前处于分支 ${branch||'未知'}（非 main），已禁用自动同步。`;
    }else if(mode==='source-archive'){
      applyBlockReason='当前运行目录缺少 RELEASE-MANIFEST.json，请确认是完整发行包或前往发布页下载覆盖。';
    }
    const manifestMatch=typeof manifest?.name==='string'?/(v?\d+\.\d+\.\d+-(?:alpha|beta|preview|rc)\.\d+)/i.exec(manifest.name):null;
    const installedTag=updateState?.tag||manifest?.releaseTag||(manifestMatch?manifestMatch[1]:null)||pkg?.releaseTag||null;
    return {
      manifestTag:manifest?.releaseTag||null,
      version:String(pkg?.version||'0.0.0'),
      installedTag,
      mode,
      channel:manifest?.channel||(mode==='git'?'git-source':'playable-preview'),
      builtAt:updateState?.updatedAt||manifest?.builtAt||null,
      baseCommit:manifest?.baseCommit||null,
      sha256:updateState?.sha256||null,
      gitBranch,
      gitCommit,
      gitOrigin,
      gitDirty,
      gitCanSync,
      canAutoApply:mode==='release',
      applyBlockReason,
    };
  }

  isUpdateAvailable(local,remote){
    if(!remote?.tag)return false;
    if(local.installedTag)return compareVersionTags(remote.tag,local.installedTag)>0;
    const parsedRemote=parseVersionTag(remote.tag);
    if(!parsedRemote)return false;
    if(local.manifest?.channel==='playable-preview'||local.mode==='release'){
      if(local.baseCommit&&remote.body?.includes(local.baseCommit)&&parsedRemote.core===local.version)return false;
      if(compareVersionTags(remote.tag,`${local.version}-preview.0`)>0){
        if(!local.builtAt||!remote.publishedAt)return true;
        return Date.parse(remote.publishedAt)>Date.parse(local.builtAt)+3600_000;
      }
      return compareVersionTags(parsedRemote.core,local.version)>0;
    }
    if(compareVersionTags(parsedRemote.core,local.version)>0)return true;
    if(parsedRemote.core===local.version&&parsedRemote.preTag){
      if(local.gitCommit&&remote.body?.includes(local.gitCommit))return false;
    }
    return false;
  }

  async _probeSource(source,local,forceFull=false){
    const started=Date.now();
    let apiOk=false,downloadOk=false,release=null,errorMsg=null;
    try{
      const response=await this.fetchImpl(source.apiUrl,{
        headers:{'User-Agent':'HexCivilizations-Updater/1.0','Accept':'application/json'},
        signal:AbortSignal.timeout(this.probeTimeoutMs),
      });
      if(!response.ok)throw new Error(`API HTTP ${response.status}`);
      const payload=await response.json();
      const list=Array.isArray(payload)?payload:Array.isArray(payload?.releases)?payload.releases:[];
      const normalized=list.map(item=>normalizeRelease(source,item,local,forceFull)).filter(Boolean)
        .sort((a,b)=>compareVersionTags(b.tag,a.tag));
      release=normalized[0]||null;
      apiOk=true;
      if(!release)throw new Error('未找到可用的 Windows x64 发行包');
      let probe=await this.fetchImpl(release.asset.downloadUrl,{
        method:'HEAD',
        redirect:'follow',
        headers:{'User-Agent':'HexCivilizations-Updater/1.0'},
        signal:AbortSignal.timeout(this.probeTimeoutMs),
      });
      if(probe.status===405){
        probe=await this.fetchImpl(release.asset.downloadUrl,{
          method:'GET',
          redirect:'follow',
          headers:{'User-Agent':'HexCivilizations-Updater/1.0',Range:'bytes=0-0'},
          signal:AbortSignal.timeout(this.probeTimeoutMs),
        });
        await probe.body?.cancel?.().catch(()=>{});
      }
      if(!probe.ok)throw new Error(`下载通道 HTTP ${probe.status}`);
      const ct=(probe.headers.get('content-type')||'').toLowerCase();
      if(ct.includes('text/html'))throw new Error('下载地址返回了网页而非压缩包');
      downloadOk=true;
    }catch(error){
      errorMsg=error?.name==='TimeoutError'?'连接超时':String(error?.message||error);
    }
    return {
      id:source.id,
      label:source.label,
      status:apiOk&&downloadOk?'available':'unavailable',
      ok:apiOk&&downloadOk,
      apiOk,
      downloadOk,
      latencyMs:Date.now()-started,
      latestTag:release?.tag||null,
      webUrl:release?.htmlUrl||source.webUrl,
      error:errorMsg,
      release,
    };
  }

  async checkUpdates({probeAll=false,forceFull=false}={}){
    const local=await this.detectLocalState();
    const [primary,fallback]=this.sources;
    const results=[];
    const primaryProbe=await this._probeSource(primary,local,forceFull);
    results.push(primaryProbe);
    let fallbackProbe=null;
    if(fallback){
      if(!primaryProbe.ok||probeAll){
        fallbackProbe=await this._probeSource(fallback,local,forceFull);
        results.push(fallbackProbe);
      }else{
        results.push({
          id:fallback.id,
          label:fallback.label,
          status:'standby',
          ok:null,
          apiOk:null,
          downloadOk:null,
          latencyMs:null,
          latestTag:null,
          webUrl:fallback.webUrl,
          error:null,
          message:'GitHub 主源可用，备用源待命',
          release:null,
        });
      }
    }
    const chosen=primaryProbe.ok?primaryProbe:(fallbackProbe?.ok?fallbackProbe:null);
    const fallbackUsed=Boolean(chosen&&chosen.id!==primary.id);
    const fallbackReason=fallbackUsed?(primaryProbe.error||'GitHub 主源不可用'):null;
    const latest=chosen?.release||(primaryProbe.release||fallbackProbe?.release||null);
    const updateAvailable=Boolean(latest&&this.isUpdateAvailable(local,latest));
    const check={
      checkedAt:new Date().toISOString(),
      local,
      sources:results.map(({release:_r,...pub})=>pub),
      selectedSource:chosen?.id||null,
      selectedLabel:chosen?.label||null,
      fallbackUsed,
      fallbackReason,
      latest:latest?{
        tag:latest.tag,
        name:latest.name,
        body:latest.body,
        prerelease:latest.prerelease,
        publishedAt:latest.publishedAt,
        htmlUrl:latest.htmlUrl,
        assetName:latest.asset.name,
        assetSize:latest.asset.size,
        currentOnly:!!latest.asset.currentOnly,
        delta:!!latest.asset.delta,
        fullSize:latest.asset.fullSize||0,
        downloadUrl:latest.asset.downloadUrl,
        sha256:latest.sha256,
        sha256Url:latest.asset.sha256Url,
      }:null,
      updateAvailable,
      canAutoApply:local.canAutoApply,
      canGitSync:local.gitCanSync,
      applyBlockReason:local.applyBlockReason,
      _releasesBySource:Object.fromEntries(results.filter(r=>r.release).map(r=>[r.id,r.release])),
    };
    this.lastCheck=check;
    if(this.stage==='error')this.stage='idle';
    this.error=chosen?null:'GitHub 与 AtomGit 更新源均暂不可达，请检查网络连接或稍后再试。';
    return this.statusSync(local);
  }

  statusSync(localOverride=null){
    const check=this.lastCheck;
    const local=localOverride||check?.local||null;
    return {
      stage:this.stage,
      error:this.error,
      activeSource:this.activeSource,
      fallbackNotice:this.fallbackNotice,
      progress:this.progress?{...this.progress}:null,
      staged:this.staged?{
        tag:this.staged.tag,
        version:this.staged.version,
        sha256:this.staged.sha256,
        source:this.staged.source,
        bytes:this.staged.bytes,
        delta:!!this.staged.delta,
      }:null,
      checkedAt:check?.checkedAt||null,
      local,
      sources:check?.sources||this.sources.map(s=>({id:s.id,label:s.label,status:'idle',ok:null,webUrl:s.webUrl})),
      selectedSource:check?.selectedSource||null,
      selectedLabel:check?.selectedLabel||null,
      fallbackUsed:check?.fallbackUsed||false,
      fallbackReason:check?.fallbackReason||null,
      latest:check?.latest||null,
      updateAvailable:check?.updateAvailable||false,
      canAutoApply:local?.canAutoApply??check?.canAutoApply??false,
      canGitSync:local?.gitCanSync??check?.canGitSync??false,
      applyBlockReason:local?.applyBlockReason??check?.applyBlockReason??null,
    };
  }

  async status(){
    if(this._downloadTask&&this.lastCheck)return this.statusSync();
    const local=await this.detectLocalState();
    return this.statusSync(local);
  }

  cancel(){
    if(this._abort){
      this._abort.abort(new Error('已取消下载'));
      this._abort=null;
    }
    if(['checking','downloading','verifying','extracting'].includes(this.stage)){
      this.stage='idle';
      this.progress=null;
      this.error=null;
    }
    return this.statusSync();
  }

  async _resolveExpectedSha256(release,signal){
    if(release.sha256)return release.sha256;
    if(!release.asset?.sha256Url)return null;
    try{
      const r=await this.fetchImpl(release.asset.sha256Url,{
        headers:{'User-Agent':'HexCivilizations-Updater/1.0'},
        signal:AbortSignal.any([signal,AbortSignal.timeout(this.probeTimeoutMs)]),
      });
      if(!r.ok)return null;
      const text=await r.text();
      const m=/\b([a-f0-9]{64})\b/i.exec(text);
      return m?m[1].toLowerCase():null;
    }catch{
      return null;
    }
  }

  async _downloadDelta(source,release,cache,stage,controller){
    const {asset}=release,total=asset.size;
    this.stage='downloading';this.activeSource=source.id;
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(this.downloadTimeoutMs)]);
    const sha256=await this._resolveExpectedSha256(release,signal);
    if(!sha256)throw Error('增量包缺少 SHA-256 校验值');
    const part=path.join(cache,sha256+'.part'),patch=path.join(stage,'release.civpatch');
    const st=await fsp.lstat(part).catch(e=>{if(e.code!=='ENOENT')throw e;});
    if(st&&!st.isFile())throw Error('Invalid partial download');
    let done=st?.size||0;
    if(done>=total)done=0;
    const headers={'User-Agent':'HexCivilizations-Updater/1.0'};
    if(done)headers.Range='bytes='+done+'-';
    const res=await this.fetchImpl(asset.downloadUrl,{headers,signal});
    if(res.status===200)done=0;
    else if(res.status!==206||res.headers.get('content-range')!=='bytes '+done+'-'+(total-1)+'/'+total){
      await res.body?.cancel();throw Error('增量包下载失败 · HTTP '+res.status);
    }
    const start=Date.now(),initial=done;
    const out=await fsp.open(part,done?'a':'w');
    try{
      for await(const chunk of res.body){
        signal.throwIfAborted();
        if(done+chunk.length>total)throw Error('Unexpected patch length');
        await out.writeFile(chunk);done+=chunk.length;
        this.progress={percent:Math.round(100*done/total),downloadedBytes:done,totalBytes:total,
          speedBps:(done-initial)*1000/Math.max(1,Date.now()-start)};
      }
    }finally{await out.close();}
    if(done!==total)throw Error('增量包传输中断，重试可继续下载');
    this.stage='verifying';
    const h=createHash('sha256');
    for await(const chunk of fs.createReadStream(part,{signal}))h.update(chunk);
    if(h.digest('hex')!==sha256){
      await fsp.unlink(part);
      throw Error('增量包 SHA-256 校验失败');
    }
    await fsp.rename(part,patch);
    return {patch,bytes:done,sha256};
  }

  async _downloadFromSource(source,release,stagingDir,controller){
    const partPath=path.join(stagingDir,'release.zip.part');
    const zipPath=path.join(stagingDir,'release.zip');
    await fsp.rm(partPath,{force:true});
    this.activeSource=source.id;
    this.stage='downloading';
    this.progress={percent:0,downloadedBytes:0,totalBytes:release.asset.size||0,speedBps:0};
    const combinedSignal=AbortSignal.any([controller.signal,AbortSignal.timeout(this.downloadTimeoutMs)]);
    const response=await this.fetchImpl(release.asset.downloadUrl,{
      redirect:'follow',
      headers:{'User-Agent':'HexCivilizations-Updater/1.0'},
      signal:combinedSignal,
    });
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    const ct=(response.headers.get('content-type')||'').toLowerCase();
    if(ct.includes('text/html'))throw new Error('下载接口返回了网页而非更新包');
    const total=Number(response.headers.get('content-length'))||release.asset.size||0;
    this.progress.totalBytes=total;
    if(!response.body)throw new Error('响应不包含文件流');
    const hash=createHash('sha256');
    const out=fs.createWriteStream(partPath);
    let downloaded=0,lastAt=Date.now(),lastBytes=0;
    try{
      const stream=Readable.fromWeb(response.body);
      for await(const chunk of stream){
        if(controller.signal.aborted)throw new Error('已取消下载');
        hash.update(chunk);
        downloaded+=chunk.length;
        if(!out.write(chunk))await new Promise(resolve=>out.once('drain',resolve));
        const now=Date.now();
        if(now-lastAt>=250||downloaded===total){
          const dt=Math.max(.05,(now-lastAt)/1000);
          this.progress={
            percent:total>0?Math.min(100,Math.round(downloaded/total*100)):null,
            downloadedBytes:downloaded,
            totalBytes:total,
            speedBps:Math.round((downloaded-lastBytes)/dt),
          };
          lastAt=now;lastBytes=downloaded;
        }
      }
      await new Promise((resolve,reject)=>out.end(err=>err?reject(err):resolve()));
    }catch(error){
      out.destroy();
      await fsp.rm(partPath,{force:true}).catch(()=>{});
      throw error;
    }

    this.stage='verifying';
    this.progress={percent:100,downloadedBytes:downloaded,totalBytes:total||downloaded,speedBps:0};
    const actualSha=hash.digest('hex').toLowerCase();
    const expectedSha=await this._resolveExpectedSha256(release,controller.signal);
    if(expectedSha&&actualSha!==expectedSha){
      await fsp.rm(partPath,{force:true}).catch(()=>{});
      throw new Error(`SHA-256 校验失败（期望 ${expectedSha.slice(0,12)}…，实际 ${actualSha.slice(0,12)}…）`);
    }
    await fsp.rename(partPath,zipPath);
    return {zipPath,sha256:actualSha,bytes:downloaded};
  }

  async _runDownloadPipeline({force=false}={}){
    const controller=new AbortController();
    let stagingDir;
    this._abort=controller;
    this.error=null;
    this.fallbackNotice=null;
    try{
      this.stage='checking';
      const status=await this.checkUpdates({probeAll:false,forceFull:force});
      if(!status.latest)throw new Error(this.error||'当前未发现可下载的发行包。');
      if(force&&status.latest.currentOnly)throw Error('当前版本只发布了增量包。');
      if(status.local.installedTag&&compareVersionTags(status.latest.tag,status.local.installedTag)<0)
        throw Error('下载源的版本比当前安装版本更早，已停止更新。');
      if(!force&&!status.updateAvailable){
        this.stage='idle';
        return this.status();
      }
      const stagingRoot=path.join(this.root,'logs','updater-staging');
      await fsp.mkdir(stagingRoot,{recursive:true});
      stagingDir=await fsp.mkdtemp(path.join(stagingRoot,sanitizeTagForPath(status.latest.tag)+'-'));

      const candidates=[];
      const seen=new Set();
      if(status.selectedSource){
        const s=this.sources.find(x=>x.id===status.selectedSource);
        if(s){candidates.push({source:s,release:this.lastCheck._releasesBySource[s.id]});seen.add(s.id);}
      }
      for(const s of this.sources)if(!seen.has(s.id))candidates.push({source:s,release:this.lastCheck._releasesBySource[s.id]||null});

      let downloaded=null,usedSource=null,usedRelease=null,lastErr=null;
      for(let i=0;i<candidates.length;i++){
        let {source,release}=candidates[i];
        if(controller.signal.aborted)break;
        try{
          if(!release){
            const probe=await this._probeSource(source,status.local,force);
            if(!probe.ok||!probe.release)throw new Error(probe.error||`${source.label} 不可用`);
            release=probe.release;
          }
          if(status.latest?.tag&&release.tag!==status.latest.tag&&compareVersionTags(release.tag,status.latest.tag)<0){
            throw new Error(`${source.label} 版本（${release.tag}）落后于目标版本（${status.latest.tag}）`);
          }
          if(status.latest.delta&&(!release.asset.delta||release.tag!==status.latest.tag)){
            throw lastErr||Error('备用源暂时没有匹配的增量包，可重试或选择完整包');
          }
          if(i>0&&lastErr){
            this.fallbackNotice=`主源下载失败（${lastErr.message}），已自动切换至 ${source.label}`;
          }
          downloaded=release.asset.delta
            ?await this._downloadDelta(source,release,stagingRoot,stagingDir,controller)
            :await this._downloadFromSource(source,release,stagingDir,controller);
          usedSource=source;usedRelease=release;
          break;
        }catch(error){
          lastErr=error;
          if(controller.signal.aborted)throw error;
        }
      }
      if(!downloaded)throw lastErr||new Error('更新包下载失败。');

      this.stage='extracting';
      if(usedRelease.asset.delta){
        const stageDir=path.join(stagingDir,'changed');
        const delta=await stageDelta(this.root,downloaded.patch,stageDir,usedRelease.tag,controller.signal,(checkedFiles,totalFiles)=>{
          this.progress={checkedFiles,totalFiles,percent:Math.floor(100*checkedFiles/totalFiles)};
        });
        controller.signal.throwIfAborted();
        const pkg=await readJsonOptional(path.join(stageDir,'package.json'));
        this.staged={tag:usedRelease.tag,version:pkg?.version||parseVersionTag(usedRelease.tag).core,
          source:usedSource.id,bytes:downloaded.bytes,sha256:downloaded.sha256,stageDir,cleanupDir:stagingDir,delta};
        this.stage='ready';
        return this.status();
      }
      const tarExe=process.platform==='win32'?'tar.exe':'tar';
      const {stdout:listOut}=await execFileAsync(tarExe,['-tf',downloaded.zipPath],{windowsHide:true,timeout:60000,maxBuffer:16*1024*1024});
      for(const line of listOut.split(/\r?\n/))validateArchiveEntry(line);
      const extractDir=path.join(stagingDir,'extracted');
      await fsp.mkdir(extractDir,{recursive:true});
      await execFileAsync(tarExe,['-xf',downloaded.zipPath,'-C',extractDir],{windowsHide:true,timeout:300000,maxBuffer:4*1024*1024});
      await ensureNoSymlinks(extractDir);
      const stageRoot=await locateExtractedRoot(extractDir);
      const stagePkg=await readJsonOptional(path.join(stageRoot,'package.json'));

      this.staged={
        tag:usedRelease.tag,
        version:String(stagePkg?.version||parseVersionTag(usedRelease.tag)?.core||status.local.version),
        sha256:downloaded.sha256,
        source:usedSource.id,
        bytes:downloaded.bytes,
        stageDir:stageRoot,
        cleanupDir:stagingDir,
      };
      this.stage='ready';
      this.progress={percent:100,downloadedBytes:downloaded.bytes,totalBytes:downloaded.bytes,speedBps:0};
      return this.status();
    }catch(error){
      if(stagingDir)await fsp.rm(stagingDir,{recursive:true,force:true}).catch(()=>{});
      if(controller.signal.aborted){
        this.stage='idle';
        this.error=null;
      }else{
        this.stage='error';
        this.error=String(error?.message||error);
      }
      this.progress=null;
      return this.status();
    }finally{
      if(this._abort===controller)this._abort=null;
      this._downloadTask=null;
    }
  }

  async startDownload({force=false,wait=false}={}){
    if(this._downloadTask){
      if(wait)return this._downloadTask;
      return this.status();
    }
    this._downloadTask=this._runDownloadPipeline({force});
    if(wait)return this._downloadTask;
    return this.status();
  }

  async applyStagedUpdate({relaunchMode='desktop',waitPids=[],waitForSelf=true,onBeforeExit,allowNonReleaseApply=false}={}){
    if(this.stage!=='ready'||!this.staged)throw new Error('没有已就绪的更新包可供安装。');
    const local=await this.detectLocalState();
    if(!local.canAutoApply&&!allowNonReleaseApply){
      throw new Error(local.applyBlockReason||'当前运行目录不支持自动覆盖更新。');
    }
    if(process.platform!=='win32')throw new Error('自动覆盖重启目前仅支持 Windows 平台。');
    const staged=this.staged;
    this.stage='applying';
    if(onBeforeExit)await onBeforeExit();

    const pids=[...new Set([...(waitForSelf?[process.pid]:[]),...waitPids].filter(id=>Number.isInteger(id)&&id>0))];
    const statePayload=JSON.stringify({
      tag:staged.tag,
      version:staged.version,
      sha256:staged.sha256,
      source:staged.source,
      updatedAt:new Date().toISOString(),
      previousVersion:local.version,
    },null,2)+'\n';
    const stateFile=path.join(staged.cleanupDir,'UPDATE-STATE.json');
    await fsp.writeFile(stateFile,statePayload,'utf8');

    const logDir=path.join(this.root,'logs');
    await fsp.mkdir(logDir,{recursive:true});
    const safeRobocopyPath=v=>{
      const s=String(v).replace(/[\\/]+$/,'');
      return /^[A-Za-z]:$/.test(s)?`${s}\\.`:s;
    };
    const stageDir=safeRobocopyPath(staged.stageDir);
    const targetDir=safeRobocopyPath(this.root);
    const exePath=path.join(this.root,'HexCivilizations.exe');
    const psLaunchPath=path.join(this.root,'launch.ps1');
    let relaunchCmd='';
    let relaunchWindowStyle=0;
    if(relaunchMode==='desktop'&&fs.existsSync(exePath)){
      relaunchCmd=`"${exePath}"`;
      relaunchWindowStyle=1;
    }else if(relaunchMode==='browser'&&fs.existsSync(psLaunchPath)){
      relaunchCmd=`powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${psLaunchPath}" -Browser`;
      relaunchWindowStyle=0;
    }
    let deltaCmd=null;
    if(staged.delta){
      const helper=path.join(staged.cleanupDir,'apply.mjs');
      const node=path.join(staged.cleanupDir,'node.exe');
      await fsp.copyFile(process.execPath,node);
      await fsp.copyFile(new URL('./release-delta.mjs',import.meta.url),path.join(staged.cleanupDir,'release-delta.mjs'));
      await fsp.copyFile(stateFile,path.join(stageDir,'UPDATE-STATE.json'));
      await fsp.writeFile(helper,[
        "import {applyDelta} from './release-delta.mjs';",
        "import {appendFileSync} from 'node:fs';",
        'try { await applyDelta('+[this.root,stageDir,staged.delta].map(v=>JSON.stringify(v)).join(',')+'); }',
        'catch(e){appendFileSync('+JSON.stringify(path.join(logDir,'updater-apply.log'))+',String(e)+"\\n");process.exitCode=1;}',
      ].join('\n'));
      deltaCmd='"'+node+'" "'+helper+'"';
    }
    const cfg={
      deltaCmd,
      waitPids:pids,
      stageDir,
      targetDir,
      stateSrc:stateFile,
      stateDst:path.join(this.root,'UPDATE-STATE.json'),
      cleanupDir:staged.cleanupDir,
      logFile:path.join(logDir,'updater-apply.log'),
      tag:staged.tag,
      source:staged.source,
      relaunchCmd,
      relaunchWindowStyle,
    };
    const scriptPath=path.join(os.tmpdir(),`hexciv-apply-update-${Date.now()}-${process.pid}.js`);
    const scriptLines=[
      `var cfg = ${JSON.stringify(cfg)};`,
      'var sh = new ActiveXObject("WScript.Shell");',
      'var fso = new ActiveXObject("Scripting.FileSystemObject");',
      'function stamp() {',
      '  var d = new Date();',
      '  function p(n){ return (n < 10 ? "0" : "") + n; }',
      '  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());',
      '}',
      'function appendLog(msg) {',
      '  try {',
      '    var ts = fso.OpenTextFile(cfg.logFile, 8, true, 0);',
      '    ts.WriteLine(stamp() + " " + msg);',
      '    ts.Close();',
      '  } catch (e) {}',
      '}',
      'function anyAlive(wmi, pids) {',
      '  if (!wmi || !pids || pids.length === 0) return false;',
      '  for (var i = 0; i < pids.length; i++) {',
      '    var res = wmi.ExecQuery("SELECT ProcessId FROM Win32_Process WHERE ProcessId = " + pids[i]);',
      '    if (res.Count > 0) return true;',
      '  }',
      '  return false;',
      '}',
      'try {',
      '  if (cfg.waitPids && cfg.waitPids.length > 0) {',
      '    var wmi = null;',
      '    try {',
      '      wmi = GetObject("winmgmts:{impersonationLevel=impersonate}!\\\\\\\\.\\\\root\\\\cimv2");',
      '    } catch (e) {',
      '      wmi = null;',
      '    }',
      '    if (!wmi) {',
      '      WScript.Sleep(2500);',
      '    } else {',
      '      var deadline = new Date().getTime() + 30000;',
      '      while (new Date().getTime() < deadline) {',
      '        if (!anyAlive(wmi, cfg.waitPids)) break;',
      '        WScript.Sleep(250);',
      '      }',
      '    }',
      '  }',
      '  var cmd = \'robocopy.exe "\' + cfg.stageDir + \'" "\' + cfg.targetDir + \'" /E /R:5 /W:1 /NFL /NDL /NJH /NJS /XD saves logs .git output Model_work art-source dist\';',
      '  var rc = sh.Run(cfg.deltaCmd || cmd, 0, true);',
      '  if (cfg.deltaCmd ? rc !== 0 : rc >= 8) {',
      '    appendLog((cfg.deltaCmd ? "PATCH_FAILED" : "ROBOCOPY_FAILED") + " code=" + rc);',
      '    WScript.Quit(rc);',
      '  }',
      '  if (!cfg.deltaCmd) fso.CopyFile(cfg.stateSrc, cfg.stateDst, true);',
      '  appendLog("UPDATED tag=" + cfg.tag + " source=" + cfg.source + " rc=" + rc);',
      '  try { fso.DeleteFolder(cfg.cleanupDir, true); } catch (e) {}',
      '  if (cfg.relaunchCmd) {',
      '    try {',
      '      sh.CurrentDirectory = cfg.targetDir;',
      '      sh.Run(cfg.relaunchCmd, cfg.relaunchWindowStyle, false);',
      '    } catch (e) {',
      '      appendLog("RELAUNCH_ERROR " + (e && (e.description || e.message) ? (e.description || e.message) : String(e)));',
      '    }',
      '  }',
      '  try { fso.DeleteFile(WScript.ScriptFullName, true); } catch (e) {}',
      '} catch (err) {',
      '  appendLog("APPLY_ERROR " + (err && (err.description || err.message) ? (err.description || err.message) : String(err)) + " code=" + (err ? err.number : ""));',
      '  WScript.Quit(1);',
      '}',
    ];
    const scriptText=scriptLines.join('\r\n')+'\r\n';
    const utf16Bom=Buffer.concat([Buffer.from([0xFF,0xFE]),Buffer.from(scriptText,'utf16le')]);
    await fsp.writeFile(scriptPath,utf16Bom);
    const child=spawn('wscript.exe',['//Nologo','//B',scriptPath],{
      detached:true,
      windowsHide:true,
      stdio:'ignore',
    });
    child.unref();
    return {ok:true,applying:true,tag:staged.tag};
  }

  async syncGitSource({onBeforeExit}={}){
    const local=await this.detectLocalState();
    if(!local.gitCanSync)throw new Error(local.applyBlockReason||'当前仓库不允许自动同步源码。');
    if(onBeforeExit)await onBeforeExit();
    this.stage='downloading';
    try{
      await execFileAsync('git',['fetch','origin','main'],{cwd:this.root,windowsHide:true,timeout:60000});
      const {stdout:behindOut}=await execFileAsync('git',['rev-list','--count','HEAD..origin/main'],{cwd:this.root,windowsHide:true,timeout:10000});
      const behind=Number(behindOut.trim())||0;
      if(behind===0){
        this.stage='idle';
        return {ok:true,updated:false,message:'当前源码已是最新公开提交。'};
      }
      await execFileAsync('git',['pull','--ff-only','origin','main'],{cwd:this.root,windowsHide:true,timeout:120000});
      await execFileAsync('git',['lfs','pull'],{cwd:this.root,windowsHide:true,timeout:180000}).catch(()=>{});
      await execFileAsync(process.execPath,[path.join(this.root,'scripts','build.mjs')],{cwd:this.root,windowsHide:true,timeout:300000});
      this.stage='idle';
      return {ok:true,updated:true,behind,message:`已同步 ${behind} 个公开提交并重新编译内置 AI。`};
    }catch(error){
      this.stage='error';
      this.error=`源码同步失败：${error.message}。若无法直连 GitHub，请在主菜单检查更新下载完整发行包覆盖更新（会保留 saves/）。`;
      throw new Error(this.error);
    }
  }
}
