import assert from 'node:assert/strict';
import {
  calcAmnioticFluid,
  calcPlacenta,
  calcKlimanEPV,
  calcHadlockEFW,
  calcCRLtoGA
} from '../obstetrics.js';
import { createDiceState, rollPool, resolveConception } from '../dice.js';
import {
  createHumanBio,
  advanceHumanBioTime,
  applyHumanIntervention,
  addDiaryEntry,
  addCognitionEntry,
  dispatchToolCalls,
  HUMAN_TOOL_DEFINITIONS,
  assessDystocia
} from '../human-bio.js';
import { computeUterus3D } from '../uterus-3d.js';
import { detectHost } from '../host-adapter.js';
import { fresh, newProfile, start, advance, nextLabor, prompt } from '../engine.js';
import { captureFloor, rollbackDeleted, restoreFloorFrame } from '../rollback.js';
import { runLocalHeuristicJudge, ensureJudgeConfig, getJudgeKey, runJudgePipeline } from '../judge-api.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

console.log('Running Pregnancy v3.2.1 Automated Test Suite...');

test('Host adapter detects standalone / SillyTavern / TauriTavern / Luker', () => {
  assert.equal(detectHost().id, 'standalone');
  globalThis.Luker = { version: '2.10.0' };
  assert.equal(detectHost().id, 'luker');
  delete globalThis.Luker;
  globalThis.TauriTavern = { version: '2.5.1' };
  assert.equal(detectHost().id, 'tauritavern');
  delete globalThis.TauriTavern;
});

test('Obstetrics placenta & amniotic fluid quantitative models', () => {
  const af32 = calcAmnioticFluid(224, 'brace', 1, 'singleton');
  assert.ok(af32.totalMl > 650 && af32.totalMl < 1100);
  const pl38 = calcPlacenta(266, 1, 'singleton');
  assert.ok(pl38.trimmedP50 > 400 && pl38.trimmedP50 < 600);
  const plTwin = calcPlacenta(252, 2, 'dcda');
  assert.ok(plTwin.trimmedP50 > pl38.trimmedP50 * 1.2);
  const epv = calcKlimanEPV(16, 4, 3);
  assert.ok(epv.volumeMl > 400);
  assert.ok(calcHadlockEFW({ bpd: 9.0, hc: 32.0, ac: 33.0, fl: 7.0 }).weightG > 2500);
  assert.ok(calcCRLtoGA(45).completedDays > 70);
});

test('Deterministic dice pool conception resolution', () => {
  const p = newProfile('测试角色');
  p.cycleDay = 14;
  const d = createDiceState();
  const pkt = rollPool(d, true);
  pkt.values.D100_1 = 5;
  pkt.values.D100_2 = 99;
  d.last = pkt;
  d.locked = true;
  const res = resolveConception(p, d, 1.0);
  assert.equal(res.conceived, true);
  assert.equal(res.count, 2);
  assert.equal(res.sexes.length, 2);
});

test('Human physiology: multi-unit carryMinutes, interventions, ROM closed-form leakage, wardrobe fit', () => {
  const p = newProfile('林晚');
  start(p, 252, 1); // 36 weeks
  p.bio = createHumanBio();
  const r1 = advanceHumanBioTime(p, { hour: 12 }, (prof, n) => advance(prof, n));
  assert.equal(r1.wholeDays, 0);
  assert.equal(p.bio.carryMinutes, 720);
  const r2 = advanceHumanBioTime(p, { hour: 12 }, (prof, n) => advance(prof, n));
  assert.equal(r2.wholeDays, 1);
  assert.equal(p.day, 253);
  assert.ok(p.bio.wardrobe.currentWaistCm > p.bio.wardrobe.prePregnancyWaistCm + 15);

  const ivProg = applyHumanIntervention(p, { key: 'progesterone', days: 7 });
  assert.equal(ivProg.ok, true);
  assert.equal(p.bio.activeInterventions.length, 1);

  const ivRom = applyHumanIntervention(p, { key: 'rupture' });
  assert.equal(ivRom.ok, true);
  assert.equal(p.bio.amnion.ruptured, true);
  advanceHumanBioTime(p, { hour: 6 }, (prof, n) => advance(prof, n));
  assert.ok(p.bio.amnion.leakedMl > 100);

  assert.equal(addDiaryEntry(p, { text: '今天产检一切顺利，胎动很有活力。' }).ok, true);
  assert.equal(addCognitionEntry(p, { method: '产检B超', note: '确认头位且胎心平稳' }).ok, true);
  assert.equal(p.bio.diaries.length, 1);
  assert.equal(p.bio.cognition.length, 1);
});

test('Native Tool Calling dispatcher executes structured tools deterministically', () => {
  assert.ok(HUMAN_TOOL_DEFINITIONS.length >= 5);
  const p = newProfile('苏晴');
  start(p, 200, 1);
  const calls = [
    { function: { name: 'pg_advance_time', arguments: JSON.stringify({ day: 2, hour: 6 }) } },
    { function: { name: 'pg_update_maternal_status', arguments: JSON.stringify({ vitalityDelta: -10, stressDelta: 8 }) } },
    { function: { name: 'pg_write_diary', arguments: JSON.stringify({ text: '晚饭后散步感觉轻松很多。' }) } }
  ];
  const res = dispatchToolCalls(p, calls, { advanceDays: (prof, n) => advance(prof, n) });
  assert.equal(res.length, 3);
  assert.equal(p.day, 202);
  assert.equal(p.bio.diaries.length, 1);
});

test('3D Uterus space geometry, twins crowding, placenta wall & Bishop score', () => {
  const pSingle = newProfile('单胎');
  start(pSingle, 259, 1);
  const u1 = computeUterus3D(pSingle);
  assert.ok(u1.cavityVolumeMl > 3000);
  assert.equal(u1.fetalNodes.length, 1);
  assert.equal(u1.placenta3D.wall, 'posterior');

  const pTwin = newProfile('双胎');
  start(pTwin, 259, 2);
  pTwin.bio.placentaWall = 'anterior';
  const u2 = computeUterus3D(pTwin);
  assert.equal(u2.fetalNodes.length, 2);
  assert.ok(u2.crowdingIndex > u1.crowdingIndex);
  assert.equal(u2.placenta3D.wall, 'anterior');
});

test('Background prompt includes 3D & clinical context, rollback & local judge work', () => {
  const s = fresh();
  const p = newProfile('示例');
  start(p, 210, 1);
  p.known = true;
  s.profiles = [p];
  s.active = p.id;
  const txt = prompt(s);
  assert.ok(txt.includes('三维宫腔与母体状态'));
  assert.ok(txt.includes('产科动态参考'));

  const chat = [{ mes: '第一条', is_user: false }];
  captureFloor(s, chat, 0, 'test');
  nextLabor(p);
  assert.equal(p.stage, 'labor');
  const rb = rollbackDeleted(s, []);
  assert.ok(rb !== null);

  const j = runLocalHeuristicJudge('过了3天后，她用验孕棒测出两条杠。');
  assert.equal(j.daysPassed, 3);
  assert.equal(j.revealedKnown, true);
});

test('Fetal 3D size scales monotonically with gestational week', () => {
  const sizes = [56, 112, 196, 273].map(day => {
    const p = newProfile('成长测试');
    start(p, day, 1);
    return computeUterus3D(p).fetalNodes[0].radiusNorm;
  });
  assert.ok(sizes[0] < sizes[1] && sizes[1] < sizes[2] && sizes[2] < sizes[3], `Expected monotonic growth, got ${sizes}`);
});

test('Automatic maternal-fetal dystocia assessment distinguishes normal vs CPD/transverse high-risk', () => {
  const pOk = newProfile('标准顺产');
  start(pOk, 266, 1); // 38w
  pOk.bio.maternal.heightCm = 166;
  pOk.bio.maternal.pelvisType = 'gynecoid';
  const dOk = assessDystocia(pOk);
  assert.equal(dOk.willDystocia, false);
  assert.equal(dOk.level, 'low');

  const pCpd = newProfile('头盆不称高危');
  start(pCpd, 280, 1); // 40w
  pCpd.bio.maternal.heightCm = 146;
  pCpd.bio.maternal.pelvisType = 'narrow';
  pCpd.fetuses[0].weight = '4250';
  const dCpd = assessDystocia(pCpd);
  assert.equal(dCpd.willDystocia, true);
  assert.ok(dCpd.riskScore >= 75);
  assert.ok(dCpd.inletClearanceCm < 0.4);

  const pTrans = newProfile('横位梗阻');
  start(pTrans, 266, 1);
  pTrans.fetuses[0].position = '横位 (Transverse)';
  const dTrans = assessDystocia(pTrans);
  assert.equal(dTrans.willDystocia, true);
  assert.equal(dTrans.level, 'critical');
});




test('Shared snapshot deduplication and historical edit rollback', () => {
  const s=fresh(), p=newProfile('测试'); start(p,100,1); s.profiles=[p]; s.active=p.id;
  const chat=[{mes:'A'},{mes:'B'},{mes:'C'}]; captureFloor(s,chat,0); captureFloor(s,chat,1);
  assert.equal(Object.keys(s.snapshotPool).length,1); advance(p,7); captureFloor(s,chat,2);
  assert.equal(Object.keys(s.snapshotPool).length,2); chat[1].mes='B edited';
  assert.equal(rollbackDeleted(s,chat).index,1); assert.equal(s.profiles[0].day,100);
});
test('Disabled rollback preserves state and simulated frames survive host reconciliation', () => {
  const s=fresh(), p=newProfile(); start(p,100); s.profiles=[p]; s.active=p.id;
  captureFloor(s,[{mes:'sim'}],0,'模拟AI楼层',true); assert.equal(rollbackDeleted(s,[]),null);
  const c=[{mes:'live'}]; captureFloor(s,c,0); advance(p,7); s.autoRollback=false;
  assert.equal(rollbackDeleted(s,[]).restored,false); assert.equal(s.profiles[0].day,107);
});
test('API key removed from chat configuration and retained locally', () => {
  const cfg=ensureJudgeConfig({channels:[{id:'test',endpoint:'https://example.com',apiKey:'test-key'}]});
  assert.equal(cfg.channels[0].apiKey,undefined); assert.equal(getJudgeKey(cfg.channels[0]),'test-key');
});
test('Local judge does not confuse gestational age or negative statements with new events', () => {
  assert.equal(runLocalHeuristicJudge('目前怀孕18周，验孕棒尚未使用。').daysPassed,0);
  assert.equal(runLocalHeuristicJudge('计划备孕，没有同房。').conceptionEvent,false);
  assert.equal(runLocalHeuristicJudge('提及分娩计划').advanceLabor,false);
});
test('Multi-tool updates do not overwrite one another', () => {
  const p=newProfile(); start(p,120);
  dispatchToolCalls(p,[{name:'pg_advance_time',arguments:{hour:3}},{name:'pg_write_diary',arguments:{text:'测试',note:'测试'}}],{advanceDays:advance});
  assert.equal(p.bio.totalMinutesPassed,180);
});
const abort = new AbortController(); abort.abort();
await assert.rejects(runJudgePipeline({state:fresh(),profile:newProfile(),messageText:'次日',applyActions:{},signal:abort.signal}));
console.log('  [PASS] Aborted judge rejects without applying state');
console.log('All 15 test suites passed!');
