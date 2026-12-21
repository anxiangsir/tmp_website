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

  // Keep a single copy of each result. Small screens can switch the columns
  // in place, including the larger and smaller baselines in the streaming table.
  document.querySelectorAll('.bench-block .lov2-table').forEach(function (table) {
    const scroller = table.parentElement;
    const headers = [...table.tHead.rows[0].cells];
    const controls = document.createElement('div');
    controls.className = 'seg bench-switch';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', table.getAttribute('aria-label') + '模型规模');
    const groups = ['9B 组', '4B 组', '全部模型'];
    const columns = headers.map((th, index) => {
      if (index < 2) return '';
      const name = th.textContent;
      const split = name.lastIndexOf('-');
      const size = document.createElement('span');
      size.className = 'bench-size';
      size.textContent = name.slice(split + 1);
      const dash = document.createElement('span');
      dash.className = 'bench-dash';
      dash.textContent = '-';
      th.replaceChildren(name.slice(0, split), dash, size);
      return name.endsWith('-4B') ? 'small' : 'large';
    });
    for (const row of table.rows) {
      for (const cell of row.cells) {
        const group = columns[cell.cellIndex];
        if (group) cell.classList.add('model-' + group);
      }
      if (row.parentElement === table.tHead) continue;
      const group = document.createElement('span');
      group.className = 'bench-group';
      group.textContent = row.cells[1].textContent;
      row.cells[0].appendChild(group);
    }
    function choose(i) {
      scroller.dataset.models = ['large', 'small', 'all'][i];
      scroller.scrollLeft = 0;
      [...controls.children].forEach((b, j) => b.setAttribute('aria-pressed', i === j));
    }
    groups.forEach((label, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => choose(i));
      controls.appendChild(button);
    });
    scroller.before(controls);
    choose(0);
  });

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

// Play the composite rows only while the ribbon is in view.
(() => {
  const ribbon = document.querySelector('.ribbon');
  if (!ribbon) return;
  const rows = [...ribbon.querySelectorAll('video')];
  const toggle = document.querySelector('.codec-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = !reduced.matches;
  let visible = false;

  function sync() {
    toggle.hidden = false;
    toggle.textContent = enabled ? 'Ⅱ' : '▶';
    toggle.title = enabled ? '暂停页顶视频' : '播放页顶视频';
    toggle.setAttribute('aria-label', toggle.title);
    if (!enabled || !visible || document.hidden) {
      rows.forEach(row => row.pause());
      return;
    }
    Promise.all(rows.map(row => row.play())).catch(error => {
      if (error.name === 'AbortError') return;
      enabled = false;
      sync();
    });
  }

  toggle.addEventListener('click', () => { enabled = !enabled; sync(); });
  reduced.addEventListener('change', () => { enabled = !reduced.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(ribbon);
})();
