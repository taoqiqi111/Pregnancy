// Fictional roleplay state engine v3.2.1. No real-world clinical prediction or diagnosis.
import {
  STANDARD_VISITS,
  calcAmnioticFluid,
  calcPlacenta,
  calcFetalBiometry,
  calcMaternalPhysiology
} from './obstetrics.js';
import { createDiceState, ensureDiceState } from './dice.js';
import { createJudgeConfig, ensureJudgeConfig } from './judge-api.js';
import { evaluateAchievements, resolveBoundCardDescription, addDaysIso } from './features.js';
import { createHumanBio, ensureHumanBio, recalcHumanPhysiology, assessDystocia, maternalFetalImpact, normalizeFetalAwareness } from './human-bio.js';
import { computeUterus3D } from './uterus-3d.js';
import { normalizeFloorFrames } from './rollback.js';

export const VERSION = 3;
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ||
  Date.now().toString(36) + Math.random().toString(36).slice(2);

const copy = x => JSON.parse(JSON.stringify(x));

export const defaultCalc = () => ({
  afiQ1: '',
  afiQ2: '',
  afiQ3: '',
  afiQ4: '',
  afiDirect: '',
  sdp: '',
  epvW: '',
  epvH: '',
  epvT: '',
  crl: '',
  msd: '',
  bpd: '',
  hc: '',
  ac: '',
  fl: ''
});

export const newFetus = (hiddenSex = '') => ({
  id: uid(),
  position: '未检查',
  weight: '',
  heart: '',
  placenta: '',
  fluid: '',
  sex: '未知',
  hiddenSex
});

export const newProfile = (name = '角色') => ({
  id: uid(),
  name,
  day: 0,
  stage: 'cycle',
  cycleDay: 1,
  cycleLength: 28,
  periodDays: 5,
  startDate: '2026-01-01',
  known: false,
  injectClinical: true,
  fluidModel: 'brace',
  chorionicity: 'dcda',
  conceptionMeta: null,
  symptoms: [],
  fetuses: [],
  visits: [],
  events: [],
  calendarNotes: [],
  achievements: {},
  bindings: { tier: 'full', cards: [], worldEntries: [] },
  measurements: { weight: '', abdomen: '', fundal: '', bp: '' },
  calc: defaultCalc(),
  bio: createHumanBio(),
  labor: 0,
  postpartum: 0
});

export function ensureProfile(p) {
  if (!p || typeof p !== 'object') return newProfile();
  p.cycleLength = Math.max(15,Math.min(90,Math.trunc(Number(p.cycleLength)||28)));
  p.cycleDay = Math.max(1,Math.min(p.cycleLength,Math.trunc(Number(p.cycleDay)||1)));
  p.periodDays = Math.max(1,Math.min(p.cycleLength,Math.trunc(Number(p.periodDays)||5)));
  p.day = Math.max(0,Math.trunc(Number(p.day)||0));
  p.startDate ||= '2026-01-01';
  p.known ??= false;
  p.injectClinical ??= true;
  p.fluidModel ||= 'brace';
  p.chorionicity ||= 'dcda';
  p.symptoms ||= [];
  p.fetuses ||= [];
  p.visits ||= [];
  p.events ||= [];
  p.calendarNotes ||= [];
  p.achievements ||= {};
  p.bindings ||= { tier: 'full', cards: [], worldEntries: [] };
  p.bindings.cards ||= [];
  p.bindings.worldEntries ||= [];
  p.bindings.tier ||= 'full';
  p.measurements ||= { weight: '', abdomen: '', fundal: '', bp: '' };
  p.calc = { ...defaultCalc(), ...(p.calc || {}) };
  p.bio = ensureHumanBio(p.bio);
  p.labor ??= 0;
  p.postpartum ??= 0;
  return p;
}

export const fresh = () => ({
  version: VERSION,
  enabled: true,
  active: null,
  profiles: [],
  history: [],
  floorFrames: [],
  excludedFloors: [],
  processed: [],
  dice: createDiceState(),
  judge: createJudgeConfig(),
  ui: {
    fabOpen: false,
    fabPos: { right: 20, bottom: 24 }
  }
});

export function ensureState(s) {
  if (!s || typeof s !== 'object') return fresh();
  s.version = VERSION;
  s.enabled ??= true;
  s.profiles = (Array.isArray(s.profiles) ? s.profiles : []).map(ensureProfile);
  s.history = Array.isArray(s.history) ? s.history.slice(-50) : [];
  normalizeFloorFrames(s);
  s.excludedFloors ||= [];
  s.processed ||= [];
  s.dice = ensureDiceState(s.dice);
  s.judge = ensureJudgeConfig(s.judge);
  s.ui ||= { fabOpen: false, fabPos: { right: 20, bottom: 24 } };
  s.ui.fabPos ||= { right: 20, bottom: 24 };
  if (!s.profiles.some(p=>p.id===s.active)) s.active = s.profiles[0]?.id ?? null;
  return s;
}

export const phase = p =>
  p.stage === 'cycle'
    ? p.cycleDay <= p.periodDays
      ? '月经期'
      : p.cycleDay < p.cycleLength - 15
        ? '卵泡期'
        : p.cycleDay <= p.cycleLength - 13
          ? '排卵参考窗口'
          : '黄体期'
    : p.stage === 'labor'
      ? ['待产', '第一产程（宫口扩张期）', '第二产程（胎儿娩出期）', '第三产程（胎盘娩出期）'][p.labor] || '待产'
      : p.stage === 'postpartum'
        ? '产后恢复（产褥期）'
        : p.day < 98
          ? '孕早期'
          : p.day < 196
            ? '孕中期'
            : p.day < 259
              ? '孕晚期'
              : p.day < 294
                ? '足月范围'
                : '过期妊娠';

export const gest = p => Math.floor(p.day / 7) + '周+' + (p.day % 7) + '天';

export const checkpoint = (s, key) => {
  s.history.push({ key: String(key), profiles: copy(s.profiles), active: s.active });
  if (s.history.length > 50) s.history.shift();
};

export function restore(s, i) {
  const h = s.history[i];
  if (!h) return;
  s.profiles = copy(h.profiles).map(ensureProfile);
  s.active = h.active;
  s.history.splice(i);
  s.processed = [];
  s.floorFrames = [];
  s.snapshotPool = {};
}

export function advance(p, n) {
  n = Math.max(0, Math.min(3650, Math.trunc(Number(n) || 0)));
  if(p.storyDate)p.storyDate=addDaysIso(p.storyDate,n);
  if (p.stage === 'cycle') p.cycleDay = ((p.cycleDay - 1 + n) % p.cycleLength) + 1;
  else if (p.stage === 'pregnancy' || p.stage === 'labor') p.day += n;
  else if (p.stage === 'postpartum') p.postpartum += n;
  recalcHumanPhysiology(p);
}

export function start(p, day = 28, count = 1, meta = null) {
  ensureProfile(p);
  const c = Math.max(1, Math.min(8, Math.trunc(Number(count) || 1)));
  p.stage = 'pregnancy';
  p.day = Math.max(0, Math.trunc(Number(day) || 0));
  p.known = false;
  p.labor = 0;
  p.chorionicity = meta?.chorionicity || (c === 1 ? 'singleton' : (p.chorionicity === 'mcda' ? 'mcda' : 'dcda'));
  p.conceptionMeta = meta || null;
  p.symptoms = [];
  p.visits = [];
  p.events = [];
  p.achievements = {};
  p.measurements = {weight:'',abdomen:'',fundal:'',bp:''};
  p.calc = defaultCalc();
  p.postpartum = 0;
  const previousBio = p.bio;
  p.bio = createHumanBio();
  for (const k of ['maternal','wardrobe','vitalityLevel','stressLevel','vitality','stress','libido','diaries','cognition','totalMinutesPassed','carryMinutes','storyMaternal']) if (previousBio?.[k] !== undefined) p.bio[k] = copy(previousBio[k]);
  const sexes = Array.isArray(meta?.sexes) ? meta.sexes : [];
  p.fetuses = Array.from({ length: c }, (_, idx) => newFetus(sexes[idx] || ''));
  recalcHumanPhysiology(p);
}

export function applyConceptionResult(p, res) {
  if (!res || !res.conceived) return;
  const startDay = Math.max(14, Number(p.cycleDay) || 14);
  start(p, startDay, res.count, {
    fromDice: true,
    implantDays: res.implantDays,
    chorionicity: res.chorionicity,
    sexes: res.sexes,
    lockedAt: Date.now()
  });
}

export function nextLabor(p) {
  if (p.stage === 'pregnancy') {
    p.stage = 'labor';
    p.labor = 0;
  } else if (p.stage === 'labor') {
    if (p.labor < 3) p.labor++;
    else {
      p.stage = 'postpartum';
      p.postpartum = 0;
    }
  }
  recalcHumanPhysiology(p);
}

export function syncAchievements(state) {
  const p = (state.profiles || []).find(x => x.id === state.active);
  return p ? evaluateAchievements(state, p) : [];
}

export const visits = STANDARD_VISITS;

export function development(p) {
  const w = p.day / 7;
  if (w < 5) return '受精卵着床与蜕膜反应期，超声孕囊尚未显影或初现，需剧情检查确认。';
  if (w < 8) return '胚芽与原始心管搏动建立期（孕6周起心率加速），绒毛膜滋养层快速增殖。';
  if (w < 13) return '胚胎正式进入胎儿期（9周胎心达峰值约170 bpm），胎盘雏形确立，主要器官分化完成。';
  if (w < 17) return '胎儿肾脏开始产尿并出现早期吞咽动作，羊水由皮肤透析向尿液动力学过渡。';
  if (w < 21) return '自觉胎动初现窗口（约18–20周），听觉发育，皮肤胎脂形成，羊水量增至约400 mL。';
  if (w < 25) return '胎儿结构快速精细化，肺泡II型细胞开始分泌表面活性物质，羊水指数接近孕中期平台。';
  if (w < 29) return '胎儿眼睑睁开、呼吸样运动建立，母体血容量快速扩张，进入晚孕过渡阶段。';
  if (w < 33) return '皮下脂肪加速沉积，胎盘平均于31周前后向Grannum I级过渡，母体血容量接近峰值。';
  if (w < 37) return '胎儿体重冲刺增长，肺部趋于成熟，羊水量处于孕晚期高位平台（约780–1000 mL）。';
  if (w < 41) return '足月发育成熟（胎-盘重量比约6:1），胎头多已衔接，羊水量在38周后缓慢回落。';
  return '逾期/过期妊娠阶段（>41周），胎盘钙化常达II–III级，羊水量以每周约8%速率下降。';
}

// Background-only main API prompt builder (never rendered in frontend UI)
export function prompt(s) {
  ensureState(s);
  if (!s.enabled) return '';
  const knownProfiles = s.profiles.filter(p => p.known && p.bindings?.tier !== 'light');
  if (!knownProfiles.length) return '';

  const lines = knownProfiles.map(p => {
    const base =
      `${p.name}：${phase(p)}` +
      (p.stage === 'pregnancy' || p.stage === 'labor' ? `，${gest(p)}` : p.stage === 'postpartum' ? `，产后第${p.postpartum}天` : '') +
      `；已知症状：${p.symptoms.join('、') || '未记录'}`;

    const boundLines = [];
    for (const c of p.bindings?.cards || []) {
      const liveDesc = resolveBoundCardDescription(c.name) || c.description || '';
      if (liveDesc) boundLines.push(`关联角色卡[${c.name}]：${liveDesc}`);
    }
    for (const w of p.bindings?.worldEntries || []) {
      if (w.content) boundLines.push(`关联世界书[${w.book}/${w.key}]：${w.content}`);
    }
    const boundSuffix = boundLines.length ? `\n  ├─ 绑定设定：${boundLines.join('；')}` : '';

    if (p.injectClinical === false) return base + boundSuffix;

    if (p.stage === 'pregnancy' || p.stage === 'labor') {
      const count = Math.max(1, p.fetuses.length || 1);
      const af = calcAmnioticFluid(p.day, p.fluidModel || 'brace', count, p.chorionicity);
      const pl = calcPlacenta(p.day, count, p.chorionicity);
      const bio = calcFetalBiometry(p.day);
      const mat = calcMaternalPhysiology(p.day, p.stage, p.postpartum);
      const afiTxt = af.afiRef ? `，参考AFI P50 ${af.afiRef.p50}cm(P5–P95: ${af.afiRef.p5}–${af.afiRef.p95}cm)` : '';
      const plTxt = pl.formed
        ? `胎盘参考重约${pl.trimmedP50}g(未修剪约${pl.untrimmedP50}g)、厚度约${pl.thicknessMm}mm、成熟度${pl.grade}${pl.bwPwRatio ? '、胎-盘重比' + pl.bwPwRatio + ':1' : ''}`
        : '胎盘绒毛膜形成早期';
      const fRecords = p.fetuses
        .map((f, idx) => {
          const tags = [
            f.position && f.position !== '未检查' ? `胎位:${f.position}` : '',
            f.weight ? `实测估重:${f.weight}g` : '',
            f.heart ? `胎心:${f.heart}` : '',
            f.placenta ? `胎盘记录:${f.placenta}` : '',
            f.fluid ? `羊水记录:${f.fluid}` : '',
            f.sex && f.sex !== '未知' ? `已知性别:${f.sex}` : ''
          ].filter(Boolean);
          return tags.length ? `胎儿${idx + 1}[${tags.join('，')}]` : '';
        })
        .filter(Boolean)
        .join('；');

      return (
        base +
        boundSuffix +
        (()=>{const a=normalizeFetalAwareness(p.bio?.fetalAwareness);const data=[a.movement!=='未记录'?'胎动感知：'+a.movement:'',a.sensation?'身体感受：'+a.sensation:'',a.attitude!=='未记录'?'对胎儿情感：'+a.attitude:'',a.thought?'已表达的内心想法：'+a.thought:'',a.intention?'意愿：'+a.intention:''].filter(Boolean);return data.length?'\n  ├─ 角色主观感知（非检查事实，不向其他角色自动公开）：'+data.join('；'):''})() +
        (()=>{const a=maternalFetalImpact(p);return a.notes.length?'\n  ├─ 母体剧情状态：'+Object.entries(a.maternal).filter(([k,v])=>k!=='sustained'&&v!=='未记录').map(([k,v])=>({mood:'心情',rest:'休息',nutrition:'营养',health:'健康',support:'支持'}[k]+':'+v)).join('、')+'；'+a.notes.join('；'):''})() +
        `\n  ├─ 产科动态参考（${count > 1 ? count + '胎' : '单胎'}）：羊水约${af.totalMl}mL（日产尿约${af.urineMlDay}mL${afiTxt}）；${plTxt}；胎儿预期重约${bio.efwP50}g、身长约${bio.lengthCm}cm、基线胎心约${bio.fhrMean || '--'}bpm；母体血容量+${mat.bvIncreasePct}%${mat.fundalCn ? '、参考宫高' + mat.fundalCn : ''}。` +
        (() => {
          const u3 = computeUterus3D(p);
          const hb = ensureHumanBio(p.bio);
          const dys = assessDystocia(p);
          const iv = hb.activeInterventions.map(x => `${x.label}(剩${x.remainingDays}天)`).join('、');
          return `\n  ├─ 母胎大小与难产评估：母体身高${dys.maternal.heightCm}cm(${dys.maternal.pelvisLabel}，入口${dys.maternal.pelvicInletApCm}cm) vs 胎儿BPD ${dys.fetal.bpdCm}cm/估重${dys.fetal.efwG}g（余量${dys.inletClearanceCm}cm，风险${dys.riskScore}/100，${dys.verdictLabel}）。\n  ├─ 三维宫腔与母体状态：宫腔${u3.dimensions.lengthCm}×${u3.dimensions.widthCm}×${u3.dimensions.apDepthCm}cm（拥挤度${u3.crowdingIndex}%、先露Station ${u3.station >= 0 ? '+' + u3.station : u3.station}、宫颈${u3.cervicalSealStage}、胎盘${u3.placenta3D?.wallLabel || '--'}）；活力${hb.vitality}、情压${hb.stress}、宫压${hb.uterinePressure}、着装${hb.wardrobe.fitStatus}${hb.amnion.ruptured ? `、已破膜${hb.amnion.ruptureHours}h(外漏约${hb.amnion.leakedMl}mL)` : ''}${iv ? `、生效干预：${iv}` : ''}。`;
        })() +
        (fRecords ? `\n  └─ 已记录检查：${fRecords}` : '')
      );
    }

    if (p.stage === 'postpartum') {
      const mat = calcMaternalPhysiology(p.day, 'postpartum', p.postpartum);
      return base + boundSuffix + `\n  └─ 产褥期生理参考：${mat.uterus}；${mat.lochia}；${mat.bv}。`;
    }

    return base + boundSuffix;
  });

  return (
    lines.join('\n') +
    '\n仅用于虚构剧情参考。不要擅自推进剧情日期、下达现实医疗诊断或透露角色尚未检查知晓的数值。对于本轮实际出场且已知妊娠的角色，请在自然剧情中持续体现其当前心情、身体感受、对胎儿的态度及真实行动意愿；涉及休息、饮食、健康、照顾时自然交代变化。允许延续旧状态或无变化，不强行安排胎动、疾病或额外事件，不让其他角色自动知晓私密心理。'
  );
}
