// Human realistic physiological simulation, interventions, wardrobe fit, diary/cognition, and tool dispatcher.
// Original implementation focused strictly on human obstetrics & maternal physiology.

import { calcAmnioticFluid, calcPlacenta, calcFetalBiometry } from './obstetrics.js';

const hbClamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const hbRound1 = v => Math.round(v * 10) / 10;

export const VITALITY_LEVEL_MAX = {
  1: 85, 2: 100, 3: 115, 4: 130, 5: 150, 6: 170, 7: 195
};

export const STRESS_LEVEL_BASE = {
  1: 15, 2: 24, 3: 32, 4: 40, 5: 52, 6: 65, 7: 78
};

export const HUMAN_INTERVENTIONS = [
  { key: 'emergency', label: '紧急避孕药', instant: true, desc: '着床前有效，越早服用阻断率越高，着床后无效' },
  { key: 'pill', label: '短效避孕药', instant: false, defaultDays: 21, desc: '规律周期并抑制排卵，降低自然受孕概率' },
  { key: 'regulate', label: '周期调经', instant: false, defaultDays: 28, desc: '稳定黄体与卵泡周期节律，缓解经期不适' },
  { key: 'ovulation', label: '促排卵支持', instant: false, defaultDays: 7, desc: '提高优势卵泡成熟度与排卵窗口受孕概率' },
  { key: 'progesterone', label: '黄体酮保胎', instant: false, defaultDays: 14, desc: '修复羊膜耐久、减缓宫颈过早软化、平稳宫压' },
  { key: 'tocolytic', label: '宫缩抑制剂', instant: false, defaultDays: 3, desc: '降低异常宫压与假性/先兆早产宫缩强度' },
  { key: 'induce', label: '缩宫素催产', instant: true, desc: '孕晚期促进宫颈软化成熟并提高临产发动概率' },
  { key: 'rupture', label: '胎膜破裂 (ROM)', instant: true, desc: '记录自然或人工破膜，启动羊水外漏闭式计算' },
  { key: 'nutrition', label: '孕期营养支持', instant: false, defaultDays: 14, desc: '恢复母体活力并稳定母胎营养分配' },
  { key: 'cleanse', label: '停用/清除用药', instant: true, desc: '清除当前所有持续中的生殖/孕期干预项目' }
];

export const PLACENTA_WALLS = [
  { key: 'posterior', label: '子宫后壁（常见）' },
  { key: 'anterior', label: '子宫前壁' },
  { key: 'fundal', label: '子宫底部' },
  { key: 'lateral', label: '子宫侧壁' },
  { key: 'low_lying', label: '低置/近宫颈内口' }
];

export const PELVIS_TYPES = [
  { key: 'gynecoid', label: '女型（标准骨盆）', apMod: 0, transMod: 0, outletMod: 0, riskMod: 0 },
  { key: 'anthropoid', label: '类人猿型（纵椭圆）', apMod: 0.6, transMod: -0.9, outletMod: -0.4, riskMod: 6 },
  { key: 'android', label: '男型（漏斗骨盆）', apMod: -0.6, transMod: -0.5, outletMod: -1.1, riskMod: 18 },
  { key: 'platypelloid', label: '扁平型（入口前后径窄）', apMod: -1.2, transMod: 0.5, outletMod: 0.1, riskMod: 20 },
  { key: 'narrow', label: '均小/狭窄骨盆', apMod: -1.5, transMod: -1.2, outletMod: -1.2, riskMod: 26 }
];

export const FETAL_POSITIONS = [
  { key: 'LOA', label: '头位 · 左枕前 (LOA)', presentation: 'vertex' },
  { key: 'ROA', label: '头位 · 右枕前 (ROA)', presentation: 'vertex' },
  { key: 'LOP', label: '头位 · 左枕后 (LOP)', presentation: 'vertex' },
  { key: 'LSA', label: '臀位 · 左骶前 (LSA)', presentation: 'breech' },
  { key: 'TRANS', label: '横位 (Transverse)', presentation: 'transverse' }
];

export function createHumanBio() {
  return {
    vitalityLevel: 4,
    vitality: 120,
    stressLevel: 4,
    stress: 35,
    libido: 25,
    uterinePressure: 12,
    nutrientAlpha: 0.52,
    placentaWall: 'posterior',
    carryMinutes: 0,
    totalMinutesPassed: 0,
    cervix: {
      softness: 10,
      dilationCm: 0,
      effacementPct: 0,
      sealIntegrity: 100,
      mucusPlugIntact: true
    },
    amnion: {
      integrity: 100,
      ruptured: false,
      ruptureHours: 0,
      leakedMl: 0
    },
    maternal: {
      heightCm: 162,
      pelvisType: 'gynecoid',
      pelvicInletApOverride: ''
    },
    wardrobe: {
      prePregnancyWaistCm: 66,
      currentWaistCm: 66,
      outfitName: '日常常服',
      fitStatus: '合身'
    },
    activeInterventions: [],
    diaries: [],
    cognition: [],
    toolLog: []
  };
}

export function ensureHumanBio(bio) {
  const base = createHumanBio();
  if (!bio || typeof bio !== 'object') return base;
  const out = { ...base, ...bio };
  out.vitalityLevel = hbClamp(Math.round(Number(out.vitalityLevel) || 4), 1, 7);
  out.stressLevel = hbClamp(Math.round(Number(out.stressLevel) || 4), 1, 7);
  const maxVit = VITALITY_LEVEL_MAX[out.vitalityLevel] || 130;
  out.vitality = hbClamp(Number.isFinite(Number(out.vitality)) ? Number(out.vitality) : 120, 0, maxVit);
  out.stress = hbClamp(Number.isFinite(Number(out.stress)) ? Number(out.stress) : 35, 0, 100);
  out.libido = hbClamp(Number.isFinite(Number(out.libido)) ? Number(out.libido) : 25, 0, 100);
  out.uterinePressure = hbClamp(Number.isFinite(Number(out.uterinePressure)) ? Number(out.uterinePressure) : 12, 0, 100);
  out.nutrientAlpha = hbClamp(Number.isFinite(Number(out.nutrientAlpha)) ? Number(out.nutrientAlpha) : 0.52, 0.2, 0.8);
  out.placentaWall ||= 'posterior';
  out.carryMinutes = Number(out.carryMinutes) || 0;
  out.totalMinutesPassed = Number(out.totalMinutesPassed) || 0;
  out.cervix = { ...base.cervix, ...(out.cervix || {}) };
  out.amnion = { ...base.amnion, ...(out.amnion || {}) };
  out.maternal = { ...base.maternal, ...(out.maternal || {}) };
  out.maternal.heightCm = hbClamp(Number(out.maternal.heightCm) || 162, 130, 195);
  out.maternal.pelvisType ||= 'gynecoid';
  out.wardrobe = { ...base.wardrobe, ...(out.wardrobe || {}) };
  out.activeInterventions = Array.isArray(out.activeInterventions) ? out.activeInterventions : [];
  out.diaries = Array.isArray(out.diaries) ? out.diaries : [];
  out.cognition = Array.isArray(out.cognition) ? out.cognition : [];
  out.toolLog = Array.isArray(out.toolLog) ? out.toolLog : [];
  out.storyMaternal = normalizeMaternalContext(out.storyMaternal);
  out.fetalAwareness = normalizeFetalAwareness(out.fetalAwareness);
  return out;
}

export function calcBishopScore(cervix, station = -2) {
  const d = cervix.dilationCm || 0;
  const e = cervix.effacementPct || 0;
  const s = cervix.softness || 0;
  const dPts = d >= 5 ? 3 : d >= 3 ? 2 : d >= 1 ? 1 : 0;
  const ePts = e >= 80 ? 3 : e >= 60 ? 2 : e >= 40 ? 1 : 0;
  const sPts = s >= 70 ? 2 : s >= 35 ? 1 : 0;
  const stPts = station >= 1 ? 3 : station >= -1 ? 2 : station >= -2 ? 1 : 0;
  const posPts = s >= 65 ? 2 : s >= 30 ? 1 : 0;
  return dPts + ePts + sPts + stPts + posPts;
}

export function evaluateWardrobeFit(profile) {
  const bio = ensureHumanBio(profile.bio);
  const pre = hbClamp(Number(bio.wardrobe.prePregnancyWaistCm) || 66, 52, 110);
  const count = Math.max(1, profile.fetuses?.length || 1);
  let gainCm = 0;
  if (profile.stage === 'pregnancy' || profile.stage === 'labor') {
    const w = (profile.day || 0) / 7;
    if (w > 10) {
      const twinFactor = 1 + (count - 1) * 0.24;
      gainCm = Math.min(44, Math.pow(Math.max(0, w - 10) / 30, 1.35) * 32 * twinFactor);
    }
  } else if (profile.stage === 'postpartum') {
    const pp = Math.max(0, profile.postpartum || 0);
    gainCm = Math.max(2, 16 * Math.exp(-pp / 20));
  }
  const currentWaistCm = hbRound1(pre + gainCm);
  let fitStatus = '合身';
  if (gainCm >= 20) fitStatus = '需专用孕妇装 / 托腹支撑';
  else if (gainCm >= 11) fitStatus = '常服紧绷 · 建议换宽松/高腰装';
  else if (gainCm >= 4.5) fitStatus = '腰围微紧 · 纽扣受限';
  bio.wardrobe.currentWaistCm = currentWaistCm;
  bio.wardrobe.fitStatus = fitStatus;
  profile.bio = bio;
  return bio.wardrobe;
}

export function recalcHumanPhysiology(profile) {
  const bio = ensureHumanBio(profile.bio);
  const w = (profile.day || 0) / 7;
  const count = Math.max(1, profile.fetuses?.length || 1);
  const hasProgesterone = bio.activeInterventions.some(i => i.key === 'progesterone');
  const hasTocolytic = bio.activeInterventions.some(i => i.key === 'tocolytic');

  if (profile.stage === 'pregnancy' || profile.stage === 'labor') {
    const af = calcAmnioticFluid(profile.day, profile.fluidModel || 'brace', count, profile.chorionicity || 'singleton');
    const pl = calcPlacenta(profile.day, count, profile.chorionicity || 'singleton');
    const basePressure = 10 + Math.max(0, w - 12) * 1.45 + (count - 1) * 14 + (af.totalMl > 1400 ? 12 : 0) + (pl.trimmedP50 > 700 ? 6 : 0);
    const laborBonus = profile.stage === 'labor' ? (profile.labor || 1) * 18 : 0;
    const drugMod = (hasProgesterone ? -6 : 0) + (hasTocolytic ? -16 : 0);
    bio.uterinePressure = hbRound1(hbClamp(basePressure + laborBonus + drugMod, 5, 100));

    // Cervical maturation baseline near term
    if (profile.stage === 'pregnancy') {
      const naturalSoft = w >= 34 ? hbClamp(15 + (w - 34) * 10, 15, 82) : hbClamp(10 + w * 0.15, 10, 18);
      if (naturalSoft > bio.cervix.softness) {
        bio.cervix.softness = hbRound1(hasProgesterone ? bio.cervix.softness + (naturalSoft - bio.cervix.softness) * 0.45 : naturalSoft);
      }
      bio.cervix.effacementPct = hbRound1(hbClamp(w >= 36 ? (w - 36) * 14 : 0, bio.cervix.effacementPct, 85));
      bio.cervix.sealIntegrity = hbRound1(hbClamp(100 - bio.cervix.dilationCm * 9 - bio.cervix.effacementPct * 0.35, 0, 100));
      if (bio.cervix.sealIntegrity < 45) bio.cervix.mucusPlugIntact = false;
    } else if (profile.stage === 'labor') {
      const stageDilation = profile.labor === 1 ? Math.max(bio.cervix.dilationCm, 4) : 10;
      bio.cervix.dilationCm = stageDilation;
      bio.cervix.effacementPct = profile.labor >= 2 ? 100 : Math.max(bio.cervix.effacementPct, 75);
      bio.cervix.softness = Math.max(bio.cervix.softness, 88);
      bio.cervix.sealIntegrity = Math.max(0, hbRound1(100 - stageDilation * 10));
      bio.cervix.mucusPlugIntact = false;
    }
  } else {
    bio.uterinePressure = profile.stage === 'postpartum' ? hbRound1(hbClamp(28 * Math.exp(-(profile.postpartum || 0) / 10), 6, 35)) : 8;
    bio.cervix.dilationCm = 0;
    bio.cervix.effacementPct = 0;
    bio.cervix.sealIntegrity = 100;
    bio.cervix.mucusPlugIntact = true;
    bio.amnion.ruptured = false;
    bio.amnion.ruptureHours = 0;
    bio.amnion.leakedMl = 0;
    bio.amnion.integrity = 100;
  }

  profile.bio = bio;
  evaluateWardrobeFit(profile);
  return profile.bio;
}

export function advanceHumanBioTime(profile, { minute = 0, hour = 0, day = 0, week = 0 } = {}, advanceDayFn = null) {
  const bio = ensureHumanBio(profile.bio);
  const safeUnit = n => Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : 0;
  const deltaMin = Math.min(365 * 1440,
    safeUnit(minute) +
    safeUnit(hour) * 60 +
    safeUnit(day) * 1440 +
    safeUnit(week) * 10080);

  if (deltaMin <= 0) return { wholeDays: 0, deltaHours: 0, bio };

  bio.totalMinutesPassed += deltaMin;
  bio.carryMinutes += deltaMin;
  const wholeDays = Math.floor(bio.carryMinutes / 1440);
  bio.carryMinutes = bio.carryMinutes % 1440;
  const deltaHours = deltaMin / 60;
  const deltaDaysFloat = deltaMin / 1440;

  if (wholeDays > 0 && typeof advanceDayFn === 'function') {
    advanceDayFn(profile, wholeDays);
  }

  const maxVit = VITALITY_LEVEL_MAX[bio.vitalityLevel] || 130;
  const hasProgesterone = bio.activeInterventions.some(i => i.key === 'progesterone');
  const hasNutrition = bio.activeInterventions.some(i => i.key === 'nutrition');

  // Vitality & stress drift
  const burdenPerDay = profile.stage === 'pregnancy'
    ? 4 + ((profile.day || 0) / 280) * 10 + Math.max(0, (profile.fetuses?.length || 1) - 1) * 5
    : profile.stage === 'labor' ? 28 : 2;
  const recoverPerDay = 9 + (hasNutrition ? 8 : 0);
  bio.vitality = hbRound1(hbClamp(bio.vitality + (recoverPerDay - burdenPerDay) * deltaDaysFloat, 5, maxVit));

  const baseStress = STRESS_LEVEL_BASE[bio.stressLevel] || 40;
  bio.stress = hbRound1(hbClamp(bio.stress + (baseStress - bio.stress) * Math.min(1, deltaDaysFloat * 0.25), 0, 100));

  // Amnion durability & post-ROM closed-form leakage integral
  if (profile.stage === 'pregnancy' || profile.stage === 'labor') {
    if (bio.amnion.ruptured) {
      const af = calcAmnioticFluid(profile.day, profile.fluidModel || 'brace', Math.max(1, profile.fetuses?.length || 1), profile.chorionicity || 'singleton');
      const prevH = bio.amnion.ruptureHours || 0;
      const nextH = prevH + deltaHours;
      // Closed-form exponential drainage fraction: F(t) = 0.72 * (1 - exp(-t / 14))
      const leakRatio = 0.72 * (1 - Math.exp(-nextH / 14));
      bio.amnion.ruptureHours = hbRound1(nextH);
      bio.amnion.leakedMl = Math.round(af.totalMl * leakRatio);
      bio.amnion.integrity = 0;
    } else {
      const wear = Math.max(0, (bio.uterinePressure - 55) * 0.12) * deltaDaysFloat;
      const repair = (hasProgesterone ? 2.5 : 0.8) * deltaDaysFloat;
      bio.amnion.integrity = hbRound1(hbClamp(bio.amnion.integrity - wear + repair, 15, 100));
    }
  }

  // Decay active interventions
  bio.activeInterventions = bio.activeInterventions
    .map(item => ({ ...item, remainingDays: hbRound1((item.remainingDays || 0) - deltaDaysFloat) }))
    .filter(item => item.remainingDays > 0);

  profile.bio = bio;
  recalcHumanPhysiology(profile);
  return { wholeDays, deltaHours: hbRound1(deltaHours), bio: profile.bio };
}

export function applyHumanIntervention(profile, { key, strength = 'normal', days = null, stop = false } = {}) {
  const bio = ensureHumanBio(profile.bio);
  const spec = HUMAN_INTERVENTIONS.find(x => x.key === key);
  if (!spec) return { ok: false, message: `未知干预类型：${key}` };

  if (stop) {
    bio.activeInterventions = bio.activeInterventions.filter(x => x.key !== key);
    profile.bio = bio;
    recalcHumanPhysiology(profile);
    return { ok: true, message: `已停用「${spec.label}」` };
  }

  if (key === 'cleanse') {
    bio.activeInterventions = [];
    profile.bio = bio;
    recalcHumanPhysiology(profile);
    return { ok: true, message: '已清除所有生效中的干预措施' };
  }

  if (key === 'emergency') {
    if (profile.stage === 'pregnancy' && (profile.day || 0) >= 21) {
      return { ok: false, message: '已完成着床，紧急避孕药对已着床妊娠无效' };
    }
    return { ok: true, message: '已记录紧急避孕干预（着床前阻断生效）' };
  }

  if (key === 'rupture') {
    if (profile.stage !== 'pregnancy' && profile.stage !== 'labor') {
      return { ok: false, message: '当前非妊娠/分娩期，无法记录破膜' };
    }
    bio.amnion.ruptured = true;
    bio.amnion.integrity = 0;
    bio.cervix.mucusPlugIntact = false;
    profile.bio = bio;
    recalcHumanPhysiology(profile);
    return { ok: true, message: '已记录胎膜破裂 (ROM)，启动羊水外漏闭式监测' };
  }

  if (key === 'induce') {
    if (profile.stage !== 'pregnancy' || (profile.day || 0) < 238) {
      return { ok: false, message: '缩宫素催产通常仅适用于孕晚期（>=34周）' };
    }
    const boost = strength === 'strong' ? 28 : strength === 'light' ? 12 : 20;
    bio.cervix.softness = hbRound1(hbClamp(bio.cervix.softness + boost, 0, 100));
    bio.cervix.effacementPct = hbRound1(hbClamp(bio.cervix.effacementPct + boost * 0.8, 0, 100));
    bio.uterinePressure = hbRound1(hbClamp(bio.uterinePressure + boost * 0.7, 0, 100));
    profile.bio = bio;
    recalcHumanPhysiology(profile);
    return { ok: true, message: `已执行缩宫素催产（宫颈软化度 ${bio.cervix.softness}%，Bishop 评分提升）` };
  }

  const dur = Math.max(1, Number(days) || spec.defaultDays || 7);
  bio.activeInterventions = bio.activeInterventions.filter(x => x.key !== key);
  bio.activeInterventions.push({
    key: spec.key,
    label: spec.label,
    strength,
    remainingDays: dur,
    desc: spec.desc
  });
  if (key === 'progesterone') {
    bio.amnion.integrity = hbRound1(hbClamp(bio.amnion.integrity + 8, 0, 100));
  }
  if (key === 'nutrition') {
    const maxVit = VITALITY_LEVEL_MAX[bio.vitalityLevel] || 130;
    bio.vitality = hbRound1(hbClamp(bio.vitality + 14, 0, maxVit));
  }
  profile.bio = bio;
  recalcHumanPhysiology(profile);
  return { ok: true, message: `已启用「${spec.label}」（${dur} 天）` };
}

export function addDiaryEntry(profile, { date, text }) {
  const bio = ensureHumanBio(profile.bio);
  const clean = String(text || '').trim();
  if (!clean) return { ok: false, message: '日记内容不能为空' };
  bio.diaries.unshift({
    date: date || `第 ${profile.day || 0} 天`,
    stage: profile.stage,
    text: clean.slice(0, 400)
  });
  bio.diaries = bio.diaries.slice(0, 30);
  profile.bio = bio;
  return { ok: true, message: '已记录主观孕期日记' };
}

export function addCognitionEntry(profile, { date, method = '自检/体感', note }) {
  const bio = ensureHumanBio(profile.bio);
  const clean = String(note || '').trim();
  if (!clean) return { ok: false, message: '认知记录不能为空' };
  bio.cognition.unshift({
    date: date || `第 ${profile.day || 0} 天`,
    method: String(method || '自检/体感').slice(0, 40),
    note: clean.slice(0, 240)
  });
  bio.cognition = bio.cognition.slice(0, 24);
  profile.bio = bio;
  return { ok: true, message: '已记录生殖认知笔记' };
}

// Native Tool Calling schema (OpenAI / Gemini compatible) for Judge API
export const HUMAN_TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'pg_advance_time',
      description: '推进角色故事时间（支持分钟、小时、天、周同时传入，精确累计零头并更新生理/羊水/胎盘/宫颈状态）',
      parameters: {
        type: 'object',
        properties: {
          minute: { type: 'integer', minimum: 0 },
          hour: { type: 'integer', minimum: 0 },
          day: { type: 'integer', minimum: 0 },
          week: { type: 'integer', minimum: 0 }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'pg_update_maternal_status',
      description: '以变化量 (delta) 更新母体活力、情绪压力、性欲或宫压',
      parameters: {
        type: 'object',
        properties: {
          vitalityDelta: { type: 'number' },
          stressDelta: { type: 'number' },
          libidoDelta: { type: 'number' },
          pressureDelta: { type: 'number' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'pg_repro_intervention',
      description: '记录剧情中明确发生的人类生殖或产科干预（避孕、促排、黄体酮保胎、宫缩抑制、催产、破膜、营养支持或停药）',
      parameters: {
        type: 'object',
        properties: {
          key: { type: 'string', enum: HUMAN_INTERVENTIONS.map(x => x.key) },
          strength: { type: 'string', enum: ['light', 'normal', 'strong'] },
          days: { type: 'integer', minimum: 1 },
          stop: { type: 'boolean' }
        },
        required: ['key']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'pg_write_diary',
      description: '为角色追加一条主观视角的孕期/生理日记（100字左右）',
      parameters: {
        type: 'object',
        properties: {
          date: { type: 'string' },
          text: { type: 'string' }
        },
        required: ['text']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'pg_record_cognition',
      description: '记录角色当前对自己是否怀孕或周期状态的认知（允许猜测、验孕棒或产检确认）',
      parameters: {
        type: 'object',
        properties: {
          date: { type: 'string' },
          method: { type: 'string' },
          note: { type: 'string' }
        },
        required: ['note']
      }
    }
  }
];

export function dispatchToolCalls(profile, toolCalls = [], helpers = {}) {
  const results = [];
  for (const tc of toolCalls.slice(0,20)) {
    const bio = ensureHumanBio(profile.bio);
    const name = tc?.function?.name || tc?.name;
    let args = tc?.function?.arguments ?? tc?.arguments ?? {};
    if (typeof args === 'string') {
      try { args = JSON.parse(args); } catch { args = {}; }
    }
    if(!args || typeof args !== 'object' || Array.isArray(args)) args={};
    let res = { ok: false, message: `忽略未知工具 ${name}` };
    if (name === 'pg_advance_time') {
      const r = advanceHumanBioTime(profile, args, helpers.advanceDays);
      res = { ok: true, message: `推进时间 ${r.deltaHours} 小时（跨 ${r.wholeDays} 天）` };
    } else if (name === 'pg_update_maternal_status') {
      const maxVit = VITALITY_LEVEL_MAX[bio.vitalityLevel] || 130;
      bio.vitality = hbRound1(hbClamp(bio.vitality + (Number(args.vitalityDelta) || 0), 0, maxVit));
      bio.stress = hbRound1(hbClamp(bio.stress + (Number(args.stressDelta) || 0), 0, 100));
      bio.libido = hbRound1(hbClamp(bio.libido + (Number(args.libidoDelta) || 0), 0, 100));
      bio.uterinePressure = hbRound1(hbClamp(bio.uterinePressure + (Number(args.pressureDelta) || 0), 0, 100));
      profile.bio = bio;
      res = { ok: true, message: `更新母体状态（活力 ${bio.vitality} / 情压 ${bio.stress} / 宫压 ${bio.uterinePressure}）` };
    } else if (name === 'pg_repro_intervention') {
      res = applyHumanIntervention(profile, args);
    } else if (name === 'pg_write_diary') {
      res = addDiaryEntry(profile, args);
    } else if (name === 'pg_record_cognition') {
      res = addCognitionEntry(profile, args);
    }
    results.push({ name, ...res });
  }
  const bio = ensureHumanBio(profile.bio);
  bio.toolLog = [
    { at: new Date().toISOString().slice(11, 19), calls: results },
    ...(bio.toolLog || [])
  ].slice(0, 15);
  profile.bio = bio;
  return results;
}


// Standard human BPD reference curve (cm) by gestational week (Hadlock/Chitty)
function refBpdCm(week) {
  const pts = [
    [6, 0.6], [8, 1.0], [10, 1.4], [12, 2.0], [16, 3.5],
    [20, 4.8], [24, 6.1], [28, 7.2], [32, 8.2], [36, 9.0],
    [38, 9.3], [40, 9.5], [42, 9.8]
  ];
  const w = hbClamp(week, 4, 44);
  if (w <= pts[0][0]) return hbRound1(pts[0][1] * (w / pts[0][0]));
  for (let i = 1; i < pts.length; i++) {
    if (w <= pts[i][0]) {
      const [w0, v0] = pts[i - 1];
      const [w1, v1] = pts[i];
      return hbRound1(v0 + ((w - w0) / (w1 - w0)) * (v1 - v0));
    }
  }
  return hbRound1(9.8 + (w - 42) * 0.12);
}

// Automatic maternal-fetal size relationship & cephalopelvic disproportion (dystocia) assessment
export function assessDystocia(profile) {
  const bio = ensureHumanBio(profile.bio);
  const stage = profile.stage || 'cycle';
  const isPreg = stage === 'pregnancy' || stage === 'labor';
  const day = isPreg ? Math.max(0, profile.day || 0) : 0;
  const week = day / 7;
  const fetuses = isPreg && profile.fetuses?.length ? profile.fetuses : [];
  const count = Math.max(1, fetuses.length);

  const heightCm = hbClamp(Number(bio.maternal?.heightCm) || 162, 130, 195);
  const pSpec = PELVIS_TYPES.find(x => x.key === bio.maternal?.pelvisType) || PELVIS_TYPES[0];
  const derivedAp = hbRound1(hbClamp(11.2 + (heightCm - 162) * 0.055 + pSpec.apMod, 8.2, 13.5));
  const manualAp = Number(bio.maternal?.pelvicInletApOverride);
  const pelvicInletApCm = Number.isFinite(manualAp) && manualAp >= 7 && manualAp <= 15 ? hbRound1(manualAp) : derivedAp;
  const pelvicTransverseCm = hbRound1(hbClamp(13.0 + (heightCm - 162) * 0.06 + pSpec.transMod, 9.8, 15.5));
  const pelvicOutletCm = hbRound1(hbClamp(10.3 + (heightCm - 162) * 0.045 + pSpec.outletMod, 7.8, 12.2));

  if (!isPreg) {
    return {
      applicable: false,
      willDystocia: false,
      level: 'low',
      riskScore: 0,
      verdictLabel: '未处于妊娠/分娩期',
      deliveryAdvice: '待妊娠进入中晚期后自动评估母胎头盆关系',
      maternal: { heightCm, pelvisType: pSpec.key, pelvisLabel: pSpec.label, pelvicInletApCm, pelvicTransverseCm, pelvicOutletCm },
      fetal: { efwG: 0, lengthCm: 0, bpdCm: 0, growthScale: 0.12, macrosomia: false },
      inletClearanceCm: pelvicInletApCm,
      midpelvisClearanceCm: pelvicOutletCm,
      sizeRatioPct: 0,
      factors: []
    };
  }

  const fm = calcFetalBiometry(day);
  const nutrientFactor = 1 + (bio.nutrientAlpha - 0.5) * 0.65;
  const manualW = Number(fetuses[0]?.weight);
  const baseEfw = Math.max(1, fm.efwP50 || 1);
  const efwG = Number.isFinite(manualW) && manualW > 0 ? Math.round(manualW) : Math.round(baseEfw * nutrientFactor);
  const weightRatio = hbClamp(efwG / baseEfw, 0.72, 1.42);
  const bpdCm = hbRound1(hbClamp(refBpdCm(week) * Math.pow(weightRatio, 1 / 3), 0.5, 11.2));
  const lengthCm = hbRound1((fm.lengthCm || 0.5) * Math.pow(weightRatio, 0.22));
  const macrosomia = efwG >= 4000;

  // Monotonic realistic growth scale (0.10 at 5w -> ~0.88 at 40w+ macrosomia)
  const lenFrac = hbClamp(lengthCm / 52, 0.02, 1.15);
  const growthScale = hbRound1(hbClamp(0.11 + Math.pow(lenFrac, 0.82) * 0.72, 0.11, 0.92) * 10) / 10;

  // For early/mid pregnancy (< 28w), also project term BPD at 40w so user sees both current & term risk
  const inletClearanceCm = hbRound1(pelvicInletApCm - bpdCm);
  const midpelvisClearanceCm = hbRound1(pelvicOutletCm - bpdCm);
  const sizeRatioPct = hbRound1((bpdCm / pelvicInletApCm) * 100);

  let riskScore = 8 + pSpec.riskMod;
  const factors = [];

  if (heightCm < 150) {
    riskScore += 16;
    factors.push(`母体身高 ${heightCm} cm（<150 cm，骨盆入口径线相对偏窄）`);
  } else if (heightCm < 155) {
    riskScore += 8;
    factors.push(`母体身高 ${heightCm} cm（身材偏娇小，建议关注入盆与头盆比例）`);
  }
  if (pSpec.riskMod >= 18) {
    factors.push(`骨盆形态为「${pSpec.label}」，分娩通道阻力偏高`);
  }

  // Head-pelvis disproportion check (clinically most meaningful >= 32w, still reported clearly)
  if (inletClearanceCm <= 0.3) {
    riskScore += 42;
    factors.push(`显著头盆不称：胎儿 BPD ${bpdCm} cm vs 入口前后径 ${pelvicInletApCm} cm（余量 ${inletClearanceCm} cm）`);
  } else if (inletClearanceCm <= 0.9) {
    riskScore += 22;
    factors.push(`临界头盆不称：胎儿 BPD ${bpdCm} cm vs 入口前后径 ${pelvicInletApCm} cm（余量 ${inletClearanceCm} cm）`);
  }
  if (midpelvisClearanceCm <= 0.2) {
    riskScore += 20;
    factors.push(`中骨盆出口偏紧：坐骨棘间径约 ${pelvicOutletCm} cm，与胎头余量仅 ${midpelvisClearanceCm} cm`);
  }

  if (macrosomia) {
    riskScore += 26;
    factors.push(`预估胎重 ${efwG} g（达巨大儿标准 ≥4000 g，存在头盆不称与肩难产风险）`);
  } else if (efwG >= 3700) {
    riskScore += 12;
    factors.push(`预估胎重 ${efwG} g（胎儿偏大，产程中需警惕肩难产或产程停滞）`);
  }

  const pos0 = String(fetuses[0]?.position || '');
  if (pos0.includes('横') || pos0.includes('TRANS')) {
    riskScore = Math.max(riskScore + 40, 88);
    factors.push('先露胎位为横位（梗阻性难产高危，无法经阴道自然分娩）');
  } else if (pos0.includes('臀') || pos0.includes('LSA')) {
    riskScore += 28;
    factors.push('先露胎位为臀位（阴道分娩难产与后出头困难风险显著升高）');
  } else if (pos0.includes('LOP') || pos0.includes('枕后')) {
    riskScore += 14;
    factors.push('持续性枕后位倾向（易致活跃期产程延长或阻滞）');
  }

  if (count >= 2) {
    riskScore += 14 + (count - 2) * 12;
    factors.push(`多胎妊娠（${count} 胎），宫腔过度扩张且胎位交锁/宫缩乏力风险升高`);
  }
  if (week >= 41) {
    riskScore += 10;
    factors.push(`孕周 ${hbRound1(week)} 周（逾期/过期妊娠，胎头颅骨变硬不易变形）`);
  }

  // Before 28 weeks, fetus is still small; cap current immediate score unless transverse/severe narrow
  if (week < 28 && !pos0.includes('横')) {
    riskScore = Math.min(riskScore, 35);
    if (!factors.length) factors.push(`当前 ${hbRound1(week)} 周胎儿尚小（BPD ${bpdCm} cm），随孕周增大后将持续重估头盆关系`);
  }

  riskScore = Math.round(hbClamp(riskScore, 0, 100));
  let level = 'low';
  let verdictLabel = '头盆相称 · 顺产条件良好';
  let deliveryAdvice = '母胎体型比例协调，具备良好阴道试产条件';
  if (riskScore >= 75) {
    level = 'critical';
    verdictLabel = '极高难产风险 · 难以自然顺产';
    deliveryAdvice = '存在显著头盆不称或梗阻性胎位，临床通常建议评估择期剖宫产';
  } else if (riskScore >= 52) {
    level = 'high';
    verdictLabel = '高危难产倾向 · 高度警惕头盆不称';
    deliveryAdvice = '母胎大小不匹配或胎位不利，阴道分娩难产概率高，需严密评估分娩方式';
  } else if (riskScore >= 30) {
    level = 'moderate';
    verdictLabel = '临界头盆关系 · 需严密试产监护';
    deliveryAdvice = '存在相对头盆偏紧或轻度高危因素，可在严密产程监护下谨慎试产';
  }

  return {
    applicable: true,
    willDystocia: level === 'high' || level === 'critical',
    level,
    riskScore,
    verdictLabel,
    deliveryAdvice,
    maternal: { heightCm, pelvisType: pSpec.key, pelvisLabel: pSpec.label, pelvicInletApCm, pelvicTransverseCm, pelvicOutletCm },
    fetal: { efwG, lengthCm, bpdCm, growthScale, macrosomia },
    inletClearanceCm,
    midpelvisClearanceCm,
    sizeRatioPct,
    factors
  };
}

export function normalizeMaternalContext(value){
 const v=value&&typeof value==='object'?value:{};
 const allowed={mood:['平静','愉悦','焦虑','悲伤','愤怒','恐惧'],rest:['充足','不足'],nutrition:['充足','不足'],health:['稳定','不适','明确疾病或损伤'],support:['有支持','缺少支持']};
 const result={};for(const [k,opts] of Object.entries(allowed))result[k]=opts.includes(v[k])?v[k]:'未记录';
 result.sustained=Array.isArray(v.sustained)?[...new Set(v.sustained.filter(k=>['stress','rest','nutrition','health'].includes(k)))]:[];
 return result;
}
export function parseMaternalContext(text){
 const result={};
 for(const c of String(text||'').split(/[。！？；\n，,]/)){
 if(/如果|假如|可能|预计|曾经|回忆|担心会|没有|并未|不再|尚未|计划|假设/.test(c))continue;
 const rules={mood:[['平静',/心情平静|情绪稳定|心情放松|安心下来/],['愉悦',/心情愉快|心情很好|感到开心|十分高兴/],['焦虑',/心情焦虑|感到焦虑|十分焦虑|持续焦虑/],['悲伤',/心情低落|感到悲伤|持续悲伤/],['愤怒',/心情愤怒|感到愤怒/],['恐惧',/感到恐惧|十分害怕/]],rest:[['充足',/睡眠充足|休息充分|睡得很好/],['不足',/睡眠不足|持续失眠|严重缺觉|连续失眠/]],nutrition:[['充足',/营养充足|饮食均衡|恢复正常饮食/],['不足',/营养不足|进食不足|长期食欲不振/]],health:[['稳定',/身体状况稳定|健康状况良好|身体已经恢复/],['不适',/身体不适|感到疲惫|身体虚弱/],['明确疾病或损伤',/确诊贫血|确诊高血压|确诊感染|明确受伤/]],support:[['有支持',/得到照顾|得到陪伴|得到支持/],['缺少支持',/缺乏照顾|缺乏支持/]]};
 for(const [k,choices] of Object.entries(rules))for(const [val,re] of choices)if(re.test(c)){result[k]=val;const sustained=/长期|持续|连续|多日|数日|数周/.test(c);const factor=k==='mood'?'stress':k;if(['stress','rest','nutrition','health'].includes(factor)){result.duration??={};result.duration[factor]=sustained;}}
 }
 return result;
}
export function applyMaternalContext(profile,patch){
 const previous=normalizeMaternalContext(profile.bio?.storyMaternal),next=normalizeMaternalContext(previous);
 if(!patch||typeof patch!=='object')return false;
 for(const k of ['mood','rest','nutrition','health','support']){
 const candidate=normalizeMaternalContext({[k]:patch[k]})[k];
 if(candidate==='未记录')continue;
 next[k]=candidate;
 const factor=k==='mood'?'stress':k;
 if(!['stress','rest','nutrition','health'].includes(factor))continue;
 const adverse=k==='mood'?['焦虑','悲伤','愤怒','恐惧'].includes(candidate):k==='health'?candidate!=='稳定':candidate==='不足';
 if(!adverse)next.sustained=next.sustained.filter(x=>x!==factor);
 else if(patch.duration?.[factor]===true&&!next.sustained.includes(factor))next.sustained.push(factor);
 }
 if(JSON.stringify(previous)===JSON.stringify(next))return false;
 profile.bio??={};profile.bio.storyMaternal=next;return true;
}
export function maternalFetalImpact(profile){
 const m=normalizeMaternalContext(profile.bio?.storyMaternal),notes=[];
 if(!['pregnancy','labor'].includes(profile.stage))return {level:'不适用',notes:[],maternal:m};
 if(['焦虑','悲伤','愤怒','恐惧'].includes(m.mood))notes.push(m.sustained.includes('stress')?'持续情绪压力：剧情中可关注睡眠、食欲及产检情况；不能据此判定胎儿异常。':'短期情绪波动：记录母体体验，不直接改变胎儿健康。');
 if(m.rest==='不足')notes.push(m.sustained.includes('rest')?'持续休息不足：关注母体恢复与整体健康。':'休息不足：关注母体疲劳。');
 if(m.nutrition==='不足')notes.push(m.sustained.includes('nutrition')?'持续营养不足：剧情中可关注胎儿生长及营养评估。':'短期进食不足：不直接推断胎儿发育异常。');
 if(m.health==='明确疾病或损伤')notes.push('正文明确疾病或损伤：影响取决于具体情况及检查结果，不自动生成胎儿损伤。');
 else if(m.health==='不适')notes.push('母体不适：结合后续剧情及检查记录观察。');
 if(m.support==='有支持')notes.push('陪伴与照顾：有利于母体应对压力，不作为胎儿检查结果。');
 const adverse=m.sustained.some(k=>['stress','rest','nutrition','health'].includes(k))||m.health==='明确疾病或损伤';
 return {level:adverse?'持续因素需关注':notes.length?'已记录当前影响':'暂无明确影响记录',notes,maternal:m};
}

export function normalizeFetalAwareness(value){
 const v=value&&typeof value==='object'?value:{};
 const clean=(x,n)=>typeof x==='string'?x.trim().slice(0,n):'';
 const allowed={movement:['未感知','初次感知','已感知','较平时减少','较平时增多','恢复平时感受'],attitude:['期待','喜爱','保护','担忧','矛盾','疏离','抗拒','尚未形成']};
 const out={movement:allowed.movement.includes(v.movement)?v.movement:'未记录',attitude:allowed.attitude.includes(v.attitude)?v.attitude:'未记录',sensation:clean(v.sensation,240),thought:clean(v.thought,400),intention:clean(v.intention,240),updatedDate:clean(v.updatedDate,20),history:[]};
 if(Array.isArray(v.history))out.history=v.history.slice(0,30).filter(x=>x&&typeof x==='object').map(x=>({date:clean(x.date,20),day:Number.isInteger(x.day)?x.day:null,summary:clean(x.summary,850)}));
 return out;
}
export function parseFetalAwareness(text){
 const result={};
 for(const c of String(text||'').split(/[。！？；\n]/)){
 if(/如果|假如|曾经|回忆|梦见|预计|听说|假设|担心会/.test(c))continue;
 if(/(?:第一次|初次)(?:清晰地?|真切地?)?(?:感到|感觉到|察觉到)(?:了)?胎动/.test(c))result.movement='初次感知';
 else if(/(?:没有|尚未|还未|未曾)(?:感觉到|感到|察觉到)胎动/.test(c))result.movement='未感知';
 else if(/胎动(?:比平时|较平时)(?:明显)?减少/.test(c))result.movement='较平时减少';
 else if(/胎动(?:比平时|较平时)(?:明显)?增多/.test(c))result.movement='较平时增多';
 else if(/胎动恢复(?:了)?(?:平时|往常)/.test(c))result.movement='恢复平时感受';
 else if(/(?:感觉到|感到|察觉到)(?:了)?(?:腹中|肚子里)?胎动/.test(c)&&!/没有|未曾|尚未|并未/.test(c))result.movement='已感知';
 if(/(?:胎儿|腹中孩子|腹中的孩子|腹中宝宝|腹中的宝宝|宝宝)/.test(c)&&!/没有|并未|不再|不是/.test(c)){
 const match=c.match(/(?:内心想法|心里想着|心想|心中想到|暗自想着|内心独白)[：:，,]?\s*(.+)/);
 if(match)result.thought=match[1].trim().slice(0,400);
 if(/(?:担心|忧虑|牵挂)(?:腹中|腹中的)?(?:胎儿|孩子|宝宝)/.test(c))result.attitude='担忧';
 else if(/(?:期待|盼望)(?:腹中|腹中的)?(?:胎儿|孩子|宝宝)/.test(c))result.attitude='期待';
 else if(/(?:想保护|决心保护|想要保护)(?:腹中|腹中的)?(?:胎儿|孩子|宝宝)/.test(c))result.attitude='保护';
 }
 }
 return result;
}
export function applyFetalAwareness(profile,patch){
 if(!['pregnancy','labor'].includes(profile.stage)||!patch||typeof patch!=='object')return false;
 const prev=normalizeFetalAwareness(profile.bio?.fetalAwareness), next=normalizeFetalAwareness(prev);
 const candidate=normalizeFetalAwareness(patch), changed=[];
 for(const k of ['movement','attitude','sensation','thought','intention']){
 // A character who does not know the pregnancy may record a sensation, not fetus-specific beliefs.
 if(!profile.known&&['attitude','thought','intention'].includes(k))continue;
 const v=candidate[k];if(!v||v==='未记录'||v===prev[k])continue;
 next[k]=v;changed.push(({movement:'胎动',attitude:'情感',sensation:'体感',thought:'想法',intention:'意愿'})[k]+'：'+v);
 }
 if(!changed.length)return false;
 next.updatedDate=String(profile.storyDate||'').slice(0,20);
 next.history=[{date:next.updatedDate,day:Number.isInteger(profile.day)?profile.day:null,summary:changed.join('；').slice(0,850)},...prev.history].slice(0,30);
 profile.bio??={};profile.bio.fetalAwareness=next;return true;
}
