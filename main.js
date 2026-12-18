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
    return n + ' 帧迟到';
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

    lenOut.textContent = fmtInt(LENGTHS[state.lenIdx]) + ' 个 token';
    lenInput.style.setProperty('--fill-pct', (state.lenIdx / (LENGTHS.length - 1) * 100).toFixed(1) + '%');

    var ratio = serial / fork;
    var ratioVal, ratioSub;
    if (ratio >= 1.05) {
      ratioVal = '低 ' + Math.round(ratio) + '\u00d7';
      ratioSub = '峰值延迟 · 相比等待回复';
    } else if (ratio <= 0.95) {
      ratioVal = '高 ' + (1 / ratio).toFixed(1) + '\u00d7';
      ratioSub = '等待回复更快';
    } else {
      ratioVal = '基本持平';
      ratioSub = '两者都能在 1 秒内完成';
    }
    document.getElementById('lat-ratio-val').textContent = ratioVal;
    document.getElementById('lat-ratio-sub').textContent = ratioSub;

    var x0 = 152, xEndMax = 812, top = 4, axisY = 96;
    var lo = Math.log10(10), hi = Math.log10(40000);
    function x(v) {
      var t = (Math.log10(Math.max(v, 10)) - lo) / (hi - lo);
      return x0 + t * (xEndMax - x0);
    }
    var out = [];
    out.push('<defs>' +
      '<linearGradient id="latBarFork" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4aa3ff"/><stop offset="1" stop-color="#1783ff"/></linearGradient>' +
      '<linearGradient id="latBarWait" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f5a742"/><stop offset="1" stop-color="#e8890c"/></linearGradient>' +
      '</defs>');
    [[10, '10 ms'], [100, '100 ms'], [1000, '1 s'], [10000, '10 s']].forEach(function (t) {
      var tx = x(t[0]);
      out.push('<line x1="' + tx + '" y1="' + top + '" x2="' + tx + '" y2="' + axisY + '" stroke="' + COLORS.grid + '" stroke-width="1"/>');
      out.push('<line x1="' + tx + '" y1="' + axisY + '" x2="' + tx + '" y2="' + (axisY + 5) + '" stroke="' + COLORS.axis + '" stroke-width="1.2"/>');
      out.push('<text x="' + tx + '" y="' + (axisY + 23) + '" text-anchor="middle" font-size="11.5" fill="' + COLORS.ink2 + '">' + t[1] + '</text>');
    });
    out.push('<line x1="' + x0 + '" y1="' + axisY + '" x2="' + xEndMax + '" y2="' + axisY + '" stroke="' + COLORS.axis + '" stroke-width="1.2"/>');
    var xs = x(1000);
    out.push('<line x1="' + xs + '" y1="' + top + '" x2="' + xs + '" y2="' + axisY + '" stroke="#8f9bad" stroke-width="1.2" stroke-dasharray="4 4"/>');

    function bar(label, sub, value, y, color, grad) {
      var h = 32, cy = y + h / 2;
      var xe = x(value), w = Math.max(4, xe - x0);
      out.push('<text x="' + (x0 - 12) + '" y="' + (cy - 1) + '" text-anchor="end" font-size="13" font-weight="600" fill="' + COLORS.ink + '">' + label + '</text>');
      out.push('<text x="' + (x0 - 12) + '" y="' + (cy + 14) + '" text-anchor="end" font-size="11.5" fill="' + COLORS.ink2 + '">' + sub + '</text>');
      out.push('<rect x="' + x0 + '" y="' + y + '" width="' + (xEndMax - x0) + '" height="' + h + '" rx="5" fill="#f4f6f9"/>');
      out.push('<rect x="' + x0 + '" y="' + y + '" width="' + w.toFixed(1) + '" height="' + h + '" rx="5" fill="url(#' + grad + ')"/>');
      var val = fmtMs(value);
      if (xe > xEndMax - 86) {
        out.push('<text x="' + (xe - 12) + '" y="' + (cy + 5) + '" text-anchor="end" font-size="14" font-weight="700" fill="#ffffff">' + val + '</text>');
      } else {
        out.push('<text x="' + (xe + 10) + '" y="' + (cy + 5) + '" font-size="14" font-weight="700" fill="' + COLORS.ink + '">' + val + '</text>');
      }
    }
    bar('Fork-and-commit', lateText(forkLate), fork, 4, COLORS.fork, 'latBarFork');
    bar('等待回复', lateText(serialLate), serial, 52, COLORS.serial, 'latBarWait');

    chart.innerHTML = out.join('');
    chart.setAttribute('aria-label', '在 ' + state.model + ' 模型、回复长度 ' + fmtInt(LENGTHS[state.lenIdx]) + ' 个 token 时，fork-and-commit 的峰值帧延迟为 ' + fmtMs(fork) + '，' + lateText(forkLate) + '；等待回复的峰值帧延迟为 ' + fmtMs(serial) + '，' + lateText(serialLate) + '。');
  }

  function renderFpsChart() {
    if (!fpsChart) return;
    var plotL = 52, plotR = 806, top = 16, bottom = 186;
    function y(v) { return bottom - (v / 100) * (bottom - top); }
    function x(i) { return plotL + (i / (FPS.length - 1)) * (plotR - plotL); }
    var out = [];
    out.push('<defs><linearGradient id="latWaitFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5a742" stop-opacity="0.18"/><stop offset="1" stop-color="#f5a742" stop-opacity="0"/></linearGradient></defs>');
    [25, 50, 75, 100].forEach(function (v) {
      var yy = y(v);
      out.push('<line x1="' + plotL + '" y1="' + yy + '" x2="' + plotR + '" y2="' + yy + '" stroke="' + COLORS.grid + '" stroke-width="1"/>');
    });
    [0, 25, 50, 75, 100].forEach(function (v) {
      out.push('<text x="' + (plotL - 10) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="11.5" fill="' + COLORS.ink2 + '">' + v + '</text>');
    });
    out.push('<line x1="' + plotL + '" y1="' + bottom + '" x2="' + plotR + '" y2="' + bottom + '" stroke="' + COLORS.axis + '" stroke-width="1.2"/>');
    FPS.forEach(function (f, i) {
      out.push('<line x1="' + x(i) + '" y1="' + bottom + '" x2="' + x(i) + '" y2="' + (bottom + 4) + '" stroke="' + COLORS.axis + '" stroke-width="1"/>');
      out.push('<text x="' + x(i) + '" y="' + (bottom + 21) + '" text-anchor="middle" font-size="11.5" fill="' + COLORS.ink2 + '">' + f + '</text>');
    });
    out.push('<text x="' + ((plotL + plotR) / 2) + '" y="' + (bottom + 41) + '" text-anchor="middle" font-size="12" fill="' + COLORS.ink2 + '">输入帧率（fps）</text>');
    var midY = (top + bottom) / 2;
    out.push('<text x="14" y="' + midY + '" text-anchor="middle" font-size="12" fill="' + COLORS.ink2 + '" transform="rotate(-90 14 ' + midY + ')">迟到帧数 / 回复</text>');

    var series = [
      { name: '4B 等待回复', color: COLORS.wait4, label: '#c26a00', width: 2.2, r: 3.2, vals: FPS_LATE['4B'].serial, fill: null },
      { name: '9B 等待回复', color: COLORS.wait9, label: '#b35f00', width: 2.2, r: 3.2, vals: FPS_LATE['9B'].serial, fill: 'latWaitFill' },
      { name: '4B fork-and-commit', color: COLORS.fork4, label: '#2f7fd6', width: 4.4, r: 4.4, vals: FPS_LATE['4B'].fork, fill: null },
      { name: '9B fork-and-commit', color: COLORS.fork9, label: '#0b63ce', width: 2.2, r: 2.6, vals: FPS_LATE['9B'].fork, fill: null }
    ];
    series.forEach(function (s) {
      var pts = s.vals.map(function (v, i) { return x(i).toFixed(1) + ' ' + y(v).toFixed(1); });
      if (s.fill) {
        out.push('<path d="M' + pts.join(' L') + ' L' + plotR.toFixed(1) + ' ' + bottom + ' L' + plotL.toFixed(1) + ' ' + bottom + ' Z" fill="url(#' + s.fill + ')"/>');
      }
      out.push('<path d="M' + pts.join(' L') + '" fill="none" stroke="' + s.color + '" stroke-width="' + s.width + '" stroke-linejoin="round" stroke-linecap="round"/>');
      var last = s.vals.length - 1;
      out.push('<text x="' + (x(last) + 9) + '" y="' + (y(s.vals[last]) + 4) + '" font-size="12.5" font-weight="700" fill="' + s.label + '">' + s.vals[last] + '</text>');
      s.vals.forEach(function (v, i) {
        out.push('<circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="' + s.r + '" fill="' + s.color + '" stroke="#ffffff" stroke-width="1.5"><title>' + s.name + '，' + FPS[i] + ' fps：' + lateText(v) + '（每次 128-token 回复）</title></circle>');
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
        btn.textContent = ok ? '已复制' : '请手动复制';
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
