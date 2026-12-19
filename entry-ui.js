/* Native magic-wand entry and responsive panel shell. */
export function makePregnancyEntry(target,{onOpen,onOrbChange,version="3.3.1",initialOrb=true}={}){
  const e=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
  const b=(text,cls)=>{const n=e('button',cls,text);n.type='button';return n};
  const wrap=e('details','pg-entry-settings');wrap.id='pregnancy-v2-wrap';
  const title=e('summary','pg-entry-summary');title.append(e('span',null,'孕期档案'),e('small','pg-entry-version','v'+version),e('i','fa-solid fa-chevron-down pg-entry-chevron'));wrap.append(title);
  const settings=e('div','pg-entry-body');
  const openButton=b('打开孕期档案','pg-entry-open');settings.append(openButton);
  const status=e('div','pg-entry-status','请先进入聊天');settings.append(status);
  const toggle=e('input');toggle.type='checkbox';toggle.checked=initialOrb;
  const label=e('label','pg-entry-row');label.append(e('span',null,'显示悬浮球'),toggle);
  settings.append(label,e('small','pg-entry-help','也可从输入框旁的魔法棒菜单打开。'));wrap.append(settings);target.append(wrap);
  const dialog=e('dialog','pg-shell-dialog');dialog.id='pregnancy-v2-dialog';dialog.setAttribute('aria-labelledby','pg-shell-title');
  const header=e('header','pg-shell-header'), heading=e('strong',null,'孕期档案');heading.id='pg-shell-title';
  const close=b('×','pg-shell-close');close.setAttribute('aria-label','关闭孕期档案');
  header.append(heading,e('small','pg-entry-version','v'+version),close);
  const scroll=e('div','pg-shell-scroll'),panel=e('div');panel.id='pregnancy-v2-panel';scroll.append(panel);dialog.append(header,scroll);document.body.append(dialog);
  let opener=null;
  const isOpen=()=>dialog.hasAttribute('open');
  const closeDialog=()=>{if(!isOpen())return;if(typeof dialog.close==='function'){try{dialog.close()}catch{dialog.removeAttribute('open')}}else dialog.removeAttribute('open');if(opener?.isConnected)opener.focus?.({preventScroll:true})};
  const openDialog=()=>{if(isOpen())return;opener=document.activeElement;if(typeof dialog.showModal==='function'){try{dialog.showModal()}catch{dialog.setAttribute('open','')}}else{dialog.setAttribute('open','');dialog.setAttribute('aria-modal','true')};onOpen?.();close.focus?.({preventScroll:true})};
  openButton.addEventListener('click',openDialog);
  close.addEventListener('click',closeDialog);
  dialog.addEventListener('click',ev=>{if(ev.target!==dialog)return;const r=dialog.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)closeDialog()});
  dialog.addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.preventDefault();closeDialog()}});
  toggle.addEventListener('change',()=>onOrbChange?.(toggle.checked));
  const ensureMenu=()=>{const menu=document.getElementById('extensionsMenu');if(!menu)return false;if(menu.querySelector('#pregnancy-wand-entry'))return true;const item=e('div','list-group-item flex-container flexGap5 interactable');item.id='pregnancy-wand-entry';item.tabIndex=0;item.setAttribute('role','button');item.setAttribute('aria-haspopup','dialog');item.append(e('div','fa-solid fa-person-pregnant extensionsMenuExtensionButton'),e('span',null,'孕期档案'));item.addEventListener('click',openDialog);item.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();openDialog()}});menu.append(item);return true};
  ensureMenu();
  if(typeof MutationObserver==='function'){const observer=new MutationObserver(records=>{if(records.some(r=>r.target?.id==='extensionsMenu'||Array.from(r.addedNodes||[]).some(n=>n.nodeType===1&&(n.id==='extensionsMenu'||n.querySelector?.('#extensionsMenu')))))ensureMenu()});observer.observe(document.body,{childList:true,subtree:true})}
  return {panel,scroll,open:openDialog,close:closeDialog,isOpen,setStatus:text=>{status.textContent=text},setOrbVisible:value=>{toggle.checked=!!value}};
}
