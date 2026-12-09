/* 檀阁瑞木 TANGRAM · 动效层
   职责：滚动揭示、顶栏状态、进度条、浮层视差、卡片倾斜、磁吸、数字滚动。
   约定：单一 rAF 队列；prefers-reduced-motion 时全部旁路；无 JS 时页面完整可读。 */
(function () {
  'use strict';

  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  /* ================= 滚动揭示 ================= */
  var revealEls = $$('[data-reveal]');
  if (revealEls.length) {
    revealEls.forEach(function (el) {
      var d = el.getAttribute('data-delay');
      if (d) el.style.setProperty('--d', d + 'ms');
    });

    if (reduceMotion || !('IntersectionObserver' in window)) {
      revealEls.forEach(function (el) { el.classList.add('is-in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
      revealEls.forEach(function (el) { io.observe(el); });

      // 兜底：极端情况下 2.6s 后强制显示，避免出现空白段
      setTimeout(function () {
        revealEls.forEach(function (el) { el.classList.add('is-in'); });
      }, 2600);
    }
  }

  /* ================= 顶栏 / 进度条 ================= */
  var nav = $('nav');
  var progress = $('progress') ? $('progress').firstElementChild : null;

  function onScrollChrome() {
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    if (nav) nav.classList.toggle('is-scrolled', y > 8);
    if (progress) {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var p = h > 0 ? clamp(y / h, 0, 1) : 0;
      progress.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }
  }

  /* ================= 浮层视差 ================= */
  var floatEls = $$('[data-float]');

  function updateFloat() {
    var vh = window.innerHeight;
    floatEls.forEach(function (el) {
      var stage = el.closest('.stage');
      if (!stage) return;
      var r = stage.getBoundingClientRect();
      if (r.bottom < -120 || r.top > vh + 120) return;
      // 以视口中线为基准，-1 → 1
      var t = clamp((r.top + r.height / 2 - vh / 2) / vh, -1, 1);
      var k = parseFloat(el.getAttribute('data-float')) || 0;
      el.style.setProperty('--py', (t * k * 16).toFixed(2) + 'px');
    });
  }

  /* ================= 单一 rAF 调度 ================= */
  var ticking = false;
  function frame() {
    ticking = false;
    onScrollChrome();
    if (!reduceMotion && floatEls.length) updateFloat();
  }
  function requestTick() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(frame);
  }
  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', requestTick);
  requestTick();

  /* ================= 卡片倾斜 ================= */
  if (!reduceMotion && window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
    $$('[data-tilt]').forEach(function (el) {
      var raf = 0;
      var target = { x: 0, y: 0 };
      var cur = { x: 0, y: 0 };

      function loop() {
        cur.x += (target.x - cur.x) * 0.14;
        cur.y += (target.y - cur.y) * 0.14;
        el.style.transform =
          'perspective(900px) rotateX(' + (-cur.y * 3.2).toFixed(2) + 'deg) rotateY(' + (cur.x * 3.6).toFixed(2) + 'deg) translateY(-2px)';
        if (Math.abs(target.x - cur.x) > 0.001 || Math.abs(target.y - cur.y) > 0.001) {
          raf = requestAnimationFrame(loop);
        } else {
          raf = 0;
        }
      }

      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        target.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
        target.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
        if (!raf) raf = requestAnimationFrame(loop);
      });
      el.addEventListener('pointerleave', function () {
        target.x = 0; target.y = 0;
        if (!raf) raf = requestAnimationFrame(loop);
      });
    });
  }

  /* ================= 磁吸按钮 ================= */
  if (!reduceMotion && window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
    $$('[data-magnetic]').forEach(function (el) {
      var strength = parseFloat(el.getAttribute('data-magnetic')) || 0.2;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) * strength;
        var dy = (e.clientY - (r.top + r.height / 2)) * strength;
        el.style.transform = 'translate(' + clamp(dx, -12, 12).toFixed(1) + 'px,' + clamp(dy, -8, 8).toFixed(1) + 'px)';
      });
      el.addEventListener('pointerleave', function () {
        el.style.transform = '';
      });
    });
  }

  /* ================= 数字滚动 ================= */
  var counters = $$('[data-count]');
  if (counters.length) {
    var run = function (el) {
      var to = parseFloat(el.getAttribute('data-count')) || 0;
      var suffix = el.getAttribute('data-suffix') || '';
      if (reduceMotion) { el.textContent = to + suffix; return; }
      var start = performance.now();
      var dur = 1100;
      var tick = function (now) {
        var p = clamp((now - start) / dur, 0, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(to * eased) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    if ('IntersectionObserver' in window) {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          run(en.target);
          cio.unobserve(en.target);
        });
      }, { threshold: 0.6 });
      counters.forEach(function (el) { cio.observe(el); });
    } else {
      counters.forEach(run);
    }
  }

  /* ================= 锚点平滑滚动（补偿固定顶栏） ================= */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var id = a.getAttribute('href');
    if (!id || id === '#') return;
    var target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    var top = target.getBoundingClientRect().top + window.pageYOffset - (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-h'), 10) || 68) - 8;
    window.scrollTo({ top: top, behavior: reduceMotion ? 'auto' : 'smooth' });
    if (history.replaceState) history.replaceState(null, '', id);
  });
})();
