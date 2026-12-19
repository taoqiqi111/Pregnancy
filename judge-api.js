// Independent Judge API client (Native Tool Calling + JSON + explicitly selected local mode).
// Runs in background after each AI reply (MESSAGE_RECEIVED) without polluting main chat text.
// System prompt stays strictly in background and is never rendered in frontend UI.

import { rollPool, resolveConception } from './dice.js';
import { HUMAN_TOOL_DEFINITIONS, dispatchToolCalls } from './human-bio.js';

const judgeSecrets = new Map();
const judgeSecretKey = ch => 'pregnancy:judge:' + encodeURIComponent(String(ch?.endpoint || '') + '|' + String(ch?.id || ''));
export function getJudgeKey(ch) {
  const k=judgeSecretKey(ch);
  if (judgeSecrets.has(k)) return judgeSecrets.get(k);
  try { return globalThis.localStorage?.getItem(k) || ''; } catch { return ''; }
}
export function setJudgeKey(ch,value) {
  const k=judgeSecretKey(ch), v=String(value||'').trim();
  judgeSecrets.set(k,v);
  try { if(v) globalThis.localStorage?.setItem(k,v); else globalThis.localStorage?.removeItem(k); } catch {}
  delete ch.apiKey;
}
export function judgeEndpoint(raw,kind='chat'){
 const u=new URL(String(raw||'').trim());
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('请输入有效的 HTTP/HTTPS API 地址');
 let p=u.pathname.replace(/\/+$/,'').replace(/\/(?:chat\/completions|models)$/,'');
 if(!p||p==='/')p='/v1';
 u.pathname=p+(kind==='models'?'/models':'/chat/completions');u.hash='';return u.toString();
}
export async function fetchJudgeModels(ch,{fetcher=globalThis.fetch,signal}={}){
 const url=judgeEndpoint(ch.endpoint,'models'),key=getJudgeKey(ch),controller=new AbortController();
 const abort=()=>controller.abort();
 if(signal?.aborted)throw Error('请求已取消');
 signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(abort,20000);
 try{
 const res=await fetcher(url,{method:'GET',headers:key?{Authorization:'Bearer '+key}:{},signal:controller.signal,redirect:'error'});
 if(!res.ok)throw Error('HTTP '+res.status+({401:'：请检查 API Key',403:'：访问权限不足',404:'：接口不提供模型列表或 API 路径错误',429:'：请求频率受限'}[res.status]||''));
 const data=await res.json();
 const list=Array.isArray(data)?data:Array.isArray(data?.data)?data.data:Array.isArray(data?.models)?data.models:null;
 if(!list)throw Error('接口没有返回兼容的模型列表');
 const models=[...new Set(list.map(x=>typeof x==='string'?x:x?.id||x?.name).filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim()))].sort();
 if(!models.length)throw Error('接口返回空模型列表');
 return models;
 }catch(e){if(controller.signal.aborted)throw Error('模型请求超时或取消');if(e instanceof TypeError)throw Error('网络请求失败：检查地址、浏览器 CORS 或 HTTPS 混合内容限制');throw e}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}

export function createJudgeConfig() {
  return {
    autoRun: false,
    mode: 'api', // 'api' | 'local'
    toolCalling: true,
    activeChannel: 'default',
    channels: [
      {
        id: 'default',
        name: '独立推演渠道 1',
        endpoint: 'https://api.openai.com/v1/chat/completions',
        model: 'gpt-4o-mini',
        temperature: 0.2,
        maxTokens: 700
      }
    ],
    lastStatus: '待机',
    lastRunAt: null,
    lastSummary: ''
  };
}

export function ensureJudgeConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return createJudgeConfig();
  cfg.autoRun = Boolean(cfg.autoRun);
  cfg.mode ||= 'api';
  cfg.toolCalling = cfg.toolCalling !== false;
  if (!Array.isArray(cfg.channels) || !cfg.channels.length) {
    cfg.channels = createJudgeConfig().channels;
  }
  for(const ch of cfg.channels) { if(ch.apiKey) setJudgeKey(ch,ch.apiKey); else delete ch.apiKey; }
  cfg.activeChannel ||= cfg.channels[0].id;
  cfg.lastStatus ||= '待机';
  return cfg;
}

export function getActiveChannel(cfg) {
  ensureJudgeConfig(cfg);
  return cfg.channels.find(c => c.id === cfg.activeChannel) || cfg.channels[0];
}

// Background-only structured system prompt for the independent judge API
function buildJudgeSystemPrompt(useTools = true) {
  return [
    '你是 SillyTavern / TauriTavern / Luker 人类孕期状态机的后台静默状态推演引擎。',
    useTools
      ? '请优先通过原生工具调用（pg_advance_time、pg_update_maternal_status、pg_repro_intervention、pg_write_diary、pg_record_cognition）执行精确变更；同时也可以输出严格 JSON 对象描述受孕、产检知晓、胎位/产程与症状变更。'
      : '阅读最新一轮对话正文与当前角色状态和骰池结果，只输出严格 JSON 对象，不要输出任何解释文字。',
    'JSON Schema:',
    '{',
    '  "daysPassed": 0,',
    '  "conceptionEvent": false,',
    '  "protectionFactor": 1.0,',
    '  "revealedKnown": false,',
    '  "advanceLabor": false,',
    '  "addSymptoms": [],',
    '  "eventNote": "",',
    '  "sexRevealed": false',
    '}',
    '规则：不要篡改已锁定的胎数、性别或着床天数；严禁臆造正文未提及的跨月时间跳跃。'
  ].join('\n');
}

function extractJson(text) {
  const raw = String(text || '').trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw;
  const first = candidate.indexOf('{');
  const last = candidate.lastIndexOf('}');
  if (first < 0 || last <= first) return null;
  try {
    const result = JSON.parse(candidate.slice(first, last + 1));
    return result && typeof result === 'object' && !Array.isArray(result) ? result : null;
  } catch {
    return null;
  }
}

// Local deterministic parser for preview/offline testing or when mode === 'local'
export function runLocalHeuristicJudge(messageText) {
  const txt = String(messageText || '');
  let daysPassed = 0;
  const dayMatch = txt.match(/(?:过了\s*(\d+)\s*天|(?:^|[，。；、\s])([0-9]+)\s*天后|过了\s*(\d+)\s*周|(?:^|[，。；、\s])([0-9]+)\s*周后|次日|第二天)/);
  if (dayMatch) {
    if (dayMatch[1] || dayMatch[2]) daysPassed = Math.min(60, parseInt(dayMatch[1] || dayMatch[2], 10));
    else if (dayMatch[3] || dayMatch[4]) daysPassed = Math.min(90, parseInt(dayMatch[3] || dayMatch[4], 10) * 7);
    else if (/次日|第二天/.test(dayMatch[0])) daysPassed = 1;

  }
  const conceptionEvent = /(?:受孕测试触发|发生了?无防护同房|完成了?无防护同房)/.test(txt) && !/(?:没有|未曾|并未|不会|计划|假设)/.test(txt);
  const revealedKnown = /(?:两条杠|早孕试纸阳性|B超确认怀孕|确诊怀孕|你怀孕了)/.test(txt) && !/(?:没有|未曾|并未|阴性|假设)/.test(txt);
  const advanceLabor = /(?:进入第一产程|进入第二产程|进入第三产程|胎盘已娩出)/.test(txt) && !/(?:没有|未曾|并未|假设)/.test(txt);
  const sexRevealed = /(?:男孩|女孩|性别是|小王子|小公主)/.test(txt);
  const addSymptoms = [];
  for (const sym of ['恶心', '疲劳', '腰酸', '尿频', '胎动感知', '假性宫缩(Braxton Hicks)', '下肢轻度水肿', '出血', '液体流出', '严重头痛', '胎动明显减少']) {
    const key = sym.split('(')[0];
    if (txt.includes(key)) addSymptoms.push(sym);
  }
  return {
    daysPassed,
    conceptionEvent,
    protectionFactor: /避孕|安全套/.test(txt) ? 0.05 : 1.0,
    revealedKnown,
    advanceLabor,
    addSymptoms,
    eventNote: txt.trim() ? `自动推演摘录：${txt.trim().slice(0, 48)}${txt.trim().length > 48 ? '…' : ''}` : '',
    sexRevealed
  };
}

export async function runJudgePipeline({
  state,
  profile,
  messageText,
  applyActions,
  signal
}) {
  if(signal?.aborted) throw new Error("推演已取消");
  const cfg = ensureJudgeConfig(state.judge);
  const packet = rollPool(state.dice, false);
  let verdict = null;
  let toolResults = [];
  let source = 'local';

  if (cfg.mode === 'api') {
    const ch = getActiveChannel(cfg);
    if (ch && ch.endpoint && getJudgeKey(ch)) {
      try {
        const body = {
          model: ch.model || 'gpt-4o-mini',
          temperature: Number(ch.temperature ?? 0.2),
          max_tokens: Number(ch.maxTokens ?? 700),
          messages: [
            { role: 'system', content: buildJudgeSystemPrompt(cfg.toolCalling) },
            {
              role: 'user',
              content: JSON.stringify({
                profile: {
                  name: profile.name,
                  stage: profile.stage,
                  day: profile.day,
                  cycleDay: profile.cycleDay,
                  known: profile.known,
                  fetusCount: profile.fetuses.length,
                  bio: {
                    vitality: profile.bio?.vitality,
                    stress: profile.bio?.stress,
                    uterinePressure: profile.bio?.uterinePressure,
                    amnionRuptured: profile.bio?.amnion?.ruptured
                  }
                },
                dice: packet.values,
                latestReply: String(messageText || '').slice(-2500)
              })
            }
          ]
        };
        if (cfg.toolCalling) {
          body.tools = HUMAN_TOOL_DEFINITIONS;
          body.tool_choice = 'auto';
        }
        const timeout = AbortSignal.timeout(60000);
        const requestSignal = signal ? AbortSignal.any([signal,timeout]) : timeout;
        const res = await fetch(judgeEndpoint(ch.endpoint), {
          signal:requestSignal,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${getJudgeKey(ch)}`
          },
          body: JSON.stringify(body)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if(signal?.aborted) throw new Error("推演已取消");
        const msgObj = data?.choices?.[0]?.message || {};
        if (Array.isArray(msgObj.tool_calls) && msgObj.tool_calls.length) {
          toolResults = dispatchToolCalls(profile, msgObj.tool_calls, applyActions);
          source = `API ToolCall (${ch.name})`;
        }
        verdict = extractJson(msgObj.content || '');
        if (verdict && source === 'local') source = `API (${ch.name})`;
      } catch (err) {
        cfg.lastStatus = `API 调用失败（${err.message}）`;
        throw err;
      }
    } else {
      cfg.lastStatus = '未配置 API Key';
      throw new Error(cfg.lastStatus);
    }
  }

  if (!verdict && !toolResults.length) {
    if (cfg.mode === 'api') throw new Error('API 未返回有效推演结果');
    verdict = runLocalHeuristicJudge(messageText);
    if (source === 'local' && cfg.mode === 'local') {
      cfg.lastStatus = '本地规则推演完成';
    }
  } else {
    cfg.lastStatus = `${source} 推演成功`;
  }

  if(signal?.aborted) throw new Error("推演已取消");
  const logs = toolResults.map(r => `[工具 ${r.name}] ${r.message}`);
  if (verdict) {
    verdict.daysPassed = Math.max(0, Math.min(365, Math.trunc(Number(verdict.daysPassed)||0)));
    for (const k of ['conceptionEvent','revealedKnown','advanceLabor','sexRevealed']) verdict[k] = verdict[k] === true;
    verdict.addSymptoms = Array.isArray(verdict.addSymptoms) ? verdict.addSymptoms.filter(x=>typeof x==='string').map(x=>x.slice(0,80)).slice(0,20) : [];
    verdict.eventNote = typeof verdict.eventNote==='string' ? verdict.eventNote.slice(0,500) : '';
    if (verdict.daysPassed > 0 && !toolResults.some(r => r.name === 'pg_advance_time')) {
      applyActions.advanceDays(profile, verdict.daysPassed);
      logs.push(`时间推进 +${verdict.daysPassed} 天`);
    }
    if (verdict.conceptionEvent && profile.stage === 'cycle') {
      const cRes = resolveConception(profile, state.dice, Math.max(0, Math.min(1, Number.isFinite(Number(verdict.protectionFactor)) && verdict.protectionFactor != null ? Number(verdict.protectionFactor) : 1)));
      if (cRes.conceived) {
        applyActions.applyConception(profile, cRes);
      }
      logs.push(cRes.summary);
    }
    if (verdict.revealedKnown && !profile.known && (profile.stage === 'pregnancy' || profile.stage === 'labor')) {
      profile.known = true;
      logs.push('角色已明确知晓妊娠状态');
    }
    if (verdict.sexRevealed && profile.fetuses.length) {
      profile.fetuses.forEach(f => {
        if (f.hiddenSex && (!f.sex || f.sex === '未知')) f.sex = f.hiddenSex;
      });
      logs.push('已解锁已锁定胎儿的检查性别');
    }
    if (verdict.advanceLabor && (profile.stage === 'pregnancy' || profile.stage === 'labor')) {
      applyActions.advanceLabor(profile);
      logs.push('产程状态已推进');
    }
    if (Array.isArray(verdict.addSymptoms) && verdict.addSymptoms.length) {
      for (const sym of verdict.addSymptoms) {
        if (sym && !profile.symptoms.includes(sym)) profile.symptoms.push(sym);
      }
      logs.push(`新增症状：${verdict.addSymptoms.join('、')}`);
    }
    if (verdict.eventNote) {
      profile.events.push({ day: profile.day, text: verdict.eventNote });
    }
  }

  cfg.lastRunAt = new Date().toLocaleTimeString();
  cfg.lastSummary = logs.join('；') || '本轮正文无显著生理状态变更';
  return { source, verdict, toolResults, summary: cfg.lastSummary, dice: packet };
}
