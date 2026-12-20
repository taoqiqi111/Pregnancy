import { fresh, ensureState, prompt, advance, start, applyConceptionResult, nextLabor, syncAchievements } from './engine.js';
import { mount, mountFloatingOrb } from './ui.js';
import { captureFloor, rollbackDeleted, floorId, isFloorExcluded } from './rollback.js';
import { runJudgePipeline, selectTrackingTargets, detectConfirmedPregnancy } from './judge-api.js';
import { getHostContext } from './host-adapter.js';
import { makePregnancyEntry } from './entry-ui.js';

const KEY = 'pregnancy_v2';
let current = null, render = null, renderFab = null, lastPrompt = null;
let generation = 0, queue = Promise.resolve(), pending = null;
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
function invalidate() { generation++; pending?.abort(); pending = null; queue = Promise.resolve(); }
function load() {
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
function enqueueReceived(id) {
  const h = getHostContext();
  if (!pluginEnabled || !sameHost(h) || !Array.isArray(h.chat) || !current.judge?.autoRun) return;
  reconcile();
  const s = current, epoch = generation, index = Number(id), m = h.chat[index];
  if (!m || m.is_user || m.is_system) return;
  const fid = floorId(m, true), text = String(m.mes || ''), swipe = m.swipe_id ?? 0;
  safeCall(h.saveChat);
  const live = () => {
    const hh = getHostContext();
    if (!pluginEnabled || generation !== epoch || !sameHost(hh, s) || !s.judge?.autoRun) return null;
    const i = hh.chat?.findIndex(x => floorId(x) === fid) ?? -1;
    const mm = hh.chat?.[i];
    return i >= 0 && String(mm?.mes || '') === text && (mm?.swipe_id ?? 0) === swipe ? {h:hh,i} : null;
  };
  queue = queue.catch(reportError).then(async () => {
    const match = live();
    if (!match || isFloorExcluded(s, fid)) return;
    if (!captureFloor(s, match.h.chat, match.i)) return;
    save(s, false);
    const frame = s.floorFrames.find(f => f.id === fid);
    const previous=match.h.chat.slice(0,match.i).reverse().find(x=>x.is_user&&!x.is_system);
    const targets=selectTrackingTargets(s.profiles,match.h.chat[match.i],previous?.mes||'');
    if(!targets.length){frame.note='未识别到唯一可归属的人物，未修改状态';s.judge.lastStatus=frame.note;save(s);render?.();return;}
    const baseline=JSON.stringify([s.profiles,s.dice,s.judge.mode,s.judge.activeChannel]);
    const work={profiles:clone(s.profiles),active:s.active,dice:clone(s.dice),judge:clone(s.judge)};
    const controller=new AbortController();pending=controller;
    s.judge.lastStatus='正在读取正文…';save(s,false);render?.();
    try{
      const summaries=[];
      for(const item of targets){
        if(!live()||controller.signal.aborted||isFloorExcluded(s,fid))return;
        const p=work.profiles.find(x=>x.id===item.id);if(!p)continue;
        const res=await runJudgePipeline({state:work,profile:p,messageText:item.text,previousUser:item.context,applyActions:actions,signal:controller.signal});
        summaries.push(p.name+'：'+res.summary);
      }
      if(!live()||controller.signal.aborted||!s.floorFrames.includes(frame)||isFloorExcluded(s,fid))return;
      if(JSON.stringify([s.profiles,s.dice,s.judge.mode,s.judge.activeChannel])!==baseline){
        frame.note='状态或渠道已手动修改，本次结果未应用';s.judge.lastStatus=frame.note;save(s);render?.();return;
      }
      for(const p of work.profiles){const target=s.profiles.find(x=>x.id===p.id);if(target)Object.assign(target,p);}
      s.dice=work.dice;
      s.judge.lastRunAt=work.judge.lastRunAt;
      s.judge.lastSummary=summaries.join('；');
      s.judge.lastStatus='正文追踪完成 · '+targets.length+' 位角色';
      frame.note=s.judge.lastSummary;save(s);render?.();
    }catch(e){
      if(live()&&!controller.signal.aborted&&s.floorFrames.includes(frame)){frame.note='推演失败，未修改状态';s.judge.lastStatus=String(e?.message||e);save(s);render?.();}
    } finally { if (pending === controller) pending = null; }
  });
}
function syncRecentConfirmation(){
 const h=getHostContext(),s=current;
 if(!pluginEnabled||!sameHost(h)||!Array.isArray(h.chat)||pending)return;
 const p=s.profiles.find(x=>x.id===s.active);
 if(!p||p.stage!=='cycle'){h.notify('请选择尚未建立妊娠的角色','info');return;}
 const index=h.chat.findLastIndex(m=>!m.is_user&&!m.is_system);
 if(index<0)return;
 const m=h.chat[index], targets=selectTrackingTargets(s.profiles,m);
 const target=targets.find(t=>t.id===p.id);
 const direct=target&&detectConfirmedPregnancy(target.text);
 if(!direct?.confirmed||direct.age==null){h.notify('最近一条AI正文未明确确认该人物妊娠及孕龄，请手动补录','warning');return;}
 const fid=floorId(m,true);
 if(isFloorExcluded(s,fid)){h.notify('此楼已排除追踪','warning');return;}
 invalidate();
 if(!s.floorFrames.some(f=>f.id===fid))captureFloor(s,h.chat,index,'手动同步确诊');
 start(p,direct.age,1);p.known=true;
 s.judge.lastStatus='已同步正文确诊';s.judge.lastSummary=p.name+'：孕'+Math.floor(direct.age/7)+'周，胎数暂按单胎';
 const frame=s.floorFrames.find(f=>f.id===fid);if(frame)frame.note=s.judge.lastSummary;
 safeCall(h.saveChat);save(s);render?.();
}
function init() {
  const h = getHostContext(), target = h.findMountTarget?.();
  if (!h.available || document.getElementById('pregnancy-v2-dialog')) return;
  entry = makePregnancyEntry(target,{version:'3.4.1',initialOrb:orbVisible,initialEnabled:pluginEnabled,onEnabledChange:setPluginEnabled,onOpen:()=>{if(panelDirty||!panelRender)refreshPanel()},onOrbChange:setOrbVisible,onOrbReset:resetOrbPosition,onSync:syncRecentConfirmation});
  entry.setEnabled(pluginEnabled);
  load();
  const on = (name, fn) => { if (h.eventTypes?.[name]) h.eventSource?.on(h.eventTypes[name],fn); };
  on('CHAT_CHANGED',load); on('MESSAGE_RECEIVED',enqueueReceived);
  for (const name of ['MESSAGE_DELETED','MESSAGE_EDITED','MESSAGE_SWIPED','MESSAGE_UPDATED']) on(name,reconcile);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once:true }); else init();
