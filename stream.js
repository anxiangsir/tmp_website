/* Figures 3–4 · Fork-and-commit inference and response-ended training. */
(function () {
  'use strict';

  var duplex = document.getElementById('duplex-chart');
  var offline = document.getElementById('offline-chart');
  var online = document.getElementById('online-chart');
  if (!duplex || !offline || !online) return;

  var blue = '#0b63ce', teal = '#097868', rust = '#b74621', gold = '#91600b';
  var ink = '#182535', muted = '#566677', rule = '#c4d2df';
  var frames = 'assets/figures/stream-frames.webp';
  var thumbnails = 'assets/figures/apc-frames.webp';
  var styles = {
    I: [blue, 'white'], P: [teal, 'white'], Q: ['#deecfc', '#194f92'],
    M: ['#ffe29a', '#724900'], A: ['#ffede3', rust], R: [rust, 'white'],
    s: ['#eaf0f5', muted], future: ['#fafcfe', '#73869c'], child: ['#fff5ef', rust]
  };

  // All coordinates are in CSS pixels. Photos are crops of the local atlases;
  // the lanes, tokens, annotations and arrows are drawn as vectors.
  function drawing(host) {
    var width = Math.max(280, host.clientWidth);
    var id = host.id + '-frames';
    var out = ['<defs><image id="' + id + '" href="' + frames + '" width="720" height="960"/>'];
    if (host === offline) out.push('<image id="flow-thumbs" href="' + thumbnails + '" width="2160" height="640"/>');
    out.push('</defs>');

    function box(x, y, w, h, fill, stroke, dashed) {
      out.push('<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" fill="' + fill +
        '" stroke="' + (stroke || 'none') + '"' + (dashed ? ' stroke-dasharray="4 3"' : '') + '/>');
    }
    function text(x, y, label, color, size, anchor) {
      out.push('<text x="' + x + '" y="' + y + '" dy=".34em" text-anchor="' + (anchor || 'middle') +
        '" fill="' + (color || ink) + '" font-size="' + (size || 12) + '">' + label + '</text>');
    }
    function line(x, y, tx, ty, color, dashed) {
      out.push('<path d="M' + x + ' ' + y + 'L' + tx + ' ' + ty + '" stroke="' + (color || rule) +
        '" stroke-width="1.2"' + (dashed ? ' stroke-dasharray="3 3"' : '') + '/>');
    }
    function arrow(x, y, tx, ty, color) {
      line(x, y, tx, ty, color);
      var angle = Math.atan2(ty - y, tx - x) * 180 / Math.PI;
      out.push('<path d="M0 0l-5 -3v6Z" fill="' + color + '" transform="translate(' + tx + ' ' + ty + ') rotate(' + angle + ')"/>');
    }
    function token(x, y, w, value, kind) {
      var style = styles[kind || value];
      box(x - w / 2, y - 11, w, 22, style[0], kind === 'future' ? rule : kind === 'child' ? '#f2ad8c' : null, kind === 'future');
      text(x, y, value, style[1], w < 24 ? 11 : 13);
    }
    function photo(cx, y, w, col, row, border) {
      var x = cx - w / 2, h = w * 2 / 3;
      if (row === null) {
        box(x, y, w, h, '#fafcfe', rule, true);
        return;
      }
      var thumb = row === -1;
      var crop = thumb ? [240 * col, 0, 240, 160] : [180 * col, 120 * row, 180, 120];
      out.push('<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" viewBox="' + crop.join(' ') +
        '" overflow="hidden"><use href="#' + (thumb ? 'flow-thumbs' : id) + '"/></svg>');
      if (border) box(x, y, w, h, 'none', border);
    }
    function stack(x, y, w, col, visible) {
      for (var f = 3; f >= 0; f--) {
        photo(x + (f - 1.5) * w / 10, y + (3 - f) * w / 13, w, col, visible ? f : null, 'white');
      }
    }
    function finish(height, description) {
      host.innerHTML = '<svg role="img" aria-label="' + description + '" viewBox="0 0 ' + width + ' ' + height + '">' + out.join('') + '</svg>';
    }
    return { w: width, small: width < 650, box: box, text: text, line: line, arrow: arrow,
      token: token, photo: photo, stack: stack, finish: finish };
  }

  var stages = ['父流读取首秒画面，保持静默。', '收到问题，等待马越过障碍。', '父流触发回复，子解码器继承此时的 KV 快照。',
    '子解码器生成回答，父流同时读取下一秒视频。', '回答“马正在越过障碍！”作为记忆 M₁ 写回父流，后续帧尚未到达。'];
  var stage = 4;
  var answer = '马正在越过障碍！';
  // Both orientations reveal the same prefix as the parent advances.
  var prefixes = ['', '', answer.slice(0, 1), answer.slice(0, 5), answer];
  var controls = ['⟨s⟩', '⟨s⟩', '⟨R⟩', '⟨s⟩'];

  function drawDuplex() {
    var d = drawing(duplex);
    if (d.small) return verticalDuplex(d);
    var left = d.w * 0.14, col = (d.w - left) / 5;
    var gap = (col - 8) / 4, bw = gap - 4;
    function center(i) { return left + (i + 0.5) * col; }
    var fork = center(2) + gap, memory = center(4) - 1.5 * gap;
    d.text(0, 18, '子解码器', rust, 13, 'start');
    d.text(0, 49, '共享权重 θ', muted, 12, 'start');
    d.text(0, 80, '父流', ink, 13, 'start');
    d.box(0, 105, d.w, 22, '#e9f6f2');
    d.text(5, 116, 'ViT + projector', teal, 12, 'start');
    d.text(0, 150, 'I / P 画布', ink, 12, 'start');
    d.text(0, 203, '视频流 · 30 fps', ink, 12, 'start');

    for (var i = 0; i < 5; i++) {
      var seen = i < 4 && i <= stage;
      var x = center(i) - (i === 1 || i === 4 ? 0.5 : 1) * gap;
      var mid = x + gap / 2;
      if (i === 1 && seen) d.token(x - gap, 80, bw, 'Q₁', 'Q');
      if (i === 4 && stage === 4) d.token(memory, 80, bw, 'M₁', 'M');
      d.token(x, 80, bw, 'I', seen ? 'I' : 'future');
      d.token(x + gap, 80, bw, 'P', seen ? 'P' : 'future');
      d.token(x + 2 * gap, 80, bw, seen ? controls[i] : '···', seen ? (i === 2 ? 'R' : 's') : 'future');
      d.photo(x, 151 - bw / 3, bw, i, seen ? 0 : null, blue);
      d.photo(x + gap, 151 - bw / 3, bw, i, seen ? 4 : null);
      if (seen) {
        d.arrow(x, 150 - bw / 3, x, 94, blue);
        d.arrow(x + gap, 150 - bw / 3, x + gap, 94, teal);
        d.arrow(mid - 6, 180, x, 154 + bw / 3, blue);
        d.arrow(mid + 6, 180, x + gap, 154 + bw / 3, teal);
      }
      d.stack(mid, 182, 53, i, seen);
      if (i > 0) {
        var edge = left + col * i;
        d.line(edge, 131, edge, 234, i === Math.min(4, stage + 1) ? blue : rule, true);
      }
    }

    var end = stage >= 2 ? fork - gap : d.w - 5;
    d.line(left, 18, end, 18, '#e6b39c', true);
    d.box((left + end) / 2 - 50, 7, 100, 22, 'white');
    d.text((left + end) / 2, 18, '等待触发', muted);
    if (stage >= 2) {
      var start = center(0) - gap - bw / 2;
      d.line(start, 50, end, 50, muted);
      d.line(start, 50, start, 57, muted);
      d.line(end, 50, end, 57, muted);
      d.box((start + end) / 2 - 58, 40, 116, 20, 'white');
      d.text((start + end) / 2, 50, '共享 KV 快照 Sₜ', muted);
      d.arrow(fork, 66, fork, 32, rust);
      d.text(fork + 8, 49, '分叉', rust, 12, 'start');
      var pitch = (memory - fork) / (answer.length - 1);
      for (var j = 0; j < answer.length; j++) {
        var generated = j < prefixes[stage].length;
        d.token(fork + pitch * j, 18, pitch - 3, generated ? answer[j] : '', generated ? 'child' : 'future');
      }
    }
    if (stage === 4) {
      d.arrow(memory, 32, memory, 66, gold);
      d.text(memory - 8, 49, '提交', gold, 12, 'end');
    }
    d.finish(235, stages[stage]);
  }

  // Transpose time on phones so that the fork and its return path stay visible.
  function verticalDuplex(d) {
    var w = d.w, v = w * 0.10, a = w * 0.33, p = w * 0.46, parent = w * 0.61, child = w * 0.85;
    var bw = Math.min(48, w * 0.115);
    d.text(v, 12, '30 fps', muted);
    d.text((a + p) / 2, 12, 'ViT + 投影', teal);
    d.text(parent, 12, '父流 θ');
    d.text(child, 12, '子流 θ', rust);
    for (var i = 0; i < 5; i++) {
      var y = 47 + i * 54 + (i === 4 ? 25 : 0);
      var seen = i <= stage && i < 4;
      d.line(0, y - 26, w * 0.7, y - 26, rule, true);
      d.stack(v, y - 23, 34, i, seen);
      d.text(v, y + 17, i + '–' + (i + 1) + ' s', muted, 10);
      if (i === 1 && seen) d.token(w * 0.22, y, 23, 'Q₁', 'Q');
      else if (seen) d.arrow(w * 0.2, y, w * 0.25, y, muted);
      d.photo(a, y - 22, bw, i, seen ? 0 : null, blue);
      d.photo(p, y - 22, bw, i, seen ? 4 : null);
      d.text(a, y + 18, 'I', blue);
      d.text(p, y + 18, 'P', teal);
      d.token(parent, y, 32, seen ? controls[i] : '···', seen ? (i === 2 ? 'R' : 's') : 'future');
    }
    d.text(child, 74, '等待触发', muted);
    if (stage >= 2) {
      d.arrow(parent + 18, 155, child - 18, 155, rust);
      d.text(child, 155, '分叉', rust);
      d.text(child, 175, 'KV 快照 Sₜ', muted, 11);
      d.box(child - 33, 190, 66, 40, '#fff5ef', '#f2ad8c');
      var reply = prefixes[stage] + (stage < 4 ? '…' : '');
      d.text(child, reply.length > 4 ? 202 : 210, reply.slice(0, 4), rust);
      if (reply.length > 4) d.text(child, 218, reply.slice(4), rust);
    }
    if (stage === 4) {
      d.line(child, 231, child, 248, gold);
      d.arrow(child, 248, parent + 18, 248, gold);
      d.text(child - 4, 239, '提交', gold, 11, 'end');
      d.token(parent, 248, 30, 'M₁', 'M');
    }
    d.finish(316, stages[stage]);
  }

  // ViT processes the canvases; text tokens bypass this lane.
  function encoder(d, top, right, centers) {
    d.box(0, top, right, 21, '#e9f6f2');
    if (d.small) d.text(right / 2, top + 10, 'ViT + 投影 → LLM θ', teal, 11);
    else {
      d.text(5, top + 10, 'ViT + projector', teal, 12, 'start');
      d.text(0, top + 43, 'LLM θ', ink, 13, 'start');
    }
    centers.forEach(function (pos) {
      d.arrow(pos.x, d.small ? top + 22 : top - 8, pos.x, top + 29, pos.type === 'I' ? blue : teal);
      d.token(pos.x, top + 43, pos.width, pos.type);
    });
  }

  function drawOffline() {
    var d = drawing(offline);
    var left = d.small ? 25 : 111, right = d.small ? 25 : 50;
    var span = (d.w - left - right) / 3;
    var thumb = (span - 10) / 3, bar = thumb * 2 / 3 + 9;
    var bw = (span - 15) / 4, top = bar + 29 + bw * 2 / 3;
    var centers = [], packed = 0;
    if (!d.small) {
      d.text(0, bar / 2, '视频帧', ink, 12, 'start');
      d.text(0, bar + 3, 'GOP', ink, 12, 'start');
      d.text(0, bar + 19 + bw / 3, 'APC 画布', ink, 12, 'start');
    }
    [0, 3, 1].forEach(function (count, i) {
      var x = left + span * i, anchor = 7, part = count ? (span - 8 - anchor) / count : 0;
      for (var f = 0; f < 3; f++) d.photo(x + 3 + thumb / 2 + f * (thumb + 2), 2, thumb, i * 3 + f, -1);
      d.box(x + 3, bar, span - 6, 6, '#eaf0f5');
      d.box(x + 3, bar, anchor, 6, blue);
      for (var j = 0; j <= count; j++) {
        var cx = x + span / 2 + (j - count / 2) * (bw + 3);
        var start = x + 5 + anchor + (j - 1) * part;
        if (j) d.box(start, bar, part - 2, 6, '#c2e9df', teal);
        d.line(j ? start + part / 2 : x + 6, bar + 6, cx, bar + 19, j ? teal : blue);
        d.photo(cx, bar + 19, bw, j ? packed++ : i * 3, j ? 5 : -1, j ? null : blue);
        centers.push({ x: cx, width: bw, type: j ? 'P' : 'I' });
      }
    });
    encoder(d, top, d.w - right, centers);
    d.token(left - right / 2, top + 43, right - 5, 'Q');
    d.token(d.w - right / 2, top + 43, right - 5, 'A');
    d.text(d.w - right / 2, top + 10, 'CE', rust);
    d.finish(top + 57, '离线：问题 Q 后接三组画布，分别为 I、I P P P 和 I P。仅对回答 A 计算交叉熵。');
  }

  var target = 1; // 0 = first answer, 1 = second answer
  function drawOnline() {
    var d = drawing(online);
    var left = d.small ? 0 : 106, pitch = (d.w - left) / (d.small ? 8 : 16);
    var bw = Math.min(pitch - 5, 56), top = 11 + bw * 2 / 3, stride = top + 93;
    var centers = [];
    function x(i) { return left + ((d.small ? i % 8 : i) + 0.5) * pitch; }
    // Q₁ I P R I P s M₁ | Q₂ I P s I P R A₂. Earlier decisions are context only.
    var last = target ? 3 : 0;
    for (var i = 0; i <= last; i++) {
      var y = d.small && i > 1 ? stride : 0;
      var base = (i < 2 ? 1 : 9) + (i % 2) * 3;
      var active = !target || i > 1;
      var trigger = i === 0 || i === 3;
      if (i % 2 === 0) d.token(x(base - 1), y + top + 43, bw, i === 0 ? 'Q₁' : 'Q₂', 'Q');
      d.photo(x(base), y + 2, bw, i, 6, blue);
      d.photo(x(base + 1), y + 2, bw, i, 7);
      centers.push({ x: x(base), width: bw, type: 'I' }, { x: x(base + 1), width: bw, type: 'P' });
      d.token(x(base + 2), y + top + 43, bw, trigger ? '⟨R⟩' : '⟨s⟩', active ? (trigger ? 'R' : 'A') : 's');
      if (d.small && i === 1) {
        encoder(d, top, d.w, centers);
        centers = [];
      }
    }
    if (target) {
      d.token(x(7), top + 43, bw, 'M₁', 'M');
      d.line(x(3), top + 57, x(3), top + 69, gold);
      d.line(x(3), top + 69, x(7), top + 69, gold);
      d.arrow(x(7), top + 69, x(7), top + 57, gold);
      d.box(x(5) - 32, top + 59, 64, 19, 'white');
      d.text(x(5), top + 69, '写回 A₁', gold);
    }
    var row = d.small && target ? stride : 0;
    var stop = target ? 15 : 4, boundary = x(stop) - pitch / 2, start = x(target ? 9 : 1) - bw / 2;
    encoder(d, row + top, boundary - 4, centers);
    d.text(boundary, row + 9, target ? 'τ₂' : 'τ₁', rust, 13);
    d.line(boundary, row + 19, boundary, row + top + 56, rust, true);
    d.token(x(stop), row + top + 43, bw, target ? 'A₂' : 'A₁', 'A');
    var yLoss = row + top + 64;
    d.line(start, yLoss - 5, start, yLoss, rust);
    d.line(start, yLoss, boundary - 4, yLoss, rust);
    d.line(boundary - 4, yLoss, boundary - 4, yLoss - 5, rust);
    d.text((start + boundary - 4) / 2, yLoss + 12, target ? 'W₂ · SBFL' : 'W₁ · SBFL', rust);
    d.text(x(stop), yLoss + 12, 'CE', rust);
    if (!target) {
      var cut = x(4) + pitch / 2 + 4;
      d.box(cut, 3, d.w - cut - 1, top + 51, '#f8fafc', rule, true);
      d.text((cut + d.w) / 2, (top + 54) / 2, '后续帧不可见', muted, 11);
    }
    d.finish(yLoss + 22, target ? 'X₂：A₁ 完成后以 M₁ 写回。只监督第二个问题的静默、触发信号与回答 A₂。' :
      'X₁：在第一次触发时截断，监督该步的触发信号与回答 A₁，后续帧不可见。');
  }

  function mount(chart, draw) {
    var panel = chart.closest('.flow-diagram');
    panel.hidden = false;
    draw();
    if (!window.ResizeObserver) return window.addEventListener('resize', draw);
    var width = panel.clientWidth;
    new ResizeObserver(function () {
      if (width === panel.clientWidth) return;
      width = panel.clientWidth;
      draw();
    }).observe(panel);
  }

  function inference() {
    var panel = duplex.parentElement;
    var steps = panel.querySelectorAll('.flow-timeline button');
    var play = panel.querySelector('.flow-play');
    var timer;
    function select(i) {
      stage = i;
      steps.forEach(function (button, j) { button.setAttribute('aria-pressed', String(i === j)); });
      drawDuplex();
    }
    function pause() {
      clearInterval(timer);
      timer = null;
      play.querySelector('span').textContent = stage === 4 ? '演示推理' : '继续演示';
      play.querySelector('path').setAttribute('d', 'M2 1L11 6 2 11Z');
    }
    steps.forEach(function (button, i) {
      button.addEventListener('click', function () { select(i); pause(); });
    });
    play.addEventListener('click', function () {
      if (timer) return pause();
      if (stage === 4) select(0);
      play.querySelector('span').textContent = '暂停演示';
      play.querySelector('path').setAttribute('d', 'M2 1h3v10H2zM7 1h3v10H7z');
      timer = setInterval(function () {
        select(stage + 1);
        if (stage === 4) pause();
      }, 1200);
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden && timer) pause(); });
    mount(duplex, function () { select(stage); });
  }

  function training() {
    var targets = online.parentElement.querySelectorAll('.flow-target button');
    targets.forEach(function (button, i) {
      button.addEventListener('click', function () {
        target = i;
        targets.forEach(function (btn, j) { btn.setAttribute('aria-pressed', String(i === j)); });
        document.getElementById('training-sample').textContent = i ? 'X₂' : 'X₁';
        drawOnline();
      });
    });
    mount(online, function () { drawOffline(); drawOnline(); });
  }

  function fallback(chart) {
    var original = chart.closest('figure').querySelector('noscript');
    original.outerHTML = original.textContent;
  }
  var atlas = new Image();
  atlas.onload = function () {
    inference();
    var strip = new Image();
    strip.onload = training;
    strip.onerror = function () { fallback(offline); };
    strip.src = thumbnails;
  };
  atlas.onerror = function () { fallback(duplex); fallback(offline); };
  atlas.src = frames;
})();
