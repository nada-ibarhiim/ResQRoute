const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');
const HW = require('../js/hardware.js');

test('PRNG rand(seed) is deterministic', () => {
  const r1 = E.rand(42);
  const r2 = E.rand(42);
  for (let i = 0; i < 20; i++) {
    assert.equal(r1(), r2());
  }
});

test('Solo robot traversal completes in >= L seconds without conflicts', () => {
  const w = E.world(1, 0.05);
  const soloU = E.run('urgent_first', w, {}, 0);
  const soloN = E.run('urgent_first', w, {}, 1);
  assert.ok(soloU.done[0] >= E.L && soloU.done[0] <= 600);
  assert.ok(soloN.done[1] >= E.L && soloN.done[1] <= 600);
  assert.equal(soloU.conflicts, 0);
  assert.equal(soloN.conflicts, 0);
});

test('PathGuard dramatically reduces head-on conflicts under clean telemetry', () => {
  const { sum } = E.experiment({ rate: 0.08, noise: 0, drop: 0 }, 200);
  const noPrio = sum.find((s) => s.p === 'no_priority');
  const pg = sum.find((s) => s.p === 'pathguard');
  assert.ok(noPrio.head > 20, `Expected high conflict rate for no_priority, got ${noPrio.head}`);
  assert.ok(pg.head < 5 && pg.head < noPrio.head * 0.1, `Expected PathGuard conflicts << no_priority, got ${pg.head}%`);
  assert.ok(pg.urgent < noPrio.urgent, 'PathGuard urgent delay should beat no_priority');
});

test('PathGuard safe reduces conflicts and tail latency under noise and outages', () => {
  const { sum } = E.experiment({ rate: 0.08, noise: 3, drop: 0.08 }, 300);
  const pg = sum.find((s) => s.p === 'pathguard');
  const pgSafe = sum.find((s) => s.p === 'pathguard_safe');
  const noPrio = sum.find((s) => s.p === 'no_priority');
  assert.ok(pgSafe.head <= pg.head, 'PathGuard safe should have <= conflicts than standard PathGuard');
  assert.ok(pgSafe.urgent < noPrio.urgent, 'PathGuard safe should outperform no_priority on urgent delay');
  assert.equal(pgSafe.done, 100);
});

test('Trace frames preserve [posU, posN, t] compatibility and valid corridor bounds', () => {
  const trace = [];
  const w = E.world(7, 0.1);
  const res = E.run('pathguard_safe', w, { noise: 2, drop: 0.05 }, null, trace);
  assert.ok(trace.length > 0);
  for (const frame of trace) {
    assert.ok(frame[0] >= 0 && frame[0] <= E.L);
    assert.ok(frame[1] >= 0 && frame[1] <= E.L);
    assert.ok(frame[2] >= 0 && frame[2] < 600);
  }
  assert.ok(res.done[0] !== null && res.done[1] !== null);
});

test('WebSerial hardware telemetry parser accepts valid ESP32 JSON and rejects malformed lines', () => {
  const valid = HW.parseTelemetryLine('{"id":"N","pos":20.0,"peer":9.5,"yielding":true,"outage":false,"dist_cm":185,"pwm_l":0,"pwm_r":0,"confirmed":false,"state":"YIELDING_IN_BAY"}');
  assert.ok(valid);
  assert.equal(valid.id, 'N');
  assert.equal(valid.pos, 20.0);
  assert.equal(valid.yielding, true);
  assert.equal(valid.state, 'YIELDING_IN_BAY');

  assert.equal(HW.parseTelemetryLine('SYS: booting...'), null);
  assert.equal(HW.parseTelemetryLine('{"id":"X","pos":10}'), null);
  assert.equal(HW.parseTelemetryLine('{bad json'), null);
});
