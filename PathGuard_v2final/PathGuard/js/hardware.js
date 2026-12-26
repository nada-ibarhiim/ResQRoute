(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PathGuardHardware = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * Parses a newline-delimited JSON telemetry frame emitted by pathguard_robot.ino.
   * Returns null for malformed or incomplete serial lines.
   */
  function parseTelemetryLine(raw) {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;
    try {
      const obj = JSON.parse(trimmed);
      if (obj.id !== 'U' && obj.id !== 'N') return null;
      if (typeof obj.pos !== 'number' || !Number.isFinite(obj.pos)) return null;
      return {
        id: obj.id,
        pos: Math.max(0, Math.min(30, obj.pos)),
        peer: typeof obj.peer === 'number' ? Math.max(0, Math.min(30, obj.peer)) : 0,
        yielding: Boolean(obj.yielding),
        outage: Boolean(obj.outage),
        distCm: typeof obj.dist_cm === 'number' ? obj.dist_cm : 200,
        pwmL: typeof obj.pwm_l === 'number' ? obj.pwm_l : 0,
        pwmR: typeof obj.pwm_r === 'number' ? obj.pwm_r : 0,
        confirmed: Boolean(obj.confirmed),
        state: typeof obj.state === 'string' ? obj.state : 'IDLE'
      };
    } catch (_) {
      return null;
    }
  }

  const BOM_ITEMS = [
    { part: 'ESP32 DevKit V1 (Wi-Fi + ESP-NOW)', qty: 1, pins: 'USB + GPIO', cost: '$6.50' },
    { part: 'L298N / TB6612FNG Motor Driver', qty: 1, pins: 'GPIO 25,26,27 / 14,12,13', cost: '$2.50' },
    { part: '2WD Robot Chassis + TT Geared Motors', qty: 1, pins: 'M1 / M2 Out', cost: '$14.00' },
    { part: 'LM393 Wheel Speed Encoder', qty: 1, pins: 'GPIO 34 (IRQ)', cost: '$1.50' },
    { part: 'HC-SR04 Ultrasonic Sensor', qty: 1, pins: 'TRIG 5 / ECHO 18', cost: '$1.50' },
    { part: '0.96" OLED SSD1306 + Patient ID Button + 2S Li-Ion', qty: 1, pins: 'I2C 21,22 / GPIO 35', cost: '$11.00' }
  ];

  // Browser runtime controller
  function mountPrototypeUI() {
    if (typeof document === 'undefined') return;
    const q = (id) => document.getElementById(id);
    if (!q('hw-log')) return;

    let port = null;
    let writer = null;
    let reader = null;
    let virtualTimer = null;
    let virtualOutage = false;
    let virtualPedestrian = false;
    let virtualConfirmed = false;
    let vPosU = 0;
    let vPosN = 30;
    let vSec = 0;

    function appendLog(line) {
      const box = q('hw-log');
      if (!box) return;
      const lines = box.value ? box.value.split('\n') : [];
      lines.push(line);
      if (lines.length > 60) lines.splice(0, lines.length - 60);
      box.value = lines.join('\n');
      box.scrollTop = box.scrollHeight;
    }

    function updateTelemetryUI(frame) {
      if (!frame) return;
      if (frame.id === 'U') {
        q('oled-u-pos').textContent = `${frame.pos.toFixed(1)} m`;
        q('oled-u-state').textContent = frame.state;
        q('hw-dist-u').textContent = `${frame.distCm} cm`;
        q('hw-pwm-u').textContent = `${frame.pwmL} / ${frame.pwmR}`;
      } else {
        q('oled-n-pos').textContent = `${frame.pos.toFixed(1)} m`;
        q('oled-n-state').textContent = frame.state;
        q('hw-bay-status').textContent = frame.yielding ? `HOLDING (${frame.pos.toFixed(0)}m Bay)` : 'CLEAR';
        q('hw-pwm-n').textContent = `${frame.pwmL} / ${frame.pwmR}`;
      }
      q('hw-link-status').textContent = frame.outage ? 'OUTAGE (SAFE BOUND)' : 'ESP-NOW OK';
      q('hw-link-status').style.color = frame.outage ? '#ffb347' : '#5dffb0';
    }

    function syncDualTo3D(uPos, nPos, yieldingN, outage, pedPos) {
      if (!window.PathGuardScene) return;
      window.PathGuardScene.setTwinState({
        posU: Number(uPos.toFixed(1)),
        posN: Number(nPos.toFixed(1)),
        prevU: Math.max(0, uPos - 0.2),
        prevN: Math.min(30, nPos + 0.2),
        t: Math.floor(vSec),
        yieldU: false,
        yieldN: yieldingN,
        outage,
        conflict: false,
        policyName: 'ESP32 Prototype (PathGuard Safe)',
        seed: 1,
        pedestrians: pedPos ? [pedPos] : []
      });
    }

    async function sendSerialCommand(cmd) {
      appendLog(`TX -> ${cmd}`);
      if (writer) {
        const enc = new TextEncoder();
        await writer.write(enc.encode(`${cmd}\n`)).catch(() => {});
      }
      if (cmd === 'OUTAGE_ON') virtualOutage = true;
      if (cmd === 'OUTAGE_OFF') virtualOutage = false;
      if (cmd === 'CONFIRM_ID') virtualConfirmed = true;
      if (cmd === 'RESET') {
        vPosU = 0;
        vPosN = 30;
        vSec = 0;
        virtualConfirmed = false;
        virtualPedestrian = false;
      }
    }

    function stopVirtual() {
      if (virtualTimer) {
        clearInterval(virtualTimer);
        virtualTimer = null;
      }
      q('hw-virtual-btn')?.classList.remove('on');
      if (q('hw-conn-badge')) q('hw-conn-badge').textContent = port ? 'USB ESP32 Connected' : 'Standby';
    }

    function startVirtual() {
      stopVirtual();
      vPosU = 0;
      vPosN = 30;
      vSec = 0;
      virtualConfirmed = false;
      q('hw-virtual-btn')?.classList.add('on');
      if (q('hw-conn-badge')) q('hw-conn-badge').textContent = 'Virtual ESP32 Streaming (10 Hz)';
      appendLog('SYS: Virtual Dual-ESP32 PathGuard bridge active (115200 baud)');

      let tickCount = 0;
      virtualTimer = setInterval(() => {
        tickCount++;
        vSec += 0.25;

        // Pedestrian blocks Urgent briefly if toggled
        const uDist = virtualPedestrian && vPosU > 4 && vPosU < 18 ? 18 : 180;
        const uBlocked = uDist < 25;

        // Advance Urgent U (0 -> 30)
        let uState = 'CRUISING';
        let uPwm = 180;
        if (vPosU >= 30) {
          uPosClamp();
          uState = virtualConfirmed ? 'DELIVERED ✓' : 'VERIFY_ID';
          uPwm = 0;
        } else if (uBlocked) {
          uState = 'PEDESTRIAN_WAIT';
          uPwm = 0;
        } else {
          vPosU = Math.min(30, vPosU + 0.25);
        }

        function uPosClamp() {
          vPosU = 30;
        }

        // Normal N PathGuard Safe bay check at 20m or 10m
        const nearBay20 = Math.abs(vPosN - 20) < 0.26 && vPosU < vPosN;
        const nearBay10 = Math.abs(vPosN - 10) < 0.26 && vPosU < vPosN;
        const estU = virtualOutage ? vPosU + 3.0 : vPosU;
        const shouldHold =
          (nearBay20 && Math.max(0, 20 - 10 - estU) < 12) ||
          (nearBay10 && Math.max(0, 10 - 10 - estU) < 12);

        let nState = 'CRUISING';
        let nPwm = 180;
        if (vPosN <= 0) {
          vPosN = 0;
          nState = 'ARRIVED';
          nPwm = 0;
        } else if (shouldHold) {
          nState = 'YIELDING_IN_BAY';
          nPwm = 0;
        } else {
          vPosN = Math.max(0, vPosN - 0.25);
        }

        const frameU = {
          id: 'U',
          pos: Number(vPosU.toFixed(2)),
          peer: Number(vPosN.toFixed(2)),
          yielding: false,
          outage: virtualOutage,
          dist_cm: uDist,
          pwm_l: uPwm,
          pwm_r: uPwm,
          confirmed: virtualConfirmed,
          state: uState
        };
        const frameN = {
          id: 'N',
          pos: Number(vPosN.toFixed(2)),
          peer: Number(vPosU.toFixed(2)),
          yielding: shouldHold,
          outage: virtualOutage,
          dist_cm: 190,
          pwm_l: nPwm,
          pwm_r: nPwm,
          confirmed: false,
          state: nState
        };

        updateTelemetryUI(parseTelemetryLine(JSON.stringify(frameU)));
        updateTelemetryUI(parseTelemetryLine(JSON.stringify(frameN)));

        if (tickCount % 3 === 0) {
          appendLog(`RX <- ${JSON.stringify(frameN)}`);
        }
        syncDualTo3D(vPosU, vPosN, shouldHold, virtualOutage, uBlocked ? Math.round(vPosU + 1) : null);

        if (vPosU >= 30 && vPosN <= 0 && virtualConfirmed) {
          stopVirtual();
          appendLog('SYS: Dual-robot mission complete.');
        }
      }, 250);
    }

    async function connectWebSerial() {
      if (!('serial' in navigator)) {
        appendLog('ERR: WebSerial requires Chrome or Edge over localhost/HTTPS.');
        return;
      }
      try {
        stopVirtual();
        port = await navigator.serial.requestPort();
        await port.open({ baudRate: 115200 });
        writer = port.writable.getWriter();
        q('hw-conn-badge').textContent = 'USB ESP32 Connected (115200)';
        appendLog('SYS: Connected to physical ESP32 via WebSerial.');

        const decoder = new TextDecoderStream();
        port.readable.pipeTo(decoder.writable);
        reader = decoder.readable.getReader();
        let buffer = '';
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += value;
          const parts = buffer.split('\n');
          buffer = parts.pop() || '';
          for (const line of parts) {
            const parsed = parseTelemetryLine(line);
            if (parsed) {
              updateTelemetryUI(parsed);
              appendLog(`RX <- ${line.trim()}`);
            }
          }
        }
      } catch (err) {
        appendLog(`ERR: ${err.message || 'Serial connection closed'}`);
        if (q('hw-conn-badge')) q('hw-conn-badge').textContent = 'Standby';
      }
    }

    // Wire BOM table
    const bomBody = q('hw-bom-body');
    if (bomBody) {
      bomBody.innerHTML = BOM_ITEMS.map(
        (b) => `<tr><td>${b.part}</td><td>${b.qty}</td><td><code>${b.pins}</code></td><td>${b.cost}</td></tr>`
      ).join('');
    }

    q('hw-connect-btn')?.addEventListener('click', connectWebSerial);
    q('hw-virtual-btn')?.addEventListener('click', () => {
      if (virtualTimer) stopVirtual();
      else {
        window.PathGuardScene?.setMode('twin');
        startVirtual();
      }
    });
    q('hw-ped-btn')?.addEventListener('click', (e) => {
      virtualPedestrian = !virtualPedestrian;
      e.currentTarget.classList.toggle('on', virtualPedestrian);
      appendLog(`CMD: Pedestrian obstacle ${virtualPedestrian ? 'ACTIVE (18 cm)' : 'CLEARED'}`);
    });
    q('hw-outage-btn')?.addEventListener('click', (e) => {
      const next = !virtualOutage;
      e.currentTarget.classList.toggle('on', next);
      sendSerialCommand(next ? 'OUTAGE_ON' : 'OUTAGE_OFF');
    });
    q('hw-confirm-btn')?.addEventListener('click', () => sendSerialCommand('CONFIRM_ID'));
    q('hw-reset-btn')?.addEventListener('click', () => {
      sendSerialCommand('RESET');
      if (!virtualTimer) startVirtual();
    });
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', mountPrototypeUI);
  }

  return {
    parseTelemetryLine,
    BOM_ITEMS
  };
});
