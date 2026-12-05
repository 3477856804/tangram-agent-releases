/* 檀阁瑞木 TANGRAM 官网 · 动效层（Liquid Glass 版）
   职责：滚动揭示、视差、数字滚动、3D 倾斜、光标光晕、
   玻璃环境高光跟随、SVG 位移贴图生成（真实折射）。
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
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { hero.classList.add('is-in'); });
    });
  }

  /* ---------- 2. 终端逐行打字 ---------- */
  var term = $('demoTerm');
  if (term) {
    if (reduce) term.classList.add('is-typing');
    else setTimeout(function () { term.classList.add('is-typing'); }, 700);
  }

  /* ---------- 3. 滚动揭示 ---------- */
  var revealTargets = [
    '.sec-head', '.about-card', '.cap-card',
    '.dl-intro', '.dl-card', '.dl-note', '.update-note',
    '.faq-card', '.community-card', '.foot-card', '.stat'
  ];
  var revealEls = [];
  revealTargets.forEach(function (sel) {
    Array.prototype.forEach.call(document.querySelectorAll(sel), function (el) {
      if (!el.classList.contains('reveal')) el.classList.add('reveal');
      revealEls.push(el);
    });
  });

  // 同组元素错峰：组内依次 +80ms，上限 400ms
  var groups = new Map();
  revealEls.forEach(function (el) {
    var key = el.parentNode;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(el);
  });
  groups.forEach(function (list) {
    list.forEach(function (el, i) {
      el.style.setProperty('--d', Math.min(i * 80, 400) + 'ms');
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
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* ---------- 4. 图片画框：进入视口后缩放归位 ---------- */
  var frames = Array.prototype.slice.call(document.querySelectorAll('.fig-frame'));
  if (reduce || !('IntersectionObserver' in window)) {
    frames.forEach(function (f) { f.classList.add('is-in'); });
  } else {
    var fio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        fio.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
    frames.forEach(function (f) { fio.observe(f); });
  }

  /* ---------- 5. 数字滚动 ---------- */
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

  /* ---------- 6. 滚动驱动：进度条 / 顶栏 / 导航高亮 / 视差 ---------- */
  var bar = $('scrollProgress');
  var barSpan = bar ? bar.querySelector('span') : null;
  var head = document.querySelector('.site-head');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.head-nav a[href^="#"]'));
  var sections = navLinks.map(function (a) { return document.querySelector(a.getAttribute('href')); });
  var parallaxEls = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var vh = window.innerHeight || 1;
      var docH = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight) - vh;

      if (barSpan) barSpan.style.transform = 'scaleX(' + (docH > 0 ? Math.min(y / docH, 1) : 0) + ')';
      if (head) head.classList.toggle('is-scrolled', y > 12);

      // 导航高亮：当前视口内最靠上的区块
      var current = null;
      for (var i = 0; i < sections.length; i++) {
        var s = sections[i];
        if (!s) continue;
        if (s.getBoundingClientRect().top <= vh * 0.35) current = i;
      }
      navLinks.forEach(function (a, i) { a.classList.toggle('is-active', i === current); });

      // 视差：位移量按元素高度封顶，绝不外溢压住文字
      if (!reduce) {
        for (var j = 0; j < parallaxEls.length; j++) {
          var el = parallaxEls[j];
          var rect = el.getBoundingClientRect();
          if (rect.bottom < -100 || rect.top > vh + 100) continue;
          var k = parseFloat(el.getAttribute('data-parallax')) || 0;
          var raw = (rect.top + rect.height / 2 - vh / 2) * -k;
          var cap = el.offsetHeight * 0.045;
          el.style.translate = '0 ' + Math.max(-cap, Math.min(cap, raw)).toFixed(1) + 'px';
        }
      }
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  /* ---------- 7. 3D 倾斜（首屏演示窗） ---------- */
  if (!reduce && fine) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-tilt]'), function (el) {
      var target = el.querySelector('.demo') || el.firstElementChild || el;
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        target.style.setProperty('--ry', (px * 8).toFixed(2) + 'deg');
        target.style.setProperty('--rx', (-py * 6).toFixed(2) + 'deg');
      });
      el.addEventListener('mouseleave', function () {
        target.style.setProperty('--ry', '0deg');
        target.style.setProperty('--rx', '0deg');
      });
    });
  }

  /* ---------- 8. 玻璃环境高光：跟随光标（Ambient Highlight） ---------- */
  if (!reduce && fine) {
    Array.prototype.forEach.call(document.querySelectorAll('.glass'), function (el) {
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        el.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      }, { passive: true });
    });
  }

  /* ---------- 9. 光标光晕 ---------- */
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

  /* ---------- 10. 真实折射：生成位移贴图 ----------
     对每个 .glass--lens 元素，按其尺寸生成一张位移贴图：
       · 用圆角矩形 SDF 求「到边缘的距离」与「边缘法线」
       · 距离 < refractionHeight 的区域沿法线向内推（模拟厚玻璃边缘折射）
       · R/G 通道编码 x/y 位移，中性值 128
     kyant0 的 lens 参数：refractionHeight ∈ [0, minCornerRadius]，
     refractionAmount 默认等于 height；这里取 height = min(圆角, 短边*0.3)。 */
  var lensEls = Array.prototype.slice.call(document.querySelectorAll('.glass--lens'));
  var supportsLens = !!(window.CSS && CSS.supports && CSS.supports('backdrop-filter', 'url(#x)'));

  if (lensEls.length && supportsLens && !reduce) {
    var mapCache = new Map();

    function sdRoundBox(px, py, hw, hh, r) {
      // 圆角矩形有符号距离：内部为负
      var qx = Math.abs(px) - (hw - r);
      var qy = Math.abs(py) - (hh - r);
      var ox = Math.max(qx, 0), oy = Math.max(qy, 0);
      return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(qx, qy), 0) - r;
    }

    function buildMap(w, h, radius) {
      var key = w + 'x' + h + 'r' + radius;
      if (mapCache.has(key)) return mapCache.get(key);

      // 贴图分辨率：够用即可，位移贴图本身是平滑场
      var scale = Math.min(1, 360 / Math.max(w, h));
      var mw = Math.max(2, Math.round(w * scale));
      var mh = Math.max(2, Math.round(h * scale));
      var cv = document.createElement('canvas');
      cv.width = mw; cv.height = mh;
      var ctx = cv.getContext('2d');
      var img = ctx.createImageData(mw, mh);
      var d = img.data;

      var hw = w / 2, hh = h / 2;
      var r = Math.min(radius, Math.min(hw, hh));
      var height = Math.max(8, Math.min(r, Math.min(w, h) * 0.3)); // refractionHeight
      var amount = height;                                          // refractionAmount

      for (var y = 0; y < mh; y++) {
        for (var x = 0; x < mw; x++) {
          // 映射到元素坐标（中心为原点）
          var px = (x + 0.5) / mw * w - hw;
          var py = (y + 0.5) / mh * h - hh;
          var sd = sdRoundBox(px, py, hw, hh, r);
          var depth = -sd; // 到边缘的内部距离，>0 在内部

          var nx = 0, ny = 0, k = 0;
          if (depth < height) {
            // 数值求 SDF 梯度 = 边缘外法线
            var e = 1;
            var gx2 = sdRoundBox(px + e, py, hw, hh, r) - sdRoundBox(px - e, py, hw, hh, r);
            var gy2 = sdRoundBox(px, py + e, hw, hh, r) - sdRoundBox(px, py - e, hw, hh, r);
            var gl = Math.sqrt(gx2 * gx2 + gy2 * gy2) || 1;
            nx = gx2 / gl; ny = gy2 / gl;
            // 越靠边缘推得越狠，depth→0 时为 1，depth→height 时为 0
            var t = 1 - Math.max(0, depth) / height;
            k = t * t * (3 - 2 * t); // smoothstep，边缘过渡更自然
          }

          // 位移方向：沿法线向内（法线指向外，故取负）
          var dx = -nx * k * amount;
          var dy = -ny * k * amount;

          var i = (y * mw + x) * 4;
          d[i]     = Math.max(0, Math.min(255, Math.round(128 + dx / amount * 127)));
          d[i + 1] = Math.max(0, Math.min(255, Math.round(128 + dy / amount * 127)));
          d[i + 2] = 128;
          d[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      var url = cv.toDataURL('image/png');
      mapCache.set(key, url);
      return url;
    }

    // feDisplacementMap 的 scale 以「贴图像素」为单位，需按缩放比例换算
    function applyLens() {
      lensEls.forEach(function (el, idx) {
        var w = el.offsetWidth, h = el.offsetHeight;
        if (!w || !h) return;
        var cs = getComputedStyle(el);
        var radius = parseFloat(cs.borderTopLeftRadius) || 26;
        var url = buildMap(w, h, Math.round(radius));
        // 每个元素独立滤镜，避免尺寸不同的元素共用同一张贴图
        var fid = 'lg-lens-' + idx;
        var f = $('lg-lens-' + idx);
        if (!f) {
          var svgNS = 'http://www.w3.org/2000/svg';
          f = document.createElementNS(svgNS, 'filter');
          f.setAttribute('id', fid);
          // region 必须大于元素：位移取样会越过元素边界，region 太小时取样被截断
          f.setAttribute('x', '-25%'); f.setAttribute('y', '-25%');
          f.setAttribute('width', '150%'); f.setAttribute('height', '150%');
          f.setAttribute('color-interpolation-filters', 'sRGB');
          f.innerHTML =
            '<feColorMatrix in="SourceGraphic" type="saturate" values="1.8" result="sat"/>' +
            '<feComponentTransfer in="sat" result="cf">' +
              '<feFuncR type="linear" slope="1.06"/><feFuncG type="linear" slope="1.06"/><feFuncB type="linear" slope="1.06"/>' +
            '</feComponentTransfer>' +
            '<feGaussianBlur in="cf" stdDeviation="6" result="blur"/>' +
            '<feImage result="map" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none"/>' +
            '<feDisplacementMap in="blur" in2="map" scale="96" xChannelSelector="R" yChannelSelector="G" result="dR"/>' +
            '<feColorMatrix in="dR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cR"/>' +
            '<feDisplacementMap in="blur" in2="map" scale="66" xChannelSelector="R" yChannelSelector="G" result="dG"/>' +
            '<feColorMatrix in="dG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cG"/>' +
            '<feDisplacementMap in="blur" in2="map" scale="38" xChannelSelector="R" yChannelSelector="G" result="dB"/>' +
            '<feColorMatrix in="dB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="cB"/>' +
            '<feBlend in="cR" in2="cG" mode="screen" result="rg"/>' +
            '<feBlend in="rg" in2="cB" mode="screen"/>';
          var defs = document.querySelector('.lg-defs defs');
          if (defs) defs.appendChild(f);
        }
        var feImg = f.querySelector('feImage');
        if (feImg) feImg.setAttribute('href', url);
        el.style.backdropFilter = 'url(#' + fid + ')';
        el.style.webkitBackdropFilter = 'url(#' + fid + ')';
      });
    }

    applyLens();
    var rt = null;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(applyLens, 220);
    }, { passive: true });
  }

  /* ---- 背景照片缓慢轮换 ----
     只轮换暗色调的三张：极光 / 银河 / 波浪。亮色系的 bubbles 会抢文字焦点，不用。
     两层交叉淡入淡出（CSS transition 3.2s），各自独立漂移，换图无跳变。 */
  (function () {
    var base = document.getElementById('bgPhoto');
    var alt = document.getElementById('bgPhotoAlt');
    if (!base || !alt || reduce) return;
    var shots = [
      'assets/bg/aurora.webp',
      'assets/bg/galaxy.webp',
      'assets/bg/wave.webp'
    ];
    var cur = 0;      // base 当前显示的索引
    var showingAlt = false;
    // 预加载，避免淡入时空白
    shots.forEach(function (src) { var im = new Image(); im.src = src; });
    setInterval(function () {
      var next = (cur + 1) % shots.length;
      if (!showingAlt) {
        alt.style.backgroundImage = 'url("' + shots[next] + '")';
        alt.classList.add('is-on');
        showingAlt = true;
      } else {
        // alt 已在显示：把它「转正」到 base，再让 alt 淡出
        base.style.backgroundImage = 'url("' + shots[next] + '")';
        alt.classList.remove('is-on');
        showingAlt = false;
      }
      cur = next;
    }, 22000);
  })();

})();
