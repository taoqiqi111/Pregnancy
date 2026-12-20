import {
  newProfile,
  ensureState,
  ensureProfile,
  phase,
  gest,
  advance,
  start,
  applyConceptionResult,
  nextLabor,
  checkpoint,
  restore,
  visits,
  development,
  syncAchievements
} from './engine.js';
import {
  calcAmnioticFluid,
  evaluateFluidMeasurement,
  calcPlacenta,
  calcKlimanEPV,
  calcFetalBiometry,
  calcCRLtoGA,
  calcMSDtoGA,
  calcHadlockEFW,
  calcMaternalPhysiology,
  chartSeries
} from './obstetrics.js';
import {
  rollPool,
  cycleBaseConceptionRate,
  resolveConception,
  ensureDiceState
} from './dice.js';
import {
  ensureJudgeConfig,
  getActiveChannel,
  getJudgeKey, setJudgeKey, fetchJudgeModels, appendJudgeLog, diagnosticText,
  runJudgePipeline
} from './judge-api.js';
import {
  HUMAN_INTERVENTIONS,
  PLACENTA_WALLS,
  PELVIS_TYPES,
  FETAL_POSITIONS,
  assessDystocia,
  VITALITY_LEVEL_MAX,
  ensureHumanBio, maternalFetalImpact, applyMaternalContext, normalizeFetalAwareness,
  recalcHumanPhysiology,
  advanceHumanBioTime,
  applyHumanIntervention,
  addDiaryEntry,
  addCognitionEntry
} from './human-bio.js';
import {
  computeUterus3D,
  mountUterus3DViewer
} from './uterus-3d.js';
import { detectHost } from './host-adapter.js';
import {
  STAGE_ILLUSTRATIONS,
  resolveStageIllustration
} from './stages-art.js';
import {
  ACHIEVEMENTS,
  currentFictionDate,
  parseIsoDate,
  formatIsoDate,
  buildCalendarMarkers,
  readSillyTavernSources
} from './features.js';
import {
  captureFloor,
  restoreFloorFrame,
  isFloorExcluded,
  toggleFloorExcluded
} from './rollback.js';

const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

const svgEl = (tag, attrs = {}) => {
  const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};

function buildDynamicsSVG(currentWeek, model, twinFactor = 1) {
  const series = chartSeries();
  const W = 560, H = 190, padL = 42, padR = 42, padT = 18, padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const minW = 6, maxW = 42;
  const maxMl = 1200;
  const maxPl = Math.max(750, Math.ceil((520 * twinFactor) / 100) * 100);

  const xOf = w => padL + ((Math.max(minW, Math.min(maxW, w)) - minW) / (maxW - minW)) * plotW;
  const yMl = ml => padT + plotH - (Math.max(0, Math.min(maxMl, ml)) / maxMl) * plotH;
  const yPl = g => padT + plotH - (Math.max(0, Math.min(maxPl, g)) / maxPl) * plotH;

  const svg = svgEl('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'pg-chart-svg',
    role: 'img',
    'aria-label': '羊水容量与胎盘重量随孕周动态变化曲线'
  });

  for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
    const y = padT + plotH * (1 - frac);
    svg.append(svgEl('line', {
      x1: padL, y1: y, x2: W - padR, y2: y,
      stroke: 'currentColor', 'stroke-opacity': '0.12', 'stroke-width': '1'
    }));
    const lblLeft = svgEl('text', { x: padL - 5, y: y + 3, 'text-anchor': 'end', fill: 'var(--pg-chart-fluid, #3ca6a0)', 'font-size': '9.5' });
    lblLeft.textContent = Math.round(maxMl * frac);
    const lblRight = svgEl('text', { x: W - padR + 5, y: y + 3, 'text-anchor': 'start', fill: 'var(--pg-chart-placenta, #9b8ec4)', 'font-size': '9.5' });
    lblRight.textContent = Math.round(maxPl * frac);
    svg.append(lblLeft, lblRight);
  }

  for (const wk of [8, 12, 16, 20, 24, 28, 32, 36, 40, 42]) {
    const t = svgEl('text', { x: xOf(wk), y: H - 8, 'text-anchor': 'middle', fill: 'currentColor', 'fill-opacity': '0.72', 'font-size': '9.5' });
    t.textContent = wk + 'w';
    svg.append(t);
  }

  const hLeft = svgEl('text', { x: padL, y: 11, fill: 'var(--pg-chart-fluid, #3ca6a0)', 'font-size': '10', 'font-weight': 'bold' });
  hLeft.textContent = '羊水量 AFV (mL)';
  const hRight = svgEl('text', { x: W - padR, y: 11, 'text-anchor': 'end', fill: 'var(--pg-chart-placenta, #9b8ec4)', 'font-size': '10', 'font-weight': 'bold' });
  hRight.textContent = '修剪胎盘重 P50 (g)';
  svg.append(hLeft, hRight);

  const pathFrom = pts => pts.map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${pt[0].toFixed(1)},${pt[1].toFixed(1)}`).join(' ');
  const primaryFluidPts = series.map(r => [xOf(r.week), yMl(model === 'cn' ? r.afCn : r.afBrace)]);
  const altFluidPts = series.map(r => [xOf(r.week), yMl(model === 'cn' ? r.afBrace : r.afCn)]);
  const placentaPts = series.map(r => [xOf(r.week), yPl(r.placentaP50 * twinFactor)]);

  svg.append(
    svgEl('path', { d: pathFrom(altFluidPts), fill: 'none', stroke: 'var(--pg-chart-fluid, #3ca6a0)', 'stroke-width': '1.3', 'stroke-dasharray': '4 3', 'stroke-opacity': '0.42' }),
    svgEl('path', { d: pathFrom(primaryFluidPts), fill: 'none', stroke: 'var(--pg-chart-fluid, #3ca6a0)', 'stroke-width': '2.3' }),
    svgEl('path', { d: pathFrom(placentaPts), fill: 'none', stroke: 'var(--pg-chart-placenta, #9b8ec4)', 'stroke-width': '2.3' })
  );

  if (currentWeek >= minW && currentWeek <= 44) {
    const cx = xOf(currentWeek);
    svg.append(svgEl('line', { x1: cx, y1: padT, x2: cx, y2: padT + plotH, stroke: 'var(--pg-chart-now, #de7e54)', 'stroke-width': '1.6', 'stroke-dasharray': '3 2' }));
    const curTag = svgEl('text', {
      x: Math.min(W - padR - 22, Math.max(padL + 22, cx)),
      y: padT + 11,
      'text-anchor': 'middle',
      fill: 'var(--pg-chart-now, #de7e54)',
      'font-size': '9.5',
      'font-weight': 'bold'
    });
    curTag.textContent = `当前 ${currentWeek.toFixed(1)}w`;
    svg.append(curTag);
  }
  return svg;
}

// Global draggable floating orb + quick-glance HUD popover
export function mountFloatingOrb(s, save, onExternalChange, openPanel) {
  ensureState(s);
  let wrap = document.querySelector('#pg-fab-wrap');
  if (!wrap) {
    wrap = el('div', null, 'pg-fab-wrap');
    wrap.id = 'pg-fab-wrap';
    document.body.append(wrap);
  }

  function applyPos() {
    const pos = s.ui?.fabPos || { right: 20, bottom: 24 };
    const vv=window.visualViewport;
    const w=Math.max(68,vv?.width||window.innerWidth||document.documentElement.clientWidth||320);
    const h=Math.max(68,vv?.height||window.innerHeight||document.documentElement.clientHeight||480);
    const finite=(value,fallback)=>Number.isFinite(Number(value))&&value!=null?Number(value):fallback;
    const right=Math.max(8,Math.min(w-60,finite(pos.right,20)));
    const bottom=Math.max(12,Math.min(h-60,finite(pos.bottom,96)));
    wrap.style.setProperty('left',Math.max(0,(vv?.offsetLeft||0)+w-right-54)+'px','important');
    wrap.style.setProperty('top',Math.max(0,(vv?.offsetTop||0)+h-bottom-54)+'px','important');
    wrap.style.setProperty('right','auto','important');
    wrap.style.setProperty('bottom','auto','important');
    const pop=wrap.querySelector('.pg-fab-popover');
    if(pop){pop.style.left=Math.max(8-(w-right-54),Math.min(0,w-(w-right-54)-Math.min(300,w-24)-8))+'px';pop.style.right='auto';pop.style.top=h-bottom-54<Math.min(260,h*.45)?'64px':'auto';pop.style.bottom=pop.style.top==='auto'?'64px':'auto';}
  }
  wrap._pgPositionCleanup?.();
  window.addEventListener('resize',applyPos);
  window.visualViewport?.addEventListener('resize',applyPos);
  window.visualViewport?.addEventListener('scroll',applyPos);
  wrap._pgPositionCleanup=()=>{window.removeEventListener('resize',applyPos);window.visualViewport?.removeEventListener('resize',applyPos);window.visualViewport?.removeEventListener('scroll',applyPos)};
  function renderOrb() {
    ensureState(s);
    applyPos();
    wrap.replaceChildren();
    const p = s.profiles.find(x => x.id === s.active);

    if (s.ui.fabOpen && p) {
      const pop = el('div', null, 'pg-fab-popover');
      const art = resolveStageIllustration(p);
      const fetusCount = Math.max(1, p.fetuses.length || 1);
      const af = calcAmnioticFluid(p.day, p.fluidModel, fetusCount, p.chorionicity);
      const pl = calcPlacenta(p.day, fetusCount, p.chorionicity);
      const head=el('div',null,'pg-quick-head');
      head.append(el('strong',p.name),el('small',phase(p)));
      const value=el('div',p.stage==='cycle'?'周期 '+p.cycleDay+'/'+p.cycleLength:p.stage==='postpartum'?'产后 '+p.postpartum+'天':gest(p),'pg-quick-value');
      const meta=el('div',null,'pg-quick-meta');
      meta.append(el('small',currentFictionDate(p)));
      if(['pregnancy','labor'].includes(p.stage)){
        meta.append(el('small','羊水 '+(p.calc?.observedFluidMl!=null&&p.calc.observedFluidMl!==''?p.calc.observedFluidMl+' mL · 正文记录':af.totalMl+' mL · 模型参考')));
      }
      const actRow=el('div',null,'pg-quick-actions');
      const mkBtn=(txt,fn)=>{const b=el('button',txt);b.type='button';b.onclick=()=>{fn();save();onExternalChange?.();};return b};
      if(openPanel)actRow.append(mkBtn('打开档案',()=>{s.ui.fabOpen=false;openPanel()}));
      actRow.append(mkBtn('收起',()=>{s.ui.fabOpen=false;}));
      pop.append(head,value,meta,actRow);
      wrap.append(pop);
    }

    const orb = el('button', null, 'pg-fab-orb');
    orb.type = 'button';
    orb.title = '点击展开孕期悬浮速览窗 · 拖动调整位置';
    const shortTag = !p
      ? '孕档'
      : p.stage === 'cycle'
        ? `D${p.cycleDay}`
        : p.stage === 'postpartum'
          ? `产${p.postpartum}d`
          : `${Math.floor(p.day / 7)}w+${p.day % 7}`;
    orb.append(el('i', null, 'fa-solid fa-mobile-screen-button'), el('span', shortTag));

    let dragging = false;
    let moved = false;
    let startX = 0, startY = 0, origRight = 20, origBottom = 24;

    orb.addEventListener('pointerdown', ev => {
      dragging = true;
      moved = false;
      startX = ev.clientX;
      startY = ev.clientY;
      origRight = Number.isFinite(Number(s.ui.fabPos.right)) ? Number(s.ui.fabPos.right) : 20;
      origBottom = Number.isFinite(Number(s.ui.fabPos.bottom)) ? Number(s.ui.fabPos.bottom) : 96;
      orb.setPointerCapture?.(ev.pointerId);
    });
    orb.addEventListener('pointermove', ev => {
      if (!dragging) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
      if (moved) {
        s.ui.fabPos.right = Math.max(8, Math.min(window.innerWidth - 68, origRight - dx));
        s.ui.fabPos.bottom = Math.max(8, Math.min(window.innerHeight - 68, origBottom - dy));
        applyPos();
      }
    });
    orb.addEventListener('pointercancel', () => { dragging = false; moved = false; save(); });
    orb.addEventListener('click', ev => { if (ev.detail !== 0) return; if (openPanel) { openPanel(); return; } s.ui.fabOpen = !s.ui.fabOpen; renderOrb(); save(); });
    orb.addEventListener('pointerup', () => {
      if (!dragging) return;
      dragging = false;
      if (!moved) {
        if (!p && openPanel) { openPanel(); return; }
        s.ui.fabOpen = !s.ui.fabOpen;
        renderOrb();
      }
      save();
    });

    wrap.append(orb);
    applyPos();
  }

  renderOrb();
  return renderOrb;
}

export function mount(root, s, save) {
  root.classList.add('pg-panel');
  let activeTab = 'overview';
  let phoneHome = true;
  let toastText = '';
  let logFilter = 'all';
  let calMonthOffset = 0;
  let simReplyText = '次日清晨，她用早孕试纸测出清晰两条杠，去医院做B超确认怀孕。';
  let loadedSources = null;
  let simulationBusy = false;
  const modelLists = new Map();

  function showToast(msg) {
    toastText = msg;
  }

  function render() {
    ensureState(s);
    syncAchievements(s);
    root.replaceChildren();
    const p = s.profiles.find(x => x.id === s.active);

    const button = (t, fn, primary = false) => {
      const b = el('button', t, primary ? 'pg-btn-primary' : '');
      b.type = 'button';
      b.onclick = () => {
        fn();
        syncAchievements(s);
        save();
        render();
      };
      return b;
    };

    const row = (...children) => {
      const r = el('div', null, 'pg-row');
      r.append(...children);
      return r;
    };

    let sectionHost = root;
    const section = title => {
      const box = el('div', null, 'pg-card');
      if (title) box.append(el('h3', title));
      sectionHost.append(box);
      return box;
    };

    const stat = (label, val, sub = '') => {
      const box = el('div', null, 'pg-stat');
      box.append(el('span', label, 'pg-stat-label'), el('span', val, 'pg-stat-val'));
      if (sub) box.append(el('span', sub, 'pg-stat-sub'));
      return box;
    };

    const field = (label, value, fn, type = 'text', placeholder = '', rerenderOnChange = false) => {
      const l = el('label', label);
      const i = el('input', null, 'pg-field');
      i.type = type;
      if (type === 'number') i.step = 'any';
      i.value = value ?? '';
      if (placeholder) i.placeholder = placeholder;
      i.onchange = () => {
        fn(i.value);
        syncAchievements(s);
        save();
        if (rerenderOnChange) render();
      };
      l.append(i);
      return l;
    };

    const select = (values, value, fn) => {
      const t = el('select');
      for (const [v, n] of values) {
        const o = el('option', n);
        o.value = v;
        t.append(o);
      }
      t.value = value ?? '';
      t.onchange = () => {
        fn(t.value);
        syncAchievements(s);
        save();
        render();
      };
      return t;
    };

    function renderLogs(){
      const card=section('推演日志');
      card.append(el('small','当前聊天最近100条诊断记录。不保存 API Key、完整请求地址或原始响应正文。'));
      card.append(row(select([['all','全部日志'],['error','仅错误'],['warn','仅警告'],['success','仅成功'],['info','仅过程']],logFilter,v=>{logFilter=v}),button('清空日志',()=>{s.judge.logs=[]})));
      const list=(s.judge.logs||[]).filter(x=>logFilter==='all'||x.level===logFilter).slice().reverse();
      if(!list.length)card.append(el('small','暂无符合条件的日志。'));
      for(const item of list){
        const d=el('details',null,'pg-diagnostic');const title=el('summary',null,'pg-diagnostic-title');
        title.append(el('strong',({error:'失败',warn:'警告',success:'成功',info:'过程'}[item.level]||'记录')+' · '+item.stage),el('small',(item.floor==null?'':'#'+item.floor+' · ')+new Date(item.at).toLocaleTimeString()));d.append(title,el('div',item.detail,'pg-diagnostic-detail'));d.open=item.level==='error';card.append(d);
      }
    }
    // Compact role toolbar
    const toolbar = el('div', null, 'pg-role-toolbar');
    const roleSelect = s.profiles.length ? select(s.profiles.map(x => [x.id, x.name]), s.active, v => (s.active = v)) : el('small', '尚未建立角色');
    const add = button('＋ 角色', () => { const n = newProfile('角色 ' + (s.profiles.length + 1)); s.profiles.push(n); s.active = n.id; });
    const injection = button(s.enabled ? '注入开' : '注入关', () => (s.enabled = !s.enabled));
    injection.classList.add('pg-injection-toggle'); injection.setAttribute('aria-pressed', String(s.enabled));
    toolbar.append(roleSelect, add, injection);
    root.append(toolbar);
    if (toastText) {
      root.append(el('div', toastText, 'pg-toast'));
      toastText = '';
    }
    if (!p) {renderLogs();return;}
    ensureProfile(p);
    const mutate = fn => () => {
      checkpoint(s, '手动操作');
      fn();
    };

    // Hero card (text-only stage summary)
    const currentArt = resolveStageIllustration(p);
    const hero = el('div', null, 'pg-card pg-hero');
    const heroFlex = el('div', null, 'pg-hero-flex');

    const heroMain = el('div', null, 'pg-hero-main');
    const overviewHead = el('div', null, 'pg-overview-head');
    const identity = el('div', null, 'pg-identity');
    identity.append(el('h3', p.name), el('small', phase(p) + ' · ' + currentFictionDate(p)));
    const currentValue = p.stage === 'cycle' ? p.cycleDay + ' / ' + p.cycleLength : p.stage === 'postpartum' ? p.postpartum + ' 天' : gest(p);
    const primary = el('div', null, 'pg-primary-value');
    primary.append(el('small', p.stage === 'cycle' ? '周期日' : p.stage === 'postpartum' ? '产后' : '当前孕周'), el('strong', currentValue));
    overviewHead.append(identity, primary);
    heroMain.append(overviewHead);
    const meta = el('div', null, 'pg-overview-meta');
    meta.append(el('span', p.stage === 'cycle' ? '基础受孕率（剧情） ' + cycleBaseConceptionRate(p) + '%' : p.known ? '已知妊娠' : '未知妊娠'));
    if (p.stage !== 'cycle') meta.append(el('span', currentArt.title));
    heroMain.append(meta);
    if (p.stage === 'pregnancy' || p.stage === 'labor') {
      const bar = el('progress');
      bar.max = 280;
      bar.value = Math.min(280, p.day);
      heroMain.append(bar, el('small', development(p)));
    }

    const timeRow = row(
        button('+1天', mutate(() => advance(p, 1))),
        button('+7天', mutate(() => advance(p, 7))),
        ...((p.stage === 'pregnancy' || p.stage === 'labor') ? [button(p.stage === 'pregnancy' ? '进入待产' : '推进产程', mutate(() => nextLabor(p)))] : [])
    );
    timeRow.classList.add('pg-time-row'); heroMain.append(timeRow);
    heroFlex.append(heroMain);
    hero.append(heroFlex);
    root.append(hero);

    // Original phone-style launcher, preserving all existing feature panels.
    const apps=[['overview','状态','fa-heart-pulse'],['humanbio','母体','fa-person'],['fetus','胎儿','fa-baby'],['placenta','监测','fa-chart-line'],['uterus3d','宫腔','fa-cube'],['calendar','日历','fa-calendar-days'],['floors','时光机','fa-clock-rotate-left'],['judge','推演','fa-brain'],['bindings','人物','fa-address-book'],['logs','日志','fa-list-check']];
    const layout=el('div',null,'pg-phone-workspace');root.append(layout);
    const openApp=id=>{activeTab=id;phoneHome=false;render();root.closest('.pg-shell-scroll')?.scrollTo(0,0)};
    if(phoneHome){
      const grid=el('div',null,'pg-phone-apps');
      for(const [id,label,icon] of apps){const btn=el('button',null,'pg-phone-app');btn.type='button';btn.append(el('i',null,'fa-solid '+icon),el('span',label));btn.onclick=()=>openApp(id);grid.append(btn)}
      layout.append(grid);return;
    }
    const nav=el('div',null,'pg-phone-appbar');
    const back=el('button','‹ 桌面','pg-phone-back');back.type='button';back.onclick=()=>{phoneHome=true;render();root.closest('.pg-shell-scroll')?.scrollTo(0,0)};
    nav.append(back,el('strong',apps.find(x=>x[0]===activeTab)?.[1]||'状态'));layout.append(nav);
    sectionHost=el('div',null,'pg-content');layout.append(sectionHost);
    const fetusCount = Math.max(1, p.fetuses.length || 1);
    const firstFetusW = p.fetuses[0]?.weight ? Number(p.fetuses[0].weight) : null;
    const af = calcAmnioticFluid(p.day, p.fluidModel, fetusCount, p.chorionicity);
    const pl = calcPlacenta(p.day, fetusCount, p.chorionicity, firstFetusW);
    const bio = calcFetalBiometry(p.day);

    if(activeTab==='logs')renderLogs();

    // TAB 1: Overview & 22 Stage Illustrations
    if (activeTab === 'overview') {
      const cfgCard = section('角色基础与妊娠档案设置');
      const g = el('div', null, 'pg-grid-inputs');
      let newCount = Math.max(1, p.fetuses.length || 1);
      g.append(
        field('角色名', p.name, v => (p.name = v.trim() || p.name), 'text', '', true),
        field('虚拟剧情起始日', p.startDate, v => {p.startDate=v||'2026-01-01';delete p.storyDate}, 'date', '', true),
        field('生理周期长度（天）', p.cycleLength, v => (p.cycleLength = Math.max(15, Math.min(90, Number(v) || 28))), 'number', '', true),
        field('当前孕日（LMP起算）', p.day, v => (p.day = Math.max(0, Math.min(315, Math.trunc(Number(v) || 0)))), 'number', '', true),
        field('新档胎数', newCount, v => (newCount = Math.max(1, Math.min(8, Math.trunc(Number(v) || 1)))), 'number')
      );
      cfgCard.append(g);

      if ((p.fetuses.length || 1) > 1) {
        cfgCard.append(
          row(
            el('small', '多胎绒毛膜性：'),
            select([['dcda', '双绒双羊 (DCDA)'], ['mcda', '单绒双羊 (MCDA)']], p.chorionicity, v => (p.chorionicity = v))
          )
        );
      }

      cfgCard.append(
        row(
          button('建立/重置妊娠档案', mutate(() => start(p, p.day || 28, newCount)), true),
          button(p.known ? '切换为：角色未知妊娠' : '切换为：角色已知妊娠', () => (p.known = !p.known)),
          button(p.injectClinical !== false ? '后台产科参考注入：开' : '后台产科参考注入：关', () => (p.injectClinical = p.injectClinical === false)),
          p.stage !== 'cycle'
            ? button('重置回未孕周期', mutate(() => { p.stage = 'cycle'; p.day = 0; p.fetuses = []; p.known = false; }))
            : el('small', '当前处于未孕周期')
        )
      );

      // Only show the current stage; resolveStageIllustration updates on every render.
      const stageCard = section('当前阶段说明');
      const currentStage = el('div', null, 'pg-current-stage');
      currentStage.append(
        el('div', currentArt.title, 'pg-stat-val'),
        el('div', currentArt.subtitle)
      );
      stageCard.append(currentStage);
    }

    // TAB 2: Placenta & Amniotic Fluid Dynamic Calculation
    if (activeTab === 'placenta') {
      const dyn = section('胎盘与羊水动态计算中心');
      dyn.append(
        row(
          el('small', '羊水容量参考曲线：'),
          select(
            [
              ['brace', '国际曲线 (Brace & Wolf 1989)'],
              ['cn', '国内曲线 (《妇产科学》第10版)']
            ],
            p.fluidModel,
            v => (p.fluidModel = v)
          )
        )
      );

      const twinChartFactor = fetusCount === 1 ? 1 : (fetusCount === 2 ? 1.69 : 1.69 + 0.55 * (fetusCount - 2));
      const chartWrap = el('div', null, 'pg-chart-wrap');
      chartWrap.append(
        buildDynamicsSVG(p.day / 7, p.fluidModel, twinChartFactor),
        el('small', `实线青：当前所选羊水曲线(mL) ｜ 虚线青：对照羊水曲线 ｜ 实线紫：${fetusCount > 1 ? fetusCount + '胎修正' : '单胎'}修剪胎盘重 P50(g)`)
      );
      dyn.append(chartWrap);

      dyn.append(el('h4', '一、羊水动力学实时推演'));
      const afGrid = el('div', null, 'pg-grid');
      afGrid.append(
        stat(
          fetusCount > 1 ? '单囊 / 总羊水估算' : '当前羊水容量 AFV',
          fetusCount > 1 ? `${af.singleSacMl} / ${af.totalMl} mL` : `${af.singleSacMl} mL`,
          af.ga >= 8 ? `波动参考带 ${af.ciLow}–${af.ciHigh} mL` : '早期胚囊液极少'
        ),
        stat('Moore & Cayle AFI', af.afiRef ? `P50: ${af.afiRef.p50} cm` : '孕16周起适用', af.afiRef ? `P5–P95: ${af.afiRef.p5}–${af.afiRef.p95} cm` : `SDP ${af.sdpRef}`),
        stat('生成通量（排尿+肺液）', `${af.urineMlDay + af.lungFluidMlDay} mL/日`, `胎尿 ${af.urineMlDay} + 肺液 ${af.lungFluidMlDay}`),
        stat('清除通量（吞咽+膜内）', `${af.swallowMlDay + af.intramembranousMlDay} mL/日`, `吞咽 ${af.swallowMlDay} + 膜内 ${af.intramembranousMlDay}`)
      );
      dyn.append(afGrid, el('small', `机制：${af.mechanism}`));
      if (af.multiNote) dyn.append(el('div', af.multiNote, 'pg-watch'));

      const afCalcBox = el('div', null, 'pg-subcard');
      afCalcBox.append(el('h4', '超声 AFI 四象限法与最大暗区 SDP 计算器'));
      const qGrid = el('div', null, 'pg-grid-inputs');
      const recomputeQ = () => {
        const vals = [p.calc.afiQ1, p.calc.afiQ2, p.calc.afiQ3, p.calc.afiQ4]
          .map(v => (v === '' ? NaN : Number(v)))
          .filter(v => Number.isFinite(v) && v >= 0);
        if (vals.length === 4) p.calc.afiDirect = (vals[0] + vals[1] + vals[2] + vals[3]).toFixed(1);
      };
      qGrid.append(
        field('Q1 右上 (cm)', p.calc.afiQ1, v => { p.calc.afiQ1 = v; recomputeQ(); }, 'number', '', true),
        field('Q2 左上 (cm)', p.calc.afiQ2, v => { p.calc.afiQ2 = v; recomputeQ(); }, 'number', '', true),
        field('Q3 右下 (cm)', p.calc.afiQ3, v => { p.calc.afiQ3 = v; recomputeQ(); }, 'number', '', true),
        field('Q4 左下 (cm)', p.calc.afiQ4, v => { p.calc.afiQ4 = v; recomputeQ(); }, 'number', '', true),
        field('AFI 总值 (cm)', p.calc.afiDirect, v => (p.calc.afiDirect = v), 'number', '', true),
        field('SDP 最大暗区 (cm)', p.calc.sdp, v => (p.calc.sdp = v), 'number', '', true)
      );
      afCalcBox.append(qGrid);
      if(p.calc.observedFluidMl!=null&&p.calc.observedFluidMl!=='')afCalcBox.append(el('small','正文羊水量记录：'+p.calc.observedFluidMl+' mL（区别于模型参考）'));
      const afEval = evaluateFluidMeasurement({ day: p.day, afi: p.calc.afiDirect, sdp: p.calc.sdp, model: p.fluidModel });
      afCalcBox.append(
        el('div', afEval.summary, !afEval.hasInput ? 'pg-ok' : afEval.level === 'alert' ? 'pg-alert' : afEval.level === 'watch' ? 'pg-watch' : 'pg-ok'),
        row(
          button('填入当前孕周P50示例', () => {
            const targetAfi = af.afiRef ? af.afiRef.p50 : 12.0;
            const q = (targetAfi / 4).toFixed(1);
            p.calc.afiQ1 = q; p.calc.afiQ2 = q; p.calc.afiQ3 = q;
            p.calc.afiQ4 = (targetAfi - Number(q) * 3).toFixed(1);
            p.calc.afiDirect = targetAfi.toFixed(1);
            p.calc.sdp = (targetAfi / 3.2).toFixed(1);
          }),
          button('写入胎儿档案「羊水记录」', mutate(() => {
            if (!p.fetuses.length) start(p, p.day || 140, 1);
            const rec = afEval.hasInput ? `估算约${af.singleSacMl}mL | ${afEval.summary}` : `估算约${af.singleSacMl}mL`;
            p.fetuses.forEach(f => (f.fluid = rec));
            showToast('已同步写入胎儿羊水记录。');
          }), true)
        )
      );
      dyn.append(afCalcBox);

      dyn.append(el('h4', '二、胎盘重量、成熟度与血流动力学'));
      const plGrid = el('div', null, 'pg-grid');
      plGrid.append(
        stat('胎盘重量 (P50)', pl.formed ? `修剪 ${pl.trimmedP50} g` : '绒毛形成期', pl.formed ? `未修剪约 ${pl.untrimmedP50} g (P10–P90: ${pl.trimmedP10}–${pl.trimmedP90} g)` : ''),
        stat('Grannum 分级与厚度', pl.formed ? `${pl.grade} · 约 ${pl.thicknessMm} mm` : '未分级', '正常厚≈孕周±10 mm（足月≤40 mm）'),
        stat('胎-盘重量比 (BW:PW)', pl.bwPwRatio ? `${pl.bwPwRatio} : 1` : '孕14周起评估', pl.allometricAlpha ? `异速系数 α≈${pl.allometricAlpha}` : ''),
        stat('子宫胎盘血流量', `~${pl.uteroplacentalFlowMlMin} mL/min`, pl.uaDoppler ? `脐动脉 S/D ${pl.uaDoppler.sd} | PI ${pl.uaDoppler.pi}` : '孕18周起建立')
      );
      dyn.append(plGrid, el('small', `${pl.stageNote}；${pl.gradeDesc}`));

      const epvBox = el('div', null, 'pg-subcard');
      epvBox.append(el('h4', 'Kliman 二维超声球冠胎盘体积计算器 (EPV)'));
      const epvInputs = el('div', null, 'pg-grid-inputs');
      epvInputs.append(
        field('最大弦宽 W (cm)', p.calc.epvW, v => (p.calc.epvW = v), 'number', '如 14.5', true),
        field('球冠拱高 H (cm)', p.calc.epvH, v => (p.calc.epvH = v), 'number', 'H ≥ T', true),
        field('最大厚度 T (cm)', p.calc.epvT, v => (p.calc.epvT = v), 'number', '如 2.8', true)
      );
      epvBox.append(epvInputs);
      const epvRes = calcKlimanEPV(p.calc.epvW, p.calc.epvH, p.calc.epvT);
      if (epvRes) {
        epvBox.append(el('div', `Kliman EPV = ${epvRes.volumeMl} mL（估算胎盘实质质量 ≈ ${epvRes.estMassG} g）。${epvRes.note}`, 'pg-ok'));
      }
      epvBox.append(
        row(
          button('填入当前孕周典型W/H/T', () => {
            const gaClamped = Math.max(8, Math.min(40, p.day / 7 || 24));
            const tCm = Math.min(3.8, Math.max(0.9, gaClamped / 10));
            const wCm = Math.min(19.5, Math.max(4.5, 2.2 + gaClamped * 0.42));
            p.calc.epvW = wCm.toFixed(1);
            p.calc.epvH = (tCm * 1.32).toFixed(1);
            p.calc.epvT = tCm.toFixed(1);
          }),
          button('写入胎儿档案「胎盘记录」', mutate(() => {
            if (!p.fetuses.length) start(p, p.day || 140, 1);
            const epvPart = epvRes ? `EPV ${epvRes.volumeMl}mL(≈${epvRes.estMassG}g)` : `参考重${pl.trimmedP50}g`;
            p.fetuses.forEach(f => (f.placenta = `${pl.grade} | 厚约${pl.thicknessMm}mm | ${epvPart}`));
            showToast('已同步写入胎儿胎盘记录。');
          }), true)
        )
      );
      dyn.append(epvBox);
    }

    // TAB 3: Fetus Biometry, Maternal Physiology & Antenatal Visits
    if (activeTab === 'fetus') {
      const impactCard=section('母体状态与胎儿影响');
      const impact=maternalFetalImpact(p);
      const names={mood:'心情',rest:'休息',nutrition:'营养',health:'健康',support:'照顾与支持'};
      const opts={mood:['平静','愉悦','焦虑','悲伤','愤怒','恐惧'],rest:['充足','不足'],nutrition:['充足','不足'],health:['稳定','不适','明确疾病或损伤'],support:['有支持','缺少支持']};
      for(const [key,label] of Object.entries(names)){const line=row(el('span',label),el('strong',impact.maternal[key]==='未记录'?(p.bio?.subjectiveReview?.complete?'本轮无明确新线索':'待补录'):impact.maternal[key]));impactCard.append(line);}
      impactCard.append(el('h4',impact.level));for(const note of impact.notes)impactCard.append(el('small',note));
      impactCard.append(el('small','剧情参考：不自动修改胎心、胎重、羊水实测记录，不预测真实胎儿损伤。'));

      const bioCard = section('胎儿生长生物测量与超声计算器');
      const bioGrid = el('div', null, 'pg-grid');
      bioGrid.append(
        stat('Hadlock 预期重', bio.efwP50 ? `${bio.efwP50} g` : '<1 g', bio.efwP50 >= 45 ? `P10–P90: ${bio.efwP10}–${bio.efwP90} g` : '胚胎期'),
        stat('Haase 预期身长', bio.lengthCm ? `${bio.lengthCm} cm` : '胚芽期', '逐月身长模型'),
        stat('基线胎心 FHR', bio.fhrMean ? `~${bio.fhrMean} bpm` : '未显影', bio.fhrRange)
      );
      bioCard.append(bioGrid);

      const crlBox = el('div', null, 'pg-subcard');
      crlBox.append(el('h4', '早孕测龄 (CRL / MSD) 与中晚孕估重 (Hadlock 1–4)'));
      const g1 = el('div', null, 'pg-grid-inputs');
      g1.append(
        field('CRL 冠臀长 (mm)', p.calc.crl, v => (p.calc.crl = v), 'number', '5–84', true),
        field('MSD 孕囊径 (mm)', p.calc.msd, v => (p.calc.msd = v), 'number', '', true),
        field('BPD 双顶径 (cm)', p.calc.bpd, v => (p.calc.bpd = v), 'number', '', true),
        field('HC 头围 (cm)', p.calc.hc, v => (p.calc.hc = v), 'number', '', true),
        field('AC 腹围 (cm)', p.calc.ac, v => (p.calc.ac = v), 'number', '', true),
        field('FL 股骨长 (cm)', p.calc.fl, v => (p.calc.fl = v), 'number', '', true)
      );
      crlBox.append(g1);
      const crlRes = calcCRLtoGA(p.calc.crl, true);
      const msdRes = calcMSDtoGA(p.calc.msd);
      const hadRes = calcHadlockEFW(p.calc);
      if (crlRes) {
        crlBox.append(el('div', crlRes.valid ? `CRL 推算：${crlRes.label}` : crlRes.message, crlRes.valid ? 'pg-ok' : 'pg-watch'));
        if (crlRes.valid) {
          crlBox.append(button('按 CRL 校准当前孕日', mutate(() => { p.day = crlRes.completedDays; showToast('已按 CRL 校准孕日。'); }), true));
        }
      } else if (msdRes) {
        crlBox.append(el('div', `MSD 推算：${msdRes.label}`, 'pg-ok'));
      }
      if (hadRes) {
        crlBox.append(el('div', `${hadRes.formula} 估测体重 = ${hadRes.weightG} g`, 'pg-ok'));
      }
      bioCard.append(crlBox);

      // Fetal records
      const fCard = section(`胎儿档案 · ${p.fetuses.length}`);
      if (!p.fetuses.length) fCard.append(el('small', '当前无胎儿档案。'));
      p.fetuses.forEach((x, i) => {
        const sub = el('div', null, 'pg-subcard');
        sub.append(
          row(
            el('h4', `胎儿 ${i + 1}`),
            select(['未检查', '头位', '臀位', '横位'].map(v => [v, v]), x.position, v => (x.position = v)),
            x.hiddenSex && x.sex === '未知'
              ? button('产检解锁已锁定性别', () => { x.sex = x.hiddenSex; showToast(`胎儿 ${i + 1} 性别已解锁：${x.sex}`); })
              : el('small', `性别：${x.sex || '未知'}`)
          )
        );
        const fGrid = el('div', null, 'pg-grid-inputs');
        for (const [k, n] of Object.entries({ weight: '估测体重 g', heart: '胎心记录', placenta: '胎盘记录', fluid: '羊水记录', sex: '性别记录' })) {
          fGrid.append(field(n, x[k], v => (x[k] = v), 'text', '', true));
        }
        sub.append(fGrid);
        fCard.append(sub);
      });

      // Maternal physiology & symptoms
      const mat = calcMaternalPhysiology(p.day, p.stage, p.postpartum);
      const mCard = section('母体血流动力学、宫高与症状');
      if (mat.isPostpartum) {
        mCard.append(el('div', `子宫复旧：${mat.uterus}；恶露：${mat.lochia}；循环：${mat.bv}`, 'pg-ok'));
      } else if (p.stage === 'pregnancy' || p.stage === 'labor') {
        const mg = el('div', null, 'pg-grid');
        mg.append(
          stat('血容量增幅', `+${mat.bvIncreasePct}%`, `血浆 +${mat.plasmaPct}% / 红细胞 +${mat.rbcPct}%`),
          stat('心输出量 CO', `~${mat.coLMin} L/min`, '非孕基线约 4.5 L/min'),
          stat('宫高参考', mat.fundalCn || '孕20周起', mat.fundalIg21 || '耻骨联合上渐升')
        );
        mCard.append(mg);
      }
      const mi = el('div', null, 'pg-grid-inputs');
      for (const [k, n] of Object.entries({ weight: '体重 kg', abdomen: '腹围 cm', fundal: '宫高 cm', bp: '血压 mmHg' })) {
        mi.append(field(n, p.measurements[k], v => (p.measurements[k] = v)));
      }
      mCard.append(mi);
      const symWrap = el('div');
      for (const t of ['恶心', '疲劳', '腰酸', '尿频', '胎动感知', '假性宫缩(Braxton Hicks)', '下肢轻度水肿', '出血', '液体流出', '严重头痛', '胎动明显减少']) {
        const l = el('label', null, 'pg-check');
        const c = el('input');
        c.type = 'checkbox';
        c.checked = p.symptoms.includes(t);
        c.onchange = () => {
          p.symptoms = c.checked ? [...p.symptoms, t] : p.symptoms.filter(x => x !== t);
          syncAchievements(s);
          save();
          render();
        };
        l.append(c, document.createTextNode(t));
        symWrap.append(l);
      }
      mCard.append(symWrap);

      // Antenatal checklist
      const vCard = section('11 阶段规范化产检中心');
      visits.forEach(([when, name]) => {
        const l = el('label', null, 'pg-check');
        l.style.display = 'flex';
        const c = el('input');
        c.type = 'checkbox';
        c.checked = p.visits.includes(name);
        c.onchange = () => {
          p.visits = c.checked ? [...p.visits, name] : p.visits.filter(x => x !== name);
          syncAchievements(s);
          save();
        };
        l.append(c, document.createTextNode(`${when} · ${name}`));
        vCard.append(l);
      });
    }

    // TAB 4: Independent Judge API & Built-in Dice Pool
    if (activeTab === 'judge') {
      const dice = ensureDiceState(s.dice);
      const judge = ensureJudgeConfig(s.judge);
      const ch = getActiveChannel(judge);

      const jCard = section('正文自动追踪与推演');
      jCard.append(
        row(
          button(judge.autoRun ? '正文自动追踪：开启' : '正文自动追踪：关闭', () => (judge.autoRun = !judge.autoRun), judge.autoRun),
          el('small', '推演模式：'),
          select(
            [
              ['auto', '自动选择（已配置 API 优先，否则本地规则）'],
              ['api', '独立副 API（OpenAI 兼容接口）'],
              ['local', '本地规则推演（零 API 消耗）']
            ],
            judge.mode,
            v => {judge.mode=v;judge.explicitMode=true}
          ),
          el('span', `状态：${judge.lastStatus}`, 'pg-badge')
        )
      );

      jCard.append(el('small','每轮回复结束后自动识别已建档人物；多人归属不明确时跳过，避免串档。上一条用户消息仅供语境参考。'));
      const chBar = row(
        el('small', '渠道切换：'),
        select(judge.channels.map(c => [c.id, c.name]), judge.activeChannel, v => (judge.activeChannel = v)),
        button('新增渠道', () => {
          const nid = 'ch_' + Date.now().toString(36);
          judge.channels.push({
            id: nid,
            name: '独立推演渠道 ' + (judge.channels.length + 1),
            endpoint: 'https://api.openai.com/v1/chat/completions',
            model: 'gpt-4o-mini',
            temperature: 0.2,
            maxTokens: 600
          });
          judge.activeChannel = nid;
        })
      );
      jCard.append(chBar);

      const chGrid = el('div', null, 'pg-grid-inputs');chGrid.style.gridTemplateColumns='minmax(0,1fr)';
      chGrid.append(
        field('渠道名称', ch.name, v => (ch.name = v.trim() || ch.name)),
        field('API 地址（Base URL 或完整接口）', ch.endpoint, v => {ch.endpoint = v.trim()}, 'text', 'https://example.com/v1', false),
        field('API Key（仅本浏览器保存）', getJudgeKey(ch), v => setJudgeKey(ch,v), 'password', 'sk-...'),
        field('模型名（可手动输入）', ch.model, v => (ch.model = v.trim())),
        field('Temperature', ch.temperature, v => (ch.temperature = Number(v) || 0.2), 'number'),
        field('Max Tokens', ch.maxTokens, v => (ch.maxTokens = Number(v) || 600), 'number')
      );
      jCard.append(chGrid);
      const retryCard=el('div',null,'pg-subcard');
      retryCard.append(el('h4','自动重试与请求超时'));
      const retry=judge.retry;
      retryCard.append(button(retry.enabled?'自动重试：开启':'自动重试：关闭',()=>{retry.enabled=!retry.enabled},retry.enabled));
      const retryGrid=el('div',null,'pg-grid-inputs');retryGrid.style.gridTemplateColumns='minmax(0,1fr)';
      retryGrid.append(field('最大重试次数（0–10）',retry.count,v=>{retry.count=Math.max(0,Math.min(10,Math.trunc(Number(v)||0)))},'number'),field('初始等待秒数（1–120）',retry.delay,v=>{retry.delay=Math.max(1,Math.min(120,Math.trunc(Number(v)||3)))},'number'),field('单次超时秒数（10–600）',retry.timeout,v=>{retry.timeout=Math.max(10,Math.min(600,Math.trunc(Number(v)||120)))},'number'));
      retryCard.append(retryGrid,button(retry.backoff?'递增等待：开启':'递增等待：关闭',()=>{retry.backoff=!retry.backoff},retry.backoff),el('small','仅对网络错误、超时及 HTTP 408/429/500/502/503/504 重试；首次请求不计入重试次数。切换聊天或取消请求时停止。'));
      jCard.append(retryCard);

      const modelRow=el('div',null,'pg-model-tools');
      modelRow.style.cssText='display:grid;gap:8px;margin:10px 0;min-width:0';
      const loadModels=el('button','拉取模型列表','pg-btn-primary');loadModels.type='button';
      const modelStatus=el('small','支持 OpenAI 兼容 /models 接口；也可手填模型名。');modelStatus.setAttribute('role','status');
      const modelSelect=el('select');modelSelect.style.width='100%';modelSelect.setAttribute('aria-label','选择模型');
      const cacheKey=()=>JSON.stringify([ch.id,ch.endpoint,getJudgeKey(ch)]);
      function showModels(list){
        modelSelect.replaceChildren();
        const placeholder=el('option','请选择模型');placeholder.value='';modelSelect.append(placeholder);
        for(const name of list){const opt=el('option',name);opt.value=name;modelSelect.append(opt)}
        modelSelect.value=list.includes(ch.model)?ch.model:'';
        modelSelect.style.display=list.length?'':'none';
      }
      showModels(modelLists.get(cacheKey())||[]);
      modelSelect.onchange=()=>{if(!modelSelect.value)return;ch.model=modelSelect.value;save();render()};
      loadModels.onclick=async()=>{
        const token=cacheKey();loadModels.disabled=true;modelStatus.textContent='正在拉取…';
        try{const list=await fetchJudgeModels(ch);if(!root.contains(loadModels)||token!==cacheKey())return;modelLists.set(token,list);showModels(list);modelStatus.textContent='已获取 '+list.length+' 个模型，请选择。'}
        catch(e){if(root.contains(loadModels))modelStatus.textContent=String(e?.message||e)}
        finally{loadModels.disabled=false}
      };
      modelRow.append(loadModels,modelSelect,modelStatus);jCard.append(modelRow);

      if (judge.lastSummary) {
        jCard.append(el('div', `最近推演摘要（${judge.lastRunAt || '刚刚'}）：${judge.lastSummary}`, 'pg-ok'));
      }

      // Live Simulation box so user can test the pipeline directly in Canvas or SillyTavern
      const simBox = el('div', null, 'pg-subcard');
      simBox.append(el('h4', '模拟 AI 回复并立即执行一轮推演测试'));
      const simArea = el('textarea', null, 'pg-field');
      simArea.rows = 2;
      simArea.value = simReplyText;
      simArea.onchange = () => (simReplyText = simArea.value);
      const runBtn = el('button', '立即执行独立推演 + 写入楼层快照', 'pg-btn-primary');
      runBtn.type = 'button';
      runBtn.disabled = simulationBusy;
      runBtn.onclick = async () => {
        if (simulationBusy) return;
        simulationBusy = true; runBtn.disabled = true;
        simReplyText = simArea.value;
        const base = JSON.stringify([p,s.dice]);
        const frameChat = [{is_user:false,mes:simReplyText,extra:{}}];
        const workingProfile = JSON.parse(JSON.stringify(p));
        const work = {profile:workingProfile,dice:JSON.parse(JSON.stringify(s.dice)),judge:JSON.parse(JSON.stringify(s.judge))};
        try {
          const res = await runJudgePipeline({state:work,profile:workingProfile,messageText:simReplyText,onDiagnostic:(level,stage,detail)=>appendJudgeLog(s,{level,stage:'模拟 · '+stage,detail}),applyActions:{startPregnancy:start,advanceDays:advance,applyConception:applyConceptionResult,advanceLabor:nextLabor}});
          if (!root.contains(runBtn) || !s.profiles.includes(p) || JSON.stringify([p,s.dice]) !== base) return;
          captureFloor(s,frameChat,0,'模拟AI楼层',true);
          Object.assign(p,workingProfile); s.dice=work.dice;
          for(const k of ['lastStatus','lastRunAt','lastSummary']) s.judge[k]=work.judge[k];
          if(s.floorFrames.length) s.floorFrames.at(-1).note=res.summary;
          appendJudgeLog(s,{level:'success',stage:'模拟推演',detail:res.summary});syncAchievements(s); showToast(`推演完成（${res.source}）：${res.summary}`); save();
        } catch (e) {
          if (root.contains(runBtn)){appendJudgeLog(s,{level:'error',stage:'模拟推演',detail:(e?.code?'['+e.code+'] ':'')+String(e?.message||e)});showToast('推演失败，未更新状态：'+diagnosticText(e?.message||e));save();}
        } finally {
          simulationBusy=false;
          if(root.contains(runBtn)) render();
        }
      };
      simBox.append(simArea, row(runBtn));
      jCard.append(simBox);

      // Dice Pool Card
      const dCard = section('内置骰池与自动受精/胎数/性别判定');
      dCard.append(
        row(
          button(dice.locked ? '骰池状态：已锁定（点击解锁）' : '骰池状态：自由掷骰（点击锁定）', () => (dice.locked = !dice.locked), dice.locked),
          button('立即重掷整组骰池', () => {
            rollPool(dice, true);
            showToast('已重掷全部骰池。');
          }, true),
          button('执行受精/胎数/性别自动判定', mutate(() => {
            const res = resolveConception(p, dice, 1.0);
            if (res.conceived) applyConceptionResult(p, res);
            p.events.push({ day: p.day, text: res.summary });
            showToast(res.summary);
          }))
        )
      );

      const dGrid = el('div', null, 'pg-grid');
      const lastVals = dice.lastRoll?.values || {};
      for (const item of dice.pool) {
        dGrid.append(
          stat(`${item.id} · ${item.label}`, lastVals[item.id] != null ? String(lastVals[item.id]) : '待掷', `公式 ${item.expr}`)
        );
      }
      dCard.append(dGrid);

      // Add custom die
      let newDieId = '';
      let newDieLabel = '';
      let newDieExpr = '1d100';
      const addDieRow = el('div', null, 'pg-grid-inputs');
      addDieRow.append(
        field('新增骰子ID', '', v => (newDieId = v.trim()), 'text', '如 D20_LUCK'),
        field('用途说明', '', v => (newDieLabel = v.trim()), 'text', '如 孕吐强度'),
        field('骰式 (NdM+K)', '1d100', v => (newDieExpr = v.trim()), 'text', '1d100 / 2d6+1')
      );
      dCard.append(
        addDieRow,
        button('添加到骰池', () => {
          if (!newDieId) return;
          dice.pool.push({ id: newDieId, label: newDieLabel || newDieId, expr: newDieExpr || '1d100', role: 'custom' });
          showToast(`已新增骰子 ${newDieId} (${newDieExpr})。`);
        })
      );
    }

    // TAB 5: Calendar & Achievements
    if (activeTab === 'calendar') {
      const calCard = section('孕期与生理周期日历');
      const todayIso = currentFictionDate(p);
      const baseDt = parseIsoDate(todayIso);
      const viewDt = new Date(baseDt.getFullYear(), baseDt.getMonth() + calMonthOffset, 1);
      const yr = viewDt.getFullYear();
      const mo = viewDt.getMonth();
      const markers = buildCalendarMarkers(p);

      calCard.append(
        row(
          button('◀ 上月', () => (calMonthOffset -= 1)),
          el('h4', `${yr} 年 ${mo + 1} 月`),
          button('本月', () => (calMonthOffset = 0)),
          button('下月 ▶', () => (calMonthOffset += 1)),
          el('span', `当前剧情日：${todayIso}`, 'pg-badge')
        )
      );

      const grid = el('div', null, 'pg-cal-grid');
      for (const wd of ['日', '一', '二', '三', '四', '五', '六']) {
        grid.append(el('div', wd, 'pg-cal-head'));
      }
      const firstDow = new Date(yr, mo, 1).getDay();
      const daysInMonth = new Date(yr, mo + 1, 0).getDate();
      for (let i = 0; i < firstDow; i++) grid.append(el('div', '', 'pg-cal-cell'));
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = formatIsoDate(new Date(yr, mo, d));
        const cell = el('div', null, 'pg-cal-cell' + (iso === todayIso ? ' is-today' : ''));
        cell.append(el('strong', String(d)));
        for (const mk of (markers[iso] || []).slice(0, 2)) {
          cell.append(el('span', mk.tag, `pg-cal-tag kind-${mk.kind}`));
        }
        grid.append(cell);
      }
      calCard.append(grid);

      let noteDate = todayIso;
      let noteText = '';
      const noteGrid = el('div', null, 'pg-grid-inputs');
      noteGrid.append(
        field('日程日期', noteDate, v => (noteDate = v), 'date'),
        field('日程内容', '', v => (noteText = v.trim()), 'text', '如 预约四维大排畸')
      );
      calCard.append(
        noteGrid,
        button('添加到日历日程', () => {
          if (!noteText) return;
          p.calendarNotes.push({ date: noteDate || todayIso, text: noteText });
          showToast(`已添加 ${noteDate} 日程：${noteText}`);
        }, true)
      );

      // Achievements section
      const unlockedCount = Object.keys(p.achievements || {}).length;
      const achCard = section(`孕期里程碑成就（已解锁 ${unlockedCount} / ${ACHIEVEMENTS.length}）`);
      const achGrid = el('div', null, 'pg-ach-grid');
      for (const ach of ACHIEVEMENTS) {
        const meta = p.achievements?.[ach.id];
        const box = el('div', null, 'pg-ach' + (meta ? ' is-unlocked' : ''));
        box.append(
          el('div', (meta ? '★ ' : '○ ') + ach.title, 'pg-stat-val'),
          el('small', ach.desc),
          meta ? el('div', `孕${Math.floor(meta.unlockedAtDay / 7)}周+${meta.unlockedAtDay % 7}天解锁`, 'pg-stat-sub') : el('div', '未解锁', 'pg-stat-sub')
        );
        achGrid.append(box);
      }
      achCard.append(achGrid);
    }

    // TAB 6: Per-floor Historical Snapshots & Time Machine
    if (activeTab === 'floors') {
      const fCard = section(`每楼历史快照与自动删楼回档（已追踪 ${s.floorFrames.length} 楼）`);
      fCard.append(row(button(s.autoRollback===false?'自动回档：关闭':'自动回档：开启',()=>{s.autoRollback=s.autoRollback===false}), el('small',`${Object.keys(s.snapshotPool||{}).length} 份独立快照 · 最多500楼`)));
      if (s.lastRollback) {
        fCard.append(el('div', `最近回档：${s.lastRollback.restored===false?'仅标记失效':'已恢复至'}楼层 ${s.lastRollback.index} 之前，已清理 ${s.lastRollback.removed} 个后续楼层快照。`, 'pg-watch'));
      }
      if (!s.floorFrames.length) {
        fCard.append(el('small', '暂无 AI 楼层快照。在 SillyTavern 收到 AI 回复或于「推演API与骰池」点击测试后，将自动记录每楼当时状态。'));
      } else {
        if(s.floorFrames.length>50) fCard.append(el('small','为减少卡顿，仅显示最近50楼，自动回档仍覆盖全部保留楼层。'));
        s.floorFrames.slice(-50).reverse().forEach((fr, revIdx) => {
          const origIdx = s.floorFrames.length - 1 - revIdx;
          const excluded = isFloorExcluded(s, fr.id);
          const item = el('div', null, 'pg-floor-item');
          item.append(
            row(
              el('strong', `楼层 #${fr.index} · ${fr.label}`),
              el('small', fr.ts || ''),
              excluded ? el('span', '已排除推演', 'pg-badge') : el('span', '参与推演', 'pg-badge')
            ),
            el('div', fr.note || '（无摘要）'),
            row(
              button('回档到此楼之前', () => {
                restoreFloorFrame(s, origIdx);
                showToast(`已回档至楼层 #${fr.index} 之前的状态。`);
              }),
              button(excluded ? '恢复本楼参与推演' : '标记本楼不参与推演', () => {
                toggleFloorExcluded(s, fr.id);
              })
            )
          );
          fCard.append(item);
        });
      }

      const hCard = section('手动操作快照（时光机）');
      if (!s.history.length) hCard.append(el('small', '暂无手动操作快照。'));
      s.history.slice(-15).reverse().forEach((x, revI, arr) => {
        const realIdx = s.history.length - 1 - revI;
        hCard.append(row(el('small', `#${realIdx + 1} · ${x.key}`), button('恢复', () => restore(s, realIdx))));
      });

      const logCard = section('剧情与产检事件日志');
      let note = el('textarea', null, 'pg-field');
      note.rows = 2;
      note.placeholder = '记录剧情事件或检查结论...';
      logCard.append(
        note,
        row(
          button('添加记录', mutate(() => { if (note.value.trim()) p.events.push({ day: p.day, text: note.value.trim() }); }), true),
          button('写入当前孕周超声快照', mutate(() => {
            p.events.push({
              day: p.day,
              text: `${gest(p)}超声快照：预期重${bio.efwP50}g、胎心约${bio.fhrMean || '--'}bpm；胎盘${pl.grade}(厚约${pl.thicknessMm}mm、修剪重${pl.trimmedP50}g)；羊水约${af.singleSacMl}mL。`
            });
            showToast('已记录当前孕周超声快照。');
          }))
        )
      );
      p.events.slice(-15).reverse().forEach(x => {
        logCard.append(el('p', `孕${Math.floor(x.day / 7)}周+${x.day % 7}天 · ${x.text}`));
      });
    }

    // TAB 7: Character Card & World Info Direct Binding
    if (activeTab === 'bindings') {
      const bCard = section('人物设定与世界书');
      const contextToggle=el('input');contextToggle.type='checkbox';contextToggle.checked=s.judge.readStoryContext!==false;contextToggle.onchange=()=>{s.judge.readStoryContext=contextToggle.checked;save()};const contextLabel=el('label',' 推演时读取人物设定与关联世界书');contextLabel.prepend(contextToggle);bCard.append(contextLabel,el('small','开启后，匹配角色卡、已激活及绑定世界书的相关内容会作为背景发送至所配置的独立推演 API；本地规则不理解复杂设定。'));
      bCard.append(
        row(
          el('small', '当前角色追踪档位：'),
          select(
            [
              ['full', '正式追踪档（完整产科定量与后台注入）'],
              ['light', '轻档（仅记录角色名与绑定，不注入正文）']
            ],
            p.bindings.tier,
            v => (p.bindings.tier = v)
          ),
          button('主动读取酒馆角色卡与世界书', () => {
            loadedSources = readSillyTavernSources();
            showToast(loadedSources.live ? '已从 SillyTavern 实时读取角色卡与世界书列表。' : '当前为离线预览环境，已载入示例角色卡与世界书供测试绑定。');
          }, true)
        )
      );

      if (loadedSources) {
        const srcBox = el('div', null, 'pg-subcard');
        srcBox.append(el('h4', '可选角色卡（点击直绑，仅存卡名实时取描述）'));
        for (const c of loadedSources.cards) {
          const bound = p.bindings.cards.some(x => x.name === c.name);
          srcBox.append(
            row(
              el('strong', c.name),
              el('small', c.description.slice(0, 48)),
              button(bound ? '已绑定（解绑）' : '绑定角色卡', () => {
                if (bound) p.bindings.cards = p.bindings.cards.filter(x => x.name !== c.name);
                else p.bindings.cards.push({ name: c.name, description: c.description });
              })
            )
          );
        }
        srcBox.append(el('h4', '可选世界书 / 条目'));
        for (const w of loadedSources.worldEntries) {
          const bound = p.bindings.worldEntries.some(x => x.book === w.book && x.key === w.key);
          srcBox.append(
            row(
              el('strong', `[${w.book}] ${w.key}`),
              el('small', w.content.slice(0, 48)),
              button(bound ? '已绑定（解绑）' : '绑定世界书', () => {
                if (bound) p.bindings.worldEntries = p.bindings.worldEntries.filter(x => !(x.book === w.book && x.key === w.key));
                else p.bindings.worldEntries.push({ ...w });
              })
            )
          );
        }
        bCard.append(srcBox);
      }

      const curBox = el('div', null, 'pg-subcard');
      curBox.append(el('h4', `已绑定清单（角色卡 ${p.bindings.cards.length} · 世界书 ${p.bindings.worldEntries.length}）`));
      if (!p.bindings.cards.length && !p.bindings.worldEntries.length) {
        curBox.append(el('small', '尚未绑定任何角色卡或世界书条目。'));
      }
      p.bindings.cards.forEach(c => {
        curBox.append(row(el('span', `角色卡：${c.name}`, 'pg-badge'), button('移除', () => { p.bindings.cards = p.bindings.cards.filter(x => x.name !== c.name); })));
      });
      p.bindings.worldEntries.forEach(w => {
        curBox.append(row(el('span', `世界书：[${w.book}] ${w.key}`, 'pg-badge'), button('移除', () => { p.bindings.worldEntries = p.bindings.worldEntries.filter(x => !(x.book === w.book && x.key === w.key)); })));
      });
      bCard.append(curBox);
    }

// TAB: 3D Uterus Space
    if (activeTab === 'uterus3d') {
      const hb = ensureHumanBio(p.bio);
      const u3 = computeUterus3D(p);
      const card = section('三维子宫空间 · 3D 宫腔与空间拥挤度模型');
      const hostInfo = detectHost();
      card.append(
        el(
          'small',
          `运行宿主：${hostInfo.label} · 实时根据孕周、多胎数、羊水动态容量与胎盘体积构建 3D 宫腔椭球模型，支持鼠标/触屏拖拽旋转。`
        )
      );

      // Interactive 3D Canvas
      const viewerHost = el('div');
      card.append(viewerHost);
      mountUterus3DViewer(viewerHost, p);

      // Telemetry stats
      const grid = el('div', null, 'pg-grid');
      grid.append(
        stat('宫腔三维尺寸', `${u3.dimensions.lengthCm} × ${u3.dimensions.widthCm} × ${u3.dimensions.apDepthCm} cm`, '纵径 × 横径 × 前后径'),
        stat('宫腔容积 / 占用', `${u3.cavityVolumeMl} mL`, `占用率 ${u3.occupancyRatio}% · 有效羊水 ${u3.effectiveFluidMl} mL`),
        stat('三维空间拥挤度', `${u3.crowdingIndex}%`, `宫压 ${hb.uterinePressure} / 100`),
        stat('先露入盆 / Bishop', `Station ${u3.station >= 0 ? '+' + u3.station : u3.station}`, `Bishop ${u3.bishop} 分 · ${u3.cervicalSealStage}`)
      );
      card.append(grid);

      // Automatic Maternal-Fetal Size & Dystocia Assessment Card
      const dys = assessDystocia(p);
      const dysBannerClass = dys.level === 'critical' || dys.level === 'high' ? 'pg-alert' : dys.level === 'moderate' ? 'pg-watch' : 'pg-ok';
      const dysBanner = el('div', null, dysBannerClass);
      dysBanner.append(
        el('strong', `母胎大小与难产自动判定：${dys.verdictLabel}（风险分 ${dys.riskScore} / 100）`),
        el('div', `胎儿：身长约 ${dys.fetal.lengthCm} cm · 双顶径 BPD ${dys.fetal.bpdCm} cm · 预估胎重 ${dys.fetal.efwG} g${dys.fetal.macrosomia ? '（巨大儿 ≥4000g）' : ''}`),
        el('div', `母体：身高 ${dys.maternal.heightCm} cm · ${dys.maternal.pelvisLabel} · 入口前后径 ${dys.maternal.pelvicInletApCm} cm（头盆余量 ${dys.inletClearanceCm >= 0 ? '+' + dys.inletClearanceCm : dys.inletClearanceCm} cm，头盆比 ${dys.sizeRatioPct}%）`),
        el('small', `分娩参考：${dys.deliveryAdvice}`)
      );
      if (dys.factors.length) {
        const ul = el('div');
        ul.style.marginTop = '4px';
        dys.factors.forEach(f => ul.append(el('div', `• ${f}`)));
        dysBanner.append(ul);
      }
      card.append(dysBanner);

      // Maternal anthropometry & pelvimetry controls
      const pelvBox = el('div', null, 'pg-subcard');
      pelvBox.append(el('h4', '母体身材与骨盆径线设置（实时重算 3D 骨盆环与难产判定）'));
      const pelvGrid = el('div', null, 'pg-grid-inputs');
      const hInp = field('母体身高 (cm)', hb.maternal.heightCm, v => {
        hb.maternal.heightCm = Math.max(130, Math.min(195, Number(v) || 162));
        p.bio = hb;
      }, 'number', '162', true);
      const pSelWrap = el('label', '母体骨盆形态');
      pSelWrap.append(
        select(
          PELVIS_TYPES.map(x => [x.key, x.label]),
          hb.maternal.pelvisType,
          v => {
            hb.maternal.pelvisType = v;
            p.bio = hb;
          }
        )
      );
      const apInp = field('实测入口前后径 (cm, 留空自动推导)', hb.maternal.pelvicInletApOverride, v => {
        hb.maternal.pelvicInletApOverride = v;
        p.bio = hb;
      }, 'number', String(dys.maternal.pelvicInletApCm), true);
      pelvGrid.append(hInp, pSelWrap, apInp);
      pelvBox.append(pelvGrid);
      card.append(pelvBox);

      // Placenta wall & fetal position controls
      const ctrlBox = el('div', null, 'pg-subcard');
      ctrlBox.append(el('h4', '空间参数实时调整（联动 3D 渲染与宫颈/破膜状态）'));
      const wallLabel = el('label', '胎盘附着壁位');
      wallLabel.append(
        select(
          PLACENTA_WALLS.map(w => [w.key, w.label]),
          hb.placentaWall,
          v => {
            hb.placentaWall = v;
            p.bio = hb;
            recalcHumanPhysiology(p);
          }
        )
      );
      ctrlBox.append(wallLabel);

      if (p.fetuses.length) {
        p.fetuses.forEach((f, idx) => {
          const fRow = el('div', null, 'pg-row');
          fRow.style.marginTop = '6px';
          fRow.append(el('strong', `胎儿 #${idx + 1} 胎位：`));
          const curKey = FETAL_POSITIONS.find(x => f.position && f.position.includes(x.key))?.key || 'LOA';
          fRow.append(
            select(
              FETAL_POSITIONS.map(x => [x.key, x.label]),
              curKey,
              v => {
                const found = FETAL_POSITIONS.find(x => x.key === v);
                f.position = found ? found.label : v;
              }
            )
          );
          ctrlBox.append(fRow);
        });
      }

      ctrlBox.append(
        row(
          button(hb.amnion.ruptured ? '重置胎膜完整（测试）' : '记录胎膜破裂 (ROM)', () => {
            if (hb.amnion.ruptured) {
              hb.amnion.ruptured = false;
              hb.amnion.ruptureHours = 0;
              hb.amnion.leakedMl = 0;
              hb.amnion.integrity = 100;
              p.bio = hb;
              recalcHumanPhysiology(p);
              showToast('已重置羊膜为完整状态');
            } else {
              const r = applyHumanIntervention(p, { key: 'rupture' });
              showToast(r.message);
            }
          }),
          button('推进 +2 小时（观察破膜外漏/宫颈）', () => {
            const r = advanceHumanBioTime(p, { hour: 2 }, (prof, d) => advance(prof, d));
            showToast(`已精确推进 ${r.deltaHours} 小时`);
          })
        )
      );
      card.append(ctrlBox);
    }

    // TAB: Human Physiology, Multi-Unit Time, Interventions, Wardrobe, Diary & Cognition
    if (activeTab === 'humanbio') {
      const awarenessCard=section('母胎感知与心理');
      const awareness=normalizeFetalAwareness(p.bio?.fetalAwareness);
      const review=p.bio?.subjectiveReview;
      const missingText=review?.complete?'本轮无明确新线索':review?'尚无可靠记录（检查未完整）':'待推演补录';
      awarenessCard.append(el('small','角色主观体验，与胎儿客观检查数据分离。'+(review?' 最近检查：'+review.mode+(review.complete?' · 已逐项核查':' · 部分记录'):' 点击立即推演补录。')));
      for(const [label,value] of [['胎动感知',awareness.movement],['身体感受',awareness.sensation],['对胎儿情感',p.known?awareness.attitude:'妊娠尚未知晓'],['内心想法',p.known?awareness.thought:''],['行动意愿',p.known?awareness.intention:'']]){
        const fieldBox=el('div',null,'pg-awareness-field');fieldBox.append(el('small',label),el('div',!value||value==='未记录'?missingText:value));awarenessCard.append(fieldBox);
      }
      if(awareness.movement==='较平时减少')awarenessCard.append(el('small','正文记录胎动较平时减少；仅提示剧情关注，不能据此判定胎儿状况。'));
      const history=el('details');history.append(el('summary','感知变化记录（'+awareness.history.length+'）'));for(const item of awareness.history){history.append(el('small',(item.date||('孕第'+(item.day??'—')+'天'))+' · '+item.summary));}awarenessCard.append(history);

      const impactCard=section('母体状态与胎儿影响');
      const impact=maternalFetalImpact(p);
      const names={mood:'心情',rest:'休息',nutrition:'营养',health:'健康',support:'照顾与支持'};
      const opts={mood:['平静','愉悦','焦虑','悲伤','愤怒','恐惧'],rest:['充足','不足'],nutrition:['充足','不足'],health:['稳定','不适','明确疾病或损伤'],support:['有支持','缺少支持']};
      for(const [key,label] of Object.entries(names)){const line=row(el('span',label),el('strong',impact.maternal[key]));impactCard.append(line);}
      impactCard.append(el('h4',impact.level));for(const note of impact.notes)impactCard.append(el('small',note));
      impactCard.append(el('small','剧情参考：不自动修改胎心、胎重、羊水实测记录，不预测真实胎儿损伤。'));

      const hb = ensureHumanBio(p.bio);
      recalcHumanPhysiology(p);
      const maxVit = VITALITY_LEVEL_MAX[hb.vitalityLevel] || 130;

      const card = section('人类综合生理状态 · 活力 / 情压 / 宫颈 / 衣柜合身');
      const grid = el('div', null, 'pg-grid');
      grid.append(
        stat(`母体活力 (Lv.${hb.vitalityLevel})`, `${hb.vitality} / ${maxVit}`, `长期体质 1–7 级`),
        stat(`情绪压力 (Lv.${hb.stressLevel})`, `${hb.stress} / 100`, `孕期心理负荷`),
        stat('羊膜耐久 / 破膜', hb.amnion.ruptured ? `已破膜 ${hb.amnion.ruptureHours}h` : `${hb.amnion.integrity}% 完整`, hb.amnion.ruptured ? `累计外漏约 ${hb.amnion.leakedMl} mL` : `宫压 ${hb.uterinePressure}/100`),
        stat('孕期腹围与着装', `${hb.wardrobe.currentWaistCm} cm`, hb.wardrobe.fitStatus)
      );
      card.append(grid);

      // Vitality / Stress level & Nutrient alpha
      const tuneBox = el('div', null, 'pg-subcard');
      tuneBox.append(el('h4', '体质基线与母胎营养分配'));
      const tuneGrid = el('div', null, 'pg-grid-inputs');
      const vitSel = el('label', '长期活力等级 (1–7)');
      vitSel.append(select([1,2,3,4,5,6,7].map(n => [String(n), `Lv.${n}（上限 ${VITALITY_LEVEL_MAX[n]}）`]), String(hb.vitalityLevel), v => { hb.vitalityLevel = Number(v); p.bio = hb; recalcHumanPhysiology(p); }));
      const strSel = el('label', '长期情压等级 (1–7)');
      strSel.append(select([1,2,3,4,5,6,7].map(n => [String(n), `Lv.${n}`]), String(hb.stressLevel), v => { hb.stressLevel = Number(v); p.bio = hb; recalcHumanPhysiology(p); }));
      const alphaInp = field('母胎营养分配 α (0.2养母–0.8养胎)', hb.nutrientAlpha, v => { hb.nutrientAlpha = Math.max(0.2, Math.min(0.8, Number(v) || 0.52)); p.bio = hb; }, 'number', '0.52', true);
      const waistInp = field('孕前腰围 (cm)', hb.wardrobe.prePregnancyWaistCm, v => { hb.wardrobe.prePregnancyWaistCm = Number(v) || 66; p.bio = hb; recalcHumanPhysiology(p); }, 'number', '66', true);
      tuneGrid.append(vitSel, strSel, alphaInp, waistInp);
      tuneBox.append(tuneGrid);
      card.append(tuneBox);

      // Precise Multi-Unit Time Progression (with carryMinutes rollover)
      const timeCard = section('精确多单位时间推进（支持分 / 时 / 日 / 周零头累计）');
      let tMin = 0, tHour = 6, tDay = 0, tWeek = 0;
      const tGrid = el('div', null, 'pg-grid-inputs');
      tGrid.append(
        field('分钟', tMin, v => { tMin = Number(v) || 0; }, 'number'),
        field('小时', tHour, v => { tHour = Number(v) || 0; }, 'number'),
        field('天', tDay, v => { tDay = Number(v) || 0; }, 'number'),
        field('周', tWeek, v => { tWeek = Number(v) || 0; }, 'number')
      );
      timeCard.append(
        tGrid,
        row(
          button('执行精确时间推进', () => {
            const r = advanceHumanBioTime(p, { minute: tMin, hour: tHour, day: tDay, week: tWeek }, (prof, d) => advance(prof, d));
            showToast(`已推进 ${r.deltaHours} 小时（跨 ${r.wholeDays} 天，剩余零头 ${p.bio.carryMinutes} 分钟）`);
          }, true),
          el('small', `累计已过 ${Math.round(hb.totalMinutesPassed / 60 * 10) / 10} 小时 · 零头 ${hb.carryMinutes} 分钟`)
        )
      );

      // Human Reproductive & Clinical Interventions
      const ivCard = section('人类生殖与产科干预（支持原生 Tool Calling 自动触发）');
      const ivBtns = el('div', null, 'pg-row');
      for (const item of HUMAN_INTERVENTIONS) {
        const active = hb.activeInterventions.find(x => x.key === item.key);
        const btn = button(active ? `${item.label}（剩${active.remainingDays}天 · 停用）` : item.label, () => {
          const r = applyHumanIntervention(p, { key: item.key, stop: Boolean(active) });
          showToast(r.message);
        }, Boolean(active));
        btn.title = item.desc;
        ivBtns.append(btn);
      }
      ivCard.append(ivBtns);
      if (hb.activeInterventions.length) {
        const activeList = el('div', null, 'pg-subcard');
        activeList.append(el('h4', '当前生效干预'));
        hb.activeInterventions.forEach(x => {
          activeList.append(el('div', `• ${x.label}（剩余 ${x.remainingDays} 天）— ${x.desc}`));
        });
        ivCard.append(activeList);
      }

      // Subjective Pregnancy Diary & Reproductive Cognition
      const logCard = section('主观孕期日记与生殖认知记录');
      let diaryText = '';
      let cogMethod = '早孕试纸/体检';
      let cogNote = '';
      const dArea = el('textarea', null, 'pg-field');
      dArea.rows = 2;
      dArea.placeholder = '记录角色视角的主观孕期日记（约 100 字）…';
      dArea.onchange = () => { diaryText = dArea.value; };
      logCard.append(
        dArea,
        row(
          button('写入主观日记', () => {
            const r = addDiaryEntry(p, { text: dArea.value || diaryText });
            showToast(r.message);
          }, true)
        )
      );
      if (hb.diaries.length) {
        hb.diaries.slice(0, 5).forEach(d => {
          const box = el('div', null, 'pg-diary-item');
          box.append(el('strong', `${d.date} · `), el('span', d.text));
          logCard.append(box);
        });
      }

      const cogBox = el('div', null, 'pg-subcard');
      cogBox.append(el('h4', '生殖认知笔记（与客观档案分离，允许猜测或分阶段确认）'));
      const mInp = el('input', null, 'pg-field');
      mInp.value = cogMethod;
      mInp.placeholder = '方式（如：体感猜测 / 验孕棒 / 超声产检）';
      const nInp = el('input', null, 'pg-field');
      nInp.placeholder = '角色当前认知内容…';
      cogBox.append(
        mInp,
        nInp,
        row(
          button('记录认知', () => {
            const r = addCognitionEntry(p, { method: mInp.value, note: nInp.value || cogNote });
            showToast(r.message);
          })
        )
      );
      hb.cognition.slice(0, 5).forEach(c => {
        cogBox.append(el('div', `• [${c.date} · ${c.method}] ${c.note}`));
      });
      logCard.append(cogBox);
    }

    // Reference textbooks (obstetrics.js) and AI prompt injection (engine.js / judge-api.js) run silently in background only.
    sectionHost.append(el('small', '虚构剧情辅助工具，所有产科公式与区间仅用于创作参考，不用于现实医疗判断。','pg-disclaimer'));
  }

  render();
  return render;
}
