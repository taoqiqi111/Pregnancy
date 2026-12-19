import {fresh,prompt,checkpoint} from './engine.js';import {mount} from './ui.js';
const KEY='pregnancy_v2';let current=null,render=null;
function ctx(){return globalThis.SillyTavern?.getContext?.()}
function apply(){const c=ctx();if(!c||!current)return;c.setExtensionPrompt?.(KEY,prompt(current),1,0,false)}
function save(){const c=ctx();if(!c||!current)return;apply();c.saveMetadata?.()}
function load(){const c=ctx();if(!c?.chatMetadata)return;current=c.chatMetadata[KEY]??=fresh();const panel=document.querySelector('#pregnancy-v2-panel');if(panel)render=mount(panel,current,save);apply()}
function init(){const c=ctx(),target=document.querySelector('#extensions_settings2')||document.querySelector('#extensions_settings');if(!c||!target)return;const wrap=document.createElement('details');wrap.id='pregnancy-v2-wrap';const title=document.createElement('summary');title.textContent='Pregnancy · 孕期档案 2.0';const panel=document.createElement('div');panel.id='pregnancy-v2-panel';wrap.append(title,panel);target.append(wrap);load();const events=c.eventTypes||c.event_types||{};const bus=c.eventSource;for(const k of ['CHAT_CHANGED'])if(events[k])bus?.on(events[k],load);if(events.MESSAGE_RECEIVED)bus?.on(events.MESSAGE_RECEIVED,id=>{if(!current||!current.enabled)return;const key=String(id);if(current.processed.includes(key))return;checkpoint(current,'楼层 '+key);current.processed.push(key);save()});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
