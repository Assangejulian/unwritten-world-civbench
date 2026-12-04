// The game configures the local MCP connection; model choice stays with its client.
export function mountHarnessSetup(root, ctx) {
  root.className = 'setup-harness'; root.hidden = true;
  root.innerHTML = '<div class="setup-harness-actions"><select id="setup-harness" aria-label="MCP 客户端"><option value="">手动配置</option></select><button type="button" id="setup-harness-refresh" class="button-secondary" title="重新扫描正在运行的 MCP 客户端">刷新客户端</button><select id="setup-harness-scope" aria-label="会话配置" hidden><option value="isolated">独立会话</option><option value="shared">默认配置</option></select><button type="button" id="setup-harness-bind" class="button-primary">配置连接</button><button type="button" id="setup-harness-open" class="button-secondary">打开客户端</button><button type="button" id="setup-harness-unbind" class="button-secondary" hidden>解除</button></div><div class="setup-harness-workspace" hidden><input id="setup-harness-workspace" aria-label="独立会话工作目录" readonly><button type="button" id="setup-harness-copy" class="button-secondary">复制目录</button></div><p id="setup-harness-status" role="status" aria-live="polite"></p>';
  const $ = id => root.querySelector('#' + id), choices = new Map(), messages = new Map(), scopes = new Map(), instances = new Map(), directories = new Map();
  let clients = [], scanned = false, scanning = false, busy = false, scanMessage = '', disposed = false, openRescanTimer = null, lastScanSilent = false;
  const choice = () => clients.find(client => client.id === choices.get(ctx.seat()));
  const key = (seat, client) => seat + ':' + client?.id;
  const scope = (seat, client) => scopes.get(key(seat,client)) || (client?.canIsolate && client.seat !== seat ? 'isolated' : 'shared');
  const boundInstance = (seat, client) => client?.instances?.find(row => row.seat === seat);
  async function scan({silent = false} = {}) {
    if (scanning || disposed) return;
    scanning = true;
    lastScanSilent = silent;
    if (!silent) scanMessage = '';
    try {
      const result = await ctx.api('lobby/harness/scan', {});
      if (!Array.isArray(result.clients)) throw Error('客户端扫描返回格式无效。');
      clients = result.clients; scanned = true;
      if (!clients.length) {
        if (!silent || !scanMessage) scanMessage = '未发现支持的客户端；可打开客户端后重新扫描，或使用手动配置。';
      } else {
        scanMessage = '';
      }
    }
    catch (error) {
      scanned = true;
      if (!silent || !scanMessage) {
        scanMessage = /Unknown.*route|尚未加载/i.test(error.message)
          ? '当前后台尚未加载自动配置，请完整重启游戏。'
          : '扫描失败：' + (error.message || '请重新扫描。');
      }
    }
    finally {scanning = false; if (!disposed) sync();}
  }
  function sync() {
    if (disposed) return;
    const seat = ctx.seat(), visible = Number.isInteger(seat) && ctx.isMcp(seat);
    root.hidden = !visible;
    if (!visible) return;
    if (!scanned && !scanning) void scan();
    const bound = clients.find(client => client.seat === seat || boundInstance(seat,client));
    if (!choices.has(seat) && bound) choices.set(seat, bound.id);
    const selected = choices.get(seat) || '';
    const options = [{id: '', name: scanning ? '正在扫描客户端…' : '手动配置'}, ...clients, {id: '_scan', name: '重新扫描…'}];
    const holdSelect = lastScanSilent && document.activeElement === $('setup-harness');
    if (!holdSelect && $('setup-harness').dataset.options !== JSON.stringify(options)) {
      $('setup-harness').replaceChildren(...options.map(client => new Option(client.name + (client.running ? ' · 运行中' : ''), client.id)));
      $('setup-harness').dataset.options = JSON.stringify(options);
      $('setup-harness').value = selected;
    } else if (!holdSelect || $('setup-harness').value === '_scan') {
      $('setup-harness').value = selected;
    }
    const client = choice();
    const isolated = scope(seat,client) === 'isolated';
    const manualBindable = !!client && !isolated && client.setup === 'manual' && !!client.hasBinding;
    const configurable = !!client && (isolated ? client.canIsolate : !['manual','workspace'].includes(client.setup));
    const canBind = configurable || manualBindable;
    const instance = boundInstance(seat,client);
    if (instance) instances.set(key(seat,client),instance.id);
    $('setup-harness-scope').hidden = !client?.canIsolate;
    $('setup-harness-scope').value = isolated ? 'isolated' : 'shared';
    $('setup-harness-scope').querySelector('[value="shared"]').disabled = ['manual','workspace'].includes(client?.setup);
    $('setup-harness-bind').textContent = client?.setup === 'patch' ? '生成接入补丁' : manualBindable ? '更新绑定连接' : '配置连接';
    ctx.manual.hidden = configurable;
    ctx.readiness.hidden = configurable;
    $('setup-harness-bind').hidden = !canBind;
    if (ctx.bindFileBtn) {
      ctx.bindFileBtn.hidden = !client || isolated || client.setup !== 'manual';
      ctx.bindFileBtn.textContent = client?.hasBinding ? '复制持久绑定配置' : '生成持久绑定（配一次复用）';
      ctx.bindFileBtn.disabled = busy;
    }
    $('setup-harness-open').hidden = !client || !client.canOpen;
    $('setup-harness-unbind').hidden = !client || !(isolated ? instance : client.seat === seat);
    const directory = isolated && directories.get(key(seat,client));
    $('setup-harness-workspace').parentElement.hidden = !directory;
    $('setup-harness-workspace').value = directory || '';
    $('setup-harness').disabled = busy;
    $('setup-harness-refresh').disabled = busy || scanning;
    $('setup-harness-scope').disabled = busy;
    $('setup-harness-bind').disabled = busy;
    $('setup-harness-open').disabled = busy || !client?.canOpen;
    $('setup-harness-unbind').disabled = busy;
    const conn = ctx.connection?.();
    const runningHint = !client && clients.some(c => c.running)
      ? '检测到运行中的客户端：' + clients.filter(c => c.running).map(c => c.name).join('、') + '，可在上方下拉框选择一键接入。'
      : '';
    const connectedHint = conn?.state === 'connected' && (isolated ? instance : client?.seat === seat)
      ? `已连接：${conn.client?.name || client?.name || 'MCP 客户端'}${conn.row?.displayName && conn.row.displayName !== '待识别' ? ' · 模型 ' + conn.row.displayName : ''}，可点击「开启纪元」。`
      : '';
    const fallbackHint = client
      ? (configurable
          ? (isolated ? '为此文明生成独立工作目录，在客户端打开后新建对话。' : '在客户端选择模型并新建对话，启用 CivBench MCP。')
          : manualBindable
            ? '已检测到持久绑定文件，点击「更新绑定连接」即可将此文明写入绑定文件并自动接入。'
            : '已发现客户端，请使用手动配置；推荐点下方「生成持久绑定（配一次复用）」，以后开新局一键更新即可。')
      : runningHint;
    $('setup-harness-status').textContent = scanning ? '正在扫描客户端…' : scanMessage || messages.get(seat) || connectedHint || (client?.configError ? '客户端 MCP 配置文件 JSON 语法有误，请先修复后再配置。' : '') || fallbackHint;
  }
  $('setup-harness-refresh').onclick = () => { void scan({silent: false}); sync(); };
  $('setup-harness').onchange = () => {
    if ($('setup-harness').value === '_scan') {void scan({silent: false}); sync(); return;}
    choices.set(ctx.seat(), $('setup-harness').value);
    messages.delete(ctx.seat());
    if (ctx.exportBox) { ctx.exportBox.textContent = ''; ctx.exportBox.hidden = true; }
    const client = choice();
    if (client) ctx.name(client.name);
    sync();
  };
  $('setup-harness-scope').onchange = () => {
    scopes.set(key(ctx.seat(),choice()),$('setup-harness-scope').value);
    messages.delete(ctx.seat());sync();
  };
  async function run(operation) {
    if (busy || !choice()) return;
    const seat = ctx.seat(), client = choice(); busy = true; sync();
    const isolated = scope(seat,client) === 'isolated', instance = instances.get(key(seat,client));
    const manualBindable = !isolated && client.setup === 'manual' && !!client.hasBinding;
    try {
      if (operation === 'bind') {
        await ctx.prepare();
        const result = await ctx.api('lobby/harness/bind', {seat, harness: client.id, ...(isolated ? {isolated:true, ...(instance ? {instance} : {})} : manualBindable ? {bindingOnly:true} : {})});
        if (result.instance) instances.set(key(seat,client),result.instance);
        if (result.workspace) directories.set(key(seat,client),result.workspace);
        messages.set(seat, result.message);
      } else if (operation === 'bindFile') {
        await ctx.prepare();
        const result = await ctx.api('lobby/harness/bind', {seat, harness: client.id, bindingOnly: true});
        const text = ctx.format?.value === 'toml' ? result.toml : result.json;
        let copied = false;
        if (text) {
          try { await navigator.clipboard.writeText(text); copied = true; } catch {}
          if (ctx.exportBox) { ctx.exportBox.textContent = copied ? '' : text; ctx.exportBox.hidden = copied; }
        }
        messages.set(seat, result.message + (copied ? '（持久配置已复制）' : '（请复制下方持久配置）'));
      } else {
        await ctx.api('lobby/harness/' + operation, {harness: client.id, ...(operation === 'unbind' && isolated ? {instance,seat} : {})});
        if (operation === 'unbind') {messages.set(seat, '已解除文明绑定。');directories.delete(key(seat,client));instances.delete(key(seat,client));}
      }
      if (operation !== 'open') {await scan({silent: false}); await ctx.refresh();}
      else {clearTimeout(openRescanTimer); openRescanTimer = setTimeout(() => autoScan(), 2000);}
    } catch (error) {messages.set(seat, error.message); ctx.toast(error.message, true);}
    finally {busy = false; sync();}
  }
  $('setup-harness-bind').onclick = () => run('bind');
  if (ctx.bindFileBtn) ctx.bindFileBtn.onclick = () => run('bindFile');
  $('setup-harness-open').onclick = () => run('open');
  $('setup-harness-unbind').onclick = () => run('unbind');
  $('setup-harness-copy').onclick = async () => {
    try {await navigator.clipboard.writeText($('setup-harness-workspace').value);messages.set(ctx.seat(),'工作目录已复制。');}
    catch { $('setup-harness-workspace').select();messages.set(ctx.seat(),'请复制已选中的工作目录。');}
    sync();
  };
  const autoScan = () => {
    if (!disposed && !document.hidden && !root.hidden && !busy && !scanning) void scan({silent: true});
  };
  const onFocus = () => autoScan();
  const onVisibility = () => { if (!document.hidden) autoScan(); };
  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onVisibility);
  const unsubDesktopFocus = window.desktopGame?.onFocus?.(() => autoScan());
  const pollTimer = setInterval(autoScan, 4000);
  const onShow = () => autoScan();
  const dispose = () => {
    disposed = true;
    clearInterval(pollTimer);
    clearTimeout(openRescanTimer);
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onVisibility);
    unsubDesktopFocus?.();
  };
  return {sync, onShow, dispose};
}
