/* 檀阁瑞木 TANGRAM · 动效引擎
   只做低成本高回报的事：滚动揭示、数字滚动、轻微视差、卡片聚光、
   指针倾斜、按钮磁吸、滚动进度。全部只写 transform / opacity。
   约定：零依赖；prefers-reduced-motion 下除揭示外全部停用。 */
(function () {
  'use strict';

  var doc = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var fine = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);

  /* ---------- 1. 首屏入场 ---------- */
  var hero = document.querySelector('.hero');
  if (hero) {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { hero.classList.add('is-in'); });
    });
  }

  /* ---------- 2. 滚动揭示 ---------- */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
  function showAll() {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }
  if (!('IntersectionObserver' in window)) {
    showAll();
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        var delay = parseInt(el.getAttribute('data-delay') || '0', 10);
        if (delay) el.style.setProperty('--d', (delay / 1000) + 's');
        el.classList.add('is-in');
        io.unobserve(el);
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(function (el) { io.observe(el); });
    // 兜底：极端情况下（如打印、爬虫）2.5s 后强制显示
    setTimeout(function () {
      revealEls.forEach(function (el) {
        if (!el.classList.contains('is-in') && el.getBoundingClientRect().top < window.innerHeight) {
          el.classList.add('is-in');
        }
      });
    }, 2500);
  }

  /* ---------- 3. 数字滚动 ---------- */
  var counters = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));
  function animateCount(el) {
    var target = parseFloat(el.getAttribute('data-count')) || 0;
    if (reduce || !target) { el.textContent = String(target); return; }
    var start = performance.now();
    var dur = 1150;
    function tick(now) {
      var t = Math.min(1, (now - start) / dur);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(target * eased));
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = String(target);
    }
    requestAnimationFrame(tick);
  }
  if (counters.length) {
    if (!('IntersectionObserver' in window)) {
      counters.forEach(animateCount);
    } else {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          animateCount(en.target);
          cio.unobserve(en.target);
        });
      }, { threshold: 0.6 });
      counters.forEach(function (c) { cio.observe(c); });
    }
  }

  /* ---------- 4. 卡片聚光（只写 CSS 变量） ---------- */
  if (fine && !reduce) {
    document.querySelectorAll('[data-spot]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
      }, { passive: true });
    });
  }

  /* ---------- 5. 指针倾斜 ---------- */
  if (fine && !reduce) {
    document.querySelectorAll('[data-tilt]').forEach(function (el) {
      var rect = null;
      var raf = 0;
      var tx = 0, ty = 0;
      el.style.transition = 'transform .45s cubic-bezier(.22,1,.36,1)';

      function apply() {
        el.style.transform = 'perspective(1400px) rotateX(' + ty.toFixed(2) + 'deg) rotateY(' + tx.toFixed(2) + 'deg)';
        raf = 0;
      }
      el.addEventListener('pointerenter', function () { rect = el.getBoundingClientRect(); });
      el.addEventListener('pointermove', function (e) {
        if (!rect) rect = el.getBoundingClientRect();
        var cx = (e.clientX - rect.left) / rect.width - 0.5;
        var cy = (e.clientY - rect.top) / rect.height - 0.5;
        tx = cx * 3.2;
        ty = -cy * 2.4;
        if (!raf) raf = requestAnimationFrame(apply);
      }, { passive: true });
      el.addEventListener('pointerleave', function () {
        tx = 0; ty = 0; rect = null;
        if (!raf) raf = requestAnimationFrame(apply);
      });
    });
  }

  /* ---------- 6. 按钮磁吸 ---------- */
  if (fine && !reduce) {
    document.querySelectorAll('[data-magnetic]').forEach(function (btn) {
      var strength = parseFloat(btn.getAttribute('data-magnetic')) || 0.2;
      var raf = 0, dx = 0, dy = 0;
      function apply() {
        btn.style.transform = 'translate3d(' + dx.toFixed(2) + 'px,' + (dy - 2).toFixed(2) + 'px,0)';
        raf = 0;
      }
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        dx = (e.clientX - (r.left + r.width / 2)) * strength;
        dy = (e.clientY - (r.top + r.height / 2)) * strength;
        if (!raf) raf = requestAnimationFrame(apply);
      }, { passive: true });
      btn.addEventListener('pointerleave', function () {
        dx = 0; dy = 0;
        if (!raf) raf = requestAnimationFrame(apply);
      });
    });
  }

  /* ---------- 7. 轻微视差 ---------- */
  var parallaxEls = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));
  var pRaf = 0;
  function runParallax() {
    pRaf = 0;
    if (reduce || !parallaxEls.length) return;
    var vh = window.innerHeight;
    parallaxEls.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -120 || r.top > vh + 120) return;
      var center = (r.top + r.height / 2 - vh / 2) / vh; // -0.5 ~ 0.5
      var amount = parseFloat(el.getAttribute('data-parallax')) || 0.05;
      el.style.setProperty('--py', (center * amount * -160).toFixed(1) + 'px');
    });
  }
  function queueParallax() { if (!pRaf) pRaf = requestAnimationFrame(runParallax); }
  if (parallaxEls.length && !reduce) {
    window.addEventListener('scroll', queueParallax, { passive: true });
    window.addEventListener('resize', queueParallax, { passive: true });
    queueParallax();
  }

  /* ---------- 8. 滚动状态：吸顶导航 / 进度条 / 回到顶部 ---------- */
  var nav = document.getElementById('nav');
  var progressBar = document.querySelector('#progress span');
  var toTop = document.getElementById('toTop');
  var sRaf = 0;

  function onScrollFrame() {
    sRaf = 0;
    var y = window.pageYOffset || doc.scrollTop;
    var h = doc.scrollHeight - window.innerHeight;
    if (nav) nav.classList.toggle('is-scrolled', y > 8);
    if (progressBar) progressBar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0).toFixed(4) + ')';
    if (toTop) toTop.classList.toggle('is-on', y > window.innerHeight * 0.7);
    if (parallaxEls.length) queueParallax();
  }
  window.addEventListener('scroll', function () {
    if (!sRaf) sRaf = requestAnimationFrame(onScrollFrame);
  }, { passive: true });
  onScrollFrame();

  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });
  }

  /* ---------- 9. 光标光晕（仅精确指针） ---------- */
  var glow = document.getElementById('cursorGlow');
  if (glow && fine && !reduce) {
    var gx = window.innerWidth / 2, gy = window.innerHeight / 2;
    var cx = gx, cy = gy;
    var gRaf = 0, active = false;

    document.addEventListener('pointermove', function (e) {
      gx = e.clientX; gy = e.clientY;
      if (!active) { active = true; glow.classList.add('on'); }
      if (!gRaf) gRaf = requestAnimationFrame(loop);
    }, { passive: true });

    function loop() {
      gRaf = 0;
      cx += (gx - cx) * 0.12;
      cy += (gy - cy) * 0.12;
      glow.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      if (Math.abs(gx - cx) > 0.5 || Math.abs(gy - cy) > 0.5) {
        gRaf = requestAnimationFrame(loop);
      }
    }

    document.addEventListener('pointerleave', function () { glow.classList.remove('on'); active = false; });
    window.addEventListener('blur', function () { glow.classList.remove('on'); active = false; });
  }

  /* ---------- 10. 锚点滚动留出导航高度 ---------- */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (!id || id === '#') return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      var top = target.getBoundingClientRect().top + window.pageYOffset - 76;
      window.scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' });
      history.replaceState(null, '', id);
    });
  });

})();
