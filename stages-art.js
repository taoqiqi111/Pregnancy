// 22 original medical-style minimalist SVG stage illustrations (100% original procedural vector art).
// Covers menstrual cycle (4), fertilization/implantation (4), pregnancy progression (10), labor & postpartum (4).

export const STAGE_ILLUSTRATIONS = [
  { id: 'cycle_menstrual', group: '生理周期', title: '01 · 月经期', subtitle: '子宫内膜功能层剥脱', palette: ['#f9ecee', '#d67887', '#9c3e52'], icon: 'drop' },
  { id: 'cycle_follicular', group: '生理周期', title: '02 · 卵泡期', subtitle: '优势卵泡发育与内膜增生', palette: ['#f5eff9', '#a584c7', '#6c4d8f'], icon: 'follicle' },
  { id: 'cycle_ovulation', group: '生理周期', title: '03 · 排卵窗口', subtitle: '成熟卵泡排卵 · 受孕高峰', palette: ['#fff3e8', '#e69b5c', '#b35c1e'], icon: 'ovum' },
  { id: 'cycle_luteal', group: '生理周期', title: '04 · 黄体期', subtitle: '孕酮分泌与内膜分泌期转化', palette: ['#eef6f3', '#6aa893', '#366f5c'], icon: 'luteal' },

  { id: 'fert_union', group: '受精与着床', title: '05 · 精卵结合', subtitle: '输卵管壶腹部受精形成受精卵', palette: ['#fef2f6', '#d87a9c', '#8e3d5c'], icon: 'zygote' },
  { id: 'fert_morula', group: '受精与着床', title: '06 · 卵裂与桑椹胚', subtitle: '受精后 3–4 天向宫腔移行', palette: ['#f3f0fa', '#8f7cc4', '#504084'], icon: 'morula' },
  { id: 'fert_blastocyst', group: '受精与着床', title: '07 · 囊胚着床', subtitle: '受精后 6–10 天植入蜕膜', palette: ['#fdf0ec', '#d97a63', '#8c3b28'], icon: 'implant' },
  { id: 'fert_sac', group: '受精与着床', title: '08 · 孕囊初现 (5w)', subtitle: '超声可见孕囊与卵黄囊', palette: ['#eef5fa', '#6e9ec2', '#356082'], icon: 'sac' },

  { id: 'preg_6_8', group: '孕期发育', title: '09 · 胚芽胎心 (6–8w)', subtitle: '原始心管搏动建立 · 胎盘雏形', palette: ['#fdf1f4', '#d4748f', '#89344c'], icon: 'embryo_early' },
  { id: 'preg_9_12', group: '孕期发育', title: '10 · 胎儿成形 (9–12w)', subtitle: '胎心率达峰值 · NT筛查窗', palette: ['#f7f0f9', '#aa7bba', '#653e73'], icon: 'fetus_12' },
  { id: 'preg_13_16', group: '孕期发育', title: '11 · 羊水过渡 (13–16w)', subtitle: '胎盘完整 · 肾脏开始产尿', palette: ['#eef7f6', '#5ea6a0', '#2b6b66'], icon: 'fetus_16' },
  { id: 'preg_17_20', group: '孕期发育', title: '12 · 初觉胎动 (17–20w)', subtitle: '羊水约400mL · 吞咽反射建立', palette: ['#edf4fa', '#5c91bf', '#2b5982'], icon: 'fetus_20' },
  { id: 'preg_21_24', group: '孕期发育', title: '13 · 大排畸窗 (21–24w)', subtitle: '器官精细化 · AFI中孕平台', palette: ['#f6f2fa', '#8a76bd', '#4c3c7a'], icon: 'fetus_24' },
  { id: 'preg_25_28', group: '孕期发育', title: '14 · 眼睑睁开 (25–28w)', subtitle: '呼吸样运动 · 胎盘向I级演进', palette: ['#fdf3ec', '#d68c5e', '#8c4b23'], icon: 'fetus_28' },
  { id: 'preg_29_32', group: '孕期发育', title: '15 · 血容峰值 (29–32w)', subtitle: '母体血容量+40%–45% · 胎盘I级', palette: ['#fbeef3', '#c96f8e', '#7f334e'], icon: 'fetus_32' },
  { id: 'preg_33_36', group: '孕期发育', title: '16 · 羊水高峰 (33–36w)', subtitle: '羊水达高位平台 · 胎盘I–II级', palette: ['#eef6f4', '#569c8a', '#266152'], icon: 'fetus_36' },
  { id: 'preg_37_40', group: '孕期发育', title: '17 · 足月入盆 (37–40w)', subtitle: '胎-盘重比约6:1 · 随时临产', palette: ['#f8eff5', '#b56e98', '#6e3457'], icon: 'fetus_40' },
  { id: 'preg_41_plus', group: '孕期发育', title: '18 · 逾期监护 (41w+)', subtitle: '胎盘II–III级 · 羊水递减监测', palette: ['#fdf0ed', '#cf6e57', '#873623'], icon: 'fetus_post' },

  { id: 'labor_1', group: '分娩与产褥', title: '19 · 第一产程', subtitle: '规律宫缩与宫口扩张至10 cm', palette: ['#fceef0', '#cf6374', '#852938'], icon: 'labor_1' },
  { id: 'labor_2', group: '分娩与产褥', title: '20 · 第二产程', subtitle: '胎头下降拨露至胎儿娩出', palette: ['#fef2e8', '#db8446', '#8f4616'], icon: 'labor_2' },
  { id: 'labor_3', group: '分娩与产褥', title: '21 · 第三产程', subtitle: '胎盘剥离与胎膜完整娩出', palette: ['#f4effa', '#8e6ec2', '#50347d'], icon: 'labor_3' },
  { id: 'postpartum', group: '分娩与产褥', title: '22 · 产褥复旧', subtitle: '子宫复旧 · 血性→浆液→白色恶露', palette: ['#edf7f2', '#5ba382', '#28664a'], icon: 'postpartum' }
];

export function resolveStageIllustration(profile) {
  if (!profile) return STAGE_ILLUSTRATIONS[0];
  if (profile.stage === 'postpartum') return STAGE_ILLUSTRATIONS[21];
  if (profile.stage === 'labor') {
    if (profile.labor <= 1) return STAGE_ILLUSTRATIONS[18];
    if (profile.labor === 2) return STAGE_ILLUSTRATIONS[19];
    return STAGE_ILLUSTRATIONS[20];
  }
  if (profile.stage === 'cycle') {
    const pDays = Number(profile.periodDays) || 5;
    const len = Number(profile.cycleLength) || 28;
    const d = Number(profile.cycleDay) || 1;
    if (d <= pDays) return STAGE_ILLUSTRATIONS[0];
    if (d < len - 15) return STAGE_ILLUSTRATIONS[1];
    if (d <= len - 13) return STAGE_ILLUSTRATIONS[2];
    return STAGE_ILLUSTRATIONS[3];
  }
  const day = Number(profile.day) || 0;
  const w = day / 7;
  if (day < 17) return STAGE_ILLUSTRATIONS[4];
  if (day < 21) return STAGE_ILLUSTRATIONS[5];
  if (day < 28) return STAGE_ILLUSTRATIONS[6];
  if (w < 6) return STAGE_ILLUSTRATIONS[7];
  if (w < 9) return STAGE_ILLUSTRATIONS[8];
  if (w < 13) return STAGE_ILLUSTRATIONS[9];
  if (w < 17) return STAGE_ILLUSTRATIONS[10];
  if (w < 21) return STAGE_ILLUSTRATIONS[11];
  if (w < 25) return STAGE_ILLUSTRATIONS[12];
  if (w < 29) return STAGE_ILLUSTRATIONS[13];
  if (w < 33) return STAGE_ILLUSTRATIONS[14];
  if (w < 37) return STAGE_ILLUSTRATIONS[15];
  if (w < 41) return STAGE_ILLUSTRATIONS[16];
  return STAGE_ILLUSTRATIONS[17];
}

export function renderStageSVG(item, size = 96) {
  const [bg, mid, dark] = item.palette;
  const ns = 'http://www.w3.org/2000/svg';
  const mk = (tag, attrs) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  };
  const svg = mk('svg', { viewBox: '0 0 120 120', width: size, height: size, role: 'img', 'aria-label': item.title });
  svg.append(mk('rect', { x: 4, y: 4, width: 112, height: 112, rx: 22, fill: bg, stroke: mid, 'stroke-width': 2.2 }));

  const icon = item.icon;
  if (icon === 'drop') {
    svg.append(mk('path', { d: 'M60 22 C60 22 34 56 34 74 A26 26 0 0 0 86 74 C86 56 60 22 60 22 Z', fill: mid, opacity: 0.85 }));
    svg.append(mk('circle', { cx: 51, cy: 76, r: 6, fill: bg, opacity: 0.6 }));
  } else if (icon === 'follicle' || icon === 'ovum' || icon === 'luteal') {
    svg.append(mk('circle', { cx: 60, cy: 60, r: 34, fill: 'none', stroke: mid, 'stroke-width': 3, 'stroke-dasharray': icon === 'ovum' ? '6 4' : '' }));
    svg.append(mk('circle', { cx: 60, cy: 60, r: icon === 'ovum' ? 16 : 20, fill: mid, opacity: 0.78 }));
    svg.append(mk('circle', { cx: 60, cy: 60, r: 7, fill: dark }));
  } else if (icon === 'zygote' || icon === 'morula' || icon === 'implant' || icon === 'sac') {
    svg.append(mk('circle', { cx: 60, cy: 60, r: 32, fill: mid, opacity: 0.22, stroke: dark, 'stroke-width': 2 }));
    const pts = icon === 'morula' ? [[52, 52], [68, 52], [52, 68], [68, 68], [60, 60]] : [[53, 56], [67, 64]];
    for (const [cx, cy] of pts) {
      svg.append(mk('circle', { cx, cy, r: icon === 'morula' ? 9 : 11, fill: dark, opacity: 0.82 }));
    }
    if (icon === 'implant') {
      svg.append(mk('path', { d: 'M24 88 Q60 72 96 88 L96 102 L24 102 Z', fill: mid, opacity: 0.6 }));
    }
  } else if (icon.startsWith('embryo') || icon.startsWith('fetus')) {
    const scaleMap = {
      embryo_early: 0.48, fetus_12: 0.58, fetus_16: 0.66, fetus_20: 0.74,
      fetus_24: 0.80, fetus_28: 0.86, fetus_32: 0.92, fetus_36: 0.97, fetus_40: 1.02, fetus_post: 1.04
    };
    const sc = scaleMap[icon] || 0.8;
    // Amniotic sac + placenta arc
    svg.append(mk('circle', { cx: 60, cy: 60, r: 40, fill: '#ffffff', 'fill-opacity': 0.55, stroke: mid, 'stroke-width': 2.5 }));
    svg.append(mk('path', { d: 'M28 40 A36 36 0 0 1 92 40', fill: 'none', stroke: dark, 'stroke-width': 7, 'stroke-linecap': 'round', opacity: 0.75 }));
    // Stylized curled fetus silhouette scaled by gestational progress
    const g = mk('g', { transform: `translate(60 64) scale(${sc.toFixed(2)}) translate(-60 -64)` });
    g.append(mk('circle', { cx: 56, cy: 46, r: 13, fill: mid }));
    g.append(mk('path', { d: 'M58 58 C78 58 80 84 58 88 C45 90 40 78 48 70', fill: 'none', stroke: dark, 'stroke-width': 11, 'stroke-linecap': 'round' }));
    g.append(mk('path', { d: 'M60 32 Q66 50 58 64', fill: 'none', stroke: mid, 'stroke-width': 2.4, 'stroke-dasharray': '3 2' }));
    svg.append(g);
  } else if (icon.startsWith('labor')) {
    const r = icon === 'labor_1' ? 16 : icon === 'labor_2' ? 28 : 22;
    svg.append(mk('circle', { cx: 60, cy: 60, r: 38, fill: 'none', stroke: mid, 'stroke-width': 3 }));
    svg.append(mk('circle', { cx: 60, cy: 60, r, fill: mid, opacity: 0.25, stroke: dark, 'stroke-width': 2.5 }));
    svg.append(mk('path', { d: 'M60 28 L60 92 M46 78 L60 92 L74 78', fill: 'none', stroke: dark, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  } else {
    // Postpartum recovery blossom
    svg.append(mk('circle', { cx: 60, cy: 60, r: 32, fill: mid, opacity: 0.22 }));
    svg.append(mk('path', { d: 'M60 30 C74 44 74 76 60 90 C46 76 46 44 60 30 Z', fill: mid, opacity: 0.78 }));
    svg.append(mk('path', { d: 'M30 60 C44 46 76 46 90 60 C76 74 44 74 30 60 Z', fill: dark, opacity: 0.55 }));
  }

  return svg;
}
