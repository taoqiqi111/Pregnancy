// Built-in dice pool & conception/fetus deterministic lock engine.
// Supports custom NdM+K formulas, pool locking, and non-overwritable conception locks.

export const DEFAULT_DICE_LIST = [
  { id: 'D100_1', label: '受精判定', expr: '1d100', role: 'conception' },
  { id: 'D100_2', label: '胎数判定', expr: '1d100', role: 'count' },
  { id: 'D100_3', label: '子1 性别', expr: '1d100', role: 'sex_1' },
  { id: 'D100_4', label: '子2 性别', expr: '1d100', role: 'sex_2' },
  { id: 'D100_5', label: '子3 性别', expr: '1d100', role: 'sex_3' },
  { id: 'D100_6', label: '子4 性别', expr: '1d100', role: 'sex_4' },
  { id: 'D5', label: '着床天数 (6–10天)', expr: '1d5+5', role: 'implant' }
];

export function rollExpr(expr) {
  const raw = String(expr || '1d100').trim().toLowerCase();
  const m = raw.match(/^(\d{1,2})d(\d{1,4})([+-]\d{1,4})?$/);
  if (!m) {
    const val = Math.floor(Math.random() * 100) + 1;
    return { expr: '1d100', rolls: [val], mod: 0, total: val };
  }
  const n = Math.max(1, Math.min(20, parseInt(m[1], 10)));
  const sides = Math.max(2, Math.min(1000, parseInt(m[2], 10)));
  const mod = m[3] ? parseInt(m[3], 10) : 0;
  const rolls = [];
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const r = Math.floor(Math.random() * sides) + 1;
    rolls.push(r);
    sum += r;
  }
  return { expr: `${n}d${sides}${mod ? (mod > 0 ? '+' + mod : String(mod)) : ''}`, rolls, mod, total: sum + mod };
}

export function createDiceState() {
  return {
    locked: false,
    pool: DEFAULT_DICE_LIST.map(d => ({ ...d })),
    lastRoll: null,
    history: []
  };
}

export function ensureDiceState(dice) {
  if (!dice || typeof dice !== 'object') return createDiceState();
  if (!Array.isArray(dice.pool) || !dice.pool.length) {
    dice.pool = DEFAULT_DICE_LIST.map(d => ({ ...d }));
  }
  dice.locked = Boolean(dice.locked);
  dice.history ||= [];
  return dice;
}

export function rollPool(diceState, force = false) {
  ensureDiceState(diceState);
  if (diceState.locked && diceState.lastRoll && !force) {
    return diceState.lastRoll;
  }
  const values = {};
  const details = [];
  for (const item of diceState.pool) {
    const res = rollExpr(item.expr);
    values[item.id] = res.total;
    details.push({ id: item.id, label: item.label, expr: res.expr, total: res.total, rolls: res.rolls });
  }
  const packet = {
    ts: Date.now(),
    values,
    details
  };
  diceState.lastRoll = packet;
  diceState.history.push(packet);
  if (diceState.history.length > 30) diceState.history.shift();
  return packet;
}

// Human cycle base conception rate (%) by cycle day
export function cycleBaseConceptionRate(profile) {
  if (!profile || profile.stage !== 'cycle') return 0;
  const len = Math.max(20, Math.min(45, Number(profile.cycleLength) || 28));
  const pDays = Math.max(2, Math.min(8, Number(profile.periodDays) || 5));
  const ovu = Math.max(pDays + 3, len - 14);
  const d = Number(profile.cycleDay) || 1;
  if (d <= pDays) return 2;
  if (d >= ovu - 3 && d <= ovu + 1) return 28; // Peak fertile window
  if (d >= ovu - 5 && d < ovu - 3) return 14;
  return 4;
}

// Deterministic conception, fetal count, sex & implantation resolver using dice pool
export function resolveConception(profile, diceState, protectionFactor = 1.0) {
  ensureDiceState(diceState);
  if (profile.stage === 'pregnancy' || profile.stage === 'labor') {
    return {
      ok: false,
      reason: '角色已处于妊娠或待产状态（已锁定妊娠判定，不会重复受精）。',
      rate: 0
    };
  }
  const baseRate = cycleBaseConceptionRate(profile);
  const effRate = Math.max(0, Math.min(95, Math.round(baseRate * protectionFactor * 10) / 10));
  const packet = rollPool(diceState, false);
  const rConception = packet.values.D100_1 ?? rollExpr('1d100').total;
  const rCount = packet.values.D100_2 ?? rollExpr('1d100').total;
  const implantDays = Math.max(6, Math.min(10, packet.values.D5 ?? rollExpr('1d5+5').total));

  const conceived = rConception <= effRate;
  if (!conceived) {
    return {
      ok: true,
      conceived: false,
      rate: effRate,
      roll: rConception,
      summary: `受精判定未命中：D100_1=${rConception} > 综合受孕率 ${effRate}%（基础 ${baseRate}% × 防护系数 ${protectionFactor}）。`
    };
  }

  // Natural human fetal count distribution: 1-94 singleton, 95-99 twins, 100 triplets
  let count = 1;
  let chorionicity = 'singleton';
  if (rCount >= 100) {
    count = 3;
    chorionicity = 'dcda';
  } else if (rCount >= 95) {
    count = 2;
    chorionicity = rCount >= 98 ? 'mcda' : 'dcda';
  }

  const sexes = [];
  for (let i = 1; i <= count; i++) {
    const key = `D100_${i + 2}`;
    const rv = packet.values[key] ?? rollExpr('1d100').total;
    sexes.push(rv <= 51 ? '男' : '女');
  }

  return {
    ok: true,
    conceived: true,
    rate: effRate,
    roll: rConception,
    countRoll: rCount,
    count,
    chorionicity,
    sexes,
    implantDays,
    summary: `受精命中！D100_1=${rConception} ≤ ${effRate}%；胎数判定 D100_2=${rCount} → ${count}胎（${count === 1 ? '单胎' : chorionicity === 'mcda' ? '单绒双羊' : '双绒双羊'}）；预计着床 ${implantDays} 天（D5=${implantDays}）；基因性别已锁定（待产检解锁显示）。`
  };
}
