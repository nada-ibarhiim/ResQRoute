(function () {
  'use strict';

  const E = window.PathGuardEngine;
  const Charts = window.PathGuardCharts;
  const I18N = window.PathGuardI18n;
  const q = (id) => document.getElementById(id);

  const cv = q('plan');
  const g = cv.getContext('2d');

  let cur = 0;
  let frames = [];
  let blockedSet = new Set();
  let k = 0;
  let playing2d = true;
  let rooms = ['ICU', 'Room 101'];
  let csv = '';
  let lastAnalysis = null;
  let lang = 'en';

  const opts = () => ({
    rate: Math.max(0, Math.min(0.4, +q('rate').value || 0)),
    noise: Math.max(0, Math.min(8, +q('noise').value || 0)),
    drop: Math.max(0, Math.min(0.3, +q('drop').value || 0))
  });

  function policyLabels() {
    return I18N[lang].policies;
  }

  function formatPolicyName(p) {
    return policyLabels()[p] || p;
  }

  function replay() {
    const seed = Math.max(1, Math.floor(+q('seed').value || 1));
    q('seed').value = seed;
    const o = opts();
    const p = q('policy').value;
    frames = [];
    const w = E.world(seed, o.rate);
    const res = E.run(p, w, o, null, frames);
    blockedSet = w.blocked;
    k = 0;
    playing2d = true;
    updatePlay2dLabel();

    const scrubber = q('scrubber');
    if (scrubber) {
      scrubber.max = Math.max(0, frames.length - 1);
      scrubber.value = 0;
    }

    rooms = [
      ['ICU', 'ER', 'Room 201', 'Room 202'][seed % 4],
      ['Room 101', 'Room 102', 'Laboratory', 'Room 103'][(seed >> 2) % 4]
    ];

    const uTime = res.done[0] !== null ? `${res.done[0]} s` : '>600 s';
    const nTime = res.done[1] !== null ? `${res.done[1]} s` : '>600 s';
    if (lang === 'ar') {
      q('trial').textContent = `التجربة ${seed} (${formatPolicyName(p)}): زمن العاجل ${uTime}، العادي ${nTime}، التلاقي وجهاً لوجه ${res.conflicts}. العاجل إلى ${rooms[0]} والعادي إلى ${rooms[1]}.`;
    } else {
      q('trial').textContent = `Trial ${seed} (${formatPolicyName(p)}): urgent corridor time ${uTime}, normal ${nTime}, head-on meetings ${res.conflicts}. Urgent goes to ${rooms[0]}, normal to ${rooms[1]}.`;
    }
    syncTwinFrame(0);
  }

  function updateKpis(sum) {
    const noPrio = sum.find((s) => s.p === 'no_priority');
    const pg = sum.find((s) => s.p === 'pathguard');
    const pgSafe = sum.find((s) => s.p === 'pathguard_safe');
    if (!noPrio || !pg || !pgSafe) return;

    const savedPct = noPrio.urgent > 0 ? Math.max(0, ((noPrio.urgent - pg.urgent) / noPrio.urgent) * 100) : 0;
    const conflictDrop = noPrio.head > 0 ? Math.max(0, ((noPrio.head - pgSafe.head) / noPrio.head) * 100) : 100;

    q('kpi-urgent-val').textContent = `${pg.urgent.toFixed(2)} s`;
    q('kpi-urgent-sub').textContent =
      lang === 'ar'
        ? `توفير ${savedPct.toFixed(0)}% مقارنة بـ "بدون أولوية" (${noPrio.urgent.toFixed(1)} ث)`
        : `${savedPct.toFixed(0)}% lower vs No priority (${noPrio.urgent.toFixed(1)} s)`;

    q('kpi-p95-val').textContent = `${pgSafe.p95} s`;
    q('kpi-p95-sub').textContent =
      lang === 'ar'
        ? `الحد الأعلى 95% مقابل ${noPrio.p95} ث بدون أولوية`
        : `95th percentile vs ${noPrio.p95} s baseline`;

    q('kpi-conflict-val').textContent = `${pgSafe.head.toFixed(1)}%`;
    q('kpi-conflict-sub').textContent =
      lang === 'ar'
        ? `تخفيض ${conflictDrop.toFixed(0)}% من التلاقي (${noPrio.head.toFixed(1)}%)`
        : `${conflictDrop.toFixed(0)}% reduction from ${noPrio.head.toFixed(1)}%`;

    q('kpi-normal-val').textContent = `${pg.normal.toFixed(1)} s`;
    q('kpi-normal-sub').textContent =
      lang === 'ar'
        ? `نسبة الإكمال ${pg.done.toFixed(0)}%`
        : `Completion rate ${pg.done.toFixed(0)}%`;
  }

  function renderAnalytics() {
    if (!lastAnalysis) return;
    const { sum, byPolicy } = lastAnalysis;
    const labels = policyLabels();
    Charts.drawUrgentDelayChart(q('chart-delay'), sum, labels);
    Charts.drawConflictChart(q('chart-conflict'), sum, labels);
    Charts.drawCdfChart(q('chart-dist'), byPolicy, labels);
  }

  function analyse() {
    const n = +q('n').value || 1000;
    const o = opts();
    const { sum, rows, byPolicy } = E.experiment(o, n);
    lastAnalysis = { n, opts: o, sum, rows, byPolicy };

    const maxHead = Math.max(...sum.map((s) => s.head), 1);
    const minUrgent = Math.min(...sum.map((s) => s.urgent));

    const headers =
      lang === 'ar'
        ? ['السياسة', 'تأخير العاجل (ث)', 'المئين 95 (ث)', 'تأخير العادي (ث)', 'نسبة الإكمال', 'تجارب التلاقي وجهاً لوجه']
        : ['Policy', 'Urgent delay (s)', '95th percentile (s)', 'Normal delay (s)', 'Completed', 'Runs with head-on meeting'];

    q('res').innerHTML =
      `<thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>` +
      sum
        .map((s) => {
          const isBest = Math.abs(s.urgent - minUrgent) < 0.001;
          const isPg = s.p.startsWith('pathguard');
          return `<tr class="${isPg ? 'row-pg' : ''}">
            <td class="policy-cell"><span>${formatPolicyName(s.p)}</span>${isBest ? '<span class="pill-best">BEST</span>' : ''}</td>
            <td><strong>${s.urgent.toFixed(2)}</strong></td>
            <td>${s.p95}</td>
            <td>${s.normal.toFixed(1)}</td>
            <td>${s.done.toFixed(0)}%</td>
            <td class="bar-cell"><div class="bar-track"><div class="bar-fill" style="width:${(s.head / maxHead) * 100}%"></div></div><span>${s.head.toFixed(1)}%</span></td>
          </tr>`;
        })
        .join('') +
      '</tbody>';

    csv =
      'trial,policy,urgent_delay_s,normal_delay_s,head_on,completed\n' +
      rows.map((r) => [r.seed, r.policy, r.urgent ?? '', r.normal ?? '', r.headOn, r.ok ? 1 : 0].join(',')).join('\n');
    q('csv').value = csv;
    q('note').textContent =
      lang === 'ar'
        ? `تم توليد ${rows.length} صفاً داخل المتصفح من ${n} تجربة لكل سياسة.`
        : `${rows.length} rows generated in your browser from ${n} trials per policy.`;

    updateKpis(sum);
    renderAnalytics();
  }

  function choose(i) {
    cur = i;
    const [, rate, noise, drop] = E.EXP[i];
    q('rate').value = rate;
    q('noise').value = noise;
    q('drop').value = drop;
    [...q('exps').children].forEach((b, j) => (b.className = j === i ? 'on' : ''));
    analyse();
    replay();
  }

  function rebuildExperimentButtons() {
    const labels = I18N[lang].exps;
    q('exps').innerHTML = '';
    E.EXP.forEach((_, i) => {
      const b = document.createElement('button');
      b.textContent = labels[i];
      b.className = i === cur ? 'on' : '';
      b.onclick = () => choose(i);
      q('exps').append(b);
    });
  }

  function rebuildPolicySelect() {
    const prev = q('policy').value || 'pathguard';
    q('policy').innerHTML = '';
    E.POL.forEach(([v]) => {
      q('policy').add(new Option(formatPolicyName(v), v));
    });
    q('policy').value = prev;
  }

  function updatePlay2dLabel() {
    const btn = q('play2d');
    if (!btn) return;
    btn.textContent = playing2d ? (lang === 'ar' ? 'إيقاف العرض' : 'Pause 2D') : (lang === 'ar' ? 'تشغيل العرض' : 'Play 2D');
    btn.classList.toggle('on', playing2d);
  }

  function syncTwinFrame(idx) {
    if (!window.PathGuardScene || !frames.length) return;
    const f = frames[Math.min(frames.length - 1, idx)] || [0, 30, 0, false, false, false, null, false];
    const prev = frames[Math.max(0, idx - 1)] || f;
    const pedestrians = [];
    for (let c = 1; c < 30; c++) {
      if (blockedSet.has(f[2] * 100 + c)) pedestrians.push(c);
    }
    window.PathGuardScene.setTwinState({
      posU: f[0],
      posN: f[1],
      prevU: prev[0],
      prevN: prev[1],
      t: f[2],
      yieldU: Boolean(f[3]),
      yieldN: Boolean(f[4]),
      outage: Boolean(f[5]),
      conflict: Boolean(f[7]),
      policyName: formatPolicyName(q('policy').value),
      seed: Math.max(1, Math.floor(+q('seed').value || 1)),
      pedestrians
    });
  }

  function drawPlan() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 900;
    const H = 360;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const idx = Math.min(frames.length - 1, Math.floor(k));
    const f = frames[idx] || [0, 30, 0, false, false, false, null, false];
    const prev = frames[Math.max(0, idx - 1)] || f;

    // Background
    g.fillStyle = '#1b1238';
    g.fillRect(0, 0, W, H);

    // Subtle grid lines along meters
    g.strokeStyle = 'rgba(199,166,255,0.08)';
    g.lineWidth = 1;
    for (let m = 0; m <= 30; m += 5) {
      const x = 150 + m * 20;
      g.beginPath();
      g.moveTo(x, 82);
      g.lineTo(x, 260);
      g.stroke();
      g.fillStyle = 'rgba(199,166,255,0.6)';
      g.font = '11px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(`${m}m`, x, 224);
    }

    // Left & right department rooms
    g.font = '600 13px system-ui, sans-serif';
    g.textAlign = 'center';
    const names = [
      ['Pharmacy', 'Room 101', 'Room 102', 'Laboratory', 'Room 103'],
      ['ICU', 'ER', 'Room 201', 'Room 202', 'Nurses']
    ];
    names.forEach((col, s) =>
      col.forEach((n, i) => {
        const x = s ? 776 : 14;
        const y = 8 + i * 70;
        const active = rooms.includes(n);
        g.fillStyle = active ? '#5b2f8f' : '#2b1f55';
        g.fillRect(x, y, 110, 62);
        g.strokeStyle = active ? '#ff4fd8' : '#4a3b7e';
        g.lineWidth = active ? 2 : 1;
        g.strokeRect(x, y, 110, 62);
        g.fillStyle = '#f3efff';
        g.fillText(n, x + 55, y + 36);
      })
    );

    // 30 m corridor & side bays at 10 m and 20 m
    g.fillStyle = '#d9d2f2';
    g.fillRect(124, 166, 652, 28);
    for (const m of [10, 20]) {
      const bx = 150 + m * 20 - 22;
      g.fillStyle = '#d9d2f2';
      g.fillRect(bx, 122, 44, 44);
      g.strokeStyle = '#7b4fd6';
      g.lineWidth = 2;
      g.strokeRect(bx, 122, 44, 44);
      g.fillStyle = '#c7a6ff';
      g.font = 'bold 12px system-ui, sans-serif';
      g.fillText(`Bay ${m}m`, 150 + m * 20, 112);
    }

    // Estimated urgent position band (if PathGuard active)
    if (typeof f[6] === 'number' && Number.isFinite(f[6])) {
      const estX = Math.max(150, Math.min(750, 150 + f[6] * 20));
      g.strokeStyle = 'rgba(255, 79, 216, 0.55)';
      g.setLineDash([4, 3]);
      g.beginPath();
      g.moveTo(estX, 158);
      g.lineTo(estX, 202);
      g.stroke();
      g.setLineDash([]);
    }

    // Pedestrians (orange)
    for (let c = 1; c < 30; c++) {
      if (blockedSet.has(f[2] * 100 + c)) {
        g.fillStyle = '#ffb347';
        g.beginPath();
        g.arc(150 + c * 20, 180, 8, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Robots U (magenta) and N (cyan)
    [0, 1].forEach((i) => {
      const m = f[i];
      const waitingInBay = (m === 10 || m === 20) && (f[3 + i] || prev[i] === m) && idx < frames.length - 1;
      const rx = 150 + m * 20;
      const ry = waitingInBay ? 144 : 180;

      // Halo glow
      g.fillStyle = i ? 'rgba(43, 179, 192, 0.25)' : 'rgba(255, 79, 216, 0.28)';
      g.beginPath();
      g.arc(rx, ry, 18, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = i ? '#2bb3c0' : '#ff4fd8';
      g.beginPath();
      g.arc(rx, ry, 13, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = '#0f0a22';
      g.font = 'bold 13px system-ui, sans-serif';
      g.fillText(i ? 'N' : 'U', rx, ry + 5);

      if (waitingInBay && i === 1) {
        g.fillStyle = '#6ff6ff';
        g.font = 'bold 11px system-ui, sans-serif';
        g.fillText('YIELDING', rx, 94);
      }
    });

    // Outage or conflict banner
    if (f[7]) {
      g.fillStyle = '#ff4fd8';
      g.font = 'bold 13px system-ui, sans-serif';
      g.fillText('⚠ HEAD-ON CONFLICT', 450, 56);
    } else if (f[5]) {
      g.fillStyle = '#ffb347';
      g.font = 'bold 13px system-ui, sans-serif';
      g.fillText('📡 TELEMETRY LINK OUTAGE', 450, 56);
    }

    // Legend & time footer
    g.fillStyle = '#f3efff';
    g.font = '13px system-ui, sans-serif';
    g.fillText(
      `time ${f[2]} s    |    U = urgent (from Pharmacy)    |    N = normal (from ICU side)    |    orange = people`,
      450,
      304
    );
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function applyLanguage(nextLang) {
    lang = nextLang === 'ar' ? 'ar' : 'en';
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    q('lang-en')?.classList.toggle('on', lang === 'en');
    q('lang-ar')?.classList.toggle('on', lang === 'ar');

    const t = I18N[lang];
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (t[key]) el.textContent = t[key];
    });

    rebuildExperimentButtons();
    rebuildPolicySelect();
    updatePlay2dLabel();
    analyse();
    replay();
    window.PathGuardScene?.setLanguage?.(lang);
  }

  // Event wiring
  rebuildExperimentButtons();
  rebuildPolicySelect();
  q('policy').value = 'pathguard';

  ['policy', 'seed'].forEach((id) => (q(id).onchange = replay));
  ['rate', 'noise', 'drop', 'n'].forEach((id) => {
    q(id).onchange = () => {
      analyse();
      replay();
    };
  });

  q('again').onclick = replay;
  q('play2d').onclick = () => {
    if (k >= frames.length - 1) k = 0;
    playing2d = !playing2d;
    updatePlay2dLabel();
  };
  q('scrubber').oninput = (e) => {
    playing2d = false;
    updatePlay2dLabel();
    k = +e.target.value;
    syncTwinFrame(Math.floor(k));
  };
  q('sync3d').onclick = () => {
    window.PathGuardScene?.setMode('twin');
    q('app').scrollIntoView({ behavior: 'smooth' });
  };

  q('copy').onclick = () => {
    q('csv').select();
    navigator.clipboard?.writeText(csv).catch(() => {});
    try {
      document.execCommand('copy');
    } catch (_) {}
    q('note').textContent =
      lang === 'ar'
        ? 'تم نسخ بيانات CSV. يمكنك لصقها في Excel أو Google Sheets.'
        : 'Data copied. Paste it into Excel or Sheets.';
  };

  q('download-csv').onclick = () => {
    downloadFile(`pathguard_trials_n${q('n').value}.csv`, csv, 'text/csv;charset=utf-8');
  };

  q('download-json').onclick = () => {
    if (!lastAnalysis) return;
    const payload = {
      project: 'PathGuard: Hospital Robot Lab',
      author: 'Nada Ibrahim Sayed, Innovation University',
      generatedAt: new Date().toISOString(),
      scenario: E.EXP[cur][0],
      parameters: lastAnalysis.opts,
      trialsPerPolicy: lastAnalysis.n,
      summary: lastAnalysis.sum
    };
    downloadFile(`pathguard_report_n${lastAnalysis.n}.json`, JSON.stringify(payload, null, 2), 'application/json');
  };

  q('print-report').onclick = () => window.print();
  q('lang-en').onclick = () => applyLanguage('en');
  q('lang-ar').onclick = () => applyLanguage('ar');

  window.addEventListener('resize', () => {
    renderAnalytics();
  });

  window.PathGuardLab = {
    toggleReplay: () => {
      if (k >= frames.length - 1) k = 0;
      playing2d = !playing2d;
      updatePlay2dLabel();
    },
    replayNow: replay
  };

  let lt = 0;
  let lastSyncedIdx = -1;
  (function tick(now = 0) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - lt) / 1000);
    lt = now;
    if (playing2d && frames.length) {
      k = Math.min(frames.length - 1, k + dt * (+q('speed').value || 7));
      const scrubber = q('scrubber');
      if (scrubber) scrubber.value = Math.floor(k);
    }
    const idx = Math.floor(k);
    if (idx !== lastSyncedIdx) {
      lastSyncedIdx = idx;
      syncTwinFrame(idx);
    }
    drawPlan();
  })();

  choose(0);
})();
