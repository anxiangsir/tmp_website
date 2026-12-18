(function () {
  'use strict';

  /* ── Math (KaTeX auto-render) ─────────────────────────────────── */
  if (typeof window.renderMathInElement === 'function') {
    window.renderMathInElement(document.body, {
      delimiters: [
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true }
      ],
      throwOnError: false,
      ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option']
    });
  }

  /* ── Streaming-latency explorer ───────────────────────────────── */
  /* Values are the paper's released medians of three runs
     (scripts/fig_streaming_latency/summary_tables.csv, A800-80GB, vLLM,
     32 visual tokens per frame, 100K pixels). */
  var LENGTHS = [16, 32, 64, 128, 256, 512, 1024, 2048];
  var LAT = {
    '4B': {
      fork: [50.02, 48.93, 49.34, 49.59, 51.23, 50.13, 69.25, 119.20],
      serial: [37.04, 37.26, 36.99, 165.12, 1242.70, 3399.52, 7738.59, 16379.53],
      forkLate: [0, 0, 0, 0, 0, 0, 0, 0],
      serialLate: [0, 0, 0, 0, 1, 3, 7, 16]
    },
    '9B': {
      fork: [49.21, 47.43, 47.43, 63.12, 54.34, 68.90, 102.60, 186.93],
      serial: [37.05, 38.05, 37.77, 716.50, 2342.14, 5634.45, 12147.62, 25219.05],
      forkLate: [0, 0, 0, 0, 0, 0, 0, 0],
      serialLate: [0, 0, 0, 0, 2, 5, 12, 26]
    }
  };
  var FPS = [1, 2, 5, 10, 15, 20];
  var FPS_LATE = {
    '4B': { fork: [0, 0, 0, 0, 0, 0], serial: [0, 1, 5, 14, 30, 65] },
    '9B': { fork: [0, 0, 0, 0, 0, 17], serial: [0, 2, 8, 23, 47, 98] }
  };
  var COLORS = {
    fork: '#1783ff',
    serial: '#e8890c',
    fork4: '#64aeff',
    fork9: '#0b63ce',
    wait4: '#f0a43a',
    wait9: '#d97706',
    grid: '#efefef',
    axis: '#bdbdbd',
    ink: '#1a1a1a',
    ink2: '#666666',
    ink3: '#999999'
  };

  function fmtMs(v) {
    if (v >= 1000) return (v / 1000).toFixed(1) + ' s';
    return Math.round(v) + ' ms';
  }
  function fmtInt(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function lateText(n) {
    return n + ' late frame' + (n === 1 ? '' : 's');
  }

  var state = { model: '9B', lenIdx: LENGTHS.length - 1 };
  var chart = document.getElementById('lat-chart');
  var fpsChart = document.getElementById('lat-fps-chart');
  var lenInput = document.getElementById('lat-len');
  var lenOut = document.getElementById('lat-len-out');

  function renderLengthChart() {
    if (!chart) return;
    var d = LAT[state.model];
    var fork = d.fork[state.lenIdx];
    var serial = d.serial[state.lenIdx];
    var forkLate = d.forkLate[state.lenIdx];
    var serialLate = d.serialLate[state.lenIdx];

    lenOut.textContent = fmtInt(LENGTHS[state.lenIdx]) + ' tokens';
    document.getElementById('lat-fork-val').textContent = fmtMs(fork);
    document.getElementById('lat-serial-val').textContent = fmtMs(serial);
    document.getElementById('lat-fork-late').textContent = lateText(forkLate);
    document.getElementById('lat-serial-late').textContent = lateText(serialLate);

    var ratio = serial / fork;
    var ratioVal, ratioSub;
    if (ratio >= 1.05) {
      ratioVal = Math.round(ratio) + '\u00d7 lower';
      ratioSub = 'peak delay than waiting for the reply';
    } else if (ratio <= 0.95) {
      ratioVal = (1 / ratio).toFixed(1) + '\u00d7 higher';
      ratioSub = 'short replies finish before the next frame';
    } else {
      ratioVal = 'about equal';
      ratioSub = 'both finish well inside one second';
    }
    document.getElementById('lat-ratio-val').textContent = ratioVal;
    document.getElementById('lat-ratio-sub').textContent = ratioSub;

    var W = 880, plotL = 150, plotR = 792, top = 34, axisY = 232;
    var lo = Math.log10(10), hi = Math.log10(40000);
    function x(v) {
      var t = (Math.log10(Math.max(v, 10)) - lo) / (hi - lo);
      return plotL + t * (plotR - plotL);
    }
    var out = [];
    out.push('<line x1="' + plotL + '" y1="' + top + '" x2="' + plotL + '" y2="' + axisY + '" stroke="' + COLORS.axis + '" stroke-width="1.2"/>');
    out.push('<line x1="' + plotL + '" y1="' + axisY + '" x2="' + plotR + '" y2="' + axisY + '" stroke="' + COLORS.axis + '" stroke-width="1.2"/>');

    [[10, '10 ms'], [100, '100 ms'], [1000, '1 s'], [10000, '10 s']].forEach(function (t) {
      var tx = x(t[0]);
      out.push('<line x1="' + tx + '" y1="' + top + '" x2="' + tx + '" y2="' + axisY + '" stroke="' + COLORS.grid + '" stroke-width="1"/>');
      out.push('<text x="' + tx + '" y="252" text-anchor="middle" font-size="11.5" fill="' + COLORS.ink2 + '">' + t[1] + '</text>');
    });

    var x1s = x(1000);
    out.push('<line x1="' + x1s + '" y1="' + top + '" x2="' + x1s + '" y2="' + axisY + '" stroke="' + COLORS.axis + '" stroke-width="1.2" stroke-dasharray="5 4"/>');
    out.push('<text x="' + (x1s + 7) + '" y="' + (top - 12) + '" font-size="11.5" fill="' + COLORS.ink2 + '">1 s frame interval</text>');

    function bar(label, value, y, color) {
      var h = 40, cy = y + h / 2;
      var x0 = plotL, x1 = x(value), w = Math.max(4, x1 - x0);
      out.push('<text x="' + (plotL - 14) + '" y="' + (cy + 5) + '" text-anchor="end" font-size="14" font-weight="600" fill="' + COLORS.ink + '">' + label + '</text>');
      out.push('<rect x="' + x0 + '" y="' + y + '" width="' + w.toFixed(1) + '" height="' + h + '" rx="6" fill="' + color + '"/>');
      var val = fmtMs(value);
      if (x1 > plotR - 86) {
        out.push('<text x="' + (x1 - 12) + '" y="' + (cy + 5) + '" text-anchor="end" font-size="14" font-weight="700" fill="#ffffff">' + val + '</text>');
      } else {
        out.push('<text x="' + (x1 + 10) + '" y="' + (cy + 5) + '" font-size="14" font-weight="700" fill="' + COLORS.ink + '">' + val + '</text>');
      }
    }
    bar('Fork-and-commit', fork, 78, COLORS.fork);
    bar('Wait for reply', serial, 150, COLORS.serial);

    out.push('<text x="' + plotL + '" y="' + (top - 12) + '" font-size="11.5" fill="' + COLORS.ink3 + '">peak frame delay (log scale)</text>');
    chart.innerHTML = out.join('');
    chart.setAttribute('aria-label', 'At ' + LENGTHS[state.lenIdx] + ' reply tokens on ' + state.model + ', fork-and-commit has a peak frame delay of ' + fmtMs(fork) + ' with ' + lateText(forkLate) + '; waiting for the reply has ' + fmtMs(serial) + ' with ' + lateText(serialLate) + '.');
  }

  function renderFpsChart() {
    if (!fpsChart) return;
    var W = 880, plotL = 56, plotR = 752, top = 24, bottom = 232;
    function y(v) { return bottom - (v / 100) * (bottom - top); }
    function x(i) { return plotL + (i / (FPS.length - 1)) * (plotR - plotL); }
    var out = [];
    [0, 25, 50, 75, 100].forEach(function (v) {
      var yy = y(v);
      out.push('<line x1="' + plotL + '" y1="' + yy + '" x2="' + plotR + '" y2="' + yy + '" stroke="' + (v === 0 ? COLORS.axis : COLORS.grid) + '" stroke-width="' + (v === 0 ? '1.2' : '1') + '"/>');
      out.push('<text x="' + (plotL - 10) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="11.5" fill="' + COLORS.ink2 + '">' + v + '</text>');
    });
    out.push('<line x1="' + plotL + '" y1="' + top + '" x2="' + plotL + '" y2="' + bottom + '" stroke="' + COLORS.axis + '" stroke-width="1.2"/>');
    FPS.forEach(function (f, i) {
      out.push('<text x="' + x(i) + '" y="252" text-anchor="middle" font-size="11.5" fill="' + COLORS.ink2 + '">' + f + '</text>');
    });
    out.push('<text x="' + ((plotL + plotR) / 2) + '" y="272" text-anchor="middle" font-size="11.5" fill="' + COLORS.ink2 + '">Input rate (fps), 128-token replies</text>');
    out.push('<text x="' + plotL + '" y="' + (top - 10) + '" font-size="11.5" fill="' + COLORS.ink2 + '">late frames per reply</text>');

    var series = [
      { key: '4B', mode: 'serial', name: '4B wait for reply', color: COLORS.wait4, vals: FPS_LATE['4B'].serial },
      { key: '9B', mode: 'serial', name: '9B wait for reply', color: COLORS.wait9, vals: FPS_LATE['9B'].serial },
      { key: '4B', mode: 'fork', name: '4B fork-and-commit', color: COLORS.fork4, vals: FPS_LATE['4B'].fork },
      { key: '9B', mode: 'fork', name: '9B fork-and-commit', color: COLORS.fork9, vals: FPS_LATE['9B'].fork }
    ];
    series.forEach(function (s) {
      var d = s.vals.map(function (v, i) { return (i === 0 ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' ');
      out.push('<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>');
      var last = s.vals.length - 1;
      out.push('<text x="' + (x(last) + 10) + '" y="' + (y(s.vals[last]) + 4) + '" font-size="12" font-weight="700" fill="' + s.color + '">' + s.vals[last] + '</text>');
      s.vals.forEach(function (v, i) {
        out.push('<circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="3.6" fill="' + s.color + '" stroke="#ffffff" stroke-width="1.4"><title>' + s.name + ' at ' + FPS[i] + ' fps: ' + lateText(v) + ' per 128-token reply</title></circle>');
      });
    });
    fpsChart.innerHTML = out.join('');
  }

  if (chart && fpsChart) {
    var modelButtons = Array.prototype.slice.call(document.querySelectorAll('#lat-model button'));
    modelButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.model = btn.getAttribute('data-model');
        modelButtons.forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        renderLengthChart();
      });
    });
    lenInput.addEventListener('input', function () {
      state.lenIdx = Math.max(0, Math.min(LENGTHS.length - 1, parseInt(lenInput.value, 10)));
      renderLengthChart();
    });
    renderLengthChart();
    renderFpsChart();
  }

  /* ── References: BibTeX toggle and copy ───────────────────────── */
  document.querySelectorAll('.ref-btn[aria-controls]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var pre = document.getElementById(btn.getAttribute('aria-controls'));
      if (!pre) return;
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', open ? 'false' : 'true');
      pre.hidden = open;
    });
  });
  document.querySelectorAll('.ref-btn[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var pre = document.getElementById(btn.getAttribute('data-copy'));
      if (!pre) return;
      var text = pre.textContent;
      var done = function (ok) {
        var old = btn.getAttribute('data-label') || btn.textContent;
        btn.setAttribute('data-label', old);
        btn.textContent = ok ? 'Copied' : 'Select & copy';
        btn.classList.toggle('is-copied', ok);
        window.setTimeout(function () { btn.textContent = old; btn.classList.remove('is-copied'); }, 1500);
      };
      var legacyCopy = function () {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        document.body.appendChild(ta);
        ta.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        document.body.removeChild(ta);
        return ok;
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          function () { done(true); },
          function () { done(legacyCopy()); }
        );
      } else {
        done(legacyCopy());
      }
    });
  });
})();
