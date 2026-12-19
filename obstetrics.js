// Grounded Obstetrics & Maternal-Fetal Medicine quantitative reference module.
// Strictly for fictional roleplay worldbuilding & narrative consistency; not for real-world clinical diagnosis.

export const TEXTBOOKS = [
  {
    id: 'pph-obgyn-10',
    title: '《妇产科学》（第10版 / 第9版）',
    authors: '谢幸、孔北华、段涛 主编 · 人民卫生出版社',
    scope: '羊水量孕周里程碑（10周30mL、20周400mL、36–38周峰值约1000mL、40周800mL）、足月胎盘形态（450–650g，约为新生儿体重1/6）、Haase胎儿身长公式、三产程与产褥期子宫复旧及恶露三阶段。'
  },
  {
    id: 'williams-26',
    title: 'Williams Obstetrics (26th Edition / 《威廉姆斯产科学》)',
    authors: 'Cunningham FG, Leveno KJ, Dashe JS et al. · McGraw-Hill',
    scope: 'Brace & Wolf (1989) 羊水容量连续动态曲线与周转通量（胎儿产尿、吞咽与肺泡液交换）、子宫胎盘血流量（10周50 mL/min增至足月500 mL/min）、母体血容量（32–34周达+40%–45%峰值）与心输出量变化。'
  },
  {
    id: 'creasy-resnik-9',
    title: "Creasy and Resnik's Maternal-Fetal Medicine (9th Edition / 《母胎医学原理与实践》)",
    authors: 'Lockwood CJ, Copel JA, Dugoff L et al. · Elsevier',
    scope: 'Moore & Cayle (1990) 16–42周羊水指数（AFI）完整百分位表（P2.5–P97.5）、SMFM/ACOG 最大羊水暗区深度（SDP 2–8 cm）与AFI（5–24 cm）分级标准、双胎绒毛膜性羊水动力学差异。'
  },
  {
    id: 'benirschke-7',
    title: "Benirschke's Pathology of the Human Placenta (7th Edition / 《人类胎盘病理学》)",
    authors: 'Baergen RN, Burton GJ, Kaplan CG · Springer (含 Pinar et al. 1996 / ARP Press 标准)',
    scope: '单胎与双胎（1.69倍系数）逐周修剪/未修剪胎盘重量百分位、Salafia异速生长幂律（PW ∝ FW^0.75）与胎-盘重量比（足月正常约6:1）、Kliman二维超声球冠胎盘体积公式（EPV）。'
  },
  {
    id: 'callen-7',
    title: "Callen's Ultrasonography in Obstetrics and Gynecology (7th Edition / 《卡伦妇产科超声学》)",
    authors: 'Norton ME, Scoutt LM, Feldstein VA · Elsevier',
    scope: 'Grannum (1979) 胎盘成熟度0–III级演进、胎盘超声厚度规律（毫米数≈孕周±10 mm，上限40 mm）、Robinson-Fleming早孕CRL测龄公式、Hadlock 1–4胎儿估重方程及脐动脉多普勒（S/D、PI）动态曲线。'
  },
  {
    id: 'gabbe-9',
    title: "Gabbe's Obstetrics: Normal and Problem Pregnancies (9th Edition / 《加贝产科学》)",
    authors: 'Landon MB, Galan HL, Jauniaux ERM et al. · Elsevier',
    scope: '母体外周血管阻力低谷与仰卧位低血压机制、早中晚孕胎心率基线演进（9周峰值约170 bpm回落至足月130–140 bpm）、INTERGROWTH-21st宫底高度百分位。'
  },
  {
    id: 'chinese-ob-4',
    title: '《中华妇产科学》（第4版）与《孕前和孕期保健指南》',
    authors: '曹泽毅 主编 / 中华医学会妇产科学分会产科学组 · 人民卫生出版社',
    scope: '中国孕妇20–40周宫高参考区间、11阶段规范化产前检查时间轴（NT、唐筛/NIPT、系统排畸、75g OGTT、GBS筛查、NST胎心监护）。'
  }
];

// Moore & Cayle (1990) Amniotic Fluid Index (AFI, cm) percentiles by completed gestational week (16-42w)
// Columns: [p2_5, p5, p50, p95, p97]
export const AFI_MOORE_CAYLE = {
  16: [7.3, 7.9, 12.1, 18.5, 20.1],
  17: [7.7, 8.3, 12.7, 19.4, 21.1],
  18: [8.0, 8.7, 13.3, 20.2, 22.0],
  19: [8.3, 9.0, 13.7, 20.7, 22.5],
  20: [8.6, 9.3, 14.1, 21.2, 23.0],
  21: [8.8, 9.5, 14.3, 21.4, 23.3],
  22: [8.9, 9.7, 14.5, 21.6, 23.5],
  23: [9.0, 9.8, 14.6, 21.8, 23.7],
  24: [9.0, 9.8, 14.7, 21.9, 23.8],
  25: [8.9, 9.7, 14.7, 22.1, 24.0],
  26: [8.9, 9.7, 14.7, 22.3, 24.2],
  27: [8.5, 9.5, 14.6, 22.6, 24.5],
  28: [8.6, 9.4, 14.6, 22.8, 24.9],
  29: [8.4, 9.2, 14.5, 23.1, 25.4],
  30: [8.2, 9.0, 14.5, 23.4, 25.8],
  31: [7.9, 8.8, 14.4, 23.8, 26.3],
  32: [7.7, 8.6, 14.4, 24.2, 26.9],
  33: [7.4, 8.3, 14.3, 24.5, 27.4],
  34: [7.2, 8.1, 14.2, 24.8, 27.8],
  35: [7.0, 7.9, 14.0, 24.9, 27.9],
  36: [6.8, 7.7, 13.8, 24.9, 27.9],
  37: [6.6, 7.5, 13.5, 24.4, 27.5],
  38: [6.5, 7.3, 13.2, 23.9, 26.9],
  39: [6.4, 7.2, 12.7, 22.6, 25.5],
  40: [6.3, 7.1, 12.3, 21.4, 24.0],
  41: [6.3, 7.0, 11.6, 19.4, 21.6],
  42: [6.3, 6.9, 11.0, 17.5, 19.2]
};

// Piecewise linear interpolation helper over [[x0, y0], [x1, y1], ...]
function interp(points, x) {
  if (x <= points[0][0]) return points[0][1];
  const last = points[points.length - 1];
  if (x >= last[0]) return last[1];
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (x >= x0 && x <= x1) {
      const t = (x - x0) / (x1 - x0 || 1);
      return y0 + t * (y1 - y0);
    }
  }
  return last[1];
}

// Brace & Wolf (1989) & GLOWM / Williams Obstetrics mean AFV curve (mL) by gestational weeks
const AFV_BRACE_WOLF = [
  [5, 1], [8, 7], [10, 30], [12, 60], [16, 180], [20, 385],
  [22, 580], [26, 730], [30, 775], [33, 780], [36, 790],
  [38, 795], [40, 780], [41, 610], [42, 430], [43, 250], [44, 160]
];

// 人民卫生出版社《妇产科学》羊水量孕周里程碑曲线 (mL)
const AFV_CN_TEXTBOOK = [
  [5, 1], [8, 8], [10, 30], [12, 60], [16, 200], [20, 400],
  [24, 620], [28, 800], [32, 920], [36, 1020], [38, 1000],
  [40, 800], [41, 580], [42, 400], [43, 260], [44, 180]
];

// Singleton trimmed placental weight (g) knots [week, p10, p50, p90]
// Grounded in Pinar et al. (1996), ARP Press Appendix A-1 (23-27w) & Appendix A-3 term untrimmed (-16% trim correction)
const PLACENTA_TRIMMED_KNOTS = [
  [8, 4, 8, 13],
  [12, 16, 26, 38],
  [16, 52, 78, 110],
  [20, 92, 136, 190],
  [23, 120, 181, 260],
  [24, 129, 197, 280],
  [25, 142, 200, 270],
  [26, 160, 212, 300],
  [27, 154, 225, 330],
  [29, 190, 266, 375],
  [32, 245, 342, 465],
  [35, 312, 426, 565],
  [37, 332, 454, 602],
  [38, 344, 466, 618],
  [39, 356, 479, 632],
  [40, 368, 492, 648],
  [41, 380, 505, 662],
  [42, 386, 512, 670]
];

const FUNDAL_IG21 = [
  [24, 21.7, 23.8, 25.8],
  [28, 25.5, 27.7, 29.9],
  [30, 27.3, 29.6, 31.8],
  [32, 29.1, 31.4, 33.8],
  [34, 30.8, 33.2, 35.6],
  [36, 32.4, 34.9, 37.3],
  [38, 33.9, 36.5, 39.0],
  [40, 35.4, 38.0, 40.5]
];

const FUNDAL_CN = [
  [20, 16.0, 20.5], [21, 17.0, 21.5], [22, 18.0, 22.5], [23, 19.0, 23.5],
  [24, 20.0, 24.5], [25, 21.0, 25.5], [26, 21.5, 26.5], [27, 22.5, 27.5],
  [28, 23.0, 28.5], [29, 23.5, 29.5], [30, 24.0, 30.5], [31, 25.0, 31.5],
  [32, 26.0, 32.5], [33, 27.0, 33.5], [34, 27.5, 34.5], [35, 28.5, 35.5],
  [36, 29.0, 36.5], [37, 29.5, 37.5], [38, 30.5, 38.5], [39, 31.0, 38.5],
  [40, 32.0, 38.5]
];

const UA_DOPPLER_KNOTS = [
  [20, 3.1, 0.5, 1.35, 0.25],
  [24, 2.8, 0.4, 1.20, 0.20],
  [28, 2.5, 0.4, 1.05, 0.18],
  [32, 2.3, 0.3, 0.95, 0.15],
  [36, 2.1, 0.3, 0.86, 0.14],
  [40, 2.0, 0.3, 0.80, 0.13]
];

export const STANDARD_VISITS = [
  ['6–8周', '早孕确认、超声胚芽胎心与建档'],
  ['11–13周+6', '早孕NT超声与早期血清学筛查'],
  ['15–20周', '中期唐氏筛查或无创DNA（NIPT）'],
  ['20–24周', '胎儿系统结构排畸超声（大排畸）'],
  ['24–28周', '75g OGTT 妊娠期糖尿病筛查'],
  ['28–30周', '晚孕生长评估、血常规与Rh免疫评估'],
  ['32–34周', '胎儿生长、胎位、胎盘成熟度与羊水复查'],
  ['35–37周', 'B族链球菌（GBS）筛查与肝肾功复查'],
  ['37周', '足月分娩方式、骨盆与宫颈条件评估'],
  ['38–40周', '每周胎心监护（NST）与羊水动态监测'],
  ['41周+', '逾期妊娠羊水暗区评估与引产管理']
];

export function calcFetalBiometry(day) {
  const ga = Math.max(0, Number(day) || 0) / 7;
  const w = Math.floor(ga);
  let efwP50 = 0;
  if (ga < 6) {
    efwP50 = 0;
  } else if (ga < 14) {
    efwP50 = Math.round(interp([[6, 0.2], [8, 1.5], [10, 5], [12, 16], [14, 45]], ga) * 10) / 10;
  } else {
    const gaClamped = Math.min(43, ga);
    efwP50 = Math.round(Math.exp(0.578 + 0.332 * gaClamped - 0.00354 * gaClamped * gaClamped));
  }
  const efwP10 = Math.round(efwP50 * 0.825);
  const efwP90 = Math.round(efwP50 * 1.185);

  // Haase fetal length rule (lunar months = ga / 4)
  const lunar = ga / 4;
  let lengthCm = 0;
  if (ga >= 4) {
    lengthCm = lunar <= 5 ? lunar * lunar : Math.min(52, lunar * 5);
    lengthCm = Math.round(lengthCm * 10) / 10;
  }

  // Fetal heart rate baseline trajectory
  let fhrMean = 0;
  let fhrRange = '未检出原始心管搏动（通常孕5–6周后可见）';
  if (ga >= 5 && ga < 6) {
    fhrMean = 83;
    fhrRange = '80–85 bpm（心管初搏期，接近母体静息心率）';
  } else if (ga >= 6 && ga < 7) {
    fhrMean = 102;
    fhrRange = '90–110 bpm（早孕加速起点）';
  } else if (ga >= 7 && ga < 8) {
    fhrMean = 124;
    fhrRange = '110–130 bpm（心房心室分隔期快速上升）';
  } else if (ga >= 8 && ga < 10) {
    fhrMean = 168;
    fhrRange = '140–180 bpm（孕9周前后达全孕期生理峰值约170 bpm）';
  } else if (ga >= 10 && ga < 13) {
    fhrMean = 156;
    fhrRange = '140–170 bpm（迷走神经张力开始建立，峰值回落）';
  } else if (ga >= 13 && ga < 20) {
    fhrMean = Math.round(interp([[13, 152], [20, 142]], ga));
    fhrRange = '120–160 bpm（节律稳定，均值约' + fhrMean + ' bpm）';
  } else if (ga >= 20) {
    fhrMean = Math.round(interp([[20, 142], [40, 134], [42, 132]], ga));
    fhrRange = '110–160 bpm（随胎动伴加速变异，均值约' + fhrMean + ' bpm）';
  }

  return { ga, week: w, efwP10, efwP50, efwP90, lengthCm, fhrMean, fhrRange };
}

export function calcAmnioticFluid(day, model = 'brace', fetusCount = 1, chorionicity = 'singleton') {
  const ga = Math.max(0, Number(day) || 0) / 7;
  const w = Math.floor(ga);
  const count = Math.max(1, Math.trunc(Number(fetusCount) || 1));
  const curve = model === 'cn' ? AFV_CN_TEXTBOOK : AFV_BRACE_WOLF;
  const singleSacMl = ga < 4 ? 0 : Math.round(interp(curve, ga));

  // Multi-fetal sac scaling
  const totalFactor = count === 1 ? 1 : (chorionicity === 'mcda' ? 1.65 : 1 + 0.78 * (count - 1));
  const totalMl = Math.round(singleSacMl * totalFactor);
  const ciLow = ga >= 20 ? Math.round(singleSacMl * 0.42) : Math.round(singleSacMl * 0.65);
  const ciHigh = ga >= 20 ? Math.round(singleSacMl * 2.15) : Math.round(singleSacMl * 1.45);

  // Dynamic daily production & clearance fluxes (Williams Obstetrics / GLOWM)
  let urineMlDay = 0;
  let lungFluidMlDay = 0;
  let swallowMlDay = 0;
  let intramembranousMlDay = 0;
  let mechanism = '胚囊积液期';
  if (ga >= 4 && ga < 16) {
    mechanism = '母体血浆经胎膜渗出 + 胎儿未角化皮肤双向透析（羊水成分接近血浆）';
    urineMlDay = ga >= 11 ? Math.round(interp([[11, 2], [15.9, 15]], ga)) : 0;
    swallowMlDay = ga >= 12 ? Math.round(interp([[12, 2], [15.9, 12]], ga)) : 0;
  } else if (ga >= 16 && ga < 20) {
    mechanism = '过渡期：胎儿肾脏产尿成为主要来源，16周起出现胎儿吞咽，皮肤逐渐角化';
    urineMlDay = Math.round(interp([[16, 18], [20, 75]], ga));
    lungFluidMlDay = Math.round(interp([[16, 5], [20, 25]], ga));
    swallowMlDay = Math.round(interp([[16, 15], [20, 65]], ga));
    intramembranousMlDay = Math.round(interp([[16, 8], [20, 35]], ga));
  } else if (ga >= 20) {
    mechanism = ga > 40
      ? '逾期递减期：相对胎盘灌注变化使胎儿肾血流与小时尿量轻度下调，羊水每周约减8%'
      : '成熟动力学平衡期：胎儿排尿+肺泡分泌 ⇄ 胎儿吞咽+胎膜内吸收（水分子约每3小时周转）';
    urineMlDay = Math.round(interp([[20, 80], [28, 300], [34, 500], [39, 620], [40, 600], [42, 480]], ga));
    lungFluidMlDay = Math.round(interp([[20, 30], [32, 180], [39, 300], [42, 250]], ga));
    swallowMlDay = Math.round(interp([[20, 70], [28, 250], [34, 420], [39, 550], [42, 460]], ga));
    intramembranousMlDay = Math.round(interp([[20, 40], [32, 220], [39, 370], [42, 310]], ga));
  }
  const turnoverMlDay = urineMlDay + lungFluidMlDay;

  const afiWeek = Math.max(16, Math.min(42, w));
  const afiRow = w >= 16 ? AFI_MOORE_CAYLE[afiWeek] : null;
  const afiRef = afiRow
    ? { week: afiWeek, p2_5: afiRow[0], p5: afiRow[1], p50: afiRow[2], p95: afiRow[3], p97: afiRow[4] }
    : null;

  let multiNote = '';
  if (count > 1) {
    multiNote = chorionicity === 'mcda'
      ? '单绒双羊（MCDA）：建议分别测量两羊膜囊最大暗区深度（SDP，正常2–8 cm）；若一胎SDP ≥ 8 cm且另一胎SDP ≤ 2 cm，符合双胎羊水过多-过少序列（TOPS/TTTS）超声参考特征。'
      : '多胎妊娠（双羊膜囊）：AFI四象限法易受胎位重叠干扰，指南推荐按各胎儿独立羊膜囊分别测量SDP（正常2.0–8.0 cm）。';
  }

  return {
    ga,
    week: w,
    model,
    singleSacMl,
    totalMl,
    ciLow,
    ciHigh,
    mechanism,
    urineMlDay,
    lungFluidMlDay,
    swallowMlDay,
    intramembranousMlDay,
    turnoverMlDay,
    afiRef,
    sdpRef: '2.0–8.0 cm',
    multiNote
  };
}

export function evaluateFluidMeasurement({ day, afi, sdp, model = 'brace' }) {
  const w = Math.floor((Math.max(0, Number(day) || 0)) / 7);
  const afiWeek = Math.max(16, Math.min(42, w));
  const row = w >= 16 ? AFI_MOORE_CAYLE[afiWeek] : null;
  const polyCutoff = model === 'cn' ? 25.0 : 24.0;
  const parts = [];
  let level = 'normal';

  const afiNum = afi !== '' && afi != null ? Number(afi) : NaN;
  const sdpNum = sdp !== '' && sdp != null ? Number(sdp) : NaN;

  if (Number.isFinite(afiNum) && afiNum >= 0) {
    let pct = '';
    if (row) {
      if (afiNum < row[0]) pct = '<P2.5';
      else if (afiNum < row[1]) pct = 'P2.5–P5（低于同孕周第5百分位）';
      else if (afiNum <= row[2]) pct = 'P5–P50';
      else if (afiNum <= row[3]) pct = 'P50–P95';
      else if (afiNum <= row[4]) pct = 'P95–P97.5（高于同孕周第95百分位）';
      else pct = '>P97.5';
    }
    if (afiNum <= 5.0) {
      level = 'alert';
      parts.push(`AFI ${afiNum.toFixed(1)} cm（≤5.0 cm 羊水过少参考线${pct ? '，' + pct : ''}）`);
    } else if (afiNum < 8.0) {
      if (level === 'normal') level = 'watch';
      parts.push(`AFI ${afiNum.toFixed(1)} cm（5.1–7.9 cm 临界偏少区间${pct ? '，' + pct : ''}）`);
    } else if (afiNum >= polyCutoff) {
      level = 'alert';
      parts.push(`AFI ${afiNum.toFixed(1)} cm（≥${polyCutoff} cm 羊水过多参考线${pct ? '，' + pct : ''}）`);
    } else {
      parts.push(`AFI ${afiNum.toFixed(1)} cm（正常范围${pct ? '，Moore-Cayle ' + pct : ''}）`);
    }
  }

  if (Number.isFinite(sdpNum) && sdpNum >= 0) {
    if (sdpNum < 2.0) {
      level = 'alert';
      parts.push(`SDP ${sdpNum.toFixed(1)} cm（<2.0 cm 羊水过少参考线）`);
    } else if (sdpNum >= 8.0) {
      level = 'alert';
      parts.push(`SDP ${sdpNum.toFixed(1)} cm（≥8.0 cm 羊水过多参考线）`);
    } else {
      parts.push(`SDP ${sdpNum.toFixed(1)} cm（2.0–8.0 cm 正常暗区范围）`);
    }
  }

  return {
    hasInput: parts.length > 0,
    level,
    summary: parts.join('；') || '尚未输入超声 AFI 或 SDP 实测值'
  };
}

export function calcPlacenta(day, fetusCount = 1, chorionicity = 'singleton', fetalWeightOverride = null) {
  const ga = Math.max(0, Number(day) || 0) / 7;
  const w = Math.floor(ga);
  const count = Math.max(1, Math.trunc(Number(fetusCount) || 1));

  if (ga < 6) {
    return {
      ga,
      week: w,
      formed: false,
      stageNote: '滋养层与绒毛膜早期发育阶段（孕7–8周超声可辨认初具雏形的胎盘附着处）',
      trimmedP10: 0,
      trimmedP50: 0,
      trimmedP90: 0,
      untrimmedP50: 0,
      thicknessMm: 0,
      thicknessBand: '未成形',
      grade: '未分级',
      gradeDesc: '绒毛膜形成期',
      bwPwRatio: null,
      ratioNote: '孕早期胎盘生长速度快于胚胎本体',
      allometricAlpha: null,
      uteroplacentalFlowMlMin: 20,
      uaDoppler: null
    };
  }

  // Pinar 1996 twin factor = 1.69x singleton
  const twinMultiplier = count === 1 ? 1 : (count === 2 ? 1.69 : 1.69 + 0.55 * (count - 2));
  const p10Single = interp(PLACENTA_TRIMMED_KNOTS.map(r => [r[0], r[1]]), ga);
  const p50Single = interp(PLACENTA_TRIMMED_KNOTS.map(r => [r[0], r[2]]), ga);
  const p90Single = interp(PLACENTA_TRIMMED_KNOTS.map(r => [r[0], r[3]]), ga);

  const trimmedP10 = Math.round(p10Single * twinMultiplier);
  const trimmedP50 = Math.round(p50Single * twinMultiplier);
  const trimmedP90 = Math.round(p90Single * twinMultiplier);
  // Untrimmed to trimmed conversion is -16% => untrimmed = trimmed / 0.84
  const untrimmedP50 = Math.round(trimmedP50 / 0.84);

  // Sonographic thickness: ~ GA in mm up to 36-37w, capped <=40 mm in normal term pregnancy
  const thicknessMm = Math.round(Math.min(38, Math.max(7, ga <= 36 ? ga : 36 + (ga - 36) * 0.4)));
  const lowMm = Math.max(5, thicknessMm - 10);
  const highMm = Math.min(40, thicknessMm + 10);
  const thicknessBand = `${thicknessMm} mm（常见区间 ${lowMm}–${highMm} mm，正常足月上限 ≤40 mm）`;

  // Grannum et al. (1979) & Petrucha-Piatt (1982) placental maturity grading
  let grade = '0级';
  let gradeDesc = '绒毛膜板平直光滑，胎盘实质回声均匀，基底板无增强回声（<28周典型表现）';
  if (ga >= 28 && ga < 34) {
    grade = ga < 31.1 ? '0–I级' : 'I级';
    gradeDesc = '绒毛膜板轻度波状起伏，实质内散在点状钙化强回声，基底板无强回声（平均31.1周达I级）';
  } else if (ga >= 34 && ga < 38) {
    grade = ga < 36.36 ? 'I–II级' : 'II级';
    gradeDesc = '绒毛膜板切迹深入胎盘实质但未达基底板，基底板出现线状强回声（平均36.4周达II级）';
  } else if (ga >= 38) {
    grade = 'II–III级';
    gradeDesc = '绒毛膜板切迹延伸至基底板形成环状钙化分隔（胎盘小叶），伴后方声影（平均38.0周达III级）';
  }

  // Fetoplacental weight ratio (BW:PW) & Salafia allometric power law PW = alpha(t) * FW^0.75
  const bio = calcFetalBiometry(day);
  const singleFetalW = Number(fetalWeightOverride) > 0 ? Number(fetalWeightOverride) : bio.efwP50;
  const totalFetalW = singleFetalW * count;
  let bwPwRatio = null;
  let ratioNote = '胚胎早期胎盘优先扩张以建立母胎交换表面积';
  let allometricAlpha = null;

  if (ga >= 14 && trimmedP50 > 0 && totalFetalW > 0) {
    bwPwRatio = Math.round((totalFetalW / trimmedP50) * 100) / 100;
    allometricAlpha = Math.round((p50Single / Math.pow(Math.max(1, singleFetalW), 0.75)) * 100) / 100;
    if (ga >= 36 && bwPwRatio >= 8.0) {
      ratioNote = `胎-盘重量比 ${bwPwRatio}:1（≥8:1 提示胎儿相对小胎盘负荷偏高参考阈值）`;
    } else if (ga >= 36) {
      ratioNote = `足月生理平衡比约 6:1–7:1（当前估算 ${bwPwRatio}:1，异速生长系数 α≈${allometricAlpha}）`;
    } else {
      ratioNote = `随孕周由胎盘先行增长逐步向胎儿快速增重过渡（当前 ${bwPwRatio}:1，α≈${allometricAlpha}）`;
    }
  }

  const uteroplacentalFlowMlMin = Math.round(
    interp([[6, 25], [10, 50], [16, 120], [20, 185], [28, 325], [34, 435], [38, 485], [40, 500], [42, 460]], ga) *
      (count > 1 ? 1.35 : 1)
  );

  let uaDoppler = null;
  if (ga >= 18) {
    const sdMean = interp(UA_DOPPLER_KNOTS.map(r => [r[0], r[1]]), ga);
    const sdSd = interp(UA_DOPPLER_KNOTS.map(r => [r[0], r[2]]), ga);
    const piMean = interp(UA_DOPPLER_KNOTS.map(r => [r[0], r[3]]), ga);
    const piSd = interp(UA_DOPPLER_KNOTS.map(r => [r[0], r[4]]), ga);
    uaDoppler = {
      sd: `${sdMean.toFixed(2)} ± ${sdSd.toFixed(2)}`,
      pi: `${piMean.toFixed(2)} ± ${piSd.toFixed(2)}`,
      note: ga >= 30 ? '孕晚期脐动脉 S/D 通常 <3.0，脑胎盘比（CPR = MCA PI / UA PI）正常 >1.0' : '随绒毛血管床扩张，脐动脉血流阻力随孕周生理性下降'
    };
  }

  const chorionNote = count > 1
    ? (chorionicity === 'mcda'
        ? '单绒毛膜双胎共用单一胎盘盘体（存在血管吻合支），总胎盘质量约为单胎1.69倍'
        : '双绒毛膜多胎拥有独立或融合胎盘，双胎总胎盘质量约为同孕周单胎的1.69倍')
    : '单胎盘盘状结构（足月直径约16–20 cm，中央厚边缘薄）';

  return {
    ga,
    week: w,
    formed: true,
    stageNote: chorionNote,
    trimmedP10,
    trimmedP50,
    trimmedP90,
    untrimmedP50,
    thicknessMm,
    thicknessBand,
    grade,
    gradeDesc,
    bwPwRatio,
    ratioNote,
    allometricAlpha,
    uteroplacentalFlowMlMin,
    uaDoppler
  };
}

// Kliman Estimated Placental Volume (EPV) 2D ultrasound spherical cap equation:
// V = (pi * T / 6) * [4 * H * (W - T) + W * (W - 4 * T) + 4 * T^2]
export function calcKlimanEPV(wCm, hCm, tCm) {
  const W = Number(wCm);
  const H = Number(hCm);
  const T = Number(tCm);
  if (!Number.isFinite(W) || !Number.isFinite(H) || !Number.isFinite(T) || W <= 0 || H <= 0 || T <= 0) {
    return null;
  }
  const effH = Math.max(H, T);
  const adjusted = H < T;
  const vol = (Math.PI * T / 6) * (4 * effH * (W - T) + W * (W - 4 * T) + 4 * T * T);
  if (!Number.isFinite(vol) || vol <= 0) return null;
  const volumeMl = Math.round(vol * 10) / 10;
  // Tissue density rho ~ 1.0 g/mL (approx 1.0–1.05 g/mL)
  const estMassG = Math.round(volumeMl);
  return {
    volumeMl,
    estMassG,
    adjusted,
    note: adjusted ? '拱高 H 应 ≥ 厚度 T（平坦胎盘 H=T），已按 H=T 修正计算' : 'Kliman 球冠三维体积模型（胎盘实质密度 ρ≈1.0 g/mL）'
  };
}

// Robinson & Fleming (1975) Crown-Rump Length (mm, 5-84 mm) -> Gestational Age in days
export function calcCRLtoGA(crlMm, useCalibration = true) {
  const crl = Number(crlMm);
  if (!Number.isFinite(crl) || crl <= 0) return null;
  if (crl < 5 || crl > 84) {
    return { valid: false, message: 'Robinson-Fleming 公式适用窗口为 CRL 5–84 mm（约6–13周+6）；>84 mm 应改用 BPD/HC 评估。' };
  }
  const factor = useCalibration ? 1.037 : 1.0;
  const exactDays = 8.052 * Math.sqrt(crl * factor) + 23.73;
  const completedDays = Math.floor(exactDays);
  const weeks = Math.floor(completedDays / 7);
  const days = completedDays % 7;
  const redateThreshold = completedDays <= 62 ? 5 : 7;
  return {
    valid: true,
    exactDays: Math.round(exactDays * 10) / 10,
    completedDays,
    weeks,
    days,
    label: `${weeks}周+${days}天（${completedDays}天，95%误差 ±4.7天）`,
    acogRule: `ACOG指南：该孕周段若超声孕龄与末次月经相差 >${redateThreshold} 天，可考虑按超声核准孕周`
  };
}

export function calcMSDtoGA(msdMm) {
  const msd = Number(msdMm);
  if (!Number.isFinite(msd) || msd <= 0 || msd > 60) return null;
  const completedDays = Math.round(msd + 30);
  return {
    completedDays,
    label: `${Math.floor(completedDays / 7)}周+${completedDays % 7}天（约${completedDays}天，仅用于未见胚芽前的早期粗略参考）`
  };
}

// Hadlock (1985) Estimated Fetal Weight equations (inputs in cm, output in grams)
export function calcHadlockEFW({ bpd, hc, ac, fl }) {
  const B = Number(bpd);
  const H = Number(hc);
  const A = Number(ac);
  const F = Number(fl);
  const hasB = Number.isFinite(B) && B > 0;
  const hasH = Number.isFinite(H) && H > 0;
  const hasA = Number.isFinite(A) && A > 0;
  const hasF = Number.isFinite(F) && F > 0;
  if (!hasA || !hasF) return null;

  let log10W = 0;
  let formula = '';
  if (hasB && hasH && hasA && hasF) {
    log10W = 1.3596 - 0.00386 * A * F + 0.0064 * H + 0.00061 * B * A + 0.0424 * A + 0.174 * F;
    formula = 'Hadlock 4 (BPD+HC+AC+FL)';
  } else if (hasH && hasA && hasF) {
    log10W = 1.326 - 0.00326 * A * F + 0.0107 * H + 0.0438 * A + 0.158 * F;
    formula = 'Hadlock 3 (HC+AC+FL)';
  } else if (hasB && hasA && hasF) {
    log10W = 1.335 - 0.0034 * A * F + 0.0316 * B + 0.0457 * A + 0.1623 * F;
    formula = 'Hadlock 2 (BPD+AC+FL)';
  } else {
    log10W = 1.304 + 0.05281 * A + 0.1938 * F - 0.004 * A * F;
    formula = 'Hadlock 1 (AC+FL)';
  }
  const weightG = Math.round(Math.pow(10, log10W));
  if (!Number.isFinite(weightG) || weightG <= 0 || weightG > 9000) return null;
  return { weightG, formula };
}

export function calcMaternalPhysiology(day, stage = 'pregnancy', postpartumDay = 0) {
  if (stage === 'postpartum') {
    const pp = Math.max(0, Math.trunc(Number(postpartumDay) || 0));
    let uterus = '';
    if (pp === 0) uterus = '胎盘娩出后宫底平脐或脐下一指，子宫收缩呈球形质硬';
    else if (pp < 10) uterus = `宫底每日下降 1–2 cm（当前约脐下 ${Math.min(12, Math.round(pp * 1.3))} cm）`;
    else if (pp < 42) uterus = '产后10–14日已降入骨盆腔（腹部触诊不可及），子宫内膜与胎盘附着面修复中';
    else uterus = '产后6周子宫恢复至非孕期大小（重约 70 g，宫腔容积 ≤10 mL）';

    let lochia = '';
    if (pp <= 4) lochia = '血性恶露（产后1–4天）：色鲜红，含较多血液、蜕膜脱落组织及小血块';
    else if (pp <= 10) lochia = '浆液性恶露（产后5–10天）：色淡红或浅褐，血液减少，含坏死蜕膜、宫颈黏液与渗出液';
    else if (pp <= 42) lochia = '白色恶露（产后11天–6周）：色白或淡黄，质黏稠，含大量白细胞与表皮细胞';
    else lochia = '恶露期通常于产后4–6周排净，胎盘附着部位子宫内膜完成再生';

    const bv = pp < 21
      ? `血容量快速回落期（产后3周降至较非孕期 +10%–15%）`
      : pp < 42
        ? '血容量接近恢复（产后6周完全回到非孕基线）'
        : '心血管与血容量已恢复非孕生理基线';

    return { isPostpartum: true, pp, uterus, lochia, bv };
  }

  const ga = Math.max(0, Number(day) || 0) / 7;
  const w = Math.floor(ga);
  const bvIncreasePct = Math.round(
    interp([[0, 0], [6, 2], [12, 12], [20, 26], [28, 38], [33, 43], [36, 44], [40, 43]], ga)
  );
  const plasmaPct = Math.round(
    interp([[0, 0], [6, 3], [12, 14], [20, 30], [28, 42], [33, 48], [40, 47]], ga)
  );
  const rbcPct = Math.round(
    interp([[0, 0], [8, 1], [16, 8], [24, 16], [32, 23], [40, 26]], ga)
  );
  const coLMin = (
    interp([[0, 4.5], [8, 4.9], [16, 5.5], [24, 6.0], [30, 6.1], [36, 6.0], [40, 5.9]], ga)
  ).toFixed(2);

  let bpNote = '外周血管阻力尚未显著下降，血压接近孕前基线';
  if (ga >= 8 && ga <= 32) {
    bpNote = '孕早中期全身血管阻力下降20%–30%（收缩压约降5 mmHg，舒张压约降10 mmHg，24–32周达生理低谷）';
  } else if (ga > 32) {
    bpNote = '孕晚期血压逐步回升至孕前水平；平卧时增大子宫易压迫下腔静脉（仰卧位低血压综合征），宜左侧卧位';
  }

  let fundalCn = null;
  if (ga >= 20 && ga <= 41) {
    const lo = interp(FUNDAL_CN.map(r => [r[0], r[1]]), ga).toFixed(1);
    const hi = interp(FUNDAL_CN.map(r => [r[0], r[2]]), ga).toFixed(1);
    fundalCn = `${lo}–${hi} cm`;
  }
  let fundalIg21 = null;
  let fundalMid = null;
  if (ga >= 24 && ga <= 41) {
    const p10 = interp(FUNDAL_IG21.map(r => [r[0], r[1]]), ga).toFixed(1);
    const p50 = interp(FUNDAL_IG21.map(r => [r[0], r[2]]), ga).toFixed(1);
    const p90 = interp(FUNDAL_IG21.map(r => [r[0], r[3]]), ga).toFixed(1);
    fundalMid = p50;
    fundalIg21 = `中位数 ${p50} cm（P10–P90: ${p10}–${p90} cm）`;
  }

  return {
    isPostpartum: false,
    ga,
    week: w,
    bvIncreasePct,
    plasmaPct,
    rbcPct,
    coLMin,
    bpNote,
    hbNote: ga >= 16 ? '生理性血液稀释期（足月平均 Hb 12.5 g/dL，正常下限 ≥11.0 g/dL）' : '血红蛋白接近非孕基线',
    fundalCn,
    fundalIg21,
    fundalMid
  };
}

export function chartSeries() {
  const weeks = [];
  for (let w = 6; w <= 42; w += 1) {
    const d = w * 7;
    const afBrace = calcAmnioticFluid(d, 'brace', 1);
    const afCn = calcAmnioticFluid(d, 'cn', 1);
    const pl = calcPlacenta(d, 1);
    weeks.push({
      week: w,
      afBrace: afBrace.singleSacMl,
      afCn: afCn.singleSacMl,
      afiP5: afBrace.afiRef ? afBrace.afiRef.p5 : null,
      afiP50: afBrace.afiRef ? afBrace.afiRef.p50 : null,
      afiP95: afBrace.afiRef ? afBrace.afiRef.p95 : null,
      placentaP50: pl.trimmedP50,
      placentaUntrimmed: pl.untrimmedP50
    });
  }
  return weeks;
}
