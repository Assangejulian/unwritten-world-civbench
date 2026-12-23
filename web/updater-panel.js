const MB = 1024 * 1024;
const fmtMb = bytes => bytes > 0 ? bytes < MB ? Math.ceil(bytes / 1024) + ' KiB' : (bytes / MB).toFixed(2) + ' MiB' : '—';
const fmtDate = iso => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString('zh-CN', {hour12: false});
};
const modeLabel = mode => mode === 'release' ? '桌面发行版（支持一键覆写重启）' : mode === 'git' ? 'Git 源码仓库' : '独立源码目录';
const sourceBadge = s => {
  if (s.status === 'available') return {cls: 'ok', text: `可用 · ${s.latencyMs ?? 0} ms`};
  if (s.status === 'standby') return {cls: 'standby', text: '备用待命'};
  if (s.status === 'unavailable') return {cls: 'bad', text: '不可达'};
  return {cls: 'idle', text: '未探测'};
};

export function mountUpdaterPanel(host, {api, toast, esc, onBadgeChange}) {
  let disposed = false;
  let state = null;
  let checking = false;
  let busyAction = false;
  let pollTimer = 0;

  const stopPoll = () => {
    if (pollTimer) { clearTimeout(pollTimer); pollTimer = 0; }
  };

  const schedulePoll = () => {
    stopPoll();
    if (disposed || !state) return;
    if (['checking', 'downloading', 'verifying', 'extracting'].includes(state.stage)) {
      pollTimer = setTimeout(async () => {
        if (disposed) return;
        try {
          state = await api('update/status');
          onBadgeChange?.(!!state?.updateAvailable);
          render();
          if (state.stage === 'ready') toast('更新包已校验并解压就绪，可以点击「立即应用并重启」。');
          else if (state.stage === 'error' && state.error) toast(state.error, true);
        } catch {}
        schedulePoll();
      }, 450);
    }
  };

  const openReleasePage = url => {
    if (!url) return;
    if (window.desktopGame?.openReleaseUrl) {
      void window.desktopGame.openReleaseUrl(url).catch(err => toast(err.message, true));
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const runCheck = async (probeAll = false) => {
    if (disposed || checking) return;
    checking = true;
    render();
    try {
      state = await api('update/check', {probeAll});
      onBadgeChange?.(!!state?.updateAvailable);
    } catch (err) {
      toast('检查更新失败：' + err.message, true);
    } finally {
      checking = false;
      if (!disposed) { render(); schedulePoll(); }
    }
  };

  const render = () => {
    if (disposed) return;
    if (!state) {
      host.innerHTML = '<div class="upd-shell"><p class="upd-note">正在读取本地版本与更新源状态…</p></div>';
      return;
    }
    const local = state.local || {};
    const latest = state.latest || null;
    const sources = Array.isArray(state.sources) ? state.sources : [];
    const active = ['checking', 'downloading', 'verifying', 'extracting'].includes(state.stage);
    const hasOperator = !!sessionStorage.getItem('hex-civ-host');
    const prog = state.progress;
    const pct = prog?.percent != null ? prog.percent : 0;
    const speedMb = prog?.speedBps ? (prog.speedBps / MB).toFixed(2) + ' MiB/s' : '';
    const stageText = {
      idle: state.updateAvailable ? '发现新版本' : latest ? '当前已是最新' : '等待检查',
      checking: '正在探测更新源…',
      downloading: `正在从 ${state.activeSource === 'atomgit' ? 'AtomGit / GitCode' : 'GitHub'} 下载更新包…`,
      verifying: '正在校验 SHA-256 完整性…',
      extracting: latest?.delta ? '正在核对本地文件并准备增量更新…' : '正在校验路径并解压更新包…',
      ready: `更新包 ${state.staged?.tag || ''} 已就绪，可安全覆盖安装（将自动保留 saves/ 存档）`,
      applying: '正在保存当前对局并重启应用更新…',
      error: state.error || '更新过程中发生错误',
    }[state.stage] || state.stage;

    const currentLabel = local.installedTag ? `${local.installedTag}（v${local.version}）` : `v${local.version}`;
    const fallbackBanner = state.fallbackNotice
      ? `<div class="upd-banner warn">${esc(state.fallbackNotice)}</div>`
      : state.fallbackUsed
        ? `<div class="upd-banner warn">GitHub 主源当前不可用（${esc(state.fallbackReason || '连接失败')}），已自动切换至 <strong>AtomGit / GitCode</strong> 备用镜像。</div>`
        : '';

    const releaseUrl = latest?.htmlUrl || sources.find(s => s.id === state.selectedSource)?.webUrl || sources[0]?.webUrl || '';
    const canDownload = Boolean(latest && !latest.currentOnly && state.selectedSource && !active && state.stage !== 'applying' && hasOperator && (state.updateAvailable || state.stage === 'error' || !local.installedTag));
    const canReDownload = Boolean(latest && !latest.currentOnly && state.selectedSource && !active && state.stage !== 'applying' && hasOperator && !canDownload);
    const canApply = Boolean(state.stage === 'ready' && state.staged && state.canAutoApply && hasOperator);
    const canSyncGit = Boolean(state.canGitSync && !active && state.stage !== 'applying' && hasOperator);

    host.innerHTML = `<div class="upd-shell">
      <section class="upd-summary">
        <div><small>当前版本</small><strong>${esc(currentLabel)}</strong><span>${esc(modeLabel(local.mode))}${local.gitCommit ? ' · #' + esc(local.gitCommit) : ''}</span></div>
        <div><small>最新版本</small><strong>${latest ? esc(latest.tag) : '暂未获取'}</strong><span>${latest ? esc(fmtDate(latest.publishedAt)) : '请点击重新检查'}</span></div>
        <div class="upd-summary-actions">
          <button type="button" class="button-secondary" data-upd-check ${checking || active ? 'disabled' : ''}>${checking ? '探测中…' : '双源测速检查'}</button>
        </div>
      </section>

      ${fallbackBanner}
      ${state.stage === 'error' && state.error ? `<div class="upd-banner err">${esc(state.error)}</div>` : ''}

      <section class="upd-sources">
        <h3>更新源探测（优先 GitHub，不可用自动切 AtomGit）</h3>
        <div class="upd-source-grid">
          ${sources.map(s => {
            const b = sourceBadge(s);
            const chosen = state.selectedSource === s.id;
            const detail = s.status === 'available'
              ? `版本 ${esc(s.latestTag || '—')} · 下载通道正常${chosen ? ' · 已选定' : ''}`
              : s.status === 'standby'
                ? esc(s.message || '备用源待命')
                : esc(s.error || '未连接');
            return `<article class="upd-source-card ${chosen ? 'chosen' : ''}" data-upd-source="${esc(s.id)}">
              <div class="upd-source-top"><strong>${esc(s.label)}</strong><em class="upd-pill ${b.cls}">${esc(b.text)}</em></div>
              <p>${detail}</p>
            </article>`;
          }).join('')}
        </div>
      </section>

      ${latest ? `<section class="upd-release">
        <div class="upd-release-head">
          <div>
            <h3>${esc(latest.name || latest.tag)}</h3>
            <small>${latest.currentOnly ? '已安装' : `${latest.delta ? '增量更新' : '完整包'} · ${esc(fmtMb(latest.assetSize))}`}${latest.delta && latest.fullSize ? '　完整包 ' + esc(fmtMb(latest.fullSize)) : ''}${latest.sha256 ? ' · SHA-256：' + esc(latest.sha256.slice(0, 16)) + '…' : ''}</small>
          </div>
          ${state.updateAvailable ? '<span class="upd-pill ok">有可用更新</span>' : '<span class="upd-pill standby">版本已匹配</span>'}
        </div>
        <pre class="upd-notes">${esc(latest.body?.trim() || '本次发布未附带更新说明。')}</pre>
      </section>` : ''}

      ${(active || state.stage === 'ready' || state.stage === 'applying') ? `<section class="upd-progress">
        <div class="upd-progress-row"><strong>${esc(stageText)}</strong><span>${prog?.totalFiles ? `${pct}% · ${prog.checkedFiles} / ${prog.totalFiles}` : prog?.totalBytes ? `${pct}% · ${fmtMb(prog.downloadedBytes)} / ${fmtMb(prog.totalBytes)}${speedMb ? ' · ' + speedMb : ''}` : ''}</span></div>
        <progress max="100" value="${pct}"></progress>
      </section>` : ''}

      <footer class="upd-footer">
        <p class="upd-note">更新时会自动暂停并写入 <code>saves/autosave.json</code>，且完整保留 <code>saves/</code> 与 <code>logs/</code> 目录。${!hasOperator ? ' 当前网页会话未携带主机令牌，请使用桌面客户端或主机窗口执行下载安装。' : local.applyBlockReason ? ' ' + esc(local.applyBlockReason) : ''}</p>
        <div class="upd-actions">
          ${active ? '<button type="button" class="button-secondary" data-upd-cancel>取消下载</button>' : ''}
          ${canApply ? '<button type="button" class="button-primary" data-upd-apply>立即应用并重启</button>' : ''}
          ${canDownload && !canApply ? `<button type="button" class="button-primary" data-upd-download>${latest.delta ? '下载增量包' : '下载完整包'}${state.selectedSource === 'atomgit' ? '（AtomGit）' : '（GitHub）'}</button>` : ''}
          ${canDownload && !canApply && latest.delta && latest.fullSize ? '<button type="button" class="button-secondary" data-upd-redownload>改用完整包</button>' : ''}
          ${canReDownload ? '<button type="button" class="button-secondary" data-upd-redownload>重新下载当前版本</button>' : ''}
          ${canSyncGit ? '<button type="button" class="button-primary" data-upd-git>同步公开 Git 源码并编译</button>' : ''}
          ${releaseUrl ? '<button type="button" class="button-secondary" data-upd-open>打开发布页</button>' : ''}
        </div>
      </footer>
    </div>`;

    host.querySelector('[data-upd-check]')?.addEventListener('click', () => void runCheck(true));
    host.querySelector('[data-upd-open]')?.addEventListener('click', () => openReleasePage(releaseUrl));
    host.querySelector('[data-upd-cancel]')?.addEventListener('click', async () => {
      try { state = await api('update/cancel', {}); render(); }
      catch (err) { toast(err.message, true); }
    });
    const triggerDownload = async force => {
      if (busyAction) return;
      busyAction = true;
      try {
        state = await api('update/download', {force});
        render();
        schedulePoll();
      } catch (err) {
        toast('启动下载失败：' + err.message, true);
      } finally {
        busyAction = false;
      }
    };
    host.querySelector('[data-upd-download]')?.addEventListener('click', () => void triggerDownload(false));
    host.querySelector('[data-upd-redownload]')?.addEventListener('click', () => void triggerDownload(true));
    host.querySelector('[data-upd-git]')?.addEventListener('click', async () => {
      if (busyAction) return;
      busyAction = true;
      toast('正在从公开仓库拉取源码并重新编译…');
      try {
        const res = await api('update/sync-git', {});
        state = await api('update/status');
        onBadgeChange?.(false);
        render();
        toast(res.message || '源码已同步。');
      } catch (err) {
        toast(err.message, true);
        state = await api('update/status').catch(() => state);
        render();
      } finally {
        busyAction = false;
      }
    });
    host.querySelector('[data-upd-apply]')?.addEventListener('click', async () => {
      if (busyAction) return;
      busyAction = true;
      try {
        const desktop = window.desktopGame ? await window.desktopGame.state().catch(() => null) : null;
        const waitPids = desktop?.pid ? [desktop.pid] : [];
        const relaunchMode = desktop?.desktop ? 'desktop' : 'browser';
        await api('update/apply', {relaunchMode, waitPids});
        state = {...state, stage: 'applying'};
        render();
        toast('正在保存进度并应用更新，游戏即将自动重启…');
        if (window.desktopGame?.finishUpdateExit) {
          setTimeout(() => void window.desktopGame.finishUpdateExit(), 200);
        }
      } catch (err) {
        toast('应用更新失败：' + err.message, true);
      } finally {
        busyAction = false;
      }
    });
  };

  void (async () => {
    try {
      state = await api('update/status');
      onBadgeChange?.(!!state?.updateAvailable);
      render();
      schedulePoll();
      const stale = !state?.checkedAt || (Date.now() - Date.parse(state.checkedAt) > 60_000);
      if (stale && !['downloading', 'verifying', 'extracting', 'ready', 'applying'].includes(state?.stage)) {
        await runCheck(false);
      }
    } catch (err) {
      if (!disposed) host.innerHTML = `<p class="driver-error">${esc(err.message)}</p>`;
    }
  })();

  return () => {
    disposed = true;
    stopPoll();
  };
}
