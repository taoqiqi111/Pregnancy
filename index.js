import { fresh, ensureState, prompt, advance, start, applyConceptionResult, nextLabor, syncAchievements } from './engine.js';
import { mount, mountFloatingOrb } from './ui.js';
import { captureFloor, rollbackDeleted, floorId, isFloorExcluded } from './rollback.js';
import { runJudgePipeline, selectTrackingTargets, detectConfirmedPregnancy, appendJudgeLog, syncAbsoluteStory } from './judge-api.js';
import { getHostContext } from './host-adapter.js';
import { loadBoundStoryContext } from './features.js';
import { parseMaternalContext, applyMaternalContext, parseFetalAwareness, applyFetalAwareness } from './human-bio.js';
import { makePregnancyEntry } from './entry-ui.js';

const KEY = 'pregnancy_v2';
let current = null, render = null, renderFab = null, lastPrompt = null;
let generation = 0, queue = Promise.resolve(), pending = null;
let manualBusy = false;
let receivingTimer=null, generating=false, scheduledIndex=null;
let observedFloor=null, stableSince=0, attemptedFloor=null, previewShown=false;
function hostGenerating(h){if(typeof h.raw?.isGenerating==='boolean')return h.raw.isGenerating;const stop=document.querySelector('#mes_stop');return stop?stop.getClientRects().length>0&&getComputedStyle(stop).visibility!=='hidden':generating;}
function watchCurrentFloor(){const h=getHostContext();if(!pluginEnabled||!sameHost(h)||!current.judge?.autoRun)return;const i=latestAI(h);if(i<0)return;const m=h.chat[i], text=String(m.mes||'');const signature=JSON.stringify([i,m.swipe_id??0,text]);if(signature!==observedFloor){observedFloor=signature;stableSince=Date.now();}const busy=hostGenerating(h);if(busy){const p=current.profiles.find(x=>x.id===current.active);const target=selectTrackingTargets(current.profiles,m).find(x=>x.id===p?.id);if(target&&p){const copy=clone(p);const result=syncAbsoluteStory(copy,target.text,text,advance);const orb=document.querySelector('#pg-fab-wrap .pg-fab-orb span');if(orb&&result.changed){orb.textContent=copy.stage==='cycle'?'D'+copy.cycleDay:copy.stage==='postpartum'?'产'+copy.postpartum+'d':Math.floor(copy.day/7)+'w+'+copy.day%7+'*';orb.title='正文实时预览，回复结束后保存';previewShown=true;}}return;}if(previewShown){previewShown=false;renderFab?.();}if(Date.now()-stableSince<1500||attemptedFloor===signature||pending||manualBusy)return;attemptedFloor=signature;generating=false;enqueueReceived(i,false);}
function latestAI(h){for(let i=(h.chat?.length||0)-1;i>=0;i--){const m=h.chat[i];if(!m.is_user&&!m.is_system&&String(m.mes||'').trim())return i}return -1}
function scheduleLatest(id,delay=900){const h=getHostContext();if(!pluginEnabled||!sameHost(h)||!current.judge?.autoRun)return;const n=Number(id);scheduledIndex=id!=null&&Number.isInteger(n)&&h.chat?.[n]&&!h.chat[n].is_user&&!h.chat[n].is_system?n:null;clearTimeout(receivingTimer);const epoch=generation;receivingTimer=setTimeout(()=>{if(epoch!==generation||hostGenerating(getHostContext()))return;const hh=getHostContext();const i=scheduledIndex??latestAI(hh);if(i>=0&&i===latestAI(hh))watchCurrentFloor()},delay)}
let activatedWorld=[];
let entry = null, panelRender = null, panelDirty = true;
let orbVisible = true, pluginEnabled = true;
try { pluginEnabled = localStorage.getItem('pregnancy:plugin-enabled') !== '0'; } catch {}
function setPluginEnabled(value){pluginEnabled=!!value;try{localStorage.setItem('pregnancy:plugin-enabled',pluginEnabled?'1':'0')}catch{}invalidate();entry?.setEnabled(pluginEnabled);if(!pluginEnabled){panelRender=null;entry?.panel.replaceChildren();}else if(current){const h=getHostContext();if(sameHost(h)&&Array.isArray(h.chat)){rollbackDeleted(current,h.chat);safeCall(h.saveMetadata);}}apply();refreshOrbVisibility();updateEntryStatus();refreshPanel();}
try { orbVisible = localStorage.getItem('pregnancy:orb-visible') !== '0'; } catch {}
function updateEntryStatus() { if (!entry) return; const p = current?.profiles?.find(x=>x.id===current.active); entry.setStatus(!pluginEnabled?'插件已停用':!current?'请先进入聊天':(current.enabled?'后台注入：开启':'后台注入：关闭')+' · '+(p?p.name:'尚未建立角色')); }
function refreshOrbVisibility() { const orb=document.getElementById('pg-fab-wrap'); if(orb) orb.hidden=!orbVisible||!pluginEnabled; }
function resetOrbPosition(){if(current){current.ui.fabPos={right:20,bottom:96};save(current,false);renderFab?.();refreshOrbVisibility();}}
function setOrbVisible(value) { orbVisible=!!value; try{localStorage.setItem('pregnancy:orb-visible',orbVisible?'1':'0')}catch{} if(!orbVisible && current?.ui){current.ui.fabOpen=false;save(current,false)} if(orbVisible){resetOrbPosition();renderFab?.();} refreshOrbVisibility(); }
function refreshPanel(){panelDirty=true;if(!entry?.isOpen())return;const top=entry.scroll.scrollTop;if(!pluginEnabled){entry.panel.textContent='插件已停用，原有档案保留。开启后继续使用。';panelDirty=false;return}if(!current){entry.panel.textContent='请先打开或创建一个聊天，再建立孕期档案。';panelDirty=false;return}if(!panelRender){const s=current;panelRender=mount(entry.panel,s,()=>save(s));}else panelRender();entry.scroll.scrollTop=top;panelDirty=false;}
function openPanel(){entry?.open();}
const clone = value => JSON.parse(JSON.stringify(value));
const actions = { startPregnancy:start, advanceDays: advance, applyConception: applyConceptionResult, advanceLabor: nextLabor };
function sameHost(h, s = current) { return !!(h.available && s && s === current && h.chatMetadata?.[KEY] === s); }
function reportError(e) { console.warn('[Pregnancy]', e); }
function safeCall(fn) { try { Promise.resolve(fn()).catch(reportError); } catch (e) { reportError(e); } }
function apply(h = getHostContext()) {
  if (!sameHost(h)) return;
  const value = pluginEnabled ? prompt(current) : '';
  if (lastPrompt !== value) { h.setExtensionPrompt(KEY, value, 1, 0, false); lastPrompt = value; }
}
function save(s = current, refreshOrb = true) {
  const h = getHostContext();
  if (!sameHost(h, s)) return;
  syncAchievements(s); apply(h); safeCall(h.saveMetadata);
  if (refreshOrb && orbVisible && pluginEnabled) renderFab?.();
  refreshOrbVisibility(); updateEntryStatus();
}
function invalidate() { clearTimeout(receivingTimer); scheduledIndex=null; generation++; pending?.abort(); pending = null; queue = Promise.resolve(); manualBusy=false; entry?.setBusy?.(false); }
function load() {
  generating=false;observedFloor=null;attemptedFloor=null;stableSince=0;previewShown=false;
  activatedWorld=[];
  invalidate();
  const h = getHostContext();
  const panel = entry?.panel;
  current = null; render = refreshPanel; renderFab = null; panelRender = null; panelDirty = true; lastPrompt = null;
  if (h.available) h.setExtensionPrompt(KEY, '', 1, 0, false);
  if (!h.available || !h.chatMetadata) {
    panel?.replaceChildren(); document.querySelector('#pg-fab-wrap')?._pgPositionCleanup?.(); document.querySelector('#pg-fab-wrap')?.remove(); updateEntryStatus(); refreshPanel(); return;
  }
  current = ensureState(h.chatMetadata[KEY] ??= fresh());
  h.chatMetadata[KEY] = current;
  const s = current;
  if (pluginEnabled && Array.isArray(h.chat)) rollbackDeleted(s, h.chat);
  const saveBound = () => save(s);
  panel?.replaceChildren();
  renderFab = mountFloatingOrb(s, saveBound, () => { if (sameHost(getHostContext(), s)) render?.(); }, openPanel);
  refreshOrbVisibility(); save(s, false); refreshPanel();
}
function reconcile() {
  const h = getHostContext();
  if (!pluginEnabled || !sameHost(h) || !Array.isArray(h.chat)) return;
  const result = rollbackDeleted(current, h.chat);
  if (!result) return;
  invalidate(); save(); render?.();
  if (result.restored) h.notify('Pregnancy：已回档至楼层 ' + result.index + ' 之前', 'info');
}
function enqueueReceived(id, manual = false) {
  const h = getHostContext();
  if (!pluginEnabled || !sameHost(h) || !Array.isArray(h.chat) || (!manual && !current.judge?.autoRun)) return;
  reconcile();
  const s = current, epoch = generation, index = Number(id), m = h.chat[index];
  if (!m || m.is_user || m.is_system) return;
  const fid = floorId(m, true), text = String(m.mes || ''), swipe = m.swipe_id ?? 0;
  const worldForFloor=clone(activatedWorld);
  safeCall(h.saveChat);
  const live = () => {
    const hh = getHostContext();
    if (!pluginEnabled || generation !== epoch || !sameHost(hh, s) || (!manual && !s.judge?.autoRun)) return null;
    const i = hh.chat?.findIndex(x => floorId(x) === fid) ?? -1;
    const mm = hh.chat?.[i];
    return i >= 0 && String(mm?.mes || '') === text && (mm?.swipe_id ?? 0) === swipe ? {h:hh,i} : null;
  };
  queue = queue.catch(reportError).then(async () => {
    const match = live();
    if (!match) return;
    const log=(level,stage,detail)=>{if(sameHost(getHostContext(),s))appendJudgeLog(s,{level,stage,detail,floor:match.i})};
    if(isFloorExcluded(s,fid)){log('warn','跳过','此楼已排除追踪');save(s,false);render?.();return;}
    let frame = s.floorFrames.find(f => f.id === fid);
    const existingApplied=!!(frame&&!frame.retryable);
    if(existingApplied&&!manual){if(s.floorFrames.at(-1)!==frame)return;const needs=selectTrackingTargets(s.profiles,match.h.chat[match.i]).some(t=>{const p=clone(s.profiles.find(x=>x.id===t.id));return syncAbsoluteStory(p,t.text,text,advance).changed});if(!needs)return;}
    log('info','开始', (manual?'立即推演':'自动追踪')+' · 正文 '+text.length+' 字符');
    const correctionOnly=!!(frame && (manual||existingApplied) && (frame.applied===true || frame.applied===undefined && !frame.retryable));
    if(manual && frame && s.floorFrames.at(-1)!==frame){log('warn','跳过','后面已有状态记录，请先回档');save(s,false);render?.();match.h.notify('后面已有状态记录，请先在时光机回档再推演该楼','info');return;}
    if(!frame){if(!captureFloor(s,match.h.chat,match.i))return;frame=s.floorFrames.find(f=>f.id===fid);}
    if(!frame)return;
    if(!correctionOnly){frame.applied=false;frame.retryable=true;}
    save(s,false);
    const previous=match.h.chat.slice(0,match.i).reverse().find(x=>x.is_user&&!x.is_system);
    let targets=selectTrackingTargets(s.profiles,match.h.chat[match.i],previous?.mes||'');
    if(manual && !targets.length){const selected=s.profiles.find(p=>p.id===s.active);if(selected)targets=[{id:selected.id,text,context:previous?.mes||''}];}
    if(!targets.length){log('warn','人物识别','无法唯一归属人物，请检查姓名或角色绑定');frame.note='未识别到唯一可归属的人物，未修改状态';s.judge.lastStatus=frame.note;save(s);render?.();return;}
    log('info','人物识别',targets.map(t=>s.profiles.find(p=>p.id===t.id)?.name||'未知').join('、'));
    let localChanged=false;
    for(const item of targets){const p=s.profiles.find(x=>x.id===item.id);if(!p)continue;const result=syncAbsoluteStory(p,item.text,text,advance);if(applyFetalAwareness(p,parseFetalAwareness(item.text))){localChanged=true;log('success','母胎感知',p.name+'：主观感知已更新');}if(applyMaternalContext(p,parseMaternalContext(item.text))){localChanged=true;log('success','母体正文状态',p.name+'：心情与健康记录已更新');}if(result.changed){localChanged=true;log('success','本地日期与孕龄同步',p.name+'：'+result.summary);}}
    if(localChanged){frame.applied=true;frame.retryable=false;frame.note='已本地同步绝对日期及孕龄';save(s);render?.();}
    const baseline=JSON.stringify([s.profiles,s.dice,s.judge.mode,s.judge.activeChannel]);
    const work={profiles:clone(s.profiles),active:s.active,dice:clone(s.dice),judge:clone(s.judge)};
    const controller=new AbortController();pending=controller;
    s.judge.lastStatus='正在读取正文…';save(s,false);render?.();
    try{
      const summaries=[];
      for(const item of targets){
        if(!live()||controller.signal.aborted||isFloorExcluded(s,fid))return;
        const p=work.profiles.find(x=>x.id===item.id);if(!p)continue;
        const storyContext=work.judge.readStoryContext===false?null:await loadBoundStoryContext(match.h.raw,p,worldForFloor);
        log('info','背景读取',storyContext?'角色卡 '+storyContext.character.length+' · 世界书条目 '+storyContext.world.length:'已关闭背景读取');
        if(!live()||controller.signal.aborted)return;
        const res=await runJudgePipeline({state:work,profile:p,messageText:item.text,previousUser:item.context,applyActions:actions,signal:controller.signal,correctionOnly,storyContext,onDiagnostic:log,storyDateText:text});
        summaries.push(p.name+'：'+res.summary);
      }
      if(!live()||controller.signal.aborted||!s.floorFrames.includes(frame)||isFloorExcluded(s,fid))return;
      if(JSON.stringify([s.profiles,s.dice,s.judge.mode,s.judge.activeChannel])!==baseline){
        log('warn','提交取消','状态或渠道已手动修改，本次结果未应用');
        frame.note='状态或渠道已手动修改，本次结果未应用';s.judge.lastStatus=frame.note;save(s);render?.();return;
      }
      for(const p of work.profiles){const target=s.profiles.find(x=>x.id===p.id);if(target)Object.assign(target,p);}
      s.dice=work.dice;
      s.judge.lastRunAt=work.judge.lastRunAt;
      s.judge.lastSummary=summaries.join('；');
      s.judge.lastStatus=(correctionOnly?'状态校准完成':'正文追踪完成')+' · '+targets.length+' 位角色';
      frame.applied=true;frame.retryable=false;frame.note=s.judge.lastSummary;log('success','状态更新',s.judge.lastSummary);save(s);render?.();if(manual)match.h.notify(s.judge.lastStatus+'：'+s.judge.lastSummary,'info');
    }catch(e){
      if(live()&&!controller.signal.aborted&&s.floorFrames.includes(frame)){log('error','推演失败',(e?.code?'['+e.code+'] ':'')+String(e?.message||e));frame.note=localChanged?'独立API失败；本地日期和孕龄已保存':'推演失败，未修改状态';s.judge.lastStatus=String(e?.message||e);save(s);render?.();if(manual)match.h.notify('推演失败：'+s.judge.lastStatus,'warning');}
    } finally { if (pending === controller) pending = null; if(sameHost(getHostContext(),s)){if(controller.signal.aborted)log('warn','取消','请求已取消，结果未提交');save(s,false);render?.();} }
  });
  return queue;
}
function syncRecentConfirmation(){
 const h=getHostContext(),s=current;
 if(!pluginEnabled||!sameHost(h)||!Array.isArray(h.chat))return;
 if(pending||manualBusy){h.notify('正在推演，请勿重复点击','info');return;}
 if(!s.profiles.length){h.notify('请先建立人物档案','warning');return;}
 let index=h.chat.length-1;
 while(index>=0&&(h.chat[index].is_user||h.chat[index].is_system||!String(h.chat[index].mes||'').trim()))index--;
 if(index<0){h.notify('没有可推演的AI正文','warning');return;}
 if(isFloorExcluded(s,floorId(h.chat[index]))){h.notify('此楼已排除追踪','warning');return;}
 manualBusy=true;entry?.setBusy?.(true);
 h.notify('开始读取最近一条AI正文','info');
 const epoch=generation;Promise.resolve(enqueueReceived(index,true)).finally(()=>{if(epoch===generation){manualBusy=false;entry?.setBusy?.(false);}});
}
function init() {
  const h = getHostContext(), target = h.findMountTarget?.();
  if (!h.available || document.getElementById('pregnancy-v2-dialog')) return;
  entry = makePregnancyEntry(target,{version:'3.6.8',initialOrb:orbVisible,initialEnabled:pluginEnabled,onEnabledChange:setPluginEnabled,onOpen:()=>{if(panelDirty||!panelRender)refreshPanel()},onOrbChange:setOrbVisible,onOrbReset:resetOrbPosition,onSync:syncRecentConfirmation});
  entry.setEnabled(pluginEnabled);
  load();
  const on = (name, fn, fallback) => { const event=h.eventTypes?.[name]||fallback;if(event)h.eventSource?.on(event,fn); };
  on('CHAT_CHANGED',load);
  h.eventSource?.on(h.eventTypes?.WORLDINFO_ENTRIES_LOADED||'worldinfo_entries_loaded',()=>{activatedWorld=[]});
  h.eventSource?.on(h.eventTypes?.WORLD_INFO_ACTIVATED||'world_info_activated',entries=>{activatedWorld=Array.isArray(entries)?entries.filter(e=>e&&typeof e.content==='string').slice(0,30).map(e=>({world:String(e.world||''),comment:String(e.comment||''),content:e.content.slice(0,1000),disable:e.disable})):[]}); on('MESSAGE_RECEIVED',id=>scheduleLatest(id), 'message_received');
  on('GENERATION_STARTED',()=>{generating=true;clearTimeout(receivingTimer)},'generation_started');
  on('GENERATION_ENDED',()=>{generating=false;scheduleLatest(null,500)},'generation_ended');
  on('GENERATION_STOPPED',()=>{generating=false;scheduleLatest(null,900)},'generation_stopped');
  on('CHARACTER_MESSAGE_RENDERED',id=>scheduleLatest(id),'character_message_rendered');
  on('MESSAGE_DELETED',()=>{reconcile();observedFloor=null;attemptedFloor=null},'message_deleted');
  setInterval(()=>{try{watchCurrentFloor()}catch(e){reportError(e)}},1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)watchCurrentFloor()});
  for(const name of ['MESSAGE_EDITED','MESSAGE_SWIPED','MESSAGE_UPDATED'])on(name,id=>{if(generating){scheduleLatest(id);return}reconcile();scheduleLatest(id)},name.toLowerCase());
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once:true }); else init();
