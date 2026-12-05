/* 檀阁瑞木 TANGRAM 官网 · 动效层
   职责：滚动揭示、视差、数字滚动、磁吸按钮、3D 倾斜、光标光晕、
   首屏七巧板 Canvas 背景。
   约定：零外部依赖；prefers-reduced-motion 下全部降级为静态。 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = !!(mq && mq.matches);
  var fine = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)').matches : false;

  var EASE = function (t) { return 1 - Math.pow(1 - t, 4); }; // easeOutQuart

  /* ---------- 1. 首屏入场 ---------- */
  var hero = document.querySelector('.hero');
  if (hero) {
    // 下一帧再触发，保证初始状态先被浏览器采纳，过渡才会播放
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { hero.classList.add('is-in'); });
    });
  }

  /* ---------- 2. 滚动揭示 ---------- */
  var revealTargets = [
    '.sec-head', '.about-text p', '.about-fig', '.cap-row',
    '.dl-intro', '.dl-row', '.dl-note', '.update-note',
    '.faq-list details', '.community-grid > *', '.band-quote p', '.stat'
  ];
  var revealEls = [];
  revealTargets.forEach(function (sel) {
    Array.prototype.forEach.call(document.querySelectorAll(sel), function (el) {
      if (!el.classList.contains('reveal')) el.classList.add('reveal');
      revealEls.push(el);
    });
  });

  // 同组元素错峰：按父容器分组，组内依次 +70ms，上限 420ms
  var groups = new Map();
  revealEls.forEach(function (el) {
    var key = el.parentNode;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(el);
  });
  groups.forEach(function (list) {
    list.forEach(function (el, i) {
      el.style.setProperty('--d', Math.min(i * 70, 420) + 'ms');
    });
  });

  if (reduce || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* ---------- 3. 图片：自动包一层画框（视差 + 悬停光泽） ---------- */
  Array.prototype.forEach.call(
    document.querySelectorAll('.about-fig img, .cap-fig img'),
    function (img) {
      if (img.parentNode.classList.contains('fig-frame')) return;
      var frame = document.createElement('span');
      frame.className = 'fig-frame';
      img.parentNode.insertBefore(frame, img);
      frame.appendChild(img);
      var sheen = document.createElement('span');
      sheen.className = 'fig-sheen';
      sheen.setAttribute('aria-hidden', 'true');
      frame.appendChild(sheen);
      // 画框不参与「位移揭示」——父级 figure / cap-row 已承担，避免位移叠加。
      // 画框只负责图片的缩放归位（is-in）与悬停光泽。
      if (reduce || !('IntersectionObserver' in window)) {
        frame.classList.add('is-in');
      } else {
        new IntersectionObserver(function (entries, obs) {
          entries.forEach(function (e) {
            if (!e.isIntersecting) return;
            e.target.classList.add('is-in');
            obs.unobserve(e.target);
          });
        }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 }).observe(frame);
      }
    }
  );
  // 首屏图片画框直接入场
  var heroFrame = document.querySelector('.hero-fig .fig-frame');
  if (heroFrame) {
    if (reduce) heroFrame.classList.add('is-in');
    else setTimeout(function () { heroFrame.classList.add('is-in'); }, 380);
  }

  /* ---------- 4. 数字滚动 ---------- */
  var counters = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));
  function runCount(el) {
    var target = parseFloat(el.getAttribute('data-count')) || 0;
    var suffix = el.getAttribute('data-suffix') || '';
    if (reduce || target === 0) { el.textContent = target + suffix; return; }
    var dur = 1500, t0 = null;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      el.textContent = Math.round(EASE(p) * target) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  if (!reduce && 'IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        runCount(e.target);
        cio.unobserve(e.target);
      });
    }, { threshold: 0.4 });
    counters.forEach(function (el) { cio.observe(el); });
  } else {
    counters.forEach(runCount);
  }

  /* ---------- 5. 滚动驱动：进度条 / 顶栏 / 导航高亮 / 视差 ---------- */
  var bar = $('scrollProgress');
  var barSpan = bar ? bar.querySelector('span') : null;
  var head = document.querySelector('.site-head');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.head-nav a[href^="#"]'));
  var sections = navLinks.map(function (a) {
    return document.querySelector(a.getAttribute('href'));
  });
  var parallaxEls = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var vh = window.innerHeight || 1;
      var docH = Math.max(
        document.body.scrollHeight, document.documentElement.scrollHeight
      ) - vh;

      if (barSpan) barSpan.style.transform = 'scaleX(' + (docH > 0 ? Math.min(y / docH, 1) : 0) + ')';
      if (head) head.classList.toggle('is-scrolled', y > 12);

      // 导航高亮：当前视口内最靠上的区块
      var current = null;
      for (var i = 0; i < sections.length; i++) {
        var s = sections[i];
        if (!s) continue;
        var r = s.getBoundingClientRect();
        if (r.top <= vh * 0.35) current = i;
      }
      navLinks.forEach(function (a, i) { a.classList.toggle('is-active', i === current); });

      // 视差：仅在元素可见时位移；位移量按元素高度封顶，
      // 保证永远落在「容器裁切 + 图片余量」的安全范围内，不会外溢压住文字。
      if (!reduce) {
        for (var j = 0; j < parallaxEls.length; j++) {
          var el = parallaxEls[j];
          var rect = el.getBoundingClientRect();
          if (rect.bottom < -100 || rect.top > vh + 100) continue;
          var k = parseFloat(el.getAttribute('data-parallax')) || 0;
          var raw = (rect.top + rect.height / 2 - vh / 2) * -k;
          var cap = el.offsetHeight * 0.045;
          var offset = Math.max(-cap, Math.min(cap, raw));
          el.style.translate = '0 ' + offset.toFixed(1) + 'px';
        }
      }
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  /* ---------- 6. 磁吸按钮 ---------- */
  if (!reduce && fine) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-magnetic]'), function (el) {
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        el.style.transform = 'translate3d(' + (dx * 5).toFixed(1) + 'px,' + (dy * 4).toFixed(1) + 'px,0)';
      });
      el.addEventListener('mouseleave', function () { el.style.transform = ''; });
    });
  }

  /* ---------- 7. 3D 倾斜 ---------- */
  if (!reduce && fine) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-tilt]'), function (el) {
      var frame = el.querySelector('.fig-frame') || el;
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        frame.style.setProperty('--ry', (px * 7).toFixed(2) + 'deg');
        frame.style.setProperty('--rx', (-py * 5).toFixed(2) + 'deg');
      });
      el.addEventListener('mouseleave', function () {
        frame.style.setProperty('--ry', '0deg');
        frame.style.setProperty('--rx', '0deg');
      });
    });
  }

  /* ---------- 8. 光标光晕 ---------- */
  var glow = $('cursorGlow');
  if (glow && !reduce && fine) {
    var gx = -999, gy = -999, tx = -999, ty = -999, gOn = false;
    window.addEventListener('mousemove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!gOn) { gOn = true; glow.classList.add('on'); gx = tx; gy = ty; }
    }, { passive: true });
    document.addEventListener('mouseleave', function () { gOn = false; glow.classList.remove('on'); });
    (function loop() {
      gx += (tx - gx) * 0.14;
      gy += (ty - gy) * 0.14;
      glow.style.transform = 'translate3d(' + gx.toFixed(1) + 'px,' + gy.toFixed(1) + 'px,0)';
      requestAnimationFrame(loop);
    })();
  }

  /* ---------- 9. 首屏七巧板 Canvas 背景 ----------
     七块基本图形缓慢漂浮、彼此连线，鼠标靠近时轻轻推开。
     只在首屏可见时绘制，滚走即暂停。 */
  var canvas = $('heroCanvas');
  if (canvas && canvas.getContext && !reduce) {
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, dpr = 1;
    var accent = '#a4472b', accentRGB = '164,71,43';
    var mx = -9999, my = -9999;
    var visible = true, raf = 0;

    // 七巧板的七块：2 大三角、1 中三角、2 小三角、1 正方形、1 平行四边形（中心归零）
    var SHAPES = [
      [[0, -1], [1, .78], [-1, .78]],
      [[0, -1], [1, .78], [-1, .78]],
      [[0, -.72], [.72, .55], [-.72, .55]],
      [[0, -.5], [.5, .38], [-.5, .38]],
      [[0, -.5], [.5, .38], [-.5, .38]],
      [[0, -.62], [.62, 0], [0, .62], [-.62, 0]],
      [[-.85, -.32], [.25, -.32], [.85, .32], [-.25, .32]]
    ];
    var pieces = [];

    function readAccent() {
      var v = getComputedStyle(root).getPropertyValue('--accent').trim();
      if (v) accent = v;
      // 把 #rrggbb 解析成 rgb 分量，供 strokeStyle 拼透明度
      if (/^#[0-9a-f]{6}$/i.test(accent)) {
        accentRGB = parseInt(accent.slice(1, 3), 16) + ',' +
                    parseInt(accent.slice(3, 5), 16) + ',' +
                    parseInt(accent.slice(5, 7), 16);
      }
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth || 1;
      H = canvas.clientHeight || 1;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function seed() {
      pieces = [];
      var n = W < 700 ? 7 : 13;
      for (var i = 0; i < n; i++) {
        pieces.push({
          shape: i % SHAPES.length,
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.34,
          vy: (Math.random() - 0.5) * 0.34,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.0045,
          size: 26 + Math.random() * 46,
          a: 0.10 + Math.random() * 0.16
        });
      }
    }

    function draw() {
      raf = 0;
      if (!visible) return;
      ctx.clearRect(0, 0, W, H);

      var i, j, p, q;
      // 鼠标斥力 + 位移
      for (i = 0; i < pieces.length; i++) {
        p = pieces[i];
        var dx = p.x - mx, dy = p.y - my;
        var d2 = dx * dx + dy * dy;
        if (d2 < 190 * 190 && d2 > 1) {
          var d = Math.sqrt(d2);
          var push = (190 - d) / 190 * 0.55;
          p.x += (dx / d) * push;
          p.y += (dy / d) * push;
        }
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        if (p.x < -80) p.x = W + 80;
        if (p.x > W + 80) p.x = -80;
        if (p.y < -80) p.y = H + 80;
        if (p.y > H + 80) p.y = -80;
      }

      // 连线：越近越明显
      ctx.lineWidth = 1;
      for (i = 0; i < pieces.length; i++) {
        for (j = i + 1; j < pieces.length; j++) {
          p = pieces[i]; q = pieces[j];
          var ex = p.x - q.x, ey = p.y - q.y;
          var dist = Math.sqrt(ex * ex + ey * ey);
          if (dist < 210) {
            ctx.strokeStyle = 'rgba(' + accentRGB + ',' + ((1 - dist / 210) * 0.20).toFixed(3) + ')';
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }
      }

      // 图形：细描边 + 极淡填充
      for (i = 0; i < pieces.length; i++) {
        p = pieces[i];
        var pts = SHAPES[p.shape];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        for (j = 0; j < pts.length; j++) {
          var X = pts[j][0] * p.size, Y = pts[j][1] * p.size;
          if (j === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(' + accentRGB + ',' + (p.a * 0.16).toFixed(3) + ')';
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = 'rgba(' + accentRGB + ',' + p.a.toFixed(3) + ')';
        ctx.stroke();
        ctx.restore();
      }

      raf = requestAnimationFrame(draw);
    }

    function start() { if (!raf && visible) raf = requestAnimationFrame(draw); }
    function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

    resize();
    seed();
    readAccent();
    start();

    window.addEventListener('resize', function () { resize(); seed(); }, { passive: true });

    if (hero) {
      hero.addEventListener('mousemove', function (e) {
        var r = hero.getBoundingClientRect();
        mx = e.clientX - r.left;
        my = e.clientY - r.top;
      }, { passive: true });
      hero.addEventListener('mouseleave', function () { mx = -9999; my = -9999; });
    }

    // 主题切换后重读强调色
    if ('MutationObserver' in window) {
      new MutationObserver(readAccent).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    }

    // 滚出首屏即暂停绘制
    if ('IntersectionObserver' in window && hero) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) start(); else stop();
      }, { threshold: 0.01 }).observe(hero);
    }
  }
})();
