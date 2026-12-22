// Model transport only. Game authority stays in the seat-bound MCP adapter.
import {COMPRESSION_TOKENS, estimateTokens, digestLine} from './model-context-store.mjs';
export class ModelApiError extends Error {
  constructor(code, message) {super(message); this.code = code; this.status = 400;}
}

export function normalizeModelApi(input = {}, {pendingKeys = false} = {}) {
  if (!input || typeof input !== 'object') throw new ModelApiError('invalid_api', '请填写 API 接口。');
  const {alternates = [], routing = 'failover'} = input;
  if (!Array.isArray(alternates) || alternates.length > 3 || !['failover', 'round-robin'].includes(routing)) {
    throw new ModelApiError('invalid_api', '每席最多配置四条线路，请选择主备或按回合轮换。');
  }
  const routes = [input, ...alternates].map((value, index) => {
    try {
      if (!value || typeof value !== 'object') throw new ModelApiError('invalid_api', '接口配置无效。');
      return normalizeRoute(value);
    } catch (error) {
      if (error instanceof ModelApiError && alternates.length) error.message = `线路 ${index + 1} · ${error.message}`;
      throw error;
    }
  });
  if (!pendingKeys && new Set(routes.map(({endpoint,model,apiKey}) => JSON.stringify([endpoint,model,apiKey]))).size !== routes.length) {
    throw new ModelApiError('invalid_api', '请移除重复的接口、模型和密钥组合。');
  }
  return {...routes[0], routing, alternates:routes.slice(1).map(route => ({...route, baseUrl:route.endpoint}))};
}

export function apiRoutes(config) {
  const {alternates = [], routing, ...primary} = config;
  return [primary, ...alternates];
}

function normalizeRoute(input) {
  const full = String(input.baseUrl || '').trim().replace(/\/+$/, '');
  const protocol = input.protocol || (/\/responses$/.test(full) ? 'responses' : /\/messages$|^https:\/\/api\.anthropic\.com(?:\/v1)?$/.test(full) ? 'messages' : 'chat-completions');
  if (!['chat-completions', 'responses', 'messages'].includes(protocol)) throw new ModelApiError('invalid_api', '请选择受支持的 API 协议。');
  let url;
  if (String(input.baseUrl || '').length > 2048) throw new ModelApiError('invalid_api', '接口地址过长。');
  try {url = new URL(String(input.baseUrl || '').trim());} catch {throw new ModelApiError('invalid_api', '请填写有效的 API 基础地址或完整接口地址。');}
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) || url.username || url.password || url.search || url.hash) throw new ModelApiError('invalid_api', '远程接口需使用 HTTPS；本机可用 HTTP。地址不能包含账号、查询参数或片段。');
  const suffix = protocol === 'chat-completions' ? '/chat/completions' : '/' + protocol;
  let pathname = url.pathname.replace(/\/+$/, '');
  if (!pathname && ['api.openai.com','api.anthropic.com'].includes(url.hostname)) pathname = '/v1';
  if (/\/(?:chat\/completions|responses|messages)$/.test(pathname) && !pathname.endsWith(suffix)) throw new ModelApiError('invalid_api', '完整接口路径与所选协议不一致。');
  if (!pathname.endsWith(suffix)) pathname += suffix;
  url.pathname = pathname;
  const model = String(input.model || '').trim(), apiKey = String(input.apiKey || '').trim();
  if (!model || model.length > 160 || /[\u0000-\u001f]/.test(model)) throw new ModelApiError('invalid_api', '请填写模型名称，最多 160 个字符。');
  if (apiKey.length > 4096 || /[^\x21-\x7e]/.test(apiKey)) throw new ModelApiError('invalid_api', '请填写有效的 API Key。无鉴权服务可留空。');
  const maxOutputTokens = input.maxOutputTokens == null || input.maxOutputTokens === '' ? null : Number(input.maxOutputTokens), timeoutSeconds = Number(input.timeoutSeconds ?? 120);
  const contextTokens = Number(input.contextTokens ?? 32768);
  if (maxOutputTokens !== null && (!Number.isSafeInteger(maxOutputTokens) || maxOutputTokens < 64 || maxOutputTokens > contextTokens - 2048) || !Number.isInteger(timeoutSeconds) || timeoutSeconds < 10 || timeoutSeconds > 300 || !Number.isSafeInteger(contextTokens) || contextTokens < 4096) throw new ModelApiError('invalid_api', '可留空使用服务商默认输出长度；自定义至少 64 Token，并为输入留出 2048 Token。上下文至少 4096 Token，超时为 10–300 秒。');
  const outputLimit = protocol === 'messages' && maxOutputTokens === null ? Math.min(4096, Math.floor(contextTokens / 4)) : maxOutputTokens;
  const tokenParameter = input.tokenParameter || 'max_tokens';
  if (!['max_tokens', 'max_completion_tokens'].includes(tokenParameter)) throw new ModelApiError('invalid_api', '不支持的输出上限参数。');
  const compressionTokens = Number(input.compressionTokens ?? COMPRESSION_TOKENS);
  if (!Number.isSafeInteger(compressionTokens) || compressionTokens < 1000) throw new ModelApiError('invalid_api', '压缩阈值至少为 1000 Token。');
  return {protocol, endpoint: url.href, model, apiKey, maxOutputTokens:outputLimit, timeoutSeconds, tokenParameter, contextTokens, compressionTokens};
}

async function request(config, payload, {fetcher = fetch, signal} = {}) {
  const abort = AbortSignal.any([AbortSignal.timeout(config.timeoutSeconds * 1000), ...(signal ? [signal] : [])]);
  let response;
  try {
    const headers = {'Content-Type':'application/json'};
    if (config.protocol === 'messages') {
      headers['anthropic-version'] = '2023-06-01';
      if (config.apiKey) headers['x-api-key'] = config.apiKey;
    } else if (config.apiKey) headers.Authorization = 'Bearer ' + config.apiKey;
    response = await fetcher(config.endpoint, {method:'POST', redirect:'error', signal:abort, headers, body:JSON.stringify(payload)});
  } catch {
    throw new ModelApiError(abort.aborted ? 'api_timeout' : 'api_unreachable', abort.aborted ? '模型请求已超时或取消。' : '无法连接模型接口，请检查地址、网络及重定向设置。');
  }
  if (!response.ok) {
    // Classify context errors without returning or logging reflected response bodies.
    if ([400, 413, 422].includes(response.status)) {
      const reader = response.body?.getReader(); let sample = '';
      try {while (reader && sample.length < 8192) {const part = await reader.read(); if (part.done) break; sample += new TextDecoder().decode(part.value);}} finally {await reader?.cancel().catch(() => {});}
      if (/max_completion_tokens/.test(sample) && /max_tokens/.test(sample) && /unsupported|not supported|instead|use .?max_/i.test(sample)) {
        const preferred = /(?:instead|use|try|replace .*with)\s+['"`]?max_tokens\b/i.test(sample) ? 'max_tokens' : 'max_completion_tokens';
        const error = new ModelApiError('api_token_parameter', '模型要求调整输出长度参数。');
        error.preferred = preferred;
        throw error;
      }
      if (/context[_ ](?:length|window)|maximum context|too many tokens|prompt.{0,30}too long/i.test(sample) || response.status === 413) throw new ModelApiError('api_context_length', '模型上下文已满，正在压缩后重试。');
    } else await response.body?.cancel().catch(() => {});
    const message = response.status === 401 || response.status === 403 ? '模型接口拒绝鉴权，请检查 API Key 和权限。' : response.status === 429 ? '模型接口达到限流或额度限制，正在等待重试。' : `模型接口返回 HTTP ${response.status}，请检查模型、协议和参数。`;
    const error = new ModelApiError('api_http_' + response.status, message);
    const after = response.headers?.get('retry-after');
    if (after) {
      const seconds = /^\d+(\.\d+)?$/.test(after) ? Number(after) : (Date.parse(after) - Date.now()) / 1000;
      if (seconds > 0) error.retryAfterMs = Math.ceil(seconds * 1000);
    }
    throw error;
  }
  const chunks = []; let bytes = 0;
  try {for await (const chunk of response.body || []) {
    bytes += chunk.length;
    if (bytes > 4 * 1024 * 1024) throw new ModelApiError('api_response_large', '模型响应超过安全传输大小，正在重试。');
    chunks.push(chunk);
  }} catch (error) {if (error instanceof ModelApiError) throw error; throw new ModelApiError('api_stream_error', '模型响应传输中断，正在重试。');}
  try {return JSON.parse(Buffer.concat(chunks).toString('utf8'));} catch {throw new ModelApiError('api_invalid_json', '模型接口未返回有效 JSON。请检查接口路径和协议。');}
}

function exchangeFact(call, raw) {
  try {
    const parsed = JSON.parse(raw);
    const result = parsed?.result ?? parsed;
    if (!call) return [result?.status, result?.error].filter(Boolean).join(' ').slice(0, 180);
    const args = JSON.parse(call.arguments || '{}');
    // Keep orders paired with authoritative receipts. A submitted batch is not proof
    // that every command ran, and read arguments must not resurrect old references.
    if (args.action || Array.isArray(args.commands)) return digestLine(call.name, {arguments:args, result});
    return [call.name, result?.status, result?.error].filter(Boolean).join(' ').slice(0, 180);
  } catch {return call?.name || '';}
}

// Strip schema metadata and the duplicate long action catalogue only on the API wire.
// The MCP server still validates the complete schema, including action names and ranges.
function modelTools(tools, responses, small) {
  return tools.map(tool => {
    const parameters = JSON.parse(JSON.stringify(tool.inputSchema, (key, value) => {
      if (key === '$schema' || (key === 'enum' && value.length > 32)) return undefined;
      if (small && ['description','minimum','maximum','minLength','maxLength','pattern'].includes(key)) return undefined;
      return value;
    }));
    const description = small ? (tool.description || '').split('. ')[0].slice(0,86) : tool.description || '';
    const spec = {name:tool.name, description, parameters};
    return responses ? {type:'function', ...spec, strict:false} : {type:'function', function:spec};
  });
}

// Keep a single exchange representation for trimming and convert only at the transport boundary.
function messagesPayload(config, instruction, history, tools) {
  const messages = [];
  for (const row of history) {
    if (row.role === 'tool') {
      if (messages.at(-1)?.role !== 'user' || !Array.isArray(messages.at(-1).content)) messages.push({role:'user',content:[]});
      const receipt = JSON.parse(row.content);
      messages.at(-1).content.push({type:'tool_result', tool_use_id:row.tool_call_id, content:row.content, ...(receipt?.isError ? {is_error:true} : {})});
    } else if (row.role === 'assistant') {
      const content = row.content ? [{type:'text',text:row.content}] : [];
      for (const call of row.tool_calls || []) content.push({type:'tool_use', id:call.id, name:call.function.name, input:JSON.parse(call.function.arguments)});
      if (content.length) messages.push({role:'assistant',content});
    } else messages.push(row);
  }
  return {model:config.model, system:instruction, max_tokens:config.maxOutputTokens, messages,
    tools:tools.map(({function:spec}) => ({name:spec.name, description:spec.description, input_schema:spec.parameters}))};
}

function usageOf(body, messages) {
  const usage = body?.usage || {};
  const input = (Number(usage.prompt_tokens ?? usage.input_tokens) || 0) + (messages
    ? (Number(usage.cache_read_input_tokens) || 0) + (Number(usage.cache_creation_input_tokens) || 0) : 0);
  const cache = usage.prompt_cache_hit_tokens ?? usage.prompt_tokens_details?.cached_tokens ?? usage.input_tokens_details?.cached_tokens ?? usage.cache_read_input_tokens;
  const cachedInput = Number.isFinite(Number(cache)) && cache != null ? Math.max(0, Math.min(input, Number(cache))) : null;
  return {reported:typeof usage === 'object' && ('prompt_tokens' in usage || 'input_tokens' in usage || 'completion_tokens' in usage || 'output_tokens' in usage),
    input, output:Number(usage.completion_tokens ?? usage.output_tokens) || 0, cachedInput, uncachedInput:cachedInput == null ? null : input-cachedInput};
}

function fromMessages(body) {
  if (body?.role !== 'assistant' || !Array.isArray(body.content) || body.content.some(block => !block?.type)) {
    throw new ModelApiError('api_invalid_response','Messages 接口没有返回可用的消息。');
  }
  const tool_calls = body.content.filter(block => block.type === 'tool_use').map(block => {
    if (!block.input || typeof block.input !== 'object' || Array.isArray(block.input)) throw new ModelApiError('api_invalid_tools','工具参数必须是对象。');
    return {id:block.id, type:'function', function:{name:block.name, arguments:JSON.stringify(block.input)}};
  });
  const content = body.content.filter(block => block.type === 'text').map(block => block.text).join('\n');
  return {choices:[{message:{role:'assistant',content,tool_calls}}]};
}

// If a large read cannot stay as an exchange, retain whole entries and a valid next cursor.
function recentPage(name, result) {
  if (!['game_observe','game_options','game_rules','game_inspect','game_preview'].includes(name) || !result || result.error) return null;
  const key = ['actions','entries','items','value'].find(field => Array.isArray(result[field]));
  const page = {tool:name, section:result.section, known_only:result.known_only, cursor:result.cursor ?? 0, total:result.total};
  if (key) {
    page[key] = [];
    for (const row of result[key].slice(0, 8)) {
      if (estimateTokens(page) + estimateTokens(row) > 360) break;
      page[key].push(row);
    }
    page.next = page[key].length < result[key].length ? page.cursor + page[key].length : result.next;
    if (!page[key].length && result[key].length) page.hint = 'Use a smaller, filtered query.';
  } else {
    const data = result.value ?? result;
    if (estimateTokens(data) <= 360) page.value = data;
    else if (Array.isArray(data.tasks)) page.tasks = data.tasks.slice(0,3).map(({kind,city,unit}) => ({kind,city,unit}));
    else page.hint = 'Request a specific section or entity with a small limit.';
  }
  return page;
}

function trimOpening(first, fits) {
  if (fits()) return;
  const memory = first.memory || {};
  first.memory = {plans:memory.plans?.slice(-1), actions:memory.actions?.slice(-2)};
  if (fits()) return;
  const choices = first.choices;
  if (choices?.actions?.length) {
    choices.actions = choices.actions.map(({preview, ...action}) => action);
    while (!fits() && choices.actions.length > 1) {
      choices.actions.length = Math.floor(choices.actions.length / 2);
      choices.truncated = true;
      choices.next = choices.actions.length;
    }
  }
  if (fits()) return;
  const s = first.summary;
  if (s) first.summary = {turn:s.turn, tasks:s.tasks?.slice(0,4), taskCount:s.tasksPage?.total, gold:s.self?.gold, faith:s.self?.faith, victoryThreat:s.victoryThreat};
  if (fits()) return;
  delete first.memory;
  delete first.note;
  if (first.contextMemory) {
    first.contextMemory.recentActions = first.contextMemory.recentActions.slice(-2);
    first.contextMemory.plans = [];
  }
  if (fits()) return;
  if (choices) first.choices = {total:choices.total, actions:[], truncated:true, next:0};
  if (s && !fits()) first.summary = {turn:s.turn, tasks:s.tasks?.slice(0,2).map(({kind,city,unit}) => ({kind,city,unit}))};
  if (!fits() && first.lastRead) first.lastRead = {tool:first.lastRead.tool, section:first.lastRead.section, hint:'Read again with limit 1.'};
}

export class ModelConversation {
  constructor(config, tools, instruction, context) {
    this.config = config; this.tools = tools; this.instruction = instruction;
    this.messages = [{role: 'user', content: context}];
    this.compactions = 0;
    this.wireTools = modelTools(tools, config.protocol === 'responses', config.contextTokens <= 8192);
    this.fixedTokens = estimateTokens(this.wireTools) + estimateTokens(instruction) + 48;
    this.messageTokens = [];
    this.promptTokens = this.fixedTokens;
    this.#account(this.messages[0]);
    this.budgetScale = 1;
  }

  #account(item) {
    const weight = estimateTokens(item);
    this.messageTokens.push(weight);
    this.promptTokens += weight;
    return weight;
  }

  #rebuildAccounts() {
    this.messageTokens = [];
    this.promptTokens = this.fixedTokens;
    for (const item of this.messages) this.#account(item);
  }

  compact(force = false) {
    const size = value => Buffer.byteLength(JSON.stringify(value), 'utf8');
    // Reserve context space for generation without imposing a provider output cap.
    const window = Number(this.config.contextTokens) || 32768;
    const contextBudget = Math.floor(Math.min(window * .75, window - (this.config.maxOutputTokens || 0)) * this.budgetScale);
    const startAt = Math.min(Number(this.config.compressionTokens) || COMPRESSION_TOKENS, contextBudget);
    if (this.messageTokens.length !== this.messages.length) this.#rebuildAccounts();
    const promptTokens = this.promptTokens;
    if (!force && promptTokens < startAt) return null;
    const bytes = size(this.messages);
    // Keep the newest exchanges verbatim. Older ones become action facts, not raw JSON.
    const reserve = force ? 0 : Math.max(0, Math.min(50_000, Math.floor(startAt * .32), contextBudget - this.fixedTokens - 600));
    const prefix = [0];
    for (const weight of this.messageTokens) prefix.push(prefix.at(-1) + weight);
    let cut = this.messages.length;
    for (let index = this.messages.length - 1; index > 1; index--) {
      const item = this.messages[index];
      const boundary = item.role === 'assistant' || item.type === 'reasoning' || item.type === 'function_call' || item.role === 'user';
      if (!boundary) continue;
      if (prefix.at(-1) - prefix[index] <= reserve) cut = index;
      else break;
    }
    // Responses reasoning and all calls in the same response form one exchange.
    while (cut > 1 && this.messages[cut]?.type && this.messages[cut - 1]?.role !== 'user' && this.messages[cut - 1]?.type !== 'function_call_output') cut--;
    if (cut <= 1 && force) cut = this.messages.length;
    const removed = this.messages.slice(1, cut), actions = [], plans = [], calls = new Map();
    for (const item of removed) {
      if (item.type === 'reasoning') continue;
      if (item.role === 'assistant' && typeof item.content === 'string' && item.content) plans.push(item.content.replace(/\s+/g, ' ').slice(-200));
      for (const call of item.tool_calls || []) calls.set(call.id, call.function);
      if (item.type === 'function_call') calls.set(item.call_id, item);
      if (item.role === 'tool' || item.type === 'function_call_output') {
        const id = item.tool_call_id ?? item.call_id;
        actions.push(exchangeFact(calls.get(id), item.content ?? item.output));
        calls.delete(id);
      }
      if (item.type === 'message') for (const part of item.content || []) if (part.type === 'output_text') plans.push(String(part.text).replace(/\s+/g, ' ').slice(-200));
    }
    let first; try {first = JSON.parse(this.messages[0].content);} catch {first = {context: this.messages[0].content};}
    if (!first || typeof first !== 'object' || Array.isArray(first)) first = {context:this.messages[0].content};
    first.contextMemory = {compactions: ++this.compactions, plans: [...(first.contextMemory?.plans || []), ...plans].filter(Boolean).slice(-3), recentActions: [...(first.contextMemory?.recentActions || []), ...actions].filter(Boolean).slice(-16), notice: `Earlier completed exchanges were compressed with an estimated ${startAt}-token prompt budget. Initial facts may be stale; use the latest observation and token.`};
    if (this.latestToken && first.observation_token !== this.latestToken) {
      first.observation_token = this.latestToken;
      // Do not associate a fresh write reference with outdated legal actions.
      first.choices = {actions:[], truncated:true, next:0};
      delete first.summary;
      first.refresh = 'Read game_observe and game_options again before acting.';
    }
    if (this.latestReceipt) first.lastResult = this.latestReceipt;
    delete first.lastRead;
    if (cut === this.messages.length && this.latestRead) first.lastRead = this.latestRead;
    const tail = this.messages.slice(cut);
    const otherTokens = this.fixedTokens + prefix.at(-1) - prefix[cut];
    const message = () => ({role:'user', content:JSON.stringify(first)});
    trimOpening(first, () => otherTokens + estimateTokens(message()) <= contextBudget);
    this.messages = [message(), ...tail];
    this.#rebuildAccounts();
    if (this.promptTokens > contextBudget && tail.length) return this.compact(true);
    if (this.promptTokens > contextBudget) throw new ModelApiError('api_budget','当前上下文容不下工具和局面，请增大上下文或降低输出上限。');
    return {compactions: this.compactions, beforeBytes: bytes, afterBytes: size(this.messages), tokens: promptTokens};
  }

  tokenBreakdown() {
    return {fixedPrefix:this.fixedTokens, opening:this.messageTokens[0] || 0,
      history:this.messageTokens.slice(1).reduce((sum, value) => sum + value, 0),
      latestMessage:this.messageTokens.at(-1) || 0, total:this.promptTokens};
  }

  async complete(options = {}) {
    const config = this.config, responses = config.protocol === 'responses';
    const tools = this.wireTools;
    const payload = config.protocol === 'messages' ? messagesPayload(config, this.instruction, this.messages, tools) : responses
      ? {model: config.model, instructions: this.instruction, input: this.messages, tools, tool_choice: 'auto', ...(config.maxOutputTokens === null ? {} : {max_output_tokens: config.maxOutputTokens}), store: false, include: ['reasoning.encrypted_content']}
      : {model: config.model, messages: [{role: 'system', content: this.instruction}, ...this.messages], tools, tool_choice: 'auto', ...(config.maxOutputTokens === null ? {} : {[config.tokenParameter]: config.maxOutputTokens})};
    // Keep room for complete tool arguments under tight generation caps. Never send
    // provider-specific options to gateways that merely expose a similar model name.
    if (config.protocol === 'chat-completions' && config.maxOutputTokens && config.maxOutputTokens <= 2048 &&
        new URL(config.endpoint).origin === 'https://api.deepseek.com' && ['deepseek-flash','deepseek-v4-pro'].includes(config.model)) {
      payload.reasoning_effort = 'low';
    }
    let body = await request(config, payload, options);
    if (!body || typeof body !== 'object' || Array.isArray(body) || body.error) throw new ModelApiError('api_invalid_response', '服务商返回错误，请核对模型、鉴权和工具支持。');
    const usage = usageOf(body, config.protocol === 'messages');
    if ((responses && body.status === 'incomplete' && body.incomplete_details?.reason === 'max_output_tokens') ||
        body.choices?.[0]?.finish_reason === 'length' || body.stop_reason === 'max_tokens') {
      const error = new ModelApiError('api_output_limit', '模型输出被截断，请调高输出上限或更换模型。');
      error.usage = usage;
      throw error;
    }
    if (config.protocol === 'messages') body = fromMessages(body);
    let calls, text, reasoning = '', reasoningKind = 'none', additions;
    if (responses) {
      if (!Array.isArray(body.output) || body.output.some(row => !row?.type) || (body.status && body.status !== 'completed') || body.error) throw new ModelApiError('api_invalid_response', 'Responses 接口没有返回可用输出。');
      additions = body.output;
      calls = body.output.filter(item => item.type === 'function_call').map(item => ({id: item.call_id, name: item.name, arguments: item.arguments}));
      text = body.output.filter(item => item.type === 'message').flatMap(item => item.content || []).filter(item => item.type === 'output_text').map(item => item.text).join('\n');
      reasoning = body.output.filter(item => item.type === 'reasoning').flatMap(item => item.summary || []).filter(item => item.type === 'summary_text').map(item => item.text).join('\n');
      const encrypted = body.output.some(item => item.type === 'reasoning' && item.encrypted_content);
      reasoningKind = reasoning ? 'provider_summary' : encrypted ? 'encrypted_unavailable' : 'none';
    } else {
      const message = body.choices?.[0]?.message;
      if (!message || message.role !== 'assistant') throw new ModelApiError('api_invalid_response', 'Chat Completions 接口没有返回可用消息。');
      const kept = {role: 'assistant', content: message.content ?? null};
      if (message.tool_calls != null && (!Array.isArray(message.tool_calls) || message.tool_calls.some(item => !item?.function))) throw new ModelApiError('api_invalid_tools', '无效的工具调用格式。');
      if (message.tool_calls?.length) kept.tool_calls = message.tool_calls;
      // Some compatible reasoning models require this field on subsequent tool requests.
      if (message.reasoning_content !== undefined) kept.reasoning_content = message.reasoning_content;
      additions = [kept];
      calls = (message.tool_calls || []).map(item => ({id: item.id, name: item.function?.name, arguments: item.function?.arguments}));
      text = typeof message.content === 'string' ? message.content : '';
      reasoning = typeof message.reasoning_content === 'string' ? message.reasoning_content : '';
      reasoningKind = reasoning ? 'provider_reasoning_content' : 'none';
    }
    if (calls.length > 32 || calls.some(call => typeof call.id !== 'string' || !call.id.trim() || call.id.length > 512 || !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(call.name || '')) || new Set(calls.map(call => call.id)).size !== calls.length) throw new ModelApiError('api_invalid_tools', '模型返回了无效或过多的工具调用。');
    for (const item of additions) {this.messages.push(item); this.#account(item);}
    return {calls, text, reasoning, reasoningKind, usage};
  }

  result(call, value) {
    const receipt = value?.result ?? value;
    this.latestRead = receipt?.follow_up ? recentPage('game_options',receipt.follow_up) : recentPage(call.name, receipt);
    const token = receipt?.next_observation_token || receipt?.observation_token;
    if (token) this.latestToken = token;
    if (receipt?.status || receipt?.error || receipt?.results) {
      this.latestReceipt = {status:receipt.status, error:receipt.error?.toString().slice(0,120), code:receipt.code,
        batch:receipt.results?.map(row => row.status || row.code)};
    }
    const output = JSON.stringify(value);
    const item = this.config.protocol === 'responses' ? {type: 'function_call_output', call_id: call.id, output} : {role: 'tool', tool_call_id: call.id, content: output};
    this.messages.push(item);
    this.#account(item);
  }

  remind(message) {const item = {role: 'user', content: message}; this.messages.push(item); this.#account(item);}
}

export async function checkModelApi(input, options) {
  const config = normalizeModelApi(input);
  const routes = apiRoutes(config);
  const results = await Promise.allSettled(routes.map(route => checkRoute(route, options)));
  const failed = results.flatMap((result, index) => result.status === 'rejected' ? [index] : []);
  if (failed.length) {
    const first = results[failed[0]].reason;
    if (routes.length === 1) throw first;
    throw new ModelApiError(first.code || 'api_failed', failed.map(index => {
      const error = results[index].reason;
      return `线路 ${index + 1} · ${error instanceof ModelApiError ? error.message : '无效响应'}`;
    }).join(' '));
  }
  return {ok:true, protocol:config.protocol, model:config.model, checked:routes.length};
}

async function checkRoute(config, options) {
  const conversation = new ModelConversation(config, [{name: 'connection_ready', description: 'Confirm this connection supports function calls.', inputSchema: {type: 'object', properties: {}, additionalProperties: false}}], 'This is a tool compatibility check. Call connection_ready exactly once with an empty object. No other output is needed.', 'Check the connection now.');
  let result;
  try {result = await conversation.complete(options);}
  catch (error) {
    if (error.code !== 'api_token_parameter' || !config.maxOutputTokens || error.preferred === config.tokenParameter) throw error;
    config.tokenParameter = error.preferred;
    result = await conversation.complete(options);
  }
  const ready = result.calls.length === 1 && result.calls.some(call => {
    if (call.name !== 'connection_ready') return false;
    try {const value = JSON.parse(call.arguments); return value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0;} catch {return false;}
  });
  if (!ready) throw new ModelApiError('api_tools_required', '已收到响应，但模型未按要求调用工具。请确认该模型和接口支持工具调用。');

}
