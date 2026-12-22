// Seat-local form state. Keys are kept in this form's memory, never browser persistence.
const DEFAULT = {protocol:'chat-completions',baseUrl:'',model:'',apiKey:'',maxOutputTokens:null,contextTokens:32768,timeoutSeconds:120,tokenParameter:'max_tokens'};
const fields = {protocol:'setup-api-protocol',baseUrl:'setup-api-url',model:'setup-api-model',apiKey:'setup-api-key',contextTokens:'setup-api-context',maxOutputTokens:'setup-api-tokens',timeoutSeconds:'setup-api-timeout',tokenParameter:'setup-api-token-param'};

export function mountModelApiSetup(root, ctx) {
  const $ = id => root.querySelector('#'+id), profiles = new Map();
  let activeSeat = null, busy = false, revision = 0;
  let remembered = {};
  try {const stored=JSON.parse(localStorage.getItem('hex.modelApiProfiles')||'{}');if(stored&&typeof stored==='object'&&!Array.isArray(stored))remembered=stored;} catch {}
  root.className='setup-model-api';root.hidden=true;
  root.innerHTML=`<div class="api-routes">
    <select id="setup-api-route" aria-label="当前编辑的线路" hidden></select>
    <select id="setup-api-routing" aria-label="分流方式" hidden><option value="failover">主用优先，故障切换</option><option value="round-robin">按回合轮换</option></select>
    <button type="button" id="setup-api-add" class="button-secondary">＋ 添加线路</button>
    <button type="button" id="setup-api-remove" class="button-secondary" hidden>移除线路</button>
  </div><div class="setup-api-grid"><label class="field"><span>接口协议</span><select id="setup-api-protocol"><option value="chat-completions">Chat Completions</option><option value="responses">Responses</option><option value="messages">Anthropic Messages</option></select></label><label class="field"><span>模型名称</span><input id="setup-api-model" placeholder="填写服务商提供的模型 ID" maxlength="160" autocomplete="off"></label><label class="field wide"><span>接口地址</span><input id="setup-api-url" placeholder="https://服务地址/v1" type="url" autocomplete="off" spellcheck="false"></label><label class="field wide"><span>API Key</span><input id="setup-api-key" placeholder="无鉴权服务可留空" type="password" autocomplete="off" spellcheck="false" maxlength="4096"></label></div><details><summary>请求参数</summary><div class="setup-api-grid"><label class="field"><span>输出上限 / Token</span><input id="setup-api-tokens" type="number" min="64" placeholder="服务商默认，不额外限制"></label><label class="field"><span>上下文窗口 / Token</span><input id="setup-api-context" type="number" min="4096" value="32768"></label><label class="field"><span>请求超时 / 秒</span><input id="setup-api-timeout" type="number" min="10" max="300" value="120"></label><label class="field wide"><span>Chat Completions 输出上限参数</span><select id="setup-api-token-param"><option value="max_tokens">max_tokens · 常见兼容接口</option><option value="max_completion_tokens">max_completion_tokens · 部分推理模型</option></select></label></div></details><label class="setup-api-remember"><input id="setup-api-remember" type="checkbox" checked> 记住主线路地址与模型</label><p id="setup-api-notice" class="setup-note"></p><div class="setup-mcp-actions"><button id="setup-api-check" type="button" class="button-secondary">检查 API 连接</button><button id="setup-api-launch" type="button" class="button-primary">接入 API 玩家</button></div><p id="setup-api-status" role="status" aria-live="polite"></p>`;
  if(ctx.launchLabel)$('setup-api-launch').textContent=ctx.launchLabel;
  if(ctx.keepKey){
    $('setup-api-key').placeholder='留空则沿用当前密钥，填写可更换';
    const clear=document.createElement('label');clear.className='setup-api-remember wide';clear.innerHTML='<input id="setup-api-clear-key" type="checkbox"> 清除当前密钥（用于无鉴权接口）';
    $('setup-api-key').closest('label').after(clear);
    $('setup-api-clear-key').onchange=()=>{$('setup-api-key').disabled=$('setup-api-clear-key').checked;if($('setup-api-clear-key').checked)$('setup-api-key').value='';};
  }
  const routeSelect = $('setup-api-route'), routing = $('setup-api-routing');
  const current = () => profiles.get(activeSeat);
  function loadSeat(seat) {
    const saved = remembered[seat] || {};
    const initial = ctx.initialProfile || saved;
    const routes = [initial, ...(ctx.initialProfile?.alternates || [])].map((data, sourceIndex) => {
      const route = Object.fromEntries(Object.keys(DEFAULT).map(key => [key, key === 'apiKey' ? '' : data[key] ?? DEFAULT[key]]));
      if (!ctx.initialProfile && !('contextTokens' in saved)) route.maxOutputTokens = null;
      if (ctx.keepKey) route.sourceIndex = sourceIndex;
      return route;
    });
    return {routes, index:0, routing:ctx.initialProfile?.routing || 'failover', remember:true};
  }
  function capture() {
    const profile = current();
    if (!profile) return;
    const value = Object.fromEntries(Object.entries(fields).map(([key,id]) => [key, $(id).value]));
    value.maxOutputTokens = value.maxOutputTokens === '' ? null : Number(value.maxOutputTokens);
    value.contextTokens = Number(value.contextTokens);
    value.timeoutSeconds = Number(value.timeoutSeconds);
    if (ctx.keepKey) {
      value.clearKey = $('setup-api-clear-key').checked;
      value.sourceIndex = profile.routes[profile.index].sourceIndex ?? null;
    }
    profile.routes[profile.index] = value;
    profile.routing = routing.value;
    profile.remember = $('setup-api-remember').checked;
    const {apiKey, clearKey, sourceIndex, ...publicProfile} = profile.routes[0];
    // Never persist credentials, invalid URLs with embedded secrets, or an implicit failover destination.
    delete remembered[activeSeat];
    if (profile.remember) try {
      const url = new URL(publicProfile.baseUrl);
      if (!url.username && !url.password && !url.search && !url.hash && /^https?:$/.test(url.protocol)) remembered[activeSeat] = publicProfile;
    } catch {}
    try {localStorage.setItem('hex.modelApiProfiles',JSON.stringify(remembered));} catch {}
  }
  function protocolFields() {
    const protocol = $('setup-api-protocol').value;
    $('setup-api-token-param').closest('label').hidden = protocol !== 'chat-completions';
    $('setup-api-tokens').placeholder = protocol === 'messages' ? '默认窗口的 ¼，最多 4096' : '留空使用服务商默认值';
    $('setup-api-url').placeholder = protocol === 'messages' ? 'https://api.anthropic.com/v1' : 'https://服务地址/v1';
  }
  $('setup-api-protocol').onchange = protocolFields;
  function renderRoute() {
    const {routes, index, remember, routing:mode} = current();
    const route = routes[index];
    for(const [key,id] of Object.entries(fields)) $(id).value = route[key] ?? DEFAULT[key] ?? '';
    protocolFields();
    $('setup-api-remember').checked = remember;
    if (ctx.keepKey) {
      $('setup-api-clear-key').checked = !!route.clearKey;
      $('setup-api-key').disabled = !!route.clearKey;
    }
    routing.value = mode;
    routeSelect.replaceChildren(...routes.map((row,i) => new Option((i ? '线路 '+(i+1) : '主线路')+(row.model ? ' · '+row.model : ''), String(i))));
    routeSelect.value = String(index);
    routeSelect.hidden = routing.hidden = routes.length === 1;
    $('setup-api-remove').hidden = index === 0;
    $('setup-api-add').hidden = routes.length >= 4;
    $('setup-api-notice').textContent = routes.length === 1 ? '密钥仅存于内存。检查会调用模型，可能计费。' : '检查会调用每条线路。线路间仅共享当前游戏局面，附加线路仅本局有效。';
    $('setup-api-check').textContent = routes.length === 1 ? '检查连接' : '检查全部线路';
    revision++;
    $('setup-api-status').textContent = '';
  }
  routeSelect.onchange = () => {capture();current().index=Number(routeSelect.value);renderRoute();};
  $('setup-api-add').onclick = () => {
    capture();
    const profile = current();
    if (profile.routes.length >= 4) return;
    profile.index = profile.routes.push({...DEFAULT,sourceIndex:null}) - 1;
    renderRoute();
    $('setup-api-url').focus();
  };
  $('setup-api-remove').onclick = () => {
    const profile = current();
    if (!profile.index) return;
    profile.routes.splice(profile.index,1);
    profile.index = 0;
    renderRoute();
  };
  $('setup-api-url').addEventListener('change', () => {
    const previous = current()?.routes[current().index];
    if (previous?.apiKey && previous.baseUrl && $('setup-api-url').value.trim() !== previous.baseUrl.trim()) {
      $('setup-api-key').value = '';
      $('setup-api-status').textContent = '接口地址已更改，请重新填写该线路密钥。';
    }
    const url = $('setup-api-url').value.trim().replace(/\/+$/, '');
    if (/\/messages$/.test(url) || /^https:\/\/api\.anthropic\.com(?:\/v1)?$/.test(url)) $('setup-api-protocol').value = 'messages';
    else if (/\/responses$/.test(url)) $('setup-api-protocol').value = 'responses';
    else if (/\/chat\/completions$/.test(url)) $('setup-api-protocol').value = 'chat-completions';
    protocolFields();
  });
  function sync() {
    const seat=ctx.seat();
    if(!Number.isInteger(seat)||!ctx.isApi(seat)){
      capture();root.hidden=true;activeSeat=null;$('setup-api-key').value='';return;
    }
    if(activeSeat!==seat){
      capture();activeSeat=seat;
      if(!profiles.has(seat)) profiles.set(seat,loadSeat(seat));
      renderRoute();
    }
    root.hidden=false;
    if(!ctx.available()){$('setup-api-status').textContent='当前后台尚未加载模型 API 功能。请保留当前对局，在下次完整启动游戏后使用；只刷新界面无法更新后台。';$('setup-api-check').disabled=true;$('setup-api-launch').disabled=true;}
    else if(!busy){$('setup-api-check').disabled=false;$('setup-api-launch').disabled=false;}
  }
  root.addEventListener('input', () => {
    revision++;
    if(ctx.available()) $('setup-api-status').textContent = '';
  });
  root.querySelectorAll('input,select').forEach(input=>input.addEventListener('change',capture));
  $('setup-api-model').addEventListener('change',()=>{
    ctx.name($('setup-api-model').value);
    const index = current()?.index;
    if (routeSelect.options[index]) routeSelect.options[index].text = (index ? '线路 '+(index+1) : '主线路')+' · '+$('setup-api-model').value;
  });
  async function run(start) {
    if(busy)return;
    const seat=activeSeat;
    let submitted=revision;
    busy=true;$('setup-api-check').disabled=true;$('setup-api-launch').disabled=true;
    try {
      if(!ctx.available())throw Error('请在下次完整启动游戏后使用模型 API 接入。');
      capture();
      if(seat===null)throw Error('请先选择模型 API 席位。');
      const profile = current();
      const [primary,...alternates] = profile.routes;
      const config = {...primary, alternates, routing:profile.routing};
      const request={seat,provider:'api',rounds:ctx.rounds?.()??null,api:config,...(ctx.keepKey?{keepExistingKey:true}:{})};
      const missing=profile.routes.findIndex(row=>!row.baseUrl.trim()||!row.model.trim());
      if(missing>=0){profile.index=missing;renderRoute();submitted=revision;throw Error('请填写线路 '+(missing+1)+' 的接口地址和模型名称。');}
      $('setup-api-status').textContent=start?'正在接入 API 玩家…':'正在检查鉴权和工具调用…';
      if(start){
        await ctx.prepare(seat);
        if(activeSeat!==seat || submitted!==revision || !root.isConnected)return;
        if(ctx.launch)await ctx.launch(request);else await ctx.api('lobby/agent/start',request);
        await ctx.refresh();
        if(activeSeat===seat && submitted===revision)$('setup-api-status').textContent=ctx.started?'已重新接入。':'已启动，连接就绪后开启纪元。';
      } else {
        await ctx.api('lobby/agent/check',request);
        if(activeSeat===seat && submitted===revision)$('setup-api-status').textContent='连接成功，'+profile.routes.length+' 条线路均支持工具调用。';
      }
    }catch(error){if(activeSeat===seat && submitted===revision){$('setup-api-status').textContent=error.message;ctx.toast(error.message,true);}}
    finally{busy=false;$('setup-api-check').disabled=!ctx.available();$('setup-api-launch').disabled=!ctx.available();}
  }
  $('setup-api-check').onclick=()=>run(false);$('setup-api-launch').onclick=()=>run(true);
  return {sync,capture};
}
