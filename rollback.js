// Stable floor identity & per-floor historical snapshot manager.
// Snapshot stores the exact state BEFORE a floor (for auto-rollback on MESSAGE_DELETED)
// plus a human-readable snapshot summary and per-floor judge exclusion flag.

const clone = x => JSON.parse(JSON.stringify(x));

export function floorId(message, create = false) {
  if (!message) return null;
  if (!message.extra && create) message.extra = {};
  if (create && message.extra && !message.extra.pregnancyFloorId) {
    message.extra.pregnancyFloorId =
      globalThis.crypto?.randomUUID?.() ||
      Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
  return message.extra?.pregnancyFloorId || null;
}

export function isFloorExcluded(s, id) {
  return Array.isArray(s.excludedFloors) && s.excludedFloors.includes(id);
}

export function toggleFloorExcluded(s, id) {
  s.excludedFloors ||= [];
  if (s.excludedFloors.includes(id)) {
    s.excludedFloors = s.excludedFloors.filter(x => x !== id);
    return false;
  }
  s.excludedFloors.push(id);
  return true;
}

const floorSignature = m => JSON.stringify([m?.swipe_id ?? 0, m?.mes ?? '']);
const MAX_FLOORS = 500;
const normalizedFloorStates = new WeakSet();
function pruneFloorPool(s) {
  const used = new Set(s.floorFrames.map(f => f.ref));
  for (const key of Object.keys(s.snapshotPool)) if (!used.has(key)) delete s.snapshotPool[key];
}
function internFloorState(s, data) {
  const ref = s.floorFrames.at(-1)?.ref;
  if (ref && JSON.stringify(s.snapshotPool[ref]) === JSON.stringify(data)) return ref;
  const key = String(++s.snapshotSeq);
  s.snapshotPool[key] = clone(data);
  return key;
}
export function normalizeFloorFrames(s) {
  if(normalizedFloorStates.has(s)) return s;
  if (!Array.isArray(s.floorFrames)) s.floorFrames = [];
  if (!s.snapshotPool || typeof s.snapshotPool !== 'object') s.snapshotPool = {};
  s.snapshotSeq = Math.max(Number(s.snapshotSeq) || 0, ...Object.keys(s.snapshotPool).map(x => Number(x) || 0));
  const legacy = s.floorFrames;
  if (legacy.some(f => !f.ref || !s.snapshotPool[f.ref])) {
    s.floorFrames = [];
    for (const f of legacy) {
      if (!f?.id) continue;
      if (f.ref && s.snapshotPool[f.ref]) { s.floorFrames.push(f); continue; }
      if (!Array.isArray(f.profiles)) continue;
      const ref = internFloorState(s, {profiles:f.profiles, active:f.active, dice:f.dice || null});
      const {profiles, active, history, processed, dice, ...meta} = f;
      s.floorFrames.push({...meta, ref, signature:null, simulated:meta.simulated || meta.note === '模拟AI楼层'});
    }
  }
  s.floorFrames = s.floorFrames.slice(-MAX_FLOORS);
  pruneFloorPool(s);
  s.autoRollback ??= true;
  normalizedFloorStates.add(s);
  return s;
}
export function captureFloor(s, chat, index, summaryNote = '', simulated = false) {
  const m = chat?.[index];
  if (!m || m.is_user || m.is_system) return false;
  normalizeFloorFrames(s);
  const id = floorId(m, true);
  if (s.floorFrames.some(f => f.id === id)) return false;
  const p = s.profiles.find(x => x.id === s.active);
  const label = p ? `${p.name} · ${p.stage === 'cycle' ? '周期D'+p.cycleDay : p.stage === 'postpartum' ? '产后D'+p.postpartum : Math.floor(p.day/7)+'w+'+(p.day%7)+'d'}` : '空档案';
  const ref = internFloorState(s, {profiles:s.profiles, active:s.active, dice:s.dice || null});
  s.floorFrames.push({id,index,ref,label,signature:floorSignature(m),simulated,ts:new Date().toLocaleTimeString(),note:summaryNote || String(m.mes || '').slice(0,42)});
  if (s.floorFrames.length > MAX_FLOORS) s.floorFrames.shift();
  pruneFloorPool(s);
  return true;
}
export function restoreFloorFrame(s, frameIndex, restoreState = true) {
  normalizeFloorFrames(s);
  const f = s.floorFrames[frameIndex];
  if (!f) return null;
  const data = s.snapshotPool[f.ref];
  if (!data) return null;
  if (restoreState) {
    s.profiles = clone(data.profiles);
    s.active = data.active;
    if (data.dice) s.dice = clone(data.dice);
    s.history = [];
    s.processed = [];
  }
  const removed = s.floorFrames.length - frameIndex;
  const invalid = new Set(s.floorFrames.slice(frameIndex).map(x=>x.id));
  s.excludedFloors = (s.excludedFloors || []).filter(id=>!invalid.has(id));
  s.floorFrames.splice(frameIndex);
  pruneFloorPool(s);
  return s.lastRollback = {index:f.index,removed,restored:restoreState};
}
export function rollbackDeleted(s, chat) {
  if (!Array.isArray(chat)) return null;
  normalizeFloorFrames(s);
  const live = new Map(chat.map(m=>[floorId(m),m]).filter(([id])=>id));
  const first = s.floorFrames.findIndex(f=>!f.simulated && (!live.has(f.id) || (f.signature != null && f.signature !== floorSignature(live.get(f.id)))));
  return first < 0 ? null : restoreFloorFrame(s, first, s.autoRollback !== false);
}
