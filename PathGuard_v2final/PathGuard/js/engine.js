(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PathGuardEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const L = 30;
  const SAFE = new Set([0, 10, 20, 30]);
  const MAX_STEPS = 600;

  const POL = [
    ['no_priority', 'No priority'],
    ['urgent_first', 'Urgent first'],
    ['pathguard', 'PathGuard'],
    ['pathguard_safe', 'PathGuard safe']
  ];

  const EXP = [
    ['1. Quiet corridor', 0.03, 0, 0],
    ['2. Busy corridor', 0.15, 0, 0],
    ['3. Position error 3 m', 0.08, 3, 0],
    ['4. Link outages', 0.08, 0, 0.08],
    ['5. Error and outages', 0.08, 3, 0.08]
  ];

  /**
   * Deterministic Mulberry32 pseudo-random generator.
   * Identical sequence to the original PathGuard prototype.
   */
  function rand(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Generates a reproducible 30 m corridor scenario with random start times
   * and temporary non-bay pedestrian blockages.
   */
  function world(seed, rate) {
    const r = rand(seed);
    const int = (a, b) => a + Math.floor(r() * (b - a + 1));
    const starts = [int(0, 25), int(0, 25)];
    const blocked = new Set();
    const cells = [];
    for (let c = 1; c < L; c++) {
      if (!SAFE.has(c)) cells.push(c);
    }
    for (let t = 0; t < MAX_STEPS; t++) {
      if (r() < rate) {
        const c = cells[int(0, cells.length - 1)];
        const n = int(3, 8);
        for (let k = 0; k < n; k++) {
          blocked.add((t + k) * 100 + c);
        }
      }
    }
    return { seed, starts, blocked, coin: r() < 0.5 ? 1 : 0 };
  }

  /**
   * Executes one corridor simulation under the selected yielding policy.
   * Preserves exact math while optionally recording rich per-second trace frames.
   * Trace frame format: [posU, posN, t, yieldU, yieldN, outageActive, estUrgentPos, stepConflict]
   */
  function run(policy, w, o = {}, solo = null, trace = null) {
    const { noise = 0, drop = 0 } = o;
    const { starts, blocked, coin } = w;
    const r = rand(w.seed * 7 + 1);
    const pos = [0, L];
    const goal = [L, 0];
    const step = [1, -1];
    const done = [null, null];
    const y = [false, false];

    let conflicts = 0;
    let waited = 0;
    let outage = 0;
    let seen = 0;
    let seenT = null;
    let lastEst = null;

    for (let t = 0; t < MAX_STEPS; t++) {
      if (outage) outage--;
      else if (r() < drop) outage = 15;

      if (!outage && t >= starts[0]) {
        seen = pos[0] + noise * Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(6.2832 * r());
        seenT = t;
      }

      let stepConflict = false;

      for (const i of [0, 1]) {
        const j = 1 - i;
        if ((solo !== null && i !== solo) || done[i] !== null || t < starts[i]) continue;
        const passed = solo !== null || pos[0] >= pos[1] || done[j] !== null;

        if (y[i]) {
          if (passed) y[i] = false;
          else if (SAFE.has(pos[i])) continue;
        }

        const nxt = pos[i] + (y[i] ? -step[i] : step[i]);

        if (policy.startsWith('pathguard') && i === 1 && !passed && !y[i] && SAFE.has(pos[i]) && t >= starts[0]) {
          if (seenT === null) seenT = starts[0];
          const est = seen + (policy === 'pathguard_safe' ? t - seenT + 2 * noise : 0);
          lastEst = est;
          if (Math.max(0, pos[i] - 10 - est) < 12) continue;
        }

        if (!passed && nxt === pos[j] && !SAFE.has(nxt) && t >= starts[j]) {
          if (y[j]) continue;
          if (!y[i]) {
            conflicts++;
            stepConflict = true;
          }
          if (policy === 'no_priority') {
            if (++waited >= 5) {
              y[coin] = true;
              waited = 0;
            }
          } else {
            y[1] = true;
          }
          continue;
        }

        if (!blocked.has(t * 100 + nxt)) {
          pos[i] = nxt;
          if (nxt === goal[i]) done[i] = t + 1 - starts[i];
        }
      }

      if (trace) {
        trace.push([
          pos[0],
          pos[1],
          t,
          y[0],
          y[1],
          outage > 0,
          lastEst,
          stepConflict
        ]);
      }

      if (done.every((d, k) => (solo !== null && solo !== k) || d !== null)) break;
    }

    return { done, conflicts };
  }

  /**
   * Computes delay relative to solo traversal for a single seed and policy.
   */
  function trial(policy, seed, o) {
    const w = world(seed, o.rate);
    const a = run('urgent_first', w, {}, 0).done[0];
    const b = run('urgent_first', w, {}, 1).done[1];
    const res = run(policy, w, o);
    const ok = !res.done.includes(null) && a !== null && b !== null;
    return {
      seed,
      policy,
      urgent: ok ? res.done[0] - a : null,
      normal: ok ? res.done[1] - b : null,
      urgentTime: res.done[0],
      normalTime: res.done[1],
      headOn: res.conflicts > 0 ? 1 : 0,
      conflicts: res.conflicts,
      ok
    };
  }

  /**
   * Runs Monte Carlo batch evaluation across all 4 policies for N trials.
   */
  function experiment(o, n) {
    const rows = [];
    const byPolicy = {};
    const sum = POL.map(([p, name]) => {
      const trials = [];
      for (let s = 1; s <= n; s++) {
        trials.push(trial(p, s, o));
      }
      rows.push(...trials);
      byPolicy[p] = trials;

      const k = trials.filter((x) => x.ok);
      const safeDiv = k.length || 1;
      const mean = (f) => k.reduce((a, x) => a + x[f], 0) / safeDiv;
      const u = k.map((x) => x.urgent).sort((a, b) => a - b);
      const median = u.length ? u[Math.floor(0.5 * (u.length - 1))] : 0;
      const p95 = u.length ? u[Math.floor(0.95 * (u.length - 1))] : 0;
      const max = u.length ? u[u.length - 1] : 0;

      return {
        p,
        name,
        urgent: k.length ? mean('urgent') : 0,
        median,
        p95,
        max,
        normal: k.length ? mean('normal') : 0,
        head: k.length ? 100 * mean('headOn') : 0,
        done: (100 * k.length) / n,
        completedCount: k.length,
        totalCount: n
      };
    });

    return { sum, rows, byPolicy };
  }

  return {
    L,
    SAFE,
    MAX_STEPS,
    POL,
    EXP,
    rand,
    world,
    run,
    trial,
    experiment
  };
});
