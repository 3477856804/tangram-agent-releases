/* ============================================================
   flow.js —— v9 增量动效层（独立文件，不改动 motion.js）
   ------------------------------------------------------------
   只做 v8 尚未覆盖、且有明确感知价值的四类动效：
     1) 下载卡片悬停流光（仅 hover 触发，非常驻）
     2) 首屏徽标呼吸光环（纯 transform/opacity）
     3) 桌面端光标彗尾（轻量 canvas，离屏/减弱偏好自动停）
     4) 下载区真实测速徽标（拉 /dl/android 2MB 样本计时）
   约定：尊重 prefers-reduced-motion；不阻塞首屏；失败静默降级。
   ============================================================ */
(function () {
  'use strict';

  var reduce = !!(window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var fine = !!(window.matchMedia &&
    window.matchMedia('(hover:hover) and (pointer:fine)').matches);

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) {
    return Array.prototype.slice.call((r || document).querySelectorAll(s));
  }

  /* ---------- 1. 下载卡片悬停流光 ---------- */
  // 纯 CSS 实现（.dl[data-shine]::after），这里只负责打标记，
  // 避免在 CSS 里对全部 .dl 无条件挂载伪元素动画。
  $$('.dl').forEach(function (el) { el.setAttribute('data-shine', ''); });

  /* ---------- 2. 首屏徽标呼吸光环 ---------- */
  var mark = $('.hero-mark');
  if (mark && !reduce) {
    var ring = document.createElement('span');
    ring.className = 'flow-halo';
    ring.setAttribute('aria-hidden', 'true');
    mark.appendChild(ring);
  }

  /* ---------- 3. 桌面端光标彗尾 ---------- */
  (function cometTrail() {
    if (reduce || !fine) return;               // 触屏 / 减弱偏好直接旁路
    var cv = document.createElement('canvas');
    cv.className = 'flow-comet';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);

    var ctx = cv.getContext && cv.getContext('2d');
    if (!ctx) { cv.remove(); return; }

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pts = [];
    var MAX = 20;
    var raf = 0, running = false;
    var x = -100, y = -100;

    function resize() {
      cv.width = Math.floor(window.innerWidth * dpr);
      cv.height = Math.floor(window.innerHeight * dpr);
      cv.style.width = window.innerWidth + 'px';
      cv.style.height = window.innerHeight + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    function onMove(e) {
      x = e.clientX; y = e.clientY;
      pts.push({ x: x, y: y, a: 1 });
      if (pts.length > MAX) pts.shift();
      start();
    }
    window.addEventListener('pointermove', onMove, { passive: true });

    function start() {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(loop);
    }
    function loop() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      var alive = false;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        p.a *= 0.92;                            // 尾巴渐隐
        if (p.a < 0.02) continue;
        alive = true;
        var r = 1 + (i / pts.length) * 2.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(37,99,235,' + (p.a * 0.28).toFixed(3) + ')';
        ctx.fill();
      }
      if (alive) {
        raf = requestAnimationFrame(loop);
      } else {
        running = false;
        pts.length = 0;
      }
    }

    // 页面不可见时暂停，避免空转耗电
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        running = false;
      }
    });
  })();

  /* ---------- 4. 下载区真实测速徽标 ---------- */
  (function speedBadge() {
    var host = $('#buildMeta');
    if (!host) return;                          // 下载区缺失则静默跳过

    var badge = document.createElement('span');
    badge.className = 'flow-speed';
    badge.setAttribute('aria-live', 'polite');
    badge.innerHTML =
      '<span class="flow-speed-dot"></span>' +
      '<span class="flow-speed-text">测速中…</span>';
    host.insertAdjacentElement('afterend', badge);
    var text = $('.flow-speed-text', badge);

    function fmt(mbps) {
      if (mbps >= 1) return mbps.toFixed(1) + ' MB/s';
      return Math.max(1, Math.round(mbps * 1024)) + ' KB/s';
    }

    function measure() {
      badge.classList.add('is-testing');
      text.textContent = '测速中…';
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
      var SAMPLE = 2 * 1024 * 1024;             // 拉 2MB 样本
      var t0 = performance.now();
      fetch('/dl/android', {
        headers: { Range: 'bytes=0-' + (SAMPLE - 1) },
        signal: ctrl ? ctrl.signal : undefined,
        cache: 'no-store'
      }).then(function (r) {
        if (!r || (!r.ok && r.status !== 206)) throw new Error('bad');
        return r.arrayBuffer();
      }).then(function (buf) {
        var dt = (performance.now() - t0) / 1000;
        var mbps = buf.byteLength / dt / 1024 / 1024;
        text.innerHTML = '边缘加速 <b>' + fmt(mbps) + '</b>';
        badge.classList.remove('is-testing');
      }).catch(function () {
        // 测速失败不打扰用户，显示通用说明
        text.textContent = '边缘加速通道已就绪';
        badge.classList.remove('is-testing');
      }).then(function () { clearTimeout(timer); });
    }

    // 首屏加载完成后再测，避免和主内容抢带宽
    if (document.readyState === 'complete') {
      setTimeout(measure, 400);
    } else {
      window.addEventListener('load', function () { setTimeout(measure, 400); });
    }
  })();
})();
