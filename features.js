// Calendar, Milestones & Achievements, and SillyTavern Character Card / World Info binding module.

export const ACHIEVEMENTS = [
  { id: 'first_profile', title: '初次建档', desc: '建立第一个角色档案', check: (s, p) => (s.profiles?.length || 0) >= 1 },
  { id: 'preg_start', title: '新生命启程', desc: '角色进入妊娠阶段', check: (s, p) => p.stage === 'pregnancy' || p.stage === 'labor' || p.stage === 'postpartum' },
  { id: 'dice_hit', title: '命运骰池命中', desc: '通过内置骰池判定成功受孕', check: (s, p) => Boolean(p.conceptionMeta?.fromDice) },
  { id: 'known_preg', title: '真相揭晓', desc: '角色正式知晓自己怀孕', check: (s, p) => Boolean(p.known) },
  { id: 'heartbeat_6w', title: '初听胎心', desc: '妊娠达到 6 周以上（胎心搏动建立）', check: (s, p) => p.day >= 42 },
  { id: 'nt_window', title: '早孕通关', desc: '妊娠达到 12 周（进入 NT 评估窗）', check: (s, p) => p.day >= 84 },
  { id: 'quickening', title: '初觉胎动', desc: '妊娠达到 18 周或记录胎动感知', check: (s, p) => p.day >= 126 || p.symptoms.includes('胎动感知') },
  { id: 'anomaly_scan', title: '大排畸阶段', desc: '妊娠达到 22 周且完成结构超声打卡', check: (s, p) => p.day >= 154 || p.visits.some(v => v.includes('排畸')) },
  { id: 'multi_fetus', title: '双喜临门', desc: '怀有双胎或多胎妊娠', check: (s, p) => (p.fetuses?.length || 0) >= 2 },
  { id: 'placenta_epv', title: '精准超声测盘', desc: '使用 Kliman EPV 计算器评估过胎盘体积', check: (s, p) => Boolean(p.calc?.epvW && p.calc?.epvH && p.calc?.epvT) },
  { id: 'afi_checked', title: '羊水动力学评估', desc: '记录超声 AFI 或 SDP 羊水指数', check: (s, p) => Boolean(p.calc?.afiDirect || p.calc?.sdp) },
  { id: 'third_trimester', title: '孕晚冲刺', desc: '妊娠进入 28 周孕晚期', check: (s, p) => p.day >= 196 },
  { id: 'full_term', title: '足月待产', desc: '妊娠达到 37 周足月范围', check: (s, p) => p.day >= 259 },
  { id: 'labor_complete', title: '三产程通关', desc: '顺利完成分娩进入产褥恢复期', check: (s, p) => p.stage === 'postpartum' },
  { id: 'postpartum_42', title: '产褥复旧圆满', desc: '产后恢复满 42 天（子宫复旧完成）', check: (s, p) => p.stage === 'postpartum' && p.postpartum >= 42 },
  { id: 'world_bound', title: '世界观直连', desc: '成功绑定角色卡或世界书条目', check: (s, p) => (p.bindings?.cards?.length || 0) + (p.bindings?.worldEntries?.length || 0) > 0 }
];

export function evaluateAchievements(state, profile) {
  if (!profile) return [];
  profile.achievements ||= {};
  const newly = [];
  for (const ach of ACHIEVEMENTS) {
    if (!profile.achievements[ach.id] && ach.check(state, profile)) {
      profile.achievements[ach.id] = {
        unlockedAtDay: profile.day,
        unlockedAt: new Date().toLocaleDateString()
      };
      newly.push(ach);
    }
  }
  return newly;
}

// Fiction date utilities (YYYY-MM-DD)
export function parseIsoDate(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return new Date(2026, 0, 1);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function formatIsoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(iso, offset) {
  const dt = parseIsoDate(iso);
  dt.setDate(dt.getDate() + Math.trunc(Number(offset) || 0));
  return formatIsoDate(dt);
}

export function currentFictionDate(profile) {
  if(profile.storyDate)return profile.storyDate;
  const base = profile.startDate || '2026-01-01';
  const offset =
    profile.stage === 'cycle'
      ? Math.max(0, (profile.cycleDay || 1) - 1)
      : profile.stage === 'postpartum'
        ? (profile.day || 280) + (profile.postpartum || 0)
        : (profile.day || 0);
  return addDaysIso(base, offset);
}

// Build annotated calendar events map keyed by YYYY-MM-DD
export function buildCalendarMarkers(profile) {
  const base = profile.startDate || '2026-01-01';
  const map = {};
  const put = (iso, tag, kind) => {
    (map[iso] ||= []).push({ tag, kind });
  };

  if (profile.stage === 'cycle') {
    const len = Math.max(20, Math.min(45, Number(profile.cycleLength) || 28));
    const pDays = Math.max(2, Math.min(8, Number(profile.periodDays) || 5));
    const ovu = Math.max(pDays + 3, len - 14);
    for (let c = 0; c < 3; c++) {
      for (let d = 0; d < pDays; d++) put(addDaysIso(base, c * len + d), '经期', 'period');
      for (let d = ovu - 3; d <= ovu + 1; d++) put(addDaysIso(base, c * len + d - 1), d === ovu ? '排卵日' : '受孕窗', 'ovulation');
    }
  } else {
    const milestones = [
      [42, '6w 胎心超声', 'visit'],
      [84, '12w NT筛查', 'visit'],
      [112, '16w 唐筛/NIPT', 'visit'],
      [154, '22w 系统大排畸', 'visit'],
      [182, '26w OGTT糖耐', 'visit'],
      [224, '32w 胎盘羊水复查', 'visit'],
      [252, '36w GBS筛查', 'visit'],
      [259, '37w 足月线', 'milestone'],
      [280, '40w 预产期 EDD', 'edd']
    ];
    for (const [d, tag, kind] of milestones) {
      put(addDaysIso(base, d), tag, kind);
    }
  }

  for (const item of profile.calendarNotes || []) {
    if (item.date && item.text) put(item.date, item.text, 'custom');
  }
  return map;
}

// SillyTavern live Character Card & World Info reader (only called on explicit user button click)
export function readSillyTavernSources() {
  const ctx = globalThis.SillyTavern?.getContext?.();
  if (!ctx) {
    return {
      live: false,
      cards: [
        { name: '示例角色卡 · 产科住院医', description: '温和严谨的产科医生，擅长解读超声与胎盘羊水报告。' },
        { name: '示例角色卡 · 伴侣', description: '细心记录每日产检与孕周变化的伴侣角色。' }
      ],
      worldEntries: [
        { book: '都市医疗世界书', key: '中心妇产医院', content: '配备四维超声与母胎医学中心，支持 AFI 与 EPV 精准测量。' },
        { book: '都市医疗世界书', key: '产检流程设定', content: '遵循 11 阶段规范化产检时间轴，孕晚期每周胎心监护。' }
      ]
    };
  }
  const chars = Array.isArray(ctx.characters) ? ctx.characters : [];
  const cards = chars.slice(0, 60).map(c => ({
    name: c.name || '未命名角色卡',
    description: String(c.description || '').slice(0, 280)
  }));
  const worldNames = Array.isArray(ctx.world_names) ? ctx.world_names : [];
  const worldEntries = worldNames.slice(0, 40).map(name => ({
    book: String(name),
    key: String(name),
    content: `已绑定酒馆世界书：${name}（激活时按名称引用）`
  }));
  return { live: true, cards, worldEntries };
}

export function resolveBoundCardDescription(cardName) {
  const ctx = globalThis.SillyTavern?.getContext?.();
  if (!ctx || !Array.isArray(ctx.characters)) return '';
  const hit = ctx.characters.find(c => c.name === cardName);
  return hit ? String(hit.description || '').slice(0, 240) : '';
}

export function collectStoryContext(raw,p,activated=[]){
 const trim=(v,n)=>String(v??'').slice(0,n);
 const names=new Set([p.name,...(p.bindings?.cards||[]).map(c=>c.name)]);
 const cards=(raw?.characters||[]).filter(c=>names.has(c.name||c.data?.name)).slice(0,4);
 const character=cards.map(c=>({name:c.name||c.data?.name,description:trim(c.data?.description??c.description,2400),personality:trim(c.data?.personality??c.personality,1000),scenario:trim(c.data?.scenario??c.scenario,1000)}));
 const world=[];let budget=5000;const seen=new Set();
 const add=(e,book)=>{if(!e||e.disable===true||e.enabled===false||budget<=0)return;const content=trim(e.content,Math.min(1000,budget));if(!content||seen.has(content))return;seen.add(content);budget-=content.length;world.push({book:trim(book||e.world,100),title:trim(e.comment||e.key||e.name,100),content})};
 for(const e of p.bindings?.worldEntries||[])add(e,e.book);
 for(const e of activated||[])add(e,e.world);
 for(const c of cards){const book=c.data?.character_book;for(const e of Array.isArray(book?.entries)?book.entries:[]){if(e.constant===true)add(e,book.name)}}
 return {character,world};
}
export async function loadBoundStoryContext(raw,p,activated=[]){
 const base=collectStoryContext(raw,p,activated);
 if(typeof raw?.loadWorldInfo!=='function')return base;
 const names=new Set((p.bindings?.worldEntries||[]).map(w=>w.book).filter(Boolean));
 const cards=(raw.characters||[]).filter(c=>c.name===p.name||(p.bindings?.cards||[]).some(b=>b.name===c.name));
 for(const c of cards){const w=c.data?.extensions?.world;if(typeof w==='string'&&w)names.add(w)}
 const entries=[];
 for(const name of [...names].slice(0,4)){try{const data=await raw.loadWorldInfo(name);for(const [uid,e] of Object.entries(data?.entries||{})){if(e.constant===true||(p.bindings?.worldEntries||[]).some(w=>w.book===name&&(String(w.uid)===uid||w.key===e.comment)))entries.push({...e,world:name});}}catch{}}
 return collectStoryContext(raw,p,[...activated,...entries]);
}

export function parseStoryDate(text){
 const candidates=[];
 for(const line of String(text||'').split(/\n/)){
  if(/回忆|曾经|出生于|预计|假如|如果|计划|历史日期|预产期|末次月经|上次|明年|去年/.test(line))continue;
  for(const m of line.matchAll(/(\d{4})\s*(?:年|[-/.])\s*(\d{1,2})\s*(?:月|[-/.])\s*(\d{1,2})(?:日|号)?(?!\d)/g)){
   const y=+m[1],mo=+m[2],d=+m[3],dt=new Date(Date.UTC(y,mo-1,d));
   if(y<1000||y>9999||dt.getUTCFullYear()!==y||dt.getUTCMonth()!==mo-1||dt.getUTCDate()!==d)continue;
   const header=/剧情(?:日期|时间|日)|当前(?:日期|时间)|时间[：:]|日期[：:]|CH\d+|场景[：:]|行动档案/.test(line)||/^\s*[\[【<|｜\s]*\d{4}/.test(line)||/\d{1,2}:\d{2}/.test(line);
   candidates.push({iso:dt.toISOString().slice(0,10),header});
  }
 }
 const preferred=candidates.filter(x=>x.header),dates=[...new Set((preferred.length?preferred:candidates).map(x=>x.iso))];
 return dates.length===1?dates[0]:null;
}
export function datePlan(profile,date){if(!date)return {days:null,reason:''};if(!profile.storyDate)return {days:0,reason:'首次校准日期，不按年份差推进'};const n=Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(profile.storyDate+'T00:00:00Z'))/86400000);if(!Number.isFinite(n)||n<0)return {days:0,reason:'正文日期早于当前时间轴，仅校准日期，不倒减孕龄'};if(n>365||(['pregnancy','labor'].includes(profile.stage)&&profile.day+n>321))return {days:0,reason:'日期跨度与当前档案不符，仅校准日期，请核对孕龄'};return {days:n,reason:n?'按正文日期差推进 '+n+' 天':'同一剧情日期，不重复推进'};}
