(function (root) {
  'use strict';

  const COLORS = {
    bg: '#150f2e',
    card: '#1b1238',
    grid: 'rgba(199, 166, 255, 0.12)',
    axis: 'rgba(199, 166, 255, 0.35)',
    text: '#f3efff',
    muted: '#c7a6ff',
    no_priority: '#ffb347',
    urgent_first: '#9d7dff',
    pathguard: '#2bb3c0',
    pathguard_safe: '#ff4fd8',
    conflict: '#d6249f',
    p95: '#6ff6ff'
  };

  function setupCanvas(canvas, cssHeight) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(280, canvas.clientWidth || 440);
    const height = cssHeight;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx, width, height };
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawUrgentDelayChart(canvas, sum, labels) {
    if (!canvas || !sum.length) return;
    const { ctx, width, height } = setupCanvas(canvas, 250);
    const pad = { top: 28, right: 20, bottom: 48, left: 48 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxVal = Math.max(5, ...sum.map((s) => Math.max(s.urgent, s.p95))) * 1.15;

    // Gridlines
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'right';
    for (let g = 0; g <= 4; g++) {
      const val = (maxVal * g) / 4;
      const y = pad.top + plotH - (val / maxVal) * plotH;
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.fillStyle = COLORS.muted;
      ctx.fillText(`${val.toFixed(0)}s`, pad.left - 8, y + 4);
    }

    const groupW = plotW / sum.length;
    const barW = Math.min(42, groupW * 0.48);

    sum.forEach((s, idx) => {
      const cx = pad.left + idx * groupW + groupW / 2;
      const barH = (s.urgent / maxVal) * plotH;
      const barY = pad.top + plotH - barH;
      const color = COLORS[s.p] || COLORS.pathguard;

      // Mean bar
      ctx.fillStyle = color;
      roundRect(ctx, cx - barW / 2, barY, barW, Math.max(2, barH), 5);
      ctx.fill();

      // P95 whisker & diamond
      const p95Y = pad.top + plotH - (s.p95 / maxVal) * plotH;
      ctx.strokeStyle = COLORS.p95;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, barY);
      ctx.lineTo(cx, p95Y);
      ctx.moveTo(cx - 8, p95Y);
      ctx.lineTo(cx + 8, p95Y);
      ctx.stroke();

      ctx.fillStyle = COLORS.p95;
      ctx.beginPath();
      ctx.arc(cx, p95Y, 4, 0, Math.PI * 2);
      ctx.fill();

      // Values (ensure clean vertical separation between Mean and P95 labels)
      const meanLabelY = Math.min(barY - 6, pad.top + plotH - 8);
      const p95LabelY = Math.max(14, Math.min(meanLabelY - 14, p95Y - 8));
      ctx.fillStyle = COLORS.text;
      ctx.textAlign = 'center';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(`${s.urgent.toFixed(1)}s`, cx, meanLabelY);
      ctx.fillStyle = COLORS.p95;
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(`P95: ${s.p95}s`, cx, p95LabelY);

      // Policy name
      ctx.fillStyle = COLORS.muted;
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(labels[s.p] || s.name, cx, height - 16);
    });
  }

  function drawConflictChart(canvas, sum, labels) {
    if (!canvas || !sum.length) return;
    const { ctx, width, height } = setupCanvas(canvas, 250);
    const pad = { top: 28, right: 20, bottom: 48, left: 48 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxHead = Math.max(10, ...sum.map((s) => s.head)) * 1.15;

    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'right';
    for (let g = 0; g <= 4; g++) {
      const val = (maxHead * g) / 4;
      const y = pad.top + plotH - (val / maxHead) * plotH;
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.fillStyle = COLORS.muted;
      ctx.fillText(`${val.toFixed(0)}%`, pad.left - 8, y + 4);
    }

    const groupW = plotW / sum.length;
    const barW = Math.min(44, groupW * 0.5);

    sum.forEach((s, idx) => {
      const cx = pad.left + idx * groupW + groupW / 2;
      const barH = (s.head / maxHead) * plotH;
      const barY = pad.top + plotH - barH;

      const grad = ctx.createLinearGradient(0, barY, 0, pad.top + plotH);
      grad.addColorStop(0, '#ff4fd8');
      grad.addColorStop(1, '#7b4fd6');
      ctx.fillStyle = grad;
      roundRect(ctx, cx - barW / 2, barY, barW, Math.max(2, barH), 5);
      ctx.fill();

      ctx.fillStyle = COLORS.text;
      ctx.textAlign = 'center';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(`${s.head.toFixed(1)}%`, cx, Math.max(16, barY - 7));

      ctx.fillStyle = COLORS.muted;
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(labels[s.p] || s.name, cx, height - 16);
    });
  }

  function drawCdfChart(canvas, byPolicy, labels) {
    if (!canvas || !byPolicy) return;
    const { ctx, width, height } = setupCanvas(canvas, 250);
    const pad = { top: 28, right: 24, bottom: 42, left: 48 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const allDelays = [];
    Object.values(byPolicy).forEach((arr) => {
      arr.forEach((r) => {
        if (r.ok && r.urgent !== null) allDelays.push(r.urgent);
      });
    });
    const maxX = Math.max(10, ...allDelays, 1);

    // Grid
    ctx.font = '11px system-ui, sans-serif';
    for (let g = 0; g <= 4; g++) {
      const pct = g * 25;
      const y = pad.top + plotH - (g / 4) * plotH;
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.fillStyle = COLORS.muted;
      ctx.textAlign = 'right';
      ctx.fillText(`${pct}%`, pad.left - 8, y + 4);
    }

    for (let g = 0; g <= 4; g++) {
      const xVal = (maxX * g) / 4;
      const x = pad.left + (g / 4) * plotW;
      ctx.fillStyle = COLORS.muted;
      ctx.textAlign = 'center';
      ctx.fillText(`${xVal.toFixed(0)}s`, x, height - 16);
    }

    const order = ['no_priority', 'urgent_first', 'pathguard', 'pathguard_safe'];
    order.forEach((p, idx) => {
      const trials = (byPolicy[p] || []).filter((r) => r.ok && r.urgent !== null).map((r) => r.urgent).sort((a, b) => a - b);
      if (!trials.length) return;
      ctx.strokeStyle = COLORS[p];
      ctx.lineWidth = p.startsWith('pathguard') ? 3 : 2;
      ctx.beginPath();
      const samples = 60;
      for (let s = 0; s <= samples; s++) {
        const xv = (maxX * s) / samples;
        // Count <= xv
        let count = 0;
        while (count < trials.length && trials[count] <= xv) count++;
        const frac = count / trials.length;
        const px = pad.left + (xv / maxX) * plotW;
        const py = pad.top + plotH - frac * plotH;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Compact legend top-right
      const lx = pad.left + plotW - 115;
      const ly = pad.top + 8 + idx * 16;
      ctx.fillStyle = COLORS[p];
      ctx.fillRect(lx, ly - 6, 12, 4);
      ctx.fillStyle = COLORS.text;
      ctx.textAlign = 'left';
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(labels[p] || p, lx + 16, ly - 2);
    });
  }

  root.PathGuardCharts = {
    drawUrgentDelayChart,
    drawConflictChart,
    drawCdfChart
  };
})(typeof window !== 'undefined' ? window : globalThis);
