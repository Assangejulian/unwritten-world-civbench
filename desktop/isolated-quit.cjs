async function confirmIsolatedQuit({url, operatorLink, stopsServer, window, dialog, fetch = globalThis.fetch}) {
  // An attached server is not stopped by closing this window.
  if (!stopsServer) return true;
  const askUnknown = async () => {
    const {response} = await dialog.showMessageBox(window,{
      type:'warning',title:'无法确认保存状态',message:'无法确认隔离对局是否已保存。',
      detail:'直接退出可能丢失未保存进度。',buttons:['不保存退出','取消'],defaultId:1,cancelId:1
    });
    return response === 0;
  };
  const cap = operatorLink ? new URL(operatorLink).hash.slice('#setup='.length) : '';
  if (!cap) return askUnknown();
  const headers = {Authorization:'Bearer '+cap};
  const request = async (route, body, timeout) => {
    const response = await fetch(url+'api/lobby'+route,{
      headers:body===undefined ? headers : {...headers,'Content-Type':'application/json'},
      ...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)}),
      signal:AbortSignal.timeout(timeout)
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error||'HTTP '+response.status);
    return data;
  };
  let lobby;
  try {lobby = await request('',undefined,1500);}
  catch {return askUnknown();}
  if (!lobby || typeof lobby.started !== 'boolean' || typeof lobby.prepared !== 'boolean') return askUnknown();
  if (!lobby.started && !lobby.prepared) return true;
  if (typeof lobby.match_id !== 'string' || !lobby.match_id || lobby.started && typeof lobby.unsaved !== 'boolean') return askUnknown();
  try {
    if (lobby.started && lobby.unsaved) {
      const {response} = await dialog.showMessageBox(window,{
        type:'warning',title:'未保存的隔离对局',message:`当前隔离对局（第 ${lobby.turn} 回合）尚未保存。`,
        detail:'直接退出会丢失未保存进度。',buttons:['保存并退出','不保存退出','取消'],defaultId:0,cancelId:2
      });
      if (response === 1) return true;
      if (response !== 0) return false;
      const saved = await request('/save-local',{label:'退出前保存',match_id:lobby.match_id},8000);
      if (!saved.ok || !saved.file || saved.match_id !== lobby.match_id) throw Error('未收到本地存档回执。');
    }
    // The world might have advanced while the write or dialog was in flight.
    // Only a confirmed, same-version end permits an automatic shutdown.
    const ended = await request('/end',{requireSaved:true,match_id:lobby.match_id},8000);
    if (!ended.ended) throw Error('未能确认隔离对局已安全结束。');
    return true;
  } catch (error) {
    dialog.showErrorBox('无法安全退出',error.message);
    return false;
  }
}
module.exports={confirmIsolatedQuit};
