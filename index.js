import {fresh,prompt} from './engine.js';
import {mount} from './ui.js';
import {captureFloor,reconcile,migrate} from './rollback.js';
const KEY='pregnancy_v2';let current=null,render=null,owner=null,lastPrompt=null;
const ctx=()=>globalThis.SillyTavern?.getContext?.();
const identity=c=>c?.chatId??c?.getCurrentChatId?.()??c?.chatMetadata;
function valid(c){return !!(c&&current&&c.chatMetadata?.[KEY]===current&&identity(c)===owner)}
function apply(c=ctx()){if(!valid(c))return;const value=prompt(current);if(value===lastPrompt)return;c.setExtensionPrompt?.(KEY,value,1,0,false);lastPrompt=value}
function persist(c=ctx()){if(!valid(c))return;try{Promise.resolve(c.saveMetadata?.()).catch(e=>console.error('[Pregnancy] metadata save',e))}catch(e){console.error('[Pregnancy] metadata save',e)}}
function save(){const c=ctx();if(!valid(c))return;apply(c);persist(c)}
function check(){const c=ctx();if(!valid(c)||!Array.isArray(c.chat))return;const r=reconcile(current,c.chat);if(r){save();refreshOpen();if(r.restored)globalThis.toastr?.info?.('Pregnancy：已恢复楼层 '+r.index+' 之前的状态')}}
function load(){const c=ctx(),panel=document.querySelector('#pregnancy-v2-panel');current=null;render=null;owner=null;lastPrompt=null;c?.setExtensionPrompt?.(KEY,'',1,0,false);if(!c?.chatMetadata){panel?.replaceChildren();return}const state=c.chatMetadata[KEY]??=fresh();if(!Array.isArray(state.profiles))state.profiles=[];if(!Array.isArray(state.history))state.history=[];current=migrate(state);owner=identity(c);if(Array.isArray(c.chat))reconcile(current,c.chat);if(panel)render=mount(panel,current,()=>{if(current===state&&valid(ctx()))save()});save()}
function received(id){const c=ctx();if(!valid(c)||!current.enabled||!Array.isArray(c.chat))return;check();if(captureFloor(current,c.chat,Number(id))){save();try{Promise.resolve(c.saveChat?.()).catch(console.error)}catch(e){console.error(e)}refreshOpen()}}
function refreshOpen(){if(document.getElementById('pregnancy-v2-wrap')?.open)render?.()}
function init(){const c=ctx(),target=document.querySelector('#extensions_settings2')||document.querySelector('#extensions_settings');if(!c||!target||document.getElementById('pregnancy-v2-wrap'))return;const wrap=document.createElement('details');wrap.id='pregnancy-v2-wrap';const title=document.createElement('summary');title.textContent='Pregnancy · 孕期档案 2.1.1';const panel=document.createElement('div');panel.id='pregnancy-v2-panel';wrap.append(title,panel);target.append(wrap);wrap.addEventListener('toggle',()=>{if(wrap.open)render?.()});load();const events=c.eventTypes||c.event_types||{},bus=c.eventSource;if(!bus)return;const on=(k,fn)=>{if(events[k])bus.on(events[k],fn)};on('CHAT_CHANGED',load);on('MESSAGE_RECEIVED',received);for(const k of ['MESSAGE_DELETED','MESSAGE_EDITED','MESSAGE_SWIPED','MESSAGE_UPDATED'])on(k,check)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
