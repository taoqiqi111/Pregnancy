// 3D Realistic Human Anatomical Uterine Cavity & Articulated Fetus Viewer.
// Pure HTML5 Canvas 3D software projection with Lambertian shading, anatomical pear-shaped myometrium cutaway,
// discoid placenta + helical umbilical cord, flexed human fetal body, cervical canal, and pelvic inlet reference.

import { calcAmnioticFluid, calcPlacenta, calcFetalBiometry } from './obstetrics.js';
import { ensureHumanBio, calcBishopScore, assessDystocia } from './human-bio.js';

const u3Clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const u3Round1 = v => Math.round(v * 10) / 10;

const WALL_NORMALS = {
  posterior: { nx: 0, ny: 0.24, nz: -0.94, label: '子宫后壁' },
  anterior: { nx: 0, ny: 0.24, nz: 0.94, label: '子宫前壁' },
  fundal: { nx: 0, ny: 0.96, nz: -0.05, label: '子宫底部' },
  lateral: { nx: 0.92, ny: 0.22, nz: -0.08, label: '子宫右侧壁' },
  low_lying: { nx: 0.28, ny: -0.64, nz: 0.48, label: '低置/近宫颈内口' }
};

function parsePresentation(posStr = '') {
  const s = String(posStr || '');
  if (s.includes('臀') || s.includes('LSA') || s.includes('RSA')) return 'breech';
  if (s.includes('横') || s.includes('TRANS')) return 'transverse';
  return 'vertex';
}

// Anatomical pear-shaped uterus radial profile along normalized vertical axis v in [-1, 1]
// v = -1.0..-0.76: cervical canal; -0.76..-0.54: isthmus; -0.54..+0.72: corpus; +0.72..+1.0: fundus dome
function uterusProfileRadius(v, isPreg, dilationCm = 0) {
  const cervixBase = isPreg ? 0.14 + Math.min(0.22, dilationCm * 0.022) : 0.18;
  if (v <= -0.76) {
    // Cylindrical cervix with subtle external os lip
    const t = (v + 1.0) / 0.24;
    return cervixBase + Math.sin(t * Math.PI) * 0.02;
  }
  if (v <= -0.52) {
    // Smooth isthmus flare into lower uterine segment
    const t = (v + 0.76) / 0.24;
    const ease = t * t * (3 - 2 * t);
    const lowerSeg = isPreg ? 0.62 : 0.44;
    return cervixBase + (lowerSeg - cervixBase) * ease;
  }
  // Upper uterine corpus + fundus dome (pear-shaped, widest around v = +0.28)
  const u = (v + 0.52) / 1.52; // 0..1
  const dome = Math.sqrt(Math.max(0.001, 1 - Math.pow((u - 0.52) / 0.52, 2) * (u > 0.52 ? 1.0 : 0.48)));
  const pearWidth = isPreg ? 0.62 + 0.38 * Math.sin(u * Math.PI * 0.92) : 0.44 + 0.52 * Math.sin(u * Math.PI * 0.9);
  return u3Clamp(Math.min(1.02, pearWidth * (u > 0.72 ? dome : 1.0)), cervixBase, 1.02);
}

export function computeUterus3D(profile) {
  const bio = ensureHumanBio(profile.bio);
  const stage = profile.stage || 'cycle';
  const isPreg = stage === 'pregnancy' || stage === 'labor';
  const day = isPreg ? Math.max(0, profile.day || 0) : 0;
  const week = day / 7;
  const fetuses = isPreg && profile.fetuses?.length ? profile.fetuses : [];
  const count = Math.max(1, fetuses.length);

  let lengthCm = 7.5;
  let widthCm = 5.0;
  let apDepthCm = 3.2;
  if (isPreg) {
    const t = u3Clamp(week / 40, 0, 1.08);
    const multScale = 1 + (count - 1) * 0.14;
    lengthCm = u3Round1((7.5 + 27.5 * Math.pow(t, 1.15)) * multScale);
    widthCm = u3Round1((5.0 + 19.5 * Math.pow(t, 1.18)) * multScale);
    apDepthCm = u3Round1((3.2 + 18.0 * Math.pow(t, 1.2)) * multScale);
  } else if (stage === 'postpartum') {
    const pp = Math.max(0, profile.postpartum || 0);
    const decay = Math.exp(-pp / 12);
    lengthCm = u3Round1(7.5 + 11.5 * decay);
    widthCm = u3Round1(5.0 + 7.5 * decay);
    apDepthCm = u3Round1(3.2 + 6.0 * decay);
  }

  const rx = widthCm / 2;
  const ry = lengthCm / 2;
  const rz = apDepthCm / 2;
  const cavityVolumeMl = Math.round((4 / 3) * Math.PI * rx * ry * rz);

  const af = isPreg ? calcAmnioticFluid(day, profile.fluidModel || 'brace', count, profile.chorionicity || 'singleton') : null;
  const pl = isPreg ? calcPlacenta(day, count, profile.chorionicity || 'singleton') : null;
  const fm = isPreg ? calcFetalBiometry(day) : null;

  const effectiveFluidMl = af ? Math.max(0, Math.round(af.totalMl - (bio.amnion.ruptured ? bio.amnion.leakedMl : 0))) : 0;
  const placentaVolMl = pl ? Math.round(pl.trimmedP50 * 0.96) : 0;
  const singleFetusVolMl = fm ? Math.round(fm.efwP50 * 0.98) : 0;
  const totalFetalVolMl = singleFetusVolMl * fetuses.length;
  const occupiedVolumeMl = totalFetalVolMl + placentaVolMl + effectiveFluidMl;
  const occupancyRatio = cavityVolumeMl > 0 ? u3Round1(u3Clamp((occupiedVolumeMl / cavityVolumeMl) * 100, 0, 100)) : 0;

  const fluidFillFrac = cavityVolumeMl > 0 ? u3Clamp((effectiveFluidMl + totalFetalVolMl * 0.45) / cavityVolumeMl, 0.12, 0.88) : 0;
  const fluidLevelY = u3Round1(-0.68 + fluidFillFrac * 1.48);

  const wallInfo = WALL_NORMALS[bio.placentaWall] || WALL_NORMALS.posterior;
  const placentaRadiusNorm = isPreg ? u3Clamp(0.24 + (week / 40) * 0.24, 0.22, 0.48) : 0;
  const placenta3D = isPreg
    ? {
        wall: bio.placentaWall,
        wallLabel: wallInfo.label,
        x: u3Round1(wallInfo.nx * 0.82),
        y: u3Round1(wallInfo.ny * 0.82),
        z: u3Round1(wallInfo.nz * 0.82),
        radiusNorm: u3Round1(placentaRadiusNorm),
        thicknessMm: pl?.thicknessMm || 12,
        weightG: pl?.trimmedP50 || 0
      }
    : null;

  const station = isPreg
    ? stage === 'labor'
      ? (profile.labor >= 2 ? 2 : 0)
      : week >= 38 ? 0 : week >= 36 ? -1 : week >= 32 ? -2 : -3
    : -3;

  const baseOffsets = [
    [{ x: 0, y: 0.02, z: 0.02 }],
    [{ x: -0.32, y: -0.04, z: 0.08 }, { x: 0.32, y: 0.16, z: -0.08 }],
    [{ x: -0.34, y: -0.1, z: 0.1 }, { x: 0.34, y: 0.0, z: -0.1 }, { x: 0, y: 0.34, z: 0.02 }],
    [{ x: -0.32, y: -0.16, z: 0.1 }, { x: 0.32, y: -0.12, z: -0.1 }, { x: -0.28, y: 0.28, z: -0.08 }, { x: 0.28, y: 0.3, z: 0.1 }]
  ];
  const slots = baseOffsets[u3Clamp(fetuses.length, 1, 4) - 1] || baseOffsets[0];
  const dystocia = assessDystocia(profile);
  // True gestational growth scaling from clinical length/EFW/BPD (tiny embryo at 6-10w -> full cavity-filling baby at 38-40w+)
  const multiScale = fetuses.length > 1 ? 0.82 : 1.0;
  const fetalRadiusNorm = isPreg
    ? u3Clamp(0.08 + Math.pow(u3Clamp((dystocia.fetal.lengthCm || 1) / 50, 0.02, 1.18), 0.86) * 0.48 * multiScale, 0.08, 0.62)
    : 0;

  const fetalNodes = fetuses.map((f, idx) => {
    const slot = slots[idx] || { x: 0, y: 0, z: 0 };
    const presentation = parsePresentation(f.position);
    const engageShift = idx === 0 && presentation === 'vertex' ? u3Clamp((station + 3) * 0.06, 0, 0.28) : 0;
    const cy = u3Clamp(slot.y - engageShift, -0.45, 0.45);
    let headOffset = { x: 0, y: -fetalRadiusNorm * 0.65, z: 0.06 };
    if (presentation === 'breech') headOffset = { x: 0, y: fetalRadiusNorm * 0.65, z: 0.06 };
    else if (presentation === 'transverse') headOffset = { x: -fetalRadiusNorm * 0.65, y: 0, z: 0.08 };

    return {
      index: idx + 1,
      id: f.id,
      label: `胎儿 #${idx + 1}`,
      positionText: f.position || '头位 · LOA',
      presentation,
      sex: f.sex || '未知',
      x: u3Round1(slot.x),
      y: u3Round1(cy),
      z: u3Round1(slot.z),
      radiusNorm: u3Round1(fetalRadiusNorm),
      head: {
        x: u3Round1(slot.x + headOffset.x),
        y: u3Round1(cy + headOffset.y),
        z: u3Round1(slot.z + headOffset.z)
      },
      rump: {
        x: u3Round1(slot.x - headOffset.x * 0.85),
        y: u3Round1(cy - headOffset.y * 0.85),
        z: u3Round1(slot.z - headOffset.z * 0.5)
      },
      weightG: singleFetusVolMl,
      engaged: idx === 0 && station >= 0
    };
  });

  const crowdingRaw = isPreg
    ? u3Clamp(
        (week / 40) * 52 +
          (fetuses.length - 1) * 18 +
          (bio.amnion.ruptured ? 18 : 0) +
          (occupancyRatio > 80 ? (occupancyRatio - 80) * 0.8 : 0),
        6,
        100
      )
    : 0;
  const crowdingIndex = Math.round(crowdingRaw);
  const bishop = calcBishopScore(bio.cervix, station);
  const cervicalSealStage =
    bio.cervix.dilationCm >= 1
      ? `已扩张 ${bio.cervix.dilationCm} cm`
      : !bio.cervix.mucusPlugIntact
        ? '黏液栓松动/脱落'
        : bio.cervix.softness >= 50
          ? '软化缩短中'
          : '紧闭完整';

  return {
    isPreg,
    week: u3Round1(week),
    dimensions: { lengthCm, widthCm, apDepthCm, rx: u3Round1(rx), ry: u3Round1(ry), rz: u3Round1(rz) },
    cavityVolumeMl,
    effectiveFluidMl,
    placentaVolMl,
    totalFetalVolMl,
    occupiedVolumeMl,
    occupancyRatio,
    fluidLevelY,
    crowdingIndex,
    station,
    bishop,
    cervicalSealStage,
    placenta3D,
    fetalNodes,
    dystocia,
    amnionRuptured: bio.amnion.ruptured,
    dilationCm: bio.cervix.dilationCm
  };
}

// Rotate a local fetal coordinate into cavity orientation according to vertex / breech / transverse
function orientFetalPoint(lx, ly, lz, presentation, facing = 1) {
  if (presentation === 'breech') {
    // Flip vertically (head up at fundus, buttocks down toward cervix)
    return [lx * facing, -ly, lz];
  }
  if (presentation === 'transverse') {
    // Rotate 90 deg in XY plane
    return [ly * facing, -lx, lz];
  }
  // Vertex (head down toward pelvic inlet)
  return [lx * facing, ly, lz];
}

export function mountUterus3DViewer(container, profile) {
  const data = computeUterus3D(profile);
  const wrap = document.createElement('div');
  wrap.className = 'pg-u3d-wrap';

  const state = {
    yaw: 0.48,
    pitch: 0.14,
    zoom: 1.04,
    showMyometrium: true,
    showFluid: true,
    showPlacenta: true,
    showPelvis: true,
    dragging: false,
    lastX: 0,
    lastY: 0
  };

  const toolbar = document.createElement('div');
  toolbar.className = 'pg-u3d-toolbar';

  const makePreset = (label, yaw, pitch) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pg-u3d-btn';
    btn.textContent = label;
    btn.addEventListener('click', () => {
      state.yaw = yaw;
      state.pitch = pitch;
      draw();
    });
    return btn;
  };

  const makeToggle = (label, key) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pg-u3d-btn' + (state[key] ? ' is-on' : '');
    btn.textContent = label;
    btn.addEventListener('click', () => {
      state[key] = !state[key];
      btn.classList.toggle('is-on', state[key]);
      draw();
    });
    return btn;
  };

  const zoomIn = document.createElement('button');
  zoomIn.type = 'button';
  zoomIn.className = 'pg-u3d-btn';
  zoomIn.textContent = '＋';
  zoomIn.addEventListener('click', () => {
    state.zoom = u3Clamp(state.zoom + 0.14, 0.7, 1.55);
    draw();
  });

  const zoomOut = document.createElement('button');
  zoomOut.type = 'button';
  zoomOut.className = 'pg-u3d-btn';
  zoomOut.textContent = '－';
  zoomOut.addEventListener('click', () => {
    state.zoom = u3Clamp(state.zoom - 0.14, 0.7, 1.55);
    draw();
  });

  toolbar.append(
    makePreset('斜45°立体', 0.48, 0.14),
    makePreset('正中矢状面', 1.48, 0.05),
    makePreset('正面冠状面', 0.0, 0.06),
    makePreset('盆腔俯视', 0.2, 0.92),
    makeToggle('肌层剖面', 'showMyometrium'),
    makeToggle('羊膜羊水', 'showFluid'),
    makeToggle('胎盘脐带', 'showPlacenta'),
    makeToggle('骨盆参考环', 'showPelvis'),
    zoomOut,
    zoomIn
  );

  const canvas = document.createElement('canvas');
  canvas.className = 'pg-u3d-canvas';
  canvas.width = 600;
  canvas.height = 380;
  canvas.setAttribute('aria-label', '真人解剖比例三维子宫空间交互视图');

  const caption = document.createElement('small');
  caption.className = 'pg-u3d-caption';
  caption.textContent = '拖拽画布 360° 旋转真人解剖三维视角 · 支持矢状/冠状/俯视剖面切换';

  wrap.append(toolbar, canvas, caption);
  container.append(wrap);

  const ctx = canvas.getContext('2d');

  function getThemeColors() {
    const cs = getComputedStyle(container.closest('.pg-panel') || document.documentElement);
    return {
      text: cs.getPropertyValue('--pg-text').trim() || '#e2e0e8',
      muted: cs.getPropertyValue('--pg-muted').trim() || '#9a96a8',
      accent: cs.getPropertyValue('--pg-accent').trim() || '#c8a882',
      fluid: cs.getPropertyValue('--pg-chart-fluid').trim() || '#4aa8a8',
      alert: cs.getPropertyValue('--pg-alert').trim() || '#c95c5c',
      watch: cs.getPropertyValue('--pg-watch').trim() || '#d99b38'
    };
  }

  function rotPoint(x, y, z) {
    // Slight realistic uterine anteversion (~10 deg forward tilt)
    const tilt = 0.15;
    const yt = y * Math.cos(tilt) - z * Math.sin(tilt);
    const zt = y * Math.sin(tilt) + z * Math.cos(tilt);

    const cy = Math.cos(state.yaw);
    const sy = Math.sin(state.yaw);
    const x1 = x * cy - zt * sy;
    const z1 = x * sy + zt * cy;

    const cp = Math.cos(state.pitch);
    const sp = Math.sin(state.pitch);
    const y2 = yt * cp - z1 * sp;
    const z2 = yt * sp + z1 * cp;
    return { x: x1, y: y2, z: z2 };
  }

  function project(x, y, z) {
    const r = rotPoint(x, y, z);
    const fov = 3.6;
    const scale = (fov / (fov - r.z * 0.52)) * 124 * state.zoom;
    return {
      sx: canvas.width * 0.5 + r.x * scale,
      sy: canvas.height * 0.52 - r.y * scale,
      z: r.z,
      scale
    };
  }

  // Draw a soft anatomically lit 3D sphere (fetal head, trunk segments, joints)
  function drawShadedSphere(sx, sy, rad, lightRgb, midRgb, darkRgb, alpha = 0.96) {
    if (rad < 1.2) return;
    const g = ctx.createRadialGradient(
      sx - rad * 0.34,
      sy - rad * 0.34,
      rad * 0.08,
      sx,
      sy,
      rad
    );
    g.addColorStop(0, `rgba(${lightRgb}, ${alpha})`);
    g.addColorStop(0.55, `rgba(${midRgb}, ${alpha})`);
    g.addColorStop(1, `rgba(${darkRgb}, ${alpha})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw an anatomical tapered limb/capsule between two projected 3D points
  function drawAnatomicalLimb(p1, p2, r1, r2, midRgb, darkRgb) {
    const dx = p2.sx - p1.sx;
    const dy = p2.sy - p1.sy;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) {
      drawShadedSphere(p1.sx, p1.sy, Math.max(r1, r2), '248, 224, 212', midRgb, darkRgb, 0.94);
      return;
    }
    const nx = -dy / dist;
    const ny = dx / dist;
    const grad = ctx.createLinearGradient(
      p1.sx - nx * r1,
      p1.sy - ny * r1,
      p1.sx + nx * r1,
      p1.sy + ny * r1
    );
    grad.addColorStop(0, `rgba(248, 224, 212, 0.94)`);
    grad.addColorStop(0.5, `rgba(${midRgb}, 0.95)`);
    grad.addColorStop(1, `rgba(${darkRgb}, 0.95)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(p1.sx + nx * r1, p1.sy + ny * r1);
    ctx.lineTo(p2.sx + nx * r2, p2.sy + ny * r2);
    ctx.lineTo(p2.sx - nx * r2, p2.sy - ny * r2);
    ctx.lineTo(p1.sx - nx * r1, p1.sy - ny * r1);
    ctx.closePath();
    ctx.fill();
    drawShadedSphere(p1.sx, p1.sy, r1, '248, 224, 212', midRgb, darkRgb, 0.94);
    drawShadedSphere(p2.sx, p2.sy, r2, '248, 224, 212', midRgb, darkRgb, 0.94);
  }

  function draw() {
    if (!ctx) return;
    const C = getThemeColors();
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const maxR = Math.max(data.dimensions.rx, data.dimensions.ry, data.dimensions.rz, 1);
    const ax = (data.dimensions.rx / maxR) * 0.88;
    const ay = (data.dimensions.ry / maxR) * 1.08;
    const az = (data.dimensions.rz / maxR) * 0.86;

    // 1. Pelvic inlet anatomical reference ring (骨盆入口平面)
    if (state.showPelvis) {
      const dys = data.dystocia;
      const pelvisScale = u3Clamp((dys?.maternal?.pelvicInletApCm || 11.2) / 11.2, 0.76, 1.22);
      const pelvColor =
        dys?.level === 'critical' || dys?.level === 'high'
          ? C.alert
          : dys?.level === 'moderate'
            ? C.watch
            : C.muted;
      ctx.save();
      ctx.strokeStyle = pelvColor;
      ctx.globalAlpha = dys?.willDystocia ? 0.82 : 0.42;
      ctx.lineWidth = dys?.willDystocia ? 2.2 : 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      const pelvY = -ay * 0.66;
      for (let i = 0; i <= 40; i++) {
        const ang = (i / 40) * Math.PI * 2;
        const pt = project(Math.cos(ang) * ax * 1.14 * pelvisScale, pelvY, Math.sin(ang) * az * 1.04 * pelvisScale);
        if (i === 0) ctx.moveTo(pt.sx, pt.sy);
        else ctx.lineTo(pt.sx, pt.sy);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      const pTag = project(ax * 1.16 * pelvisScale, pelvY, 0);
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = pelvColor;
      ctx.font = '10.5px system-ui, sans-serif';
      ctx.fillText(`骨盆入口 ${dys?.maternal?.pelvicInletApCm || 11.2}cm`, pTag.sx + 4, pTag.sy + 3);
      ctx.restore();
    }

    // 2. Anatomical Pear-Shaped Uterus Myometrium Cutaway (back half opaque shaded, front half subtle translucent glass)
    const backQuads = [];
    const frontQuads = [];
    if (state.showMyometrium) {
      const vSteps = 18;
      const uSteps = 28;
      const lightDir = { x: -0.45, y: 0.55, z: 0.7 };
      for (let iv = 0; iv < vSteps; iv++) {
        const v0 = -1 + (iv / vSteps) * 2;
        const v1 = -1 + ((iv + 1) / vSteps) * 2;
        const r0 = uterusProfileRadius(v0, data.isPreg, data.dilationCm);
        const r1 = uterusProfileRadius(v1, data.isPreg, data.dilationCm);
        for (let iu = 0; iu < uSteps; iu++) {
          const a0 = (iu / uSteps) * Math.PI * 2;
          const a1 = ((iu + 1) / uSteps) * Math.PI * 2;

          const p00 = project(Math.cos(a0) * r0 * ax, v0 * ay, Math.sin(a0) * r0 * az);
          const p10 = project(Math.cos(a1) * r0 * ax, v0 * ay, Math.sin(a1) * r0 * az);
          const p11 = project(Math.cos(a1) * r1 * ax, v1 * ay, Math.sin(a1) * r1 * az);
          const p01 = project(Math.cos(a0) * r1 * ax, v1 * ay, Math.sin(a0) * r1 * az);
          const zMid = (p00.z + p10.z + p11.z + p01.z) * 0.25;

          // Approximate rotated normal for Lambertian tissue shading
          const aMid = (a0 + a1) * 0.5;
          const vMid = (v0 + v1) * 0.5;
          const rn = rotPoint(Math.cos(aMid), vMid * 0.35, Math.sin(aMid));
          const len = Math.hypot(rn.x, rn.y, rn.z) || 1;
          const ndl = Math.max(0, (rn.x / len) * lightDir.x + (rn.y / len) * lightDir.y + (rn.z / len) * lightDir.z);

          const quad = { pts: [p00, p10, p11, p01], z: zMid, ndl, isCervix: vMid < -0.72 };
          if (zMid < 0) backQuads.push(quad);
          else frontQuads.push(quad);
        }
      }

      // Draw inner endometrial / myometrial back wall first
      backQuads.sort((a, b) => a.z - b.z);
      for (const q of backQuads) {
        const shade = Math.round(108 + q.ndl * 72);
        const rCol = q.isCervix ? Math.round(138 + q.ndl * 55) : Math.round(158 + q.ndl * 58);
        const gCol = Math.round(68 + q.ndl * 48);
        const bCol = Math.round(80 + q.ndl * 46);
        ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, 0.34)`;
        ctx.strokeStyle = `rgba(${shade + 40}, ${gCol + 20}, ${bCol + 24}, 0.10)`;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(q.pts[0].sx, q.pts[0].sy);
        ctx.lineTo(q.pts[1].sx, q.pts[1].sy);
        ctx.lineTo(q.pts[2].sx, q.pts[2].sy);
        ctx.lineTo(q.pts[3].sx, q.pts[3].sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Subtle bilateral fallopian tube / round ligament cornual landmarks
      for (const side of [-1, 1]) {
        const c0 = project(side * ax * 0.74, ay * 0.68, 0);
        const c1 = project(side * ax * 1.08, ay * 0.78, -az * 0.14);
        const c2 = project(side * ax * 1.24, ay * 0.62, -az * 0.22);
        ctx.save();
        ctx.strokeStyle = 'rgba(186, 108, 118, 0.45)';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(c0.sx, c0.sy);
        ctx.quadraticCurveTo(c1.sx, c1.sy, c2.sx, c2.sy);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Depth-sorted internal anatomical structures: Placenta, Helical Umbilical Cord, Articulated Human Fetuses
    const internalDrawables = [];

    // 3a. Curved anatomical discoid placenta
    let placentaAnchor3D = null;
    if (state.showPlacenta && data.placenta3D) {
      const p3 = data.placenta3D;
      const wallRad = uterusProfileRadius(p3.y, data.isPreg, data.dilationCm) * 0.92;
      const px = p3.x * ax * wallRad;
      const py = p3.y * ay;
      const pz = p3.z * az * wallRad;
      placentaAnchor3D = { x: px, y: py, z: pz };
      const pProj = project(px, py, pz);

      internalDrawables.push({
        z: pProj.z,
        render: () => {
          const rad = p3.radiusNorm * pProj.scale * 0.56;
          ctx.save();
          // Outer dark crimson chorionic base
          const g = ctx.createRadialGradient(pProj.sx - rad * 0.25, pProj.sy - rad * 0.2, rad * 0.1, pProj.sx, pProj.sy, rad);
          g.addColorStop(0, 'rgba(196, 78, 92, 0.88)');
          g.addColorStop(0.65, 'rgba(148, 46, 62, 0.85)');
          g.addColorStop(1, 'rgba(98, 28, 42, 0.76)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(pProj.sx, pProj.sy, rad, rad * 0.64, 0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(232, 130, 142, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          // Subtle cotyledon lobules
          ctx.fillStyle = 'rgba(224, 118, 130, 0.22)';
          for (let k = 0; k < 5; k++) {
            const ang = (k / 5) * Math.PI * 2 + 0.4;
            ctx.beginPath();
            ctx.arc(pProj.sx + Math.cos(ang) * rad * 0.36, pProj.sy + Math.sin(ang) * rad * 0.22, rad * 0.22, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = C.text;
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.fillText(`胎盘 (${p3.wallLabel} · ${p3.weightG}g)`, pProj.sx - 44, pProj.sy - rad * 0.72);
          ctx.restore();
        }
      });
    }

    // 3b. Articulated Lifelike 3D Human Fetus + Helical Umbilical Cord
    for (const f of data.fetalNodes) {
      const fScale = f.radiusNorm * (data.fetalNodes.length > 1 ? 0.95 : 1.22);
      const facing = f.index % 2 === 1 ? 1 : -1;
      const toWorld = (lx, ly, lz) => {
        const [ox, oy, oz] = orientFetalPoint(lx * fScale, ly * fScale, lz * fScale, f.presentation, facing);
        return {
          x: (f.x * ax) + ox * ax * 1.15,
          y: (f.y * ay) + oy * ay * 0.95,
          z: (f.z * az) + oz * az * 1.15
        };
      };

      // Anatomical human flexed fetal joint skeleton (vertex default: head at -y, spine arched at -x, limbs curled at +x)
      const headW = toWorld(0.06, -0.78, 0.08);
      const faceW = toWorld(0.28, -0.72, 0.24);
      const neckW = toWorld(-0.08, -0.46, 0.02);
      const chestW = toWorld(-0.22, -0.16, 0.0);
      const abdomenW = toWorld(0.02, 0.14, 0.08);
      const pelvisW = toWorld(-0.18, 0.48, -0.02);

      // Flexed arms (shoulder -> elbow -> hand near chin/chest)
      const shLW = toWorld(-0.08, -0.26, 0.24);
      const elLW = toWorld(0.18, -0.14, 0.28);
      const haLW = toWorld(0.26, -0.42, 0.18);

      const shRW = toWorld(-0.08, -0.26, -0.24);
      const elRW = toWorld(0.18, -0.14, -0.26);
      const haRW = toWorld(0.24, -0.4, -0.14);

      // Flexed legs (hip -> knee -> foot tucked in front of pelvis)
      const hipLW = toWorld(-0.1, 0.44, 0.2);
      const kneeLW = toWorld(0.32, 0.26, 0.26);
      const footLW = toWorld(0.12, 0.54, 0.14);

      const hipRW = toWorld(-0.1, 0.44, -0.2);
      const kneeRW = toWorld(0.32, 0.28, -0.24);
      const footRW = toWorld(0.12, 0.56, -0.12);

      // Helical 3D Umbilical Cord from placenta to fetal abdomen
      if (state.showPlacenta && placentaAnchor3D) {
        const steps = 22;
        const cordPts = [];
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const bx = placentaAnchor3D.x * (1 - t) + abdomenW.x * t + Math.sin(t * Math.PI) * 0.16 * facing;
          const by = placentaAnchor3D.y * (1 - t) + abdomenW.y * t - Math.sin(t * Math.PI) * 0.08;
          const bz = placentaAnchor3D.z * (1 - t) + abdomenW.z * t + Math.sin(t * Math.PI * 5) * 0.04;
          cordPts.push(project(bx, by, bz));
        }
        const zAvg = cordPts.reduce((acc, p) => acc + p.z, 0) / cordPts.length;
        internalDrawables.push({
          z: zAvg - 0.04,
          render: () => {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.strokeStyle = 'rgba(204, 152, 162, 0.86)';
            ctx.lineWidth = 4.2;
            ctx.beginPath();
            cordPts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.sx, pt.sy) : ctx.lineTo(pt.sx, pt.sy)));
            ctx.stroke();
            // Spiral umbilical vein highlight
            ctx.strokeStyle = 'rgba(130, 158, 210, 0.68)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }
        });
      }

      // Project fetal joints and sort parts by Z depth
      const P = {
        head: project(headW.x, headW.y, headW.z),
        face: project(faceW.x, faceW.y, faceW.z),
        neck: project(neckW.x, neckW.y, neckW.z),
        chest: project(chestW.x, chestW.y, chestW.z),
        abdomen: project(abdomenW.x, abdomenW.y, abdomenW.z),
        pelvis: project(pelvisW.x, pelvisW.y, pelvisW.z),
        shL: project(shLW.x, shLW.y, shLW.z),
        elL: project(elLW.x, elLW.y, elLW.z),
        haL: project(haLW.x, haLW.y, haLW.z),
        shR: project(shRW.x, shRW.y, shRW.z),
        elR: project(elRW.x, elRW.y, elRW.z),
        haR: project(haRW.x, haRW.y, haRW.z),
        hipL: project(hipLW.x, hipLW.y, hipLW.z),
        kneeL: project(kneeLW.x, kneeLW.y, kneeLW.z),
        footL: project(footLW.x, footLW.y, footLW.z),
        hipR: project(hipRW.x, hipRW.y, hipRW.z),
        kneeR: project(kneeRW.x, kneeRW.y, kneeRW.z),
        footR: project(footRW.x, footRW.y, footRW.z)
      };

      const unit = fScale * P.chest.scale * 0.42;
      const skinLight = '248, 224, 210';
      const skinMid = '226, 184, 166';
      const skinDark = '166, 118, 104';
      const limbMid = '218, 174, 156';
      const limbDark = '154, 108, 96';

      // Push each anatomical body segment into depth-sorted drawables
      internalDrawables.push(
        // Far & near arms
        {
          z: (P.shR.z + P.elR.z) * 0.5,
          render: () => {
            drawAnatomicalLimb(P.shR, P.elR, unit * 0.24, unit * 0.2, limbMid, limbDark);
            drawAnatomicalLimb(P.elR, P.haR, unit * 0.19, unit * 0.15, limbMid, limbDark);
          }
        },
        {
          z: (P.shL.z + P.elL.z) * 0.5,
          render: () => {
            drawAnatomicalLimb(P.shL, P.elL, unit * 0.24, unit * 0.2, limbMid, limbDark);
            drawAnatomicalLimb(P.elL, P.haL, unit * 0.19, unit * 0.15, limbMid, limbDark);
          }
        },
        // Far & near flexed legs
        {
          z: (P.hipR.z + P.kneeR.z) * 0.5,
          render: () => {
            drawAnatomicalLimb(P.hipR, P.kneeR, unit * 0.3, unit * 0.23, limbMid, limbDark);
            drawAnatomicalLimb(P.kneeR, P.footR, unit * 0.21, unit * 0.16, limbMid, limbDark);
          }
        },
        {
          z: (P.hipL.z + P.kneeL.z) * 0.5,
          render: () => {
            drawAnatomicalLimb(P.hipL, P.kneeL, unit * 0.3, unit * 0.23, limbMid, limbDark);
            drawAnatomicalLimb(P.kneeL, P.footL, unit * 0.21, unit * 0.16, limbMid, limbDark);
          }
        },
        // Pelvis / buttocks
        {
          z: P.pelvis.z,
          render: () => drawShadedSphere(P.pelvis.sx, P.pelvis.sy, unit * 0.56, skinLight, skinMid, skinDark)
        },
        // Curved abdomen & thorax torso
        {
          z: P.abdomen.z,
          render: () => {
            drawAnatomicalLimb(P.pelvis, P.abdomen, unit * 0.52, unit * 0.58, skinMid, skinDark);
            drawShadedSphere(P.abdomen.sx, P.abdomen.sy, unit * 0.6, skinLight, skinMid, skinDark);
          }
        },
        {
          z: P.chest.z,
          render: () => {
            drawAnatomicalLimb(P.abdomen, P.chest, unit * 0.56, unit * 0.54, skinMid, skinDark);
            drawShadedSphere(P.chest.sx, P.chest.sy, unit * 0.55, skinLight, skinMid, skinDark);
            drawAnatomicalLimb(P.chest, P.neck, unit * 0.42, unit * 0.32, skinMid, skinDark);
          }
        },
        // Cranial vault + facial profile
        {
          z: P.head.z + 0.02,
          render: () => {
            const headR = unit * (data.week < 14 ? 0.72 : 0.64);
            drawShadedSphere(P.head.sx, P.head.sy, headR, skinLight, skinMid, skinDark);
            // Subtle facial profile / jaw contour
            drawShadedSphere(P.face.sx, P.face.sy, headR * 0.44, skinLight, skinMid, skinDark, 0.9);
            // Closed fetal eyelid line for realistic human cue
            ctx.save();
            ctx.strokeStyle = 'rgba(118, 76, 66, 0.58)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(P.face.sx, P.face.sy - headR * 0.06, headR * 0.14, 0.2, Math.PI - 0.2);
            ctx.stroke();
            ctx.restore();
            // Label
            ctx.save();
            ctx.fillStyle = C.text;
            ctx.font = 'bold 11px system-ui, sans-serif';
            const posLabel = f.presentation === 'vertex' ? '头位' : f.presentation === 'breech' ? '臀位' : '横位';
            ctx.fillText(`${f.label} · ${posLabel}`, P.chest.sx + unit * 0.78, P.chest.sy);
            ctx.restore();
          }
        }
      );
    }

    internalDrawables.sort((a, b) => a.z - b.z);
    for (const d of internalDrawables) d.render();

    // 4. Translucent Amniotic Fluid Level & Sac Sheen (in front of fetus for realistic immersion)
    if (state.showFluid && data.isPreg && data.effectiveFluidMl > 0) {
      const fy = u3Clamp(data.fluidLevelY, -0.68, 0.74);
      const rF = uterusProfileRadius(fy, data.isPreg, data.dilationCm) * 0.92;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const ang = (i / 40) * Math.PI * 2;
        const pt = project(Math.cos(ang) * rF * ax, fy * ay, Math.sin(ang) * rF * az);
        if (i === 0) ctx.moveTo(pt.sx, pt.sy);
        else ctx.lineTo(pt.sx, pt.sy);
      }
      ctx.closePath();
      ctx.fillStyle = data.amnionRuptured ? C.watch : C.fluid;
      ctx.globalAlpha = 0.14;
      ctx.fill();
      ctx.strokeStyle = data.amnionRuptured ? C.watch : C.fluid;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Front Translucent Myometrium Rim (anatomical cutaway glass sheen)
    if (state.showMyometrium) {
      frontQuads.sort((a, b) => a.z - b.z);
      for (const q of frontQuads) {
        // Rim highlight stronger near silhouette edges, very transparent in center so fetus stays crisp
        const edgeFactor = Math.max(0.03, 0.2 - q.ndl * 0.14);
        ctx.fillStyle = `rgba(205, 118, 130, ${edgeFactor.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(q.pts[0].sx, q.pts[0].sy);
        ctx.lineTo(q.pts[1].sx, q.pts[1].sy);
        ctx.lineTo(q.pts[2].sx, q.pts[2].sy);
        ctx.lineTo(q.pts[3].sx, q.pts[3].sy);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 6. Cervical canal & internal/external os callout at bottom
    {
      const osTop = project(0, -ay * 0.76, 0);
      const osBot = project(0, -ay * 1.0, 0);
      const dilR = 6 + (data.dilationCm || 0) * 1.45;
      ctx.save();
      ctx.strokeStyle = data.dilationCm >= 1 ? C.alert : 'rgba(218, 134, 146, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(osTop.sx, osTop.sy, dilR, dilR * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(osBot.sx, osBot.sy, dilR * 0.85, dilR * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = C.text;
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(`宫颈管 · ${data.cervicalSealStage}`, osBot.sx + dilR + 8, osBot.sy + 4);
      ctx.restore();
    }

    // 7. Corner anatomical telemetry overlay
    ctx.save();
    ctx.fillStyle = C.muted;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`宫腔 ${data.dimensions.lengthCm}×${data.dimensions.widthCm}×${data.dimensions.apDepthCm} cm · 容积 ${data.cavityVolumeMl} mL`, 12, 20);
    ctx.fillText(`拥挤度 ${data.crowdingIndex}% · 先露 Station ${data.station >= 0 ? '+' + data.station : data.station} · Bishop ${data.bishop} 分`, 12, 36);
    if (data.isPreg && data.dystocia?.applicable) {
      const d = data.dystocia;
      ctx.fillStyle = d.willDystocia ? C.alert : d.level === 'moderate' ? C.watch : C.text;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(`母胎评估：BPD ${d.fetal.bpdCm}cm / 胎重 ${d.fetal.efwG}g vs 骨盆入口 ${d.maternal.pelvicInletApCm}cm → ${d.verdictLabel}`, 12, 53);
    }
    if (!data.isPreg) {
      ctx.fillStyle = C.text;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText('当前非妊娠态（真人梨形子宫 3D 剖面）', canvas.width * 0.5 - 118, canvas.height * 0.52);
    }
    ctx.restore();
  }

  canvas.addEventListener('pointerdown', e => {
    state.dragging = true;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!state.dragging) return;
    const dx = e.clientX - state.lastX;
    const dy = e.clientY - state.lastY;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    state.yaw += dx * 0.01;
    state.pitch = u3Clamp(state.pitch + dy * 0.008, -1.1, 1.15);
    draw();
  });
  const stopDrag = () => { state.dragging = false; };
  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);

  draw();
  return { data, redraw: draw };
}
