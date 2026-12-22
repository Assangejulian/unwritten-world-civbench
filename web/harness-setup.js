// The game configures the local MCP connection; model choice stays with its client.
export function mountHarnessSetup(root, ctx) {
  root.className = 'setup-harness'; root.hidden = true;
  root.innerHTML = `
    <div class="setup-harness-actions">
      <select id="setup-harness" aria-label="MCP 客户端"><option value="">正在查找客户端…</option></select>
      <button type="button" id="setup-harness-bind" class="button-primary" hidden>配置连接</button>
      <button type="button" id="setup-harness-more" class="button-secondary" aria-expanded="false" aria-controls="setup-harness-options">更多</button>
    </div>
    <p id="setup-harness-status" role="status" aria-live="polite"></p>
    <textarea id="setup-harness-fallback" aria-label="开局指令" rows="4" readonly hidden></textarea>
    <div id="setup-harness-options" hidden>
      <div class="setup-harness-actions">
        <select id="setup-harness-scope" aria-label="会话配置" hidden><option value="isolated">独立会话</option><option value="shared">默认配置</option></select>
        <button type="button" id="setup-harness-configure" class="button-secondary">仅配置</button>
        <button type="button" id="setup-harness-refresh" class="button-secondary">刷新客户端</button>
        <button type="button" id="setup-harness-open" class="button-secondary">打开客户端</button>
        <button type="button" id="setup-harness-unbind" class="button-secondary" hidden>解除</button>
      </div>
      <div class="setup-harness-workspace" hidden>
        <input id="setup-harness-workspace" aria-label="独立会话工作目录" readonly>
        <button type="button" id="setup-harness-copy" class="button-secondary">复制目录</button>
      </div>
    </div>
    <button type="button" id="setup-harness-prompt" class="button-secondary" hidden>复制开局指令</button>`;
  const $ = id => root.querySelector('#' + id), choices = new Map(), messages = new Map(), scopes = new Map(), instances = new Map(), directories = new Map();
  let clients = [], scanned = false, scanning = false, busy = false, scanMessage = '', disposed = false, openRescanTimer = null, lastScanSilent = false;
  const choice = () => clients.find(client => client.id === choices.get(ctx.seat()));
  const key = (seat, client) => seat + ':' + client?.id;
  const scope = (seat, client) => scopes.get(key(seat,client)) || (client?.canIsolate && client.seat !== seat ? 'isolated' : 'shared');
  const boundInstance = (seat, client) => client?.instances?.find(row => row.seat === seat);
  const preference = 'hex.mcp.lastClient';
  let lastClient = '', panelSeat, failedCopy, lastScanAt = 0;
  try {lastClient = localStorage.getItem(preference) || '';} catch {}
  function expand(show) {
    $('setup-harness-options').hidden = !show;
    $('setup-harness-more').textContent = show ? '收起' : '更多';
    $('setup-harness-more').setAttribute('aria-expanded', String(show));
  }
  $('setup-harness-more').onclick = () => {expand($('setup-harness-options').hidden); sync();};
  $('setup-harness-fallback').onclick = event => event.currentTarget.select();
  async function copyPrompt(seat) {
    const prompt = `请使用 civbench_game 调用 game_session，确认 seat 为 ${seat}（文明 ${seat+1}），不符就停下告诉我。已知实际模型名时一并上报。只控制这个席位，未开局或未轮到时用 game_events 等待。轮到你时调用 game_options(summary_limit=4)，完成决策后结束回合。暂停、淘汰或结局时停下。`;
    return copyText(seat, prompt, '开局指令', '新对话');
  }
  async function copyText(seat, text, label, target) {
    const clientKey = key(seat, choice());
    try {
      await navigator.clipboard.writeText(text);
      failedCopy = undefined;
      return true;
    } catch {
      failedCopy = {clientKey, target, label, text};
      return false;
    }
  }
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
    finally {scanning = false; lastScanAt = Date.now(); if (!disposed) sync();}
  }
  function sync() {
    if (disposed) return;
    const seat = ctx.seat(), visible = Number.isInteger(seat) && ctx.isMcp(seat);
    root.hidden = !visible;
    if (!visible) return;
    if (panelSeat !== seat) {panelSeat = seat; expand(false);}
    if (!scanned && !scanning) void scan();
    const bound = clients.find(client => client.seat === seat || boundInstance(seat,client));
    if (!choices.has(seat)) {
      // A suggestion never writes a profile or starts a process. Prefer dedicated projects.
      const eligible = clients.filter(client => client.canIsolate);
      const suggested = bound || eligible.find(client => client.id === lastClient)
        || eligible.find(client => client.running && client.canOpenWorkspace)
        || eligible.find(client => client.canOpenWorkspace) || eligible.find(client => client.running)
        || (eligible.length === 1 ? eligible[0] : null);
      if (suggested) choices.set(seat,suggested.id);
    }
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
    if (instance) {
      instances.set(key(seat,client),instance.id);
      if (instance.workspace) directories.set(key(seat,client),instance.workspace);
    }
    $('setup-harness-scope').hidden = !client?.canIsolate;
    $('setup-harness-scope').value = isolated ? 'isolated' : 'shared';
    $('setup-harness-scope').querySelector('[value="shared"]').disabled = ['manual','workspace'].includes(client?.setup);
    const quick = isolated && client?.canOpenWorkspace;
    const terminal = isolated && client?.terminal;
    const conn = ctx.connection?.();
    // Raw seat requests also count as network activity, but do not identify an MCP client.
    const ready = conn?.state === 'connected' && conn.client && (isolated ? instance : client?.seat === seat);
    $('setup-harness-bind').textContent = busy ? '处理中…' : quick ? (instance && conn ? '打开项目' : '配置并打开')
      : terminal ? (instance ? '复制启动命令' : '配置并复制') : client?.setup === 'patch' ? '生成接入补丁' : manualBindable ? '更新绑定连接' : '配置连接';
    $('setup-harness-bind').title = quick ? '配置独立会话，复制开局指令并打开项目' : terminal ? '复制 ' + terminal + ' 启动命令' : '';
    $('setup-harness-configure').hidden = !quick && !terminal;
    $('setup-harness-configure').disabled = busy;
    ctx.manual.hidden = configurable || !scanned;
    ctx.readiness.hidden = configurable || !scanned;
    $('setup-harness-bind').hidden = !canBind;
    if (ctx.bindFileBtn) {
      ctx.bindFileBtn.hidden = !client || isolated || client.setup !== 'manual';
      ctx.bindFileBtn.textContent = client?.hasBinding ? '复制持久绑定配置' : '生成持久绑定（配一次复用）';
      ctx.bindFileBtn.disabled = busy;
    }
    $('setup-harness-open').hidden = quick || !client?.canOpen;
    $('setup-harness-unbind').hidden = !client || !(isolated ? instance : client.seat === seat);
    const directory = isolated && instance && directories.get(key(seat,client));
    $('setup-harness-workspace').parentElement.hidden = !directory;
    $('setup-harness-workspace').value = directory || '';
    $('setup-harness-prompt').hidden = !(directory || client?.seat === seat) || (ready && conn.client?.toolUsed && $('setup-harness-options').hidden);
    $('setup-harness-prompt').disabled = busy;
    const recovery = failedCopy?.clientKey === key(seat,client) ? failedCopy : null;
    const fallback = $('setup-harness-fallback');
    fallback.hidden = !recovery;
    if (fallback.value !== (recovery?.text || '')) fallback.value = recovery?.text || '';
    fallback.setAttribute('aria-label',recovery?.label || '开局指令');
    $('setup-harness').disabled = busy;
    $('setup-harness-refresh').disabled = busy || scanning;
    $('setup-harness-scope').disabled = busy;
    $('setup-harness-bind').disabled = busy;
    $('setup-harness-open').disabled = busy || !client?.canOpen;
    $('setup-harness-unbind').disabled = busy;
    const runningHint = !client && clients.some(c => c.running)
      ? '检测到运行中的客户端：' + clients.filter(c => c.running).map(c => c.name).join('、') + '，可在上方下拉框选择一键接入。'
      : '';
    const connectedHint = ready
      ? `${client?.name || conn.client?.name || 'MCP'} 已连接 · ${conn.client?.toolUsed ? '游戏工具已响应' : '等待首次调用，请在新对话中发送开局指令'}`
      : '';
    const fallbackHint = client
      ? (configurable
          ? (quick ? '将复制开局指令并打开独立项目。' : terminal ? '将复制 ' + terminal + ' 启动命令。' : isolated ? '为此文明生成独立工作目录，在客户端打开后新建对话。' : '在客户端选择模型并新建对话，启用 CivBench MCP。')
          : manualBindable
            ? '已检测到持久绑定文件，点击「更新绑定连接」即可将此文明写入绑定文件并自动接入。'
            : '已发现客户端，请使用手动配置；推荐点下方「生成持久绑定（配一次复用）」，以后开新局一键更新即可。')
      : runningHint;
    const copyHint = recovery ? '点击下方' + recovery.label + '全选，复制到 ' + recovery.target + '。' : '';
    $('setup-harness-status').textContent = copyHint || connectedHint || (scanning && !lastScanSilent ? '正在扫描客户端…' : '') || scanMessage || messages.get(seat) || (!isolated && client?.configError ? '客户端 MCP 配置文件 JSON 语法有误，请先修复后再配置。' : '') || fallbackHint;
  }
  $('setup-harness-refresh').onclick = () => { void scan({silent: false}); sync(); };
  $('setup-harness').onchange = () => {
    if ($('setup-harness').value === '_scan') {void scan({silent: false}); sync(); return;}
    choices.set(ctx.seat(), $('setup-harness').value);
    failedCopy = undefined;
    messages.delete(ctx.seat());
    if (ctx.exportBox) { ctx.exportBox.textContent = ''; ctx.exportBox.hidden = true; }
    const client = choice();
    if (client) ctx.name(client.name);
    sync();
  };
  $('setup-harness-scope').onchange = () => {
    scopes.set(key(ctx.seat(),choice()),$('setup-harness-scope').value);
    failedCopy = undefined;
    messages.delete(ctx.seat());sync();
  };
  async function run(operation) {
    if (busy || !choice()) return;
    const seat = ctx.seat(), client = choice(); busy = true; sync();
    const isolated = scope(seat,client) === 'isolated', instance = instances.get(key(seat,client));
    const manualBindable = !isolated && client.setup === 'manual' && !!client.hasBinding;
    const current = () => !disposed && seat === ctx.seat() && ctx.isMcp(seat) && choice()?.id === client.id;
    try {
      if (operation === 'bind' || operation === 'quick') {
        await ctx.prepare();
        if (!current()) return;
        const result = await ctx.api('lobby/harness/bind', {seat, harness: client.id, ...(isolated ? {isolated:true, ...(instance ? {instance} : {})} : manualBindable ? {bindingOnly:true} : {})});
        if (result.instance) instances.set(key(seat,client),result.instance);
        if (result.workspace) directories.set(key(seat,client),result.workspace);
        messages.set(seat, result.message);
        if (result.instance) {
          lastClient = client.id;
          try { localStorage.setItem(preference,client.id); } catch {}
        }
        if (operation === 'quick' && result.instance && client.terminal && result.launchCommand && current()) {
          if (await copyText(seat,result.launchCommand,'启动命令',client.terminal)) {
            messages.set(seat,'启动命令已复制。在 ' + client.terminal + ' 中粘贴运行，再复制开局指令。');
          }
          if (current()) expand(false);
        } else if (operation === 'quick' && result.instance && client.canOpenWorkspace && current()) {
          const copied = await copyPrompt(seat);
          if (current()) {
            try {
              await ctx.api('lobby/harness/open',{harness:client.id,seat,instance:result.instance});
              messages.set(seat,'独立会话已配置。' + (copied ? '在新对话中粘贴并发送开局指令。' : '请复制下方指令。'));
              if (current()) expand(false);
            } catch {
              messages.set(seat,'独立会话已配置，未能打开项目。请在客户端打开下方目录。');
              if (current()) expand(true);
            }
          }
        } else if (result.workspace && current()) expand(true);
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
        if (operation === 'unbind') {messages.set(seat, '已解除文明绑定。');failedCopy=undefined;directories.delete(key(seat,client));instances.delete(key(seat,client));}
      }
      if (operation !== 'open') {await scan({silent: false}); await ctx.refresh();}
      else {clearTimeout(openRescanTimer); openRescanTimer = setTimeout(() => autoScan(), 2000);}
    } catch (error) {messages.set(seat, error.message); ctx.toast(error.message, true);}
    finally {busy = false; sync();}
  }
  $('setup-harness-bind').onclick = () => run((choice()?.canOpenWorkspace || choice()?.terminal) && scope(ctx.seat(),choice()) === 'isolated' ? 'quick' : 'bind');
  $('setup-harness-configure').onclick = () => run('bind');
  if (ctx.bindFileBtn) ctx.bindFileBtn.onclick = () => run('bindFile');
  $('setup-harness-open').onclick = () => run('open');
  $('setup-harness-unbind').onclick = () => run('unbind');
  $('setup-harness-copy').onclick = async () => {
    try {await navigator.clipboard.writeText($('setup-harness-workspace').value);messages.set(ctx.seat(),'工作目录已复制。');}
    catch { $('setup-harness-workspace').select();messages.set(ctx.seat(),'请复制已选中的工作目录。');}
    sync();
  };
  $('setup-harness-prompt').onclick = async () => {
    const seat = ctx.seat();
    if (await copyPrompt(seat)) {
      messages.set(seat,'开局指令已复制，请粘贴到该工作区的新对话。');
      ctx.toast('开局指令已复制');
    }
    sync();
    if (!$('setup-harness-fallback').hidden) $('setup-harness-fallback').select();
  };
  const autoScan = () => {
    if (!disposed && !document.hidden && !root.hidden && !root.closest('[hidden]') && !busy && !scanning) void scan({silent: true});
  };
  const onFocus = () => autoScan();
  const onVisibility = () => { if (!document.hidden) autoScan(); };
  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onVisibility);
  const unsubDesktopFocus = window.desktopGame?.onFocus?.(() => autoScan());
  // Seat heartbeats update separately. Process discovery is only useful while choosing a client.
  const pollTimer = setInterval(() => {
    if (ctx.connection?.()?.state !== 'connected' && document.activeElement !== $('setup-harness')) autoScan();
  }, 12000);
  const onShow = () => {if (Date.now() - lastScanAt > 5000) autoScan();};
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
