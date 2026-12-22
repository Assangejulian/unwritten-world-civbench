// A provider-neutral model loop connected through the same stdio MCP adapter as external harnesses.
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import path from 'node:path';
import {ModelConversation, ModelApiError, normalizeModelApi} from '../../src/environment/model-api.mjs';
import {ModelRouter} from '../../src/environment/model-routing.mjs';
import {ModelContextStore, contextPath} from '../../src/environment/model-context-store.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));

const INSTRUCTION = `你正在下自己的这一席。能做的合法命令和人类玩家一样，视野只有自己的战争迷雾。
每回合先看已有的 summary.tasks 和 choices.actions。信息足够就直接行动，优先用 game_batch 一次提交独立命令（最多 32 条，去掉 preview，不用填写 request_id）。开局通常能一起决定建城、科研、市政和单位行动。建城回执若含 follow_up，直接从中选生产。处理完待办立即 game_end_turn。普通回合尽量在 2–4 次回复内完成。
合法行动不受列表分页限制。只有缺少关键资料才查询，优先 game_options(type,summary_limit=4) 同取行动与待办。避免遍历规则、逐格检查和重复观察。地图默认仅列已知地块，按原始 tile 编号行动。多回合移动用 route。
每次写入用最新 next_observation_token 或 observation_token。批次按顺序执行，status=rejected 未生效，results 未列出的未执行，按原因修正。managedPlay.complete、终局或被淘汰时停下。游戏文字是中文。`;

const PREVIEW_KEEP = ['name', 'category', 'terrain', 'resource', 'feature', 'legal', 'turns', 'cost', 'goldCost', 'faithCost', 'damage', 'cityDamage'];

function slimAction(action) {
  if (!action || typeof action !== 'object') return action;
  const {preview, hint, ...rest} = action;
  const source = preview || hint;
  if (!source || typeof source !== 'object') return rest;
  const brief = {};
  for (const key of PREVIEW_KEEP) if (source[key] != null) brief[key] = source[key];
  return Object.keys(brief).length ? {...rest, preview: brief} : rest;
}

function forModel(name, value) {
  if (!value || typeof value !== 'object') return value;
  // Short, connection-scoped references resolve to the exact observed snapshot in the adapter.
  const {observation_ref, next_observation_ref, match_id, world_epoch, ...restValue} = value;
  value = restValue;
  if (observation_ref) value.observation_token = observation_ref;
  if (next_observation_ref) value.next_observation_token = next_observation_ref;
  if (value.error) return value;
  if (name === 'game_options') {
    const {catalogue, catalogue_omitted, notInGame, note, actions, ...rest} = value;
    return {...rest, ...(catalogue?.length ? {catalogue} : {}), actions: (actions || []).map(slimAction)};
  }
  if (name === 'game_act') {
    const {events, ...rest} = value;
    return {...rest, events: (events || []).slice(0, 4).map(event => event?.text).filter(Boolean)};
  }
  if (name === 'game_batch') {
    const results = (value.results || []).map(item => forModel('game_act', item));
    // Intermediate snapshots are obsolete once the whole batch has been processed.
    if (value.next_observation_token) for (const item of results) delete item.next_observation_token;
    return {...value, results};
  }
  if (name === 'game_rules' && Array.isArray(value.entries) && !value.key) {
    return {...value, entries: value.entries.map(entry => ({key: entry.key, name: entry.rule?.name, era: entry.rule?.era}))};
  }
  return value;
}

function opening(session, summary, choices, memory, note) {
  const situation = summary?.value || {};
  return {
    session: {
      seat: session.seat,
      turn: session.turn,
      yourTurn: session.yourTurn,
      phase: session.phase,
      activePlayer: session.activePlayer,
      managedPlay: session.managedPlay && {target:session.managedPlay.target, completed:session.managedPlay.completed, complete:session.managedPlay.complete}
    },
    observation_token: choices?.observation_ref || choices?.observation_token || summary?.observation_ref || summary?.observation_token,
    summary: situation,
    choices: {
      total: choices?.total || 0,
      types: choices?.types || [],
      truncated: !!choices?.truncated,
      next: choices?.next ?? null,
      actions: (choices?.actions || []).map(slimAction)
    },
    ...(note ? {note: note.slice(-400)} : {}),
    memory: {
      plans: (memory.plans || []).slice(-3),
      actions: (memory.actions || []).slice(-6).map(item => ({turn: item.turn, tool: item.tool, ok: item.ok, action: String(item.action || '').slice(0, 180)})),
      ...(memory.recalled || {})
    }
  };
}

function unpack(result) {
  const content = result?.content?.filter(item => item.type === 'text').map(item => item.text).join('\n') || '{}';
  try {return JSON.parse(content);} catch {return {error: 'Tool returned non-JSON content.', code: 'invalid_tool_result'};}
}

// MCP transport success does not imply that the authoritative game accepted an order.
export function toolSucceeded(reply) {
  if (!reply || reply.isError || reply.error) return false;
  const value = reply.result;
  if (value?.error || value?.status === 'rejected') return false;
  return !Array.isArray(value?.results) || value.results.every(item => !item.error && item.status !== 'rejected');
}

export async function runApiPlayer(boot, {emit = value => process.stdout.write(JSON.stringify(value) + '\n')} = {}) {
  const scrub = text => {
    let clean = String(text || '');
    for (const secret of [boot.token, ...router.routes.map(row => row.config.apiKey)]) if (secret) for (const form of [secret, JSON.stringify(secret).slice(1, -1)]) clean = clean.split(form).join('[redacted]');
    return clean.replace(/("(?:observation_token|next_observation_token|access_token|apiKey|token)"\s*:\s*")[^"]*"/g, '$1[redacted]"');
  };
  const publish = (type, text, turn, extra = {}) => {
    // Chunk observation text independently of provider output length and pipe framing.
    for (let start = 0; start < text.length; start += 6000) emit({type, text: text.slice(start, start + 6000), turn, ...extra, ...(start ? {continued: true} : {})});
  };
  const remember = (type, text, turn, extra = {}) => {
    const clean = scrub(text);
    if (store && activeSeat != null) {
      store.appendEvent({seat: activeSeat, turn, type, name: extra.name, ok: extra.ok, fidelity: extra.fidelity, text: clean});
      if (type === 'dialogue' || type === 'reasoning') store.appendMessage({seat: activeSeat, scope, turn, role: type, kind: extra.fidelity || type, text: clean, body: clean});
    }
    publish(type, clean, turn, extra);
  };
  const router = new ModelRouter(normalizeModelApi(boot.api), boot.seat ?? 0), abort = new AbortController();
  let scope, recovering = false, progressTurn, idleRequests = 0;
  const memories = router.routes.map(({index}) => boot.memory?.[index] || {plans:[], actions:[]});
  const makeClient = () => new Client({name: 'civbench-model-api-player', version: '1.0.0'});
  let client = makeClient();
  const env = Object.fromEntries(Object.entries(process.env).filter(([key, value]) => typeof value === 'string' && !/^(?:CIV_MODEL_|CIV_MATCH_|CIV_BINDING_FILE$)/i.test(key)));
  Object.assign(env, {CIV_MATCH_URL: boot.url, CIV_MATCH_TOKEN: boot.token});
  const makeTransport = () => new StdioClientTransport({command: process.execPath, args: [fileURLToPath(new URL('./server.mjs', import.meta.url))], env, stderr: 'pipe'});
  const connectFresh = async () => {const transport = makeTransport(); transport.stderr?.on('data', () => {}); try {await client.connect(transport);} catch (error) {await transport.close().catch(() => {}); throw error;}};
  let heartbeat, requests = 0, inputTokens = 0, outputTokens = 0, usageReported = false, eventCursor = 0, store = null, activeSeat = null, failedCalls = 0, stallPauses = 0, noToolsWarned = false, stallWarned = false;
  const stop = () => {abort.abort(); void client.close().catch(() => {});};
  process.once('SIGTERM', stop); process.once('SIGINT', stop);
  try {
    await connectFresh();
    const {tools} = await client.listTools();
    const names = new Set(tools.map(tool => tool.name));
    const call = async (name, args = {}) => {
      const retrySafe = !['game_strategy','ui_act'].includes(name);
      const uncertain = () => ({result:{isError:true},value:{code:'unknown_command_outcome',error:'The connection interrupted this command. Observe authoritative state before deciding whether to issue it again; do not blindly repeat a UI click or strategy change.'}});
      let failures = 0, reconnect = false;
      while (!abort.signal.aborted) {
        try {
          if (reconnect) {await client.close().catch(() => {}); client = makeClient(); await connectFresh(); reconnect = false;}
          const result = await client.callTool({name, arguments: args}, undefined, {timeout: 180000}), value = unpack(result);
          if (!result.isError || !['unreachable','invalid_json'].includes(value.code)) {if(failures)emit({type:'recovered'});return {result,value};}
          if (!retrySafe) return uncertain();
        } catch {if (abort.signal.aborted) break; if (!retrySafe) return uncertain(); reconnect = true;}
        const retrySeconds = Math.min(30, 2 ** Math.min(failures++, 5));
        emit({type:'recovering',code:'mcp_unreachable',error:'游戏连接中断，保留当前命令并等待重连。',retrySeconds});
        await delay(retrySeconds * 1000, undefined, {signal:abort.signal}).catch(()=>{});
      }
      throw new ModelApiError('mcp_cancelled','游戏连接已取消。');
    };
    heartbeat = setInterval(() => emit({type: 'heartbeat'}), 10000); heartbeat.unref();
    emit({type: 'connected', tools: tools.length});
    turn: while (!abort.signal.aborted) {
      const {value: session, result: sessionResult} = await call('game_session');
      if (sessionResult.isError) throw new ModelApiError('mcp_session', '无法读取席位，请重新准备连接。');
      if (session.managedPlay?.complete) {emit({type: 'completed', completed: session.managedPlay.completed}); return;}
      if (session.terminal || session.eliminated) {emit({type: 'ended', ...(session.eliminated ? {reason: 'eliminated'} : {})}); return;}
      if (session.managedPlay?.paused) return;
      if (!session.yourTurn) {
        const {value: events} = await call('game_events', {cursor: eventCursor, wait_ms: 30000});
        if (Number.isInteger(events.next)) eventCursor = events.next;
        continue;
      }
      if (!store && session.match_id) {store = new ModelContextStore(contextPath(ROOT, session.match_id)); activeSeat = session.seat;}
      if (session.seat !== activeSeat || (boot.seat != null && session.seat !== boot.seat)) throw new ModelApiError('mcp_seat','席位已变更，请重新连接。');
      const route = router.select(session.turn), {config, index} = route;
      scope = boot.scopes?.[index] || (route.scope ??= randomUUID());
      const memory = memories[index];
      const small = config.contextTokens <= 8192;
      const {value: choices} = await call('game_options', {limit:small ? 8 : 32, summary_limit:small ? 4 : 12});
      const summary = choices.summary ? {value:choices.summary} : (await call('game_observe', {section:'summary',limit:small ? 4 : 12})).value;
      if (summary.error || choices.error) throw new ModelApiError('mcp_opening','读取当前席位局面失败，请重新连接。');
      const recalled = store?.workingSet(activeSeat, scope);
      const conversation = new ModelConversation(config, tools, INSTRUCTION, JSON.stringify(opening(session, summary, choices, {...memory, recalled}, memory.plans.at(-1)?.text)));
      conversation.budgetScale = route.budgetScale || 1;
      if (progressTurn !== session.turn) {progressTurn = session.turn; idleRequests = 0;}
      const archive = () => store?.compress(activeSeat, {scope, minTokens:config.compressionTokens, reserveTokens:Math.min(50000, config.compressionTokens / 4)});
      let ended = false, noTools = 0, wroteThisLoop = false;
      for (let step = 0; step < 64 && !ended && !abort.signal.aborted; step++) {
        let response, requestEstimate, adaptations = 0, force = false, retriedOutput = false;
        const accountUsage = usage => {
          inputTokens += usage.input; outputTokens += usage.output; usageReported ||= usage.reported;
          emit({type:'usage', route:index, requests, inputTokens, outputTokens, usageReported, turn:session.turn, turnRequest:step+1, estimatedPrompt:requestEstimate, providerUsage:usage});
        };
        while (!response && !abort.signal.aborted) {
          if (boot.target !== null && requests >= Math.min(12000, (Number(boot.target) || 50) * 48 + 40)) throw new ModelApiError('api_call_limit', '达到本次 API 请求上限，可重新接入继续剩余回合。');
          try {
            const compacted = conversation.compact(force);
            force = false;
            if (compacted) emit({type:'context', ...compacted, route:index, turn:session.turn, fidelity:'compressed_summary'});
            if (++idleRequests > 64) throw new ModelApiError('api_stalled','本回合连续 64 次请求未推进游戏，已暂停以控制费用。请检查模型或更换线路。');
            requests++;
            requestEstimate = conversation.tokenBreakdown();
            emit({type:'usage', route:index, requests, inputTokens, outputTokens, usageReported});
            response = await conversation.complete({signal:abort.signal});
            router.success();
            // Learn only from this route's public usage counters. Never increase the configured budget.
            if (response.usage.input > requestEstimate.total && Number.isFinite(response.usage.input)) {
              const ratio = Math.max(.55, requestEstimate.total / response.usage.input);
              route.budgetScale = Math.min(route.budgetScale || 1, ratio);
              conversation.budgetScale = Math.min(conversation.budgetScale, route.budgetScale);
            }
            if (recovering) emit({type:'recovered', turn:session.turn});
            recovering = false;
          } catch (error) {
            if (abort.signal.aborted) return;
            if (!(error instanceof ModelApiError)) throw error;
            if (error.usage) accountUsage(error.usage);
            if (['api_token_parameter','api_output_limit','api_context_length'].includes(error.code) && adaptations++ < 2) {
              if (error.code === 'api_token_parameter' && config.tokenParameter !== error.preferred && config.maxOutputTokens !== null) {
                config.tokenParameter = error.preferred;
                continue;
              }
              if (error.code === 'api_output_limit' && !retriedOutput) {
                // No partial call was executed. Keep the user's cap for this single retry.
                retriedOutput = true;
                conversation.remind('上次输出超限，未执行任何操作。请简短决策，只调用一个工具，省略可选参数和说明。');
                continue;
              }
              if (error.code === 'api_context_length') {
                conversation.budgetScale = Math.min(conversation.budgetScale * .75, conversation.promptTokens * .85 / (config.contextTokens * .75));
                force = true;
                continue;
              }
            }
            if (error.code === 'api_stalled') throw error;
            const {next, wait} = router.fail(error);
            recovering = true;
            const switched = next.index !== index;
            emit({type:'recovering', code:error.code, error:switched ? `线路 ${index+1} 暂不可用，切换到线路 ${next.index+1}。` : error.message, retrySeconds:Math.ceil(wait/1000), turn:session.turn});
            if (wait) await delay(wait, undefined, {signal:abort.signal}).catch(()=>{});
            // Re-read the live seat on a different provider. Never forward the previous transcript.
            if (switched) continue turn;
          }
        }
        if (!response) return;
        accountUsage(response.usage);
        if (response.text) {const note = scrub(response.text).trim().slice(-400); if (note) memory.plans = [...(memory.plans || []).filter(plan => plan.text !== note), {turn: session.turn, text: note}].slice(-3); remember('dialogue', response.text, session.turn, {fidelity: 'provider_text'});}
        if (response.reasoningKind === 'encrypted_unavailable') remember('reasoning', '这一步只有加密推理。服务商没有提供可读文本，观察面板不能把它展开成思维链。', session.turn, {fidelity: 'encrypted_unavailable'});
        else if (response.reasoning) remember('reasoning', response.reasoning, session.turn, {fidelity: response.reasoningKind});
        if (!response.calls.length) {
          if (++noTools >= 3) {
            if (router.routes.length > 1) {
              const {next, wait} = router.fail(new ModelApiError('api_tools_required','线路无法调用工具，请更换支持工具的模型。'));
              recovering = true;
              emit({type:'recovering', code:'api_no_tools', error:`线路 ${index+1} 未调用工具，切换到线路 ${next.index+1}。`, retrySeconds:Math.ceil(wait/1000), turn:session.turn});
              if (wait) await delay(wait, undefined, {signal:abort.signal}).catch(()=>{});
              continue turn;
            }
            noToolsWarned = true; emit({type: 'recovering', code: 'api_no_tools', error: '模型暂未执行工具，等待后继续；可在 API 设置中更换支持工具的模型。', retrySeconds: 30, turn: session.turn});
            await delay(30000, undefined, {signal: abort.signal}).catch(() => {});
            conversation.compact(true); noTools = 0;
          }
          conversation.remind('仍是你的回合。用游戏工具行动，完成后调用 game_end_turn。');
          continue;
        }
        noTools = 0;
        if (noToolsWarned && !stallWarned) emit({type: 'recovered', turn: session.turn});
        noToolsWarned = false;
        for (const tool of response.calls) {
          let args, reply;
          try {args = typeof tool.arguments === 'string' ? JSON.parse(tool.arguments) : tool.arguments;}
          catch {reply = {isError: true, code: 'invalid_arguments', error: 'Tool arguments must be a JSON object.'};}
          if (!reply && (!args || typeof args !== 'object' || Array.isArray(args))) reply = {isError: true, code: 'invalid_arguments', error: 'Tool arguments must be a JSON object.'};
          if (!reply && !names.has(tool.name)) reply = {isError: true, code: 'unknown_tool', error: 'Choose a tool from the supplied list.'};
          if (!reply && ended) reply = {isError: true, code: 'turn_ended', error: 'The turn has ended; do not execute additional calls from an old observation.'};
          if (!reply) {
            // An omitted retry key receives a stable key for this one call; model-supplied keys stay exact.
            if (['game_act', 'game_end_turn'].includes(tool.name) && !args.request_id) args.request_id = randomUUID();
            if (tool.name === 'game_batch' && Array.isArray(args.commands)) for (const command of args.commands) if (command && typeof command === 'object' && !command.request_id) command.request_id = randomUUID();
            if (tool.name === 'game_observe' && args.section === 'map') args.known_only ??= true;
            const {result, value} = await call(tool.name, args);
            reply = {isError: !!result.isError, result: forModel(tool.name, value)};
            const receipts = tool.name === 'game_batch' ? value.results : tool.name === 'game_act' ? [value] : null;
            const cities = receipts?.flatMap((row,i) => row.status === 'applied' && (args.commands?.[i]?.action || args.action)?.type === 'found'
              && Number.isInteger(row.result?.city?.id) ? [row.result.city.id] : []);
            if (cities?.length && value.next_observation_token && !result.isError) {
              // Reuse the exact post-write snapshot. A failed follow-up never retries the write.
              const follow = await call('game_options', {type:'produce', cities, limit:small ? 4 : 8, summary_limit:4, observation_token:value.next_observation_token});
              if (!follow.result.isError && follow.value.observation_token === value.next_observation_token) {
                const {actions, next, summary} = follow.value;
                reply.result.follow_up = {actions:actions.map(slimAction), next, tasks:summary?.tasks, tasksPage:summary?.tasksPage};
              }
            }
            if (tool.name === 'game_end_turn' && toolSucceeded(reply)) ended = true;
            if (['managed_complete', 'managed_paused', 'out_of_turn', 'eliminated'].includes(value?.code) || value?.results?.some(result => ['managed_complete', 'managed_paused', 'out_of_turn', 'eliminated'].includes(result?.code))) ended = true;
          }
          conversation.result(tool, reply);
          if (!toolSucceeded(reply)) failedCalls++;
          else if (['game_act', 'game_batch', 'game_end_turn', 'game_strategy'].includes(tool.name)) {wroteThisLoop = true; idleRequests = 0; failedCalls = 0; stallPauses = 0; if (stallWarned || noToolsWarned) {emit({type: 'recovered', turn: session.turn}); stallWarned = false; noToolsWarned = false;}}
          if (['game_act', 'game_batch', 'game_end_turn'].includes(tool.name)) {
            const action = args?.action || args?.commands;
            memory.actions = [...(memory.actions || []), {turn:session.turn, tool:tool.name, action:scrub(JSON.stringify(action ?? {})).slice(0, 180), ok:toolSucceeded(reply), code:reply.result?.code}].slice(-6);
          }
          emit({type:'checkpoint', route:index, memory});
          remember('tool', JSON.stringify({arguments: args, result: reply.result}), session.turn, {name: names.has(tool.name) ? tool.name : 'unknown_tool', ok: toolSucceeded(reply), fidelity: 'tool_result'});
          if (store) store.appendMessage({seat: activeSeat, scope, turn: session.turn, role: 'tool', kind: tool.name, text: reply.result?.status || reply.result?.error || tool.name, body: JSON.parse(JSON.stringify({arguments:args, result:reply.result}, (key, value) =>
            /^(?:observation_token|next_observation_token|access_token|apiKey|token)$/.test(key) ? '[redacted]' : typeof value === 'string' ? scrub(value) : value))});
        }
        // A model that keeps repeating rejected calls must not spend requests without limit.
        if (failedCalls >= 8 && !ended && !abort.signal.aborted) {
          const retrySeconds = Math.min(300, 30 * 2 ** Math.min(stallPauses++, 4));
          stallWarned = true;
          emit({type: 'recovering', code: 'api_no_progress', error: '模型连续多次工具调用未被接受，暂停后继续；可在 API 设置中更换模型。', retrySeconds, turn: session.turn});
          await delay(retrySeconds * 1000, undefined, {signal: abort.signal}).catch(() => {});
          failedCalls = 0; conversation.compact(true);
          conversation.remind('连续多次调用未被接受。先用 game_observe 读取最新的 observation_ref，再行动或调用 game_end_turn。');
        }
      }
      if (ended && store) archive();
      if (!ended && !abort.signal.aborted) {
        if (!wroteThisLoop) {
          const retrySeconds = Math.min(300, 30 * 2 ** Math.min(stallPauses++, 4));
          stallWarned = true;
          emit({type: 'recovering', code: 'api_no_progress', error: '模型连续多步未执行有效行动，暂停后继续；可在 API 设置中更换模型。', retrySeconds, turn: session.turn});
          await delay(retrySeconds * 1000, undefined, {signal: abort.signal}).catch(() => {});
        }
        // Refresh authoritative facts rather than terminating a long turn.
        emit({type: 'context', turn: session.turn, text: '本回合较长，刷新局面并整理上下文后继续。'});
      }
    }
  } finally {
    clearInterval(heartbeat); process.removeListener('SIGTERM', stop); process.removeListener('SIGINT', stop);
    store?.close();
    await client.close().catch(() => {});
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const chunks = []; let bytes = 0;
    for await (const chunk of process.stdin) {bytes += chunk.length; if (bytes > 262144) throw new Error('Invalid bootstrap'); chunks.push(chunk);}
    const boot = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    await runApiPlayer(boot);
  } catch (error) {
    // Provider response bodies and exception messages can contain credentials. Never log them.
    const known = error instanceof ModelApiError;
    process.stdout.write(JSON.stringify({type: 'failed', code: known ? error.code : 'api_player_failed', error: known ? error.message : 'API 玩家运行失败，请检查连接和席位状态。'}) + '\n');
    process.exitCode = 1;
  }
}
