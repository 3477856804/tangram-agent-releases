/* 檀阁瑞木 TANGRAM 官网 · 持续动效层（Ambient Motion）
   职责：让页面在「不滚动、不点击」时也持续活着——
     1. 星尘粒子场：跟随指针轻微排斥的漂浮微光
     2. 玻璃周期扫光：每张玻璃卡错峰掠过一道柔光
     3. 演示窗自动轮播：四个真实场景自动切换，交互后暂停
     4. 标题句号流光：渐变沿文字缓慢流动
   约定：零外部依赖；prefers-reduced-motion 下全部停用；
         不修改现有 glass / lab / motion 的任何私有状态。 */
(function () {
  'use strict';

  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  if (mq && mq.matches) return; // 无障碍降级：持续动效完全停用

  /* ============================================================
     1. 星尘粒子场
     全部绘制在 .bg-stage 内的 canvas 上（z-index 0，内容之下），
     不遮挡交互。粒子数按视口面积自适应，上限 64，DPR 上限 2。
     ============================================================ */
  (function stardust() {
    var stage = document.querySelector('.bg-stage');
    if (!stage || !stage.appendChild) return;
    var cv = document.createElement('canvas');
    cv.className = 'bg-stardust';
    cv.setAttribute('aria-hidden', 'true');
    stage.appendChild(cv);
    var ctx = cv.getContext && cv.getContext('2d');
    if (!ctx) return;

    var W = 0, H = 0, DPR = 1, ps = [], raf = 0, running = true;
    var mx = -9999, my = -9999;
    var TAU = Math.PI * 2;

    function make() {
      return {
        x: Math.random() * (W || window.innerWidth),
        y: Math.random() * (H || window.innerHeight),
        r: Math.random() * 1.35 + 0.35,
        a: Math.random() * 0.38 + 0.12,
        vx: (Math.random() - 0.5) * 0.14,
        vy: -(Math.random() * 0.18 + 0.05),
        ph: Math.random() * TAU,
        sp: Math.random() * 0.02 + 0.008,
        warm: Math.random() < 0.22
      };
    }

    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = Math.round(W * DPR);
      cv.height = Math.round(H * DPR);
      cv.style.width = W + 'px';
      cv.style.height = H + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      var n = Math.max(26, Math.min(64, Math.round(W * H / 26000)));
      while (ps.length < n) ps.push(make());
      ps.length = n;
    }

    function frame() {
      ctx.clearRect(0, 0, W, H);
      var light = root.getAttribute('data-theme') === 'light';
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i];
        p.x += p.vx;
        p.y += p.vy;
        p.ph += p.sp;

        // 指针附近轻微排斥，制造「星尘被拨开」的反馈
        var dx = p.x - mx, dy = p.y - my;
        var d2 = dx * dx + dy * dy;
        if (d2 < 16000 && d2 > 1) {
          var f = (1 - d2 / 16000) * 0.6;
          var d = Math.sqrt(d2);
          p.x += dx / d * f;
          p.y += dy / d * f;
        }
        if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
        if (p.x < -10) p.x = W + 10;
        if (p.x > W + 10) p.x = -10;

        var alpha = p.a * (0.6 + 0.4 * Math.sin(p.ph));
        var col = light
          ? (p.warm ? '232,102,58' : '47,109,240')
          : (p.warm ? '255,159,110' : '168,190,255');
        ctx.beginPath();
        ctx.fillStyle = 'rgba(' + col + ',' + alpha.toFixed(3) + ')';
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        ctx.fill();
      }
      if (running) raf = requestAnimationFrame(frame);
    }

    resize();
    frame();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', function (e) {
      mx = e.clientX;
      my = e.clientY;
    }, { passive: true });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!running) {
        running = true;
        frame();
      }
    });
  })();

  /* ============================================================
     2. 玻璃周期扫光
     只注入一层 span.glass-sheen（内部 i 为扫光条），不改 .glass
     的伪元素——::before 是 Fresnel 描边，::after 是跟随高光，
     都已被占用。错峰延迟按元素序号计算，避免整页同步闪烁。
     ============================================================ */
  (function sheen() {
    var cards = Array.prototype.slice.call(document.querySelectorAll('.glass'));
    cards.forEach(function (el, idx) {
      var old = el.getElementsByClassName('glass-sheen');
      if (old && old.length) return;
      var s = document.createElement('span');
      s.className = 'glass-sheen';
      s.setAttribute('aria-hidden', 'true');
      var bar = document.createElement('i');
      s.appendChild(bar);
      s.style.setProperty('--sheen-delay', (-(idx * 1.7) % 12).toFixed(1) + 's');
      el.appendChild(s);
    });
  })();

  /* ============================================================
     3. 演示窗自动轮播
     SCENES 是 lab.js 的闭包私有变量，外部无法调用；这里只派发
     chip 的 click，复用 lab.js 已验证的切换逻辑，零耦合。
     用户点击后暂停 12s；指针停在演示窗上时暂停。
     ============================================================ */
  (function autoScene() {
    var chips = Array.prototype.slice.call(
      document.querySelectorAll('.demo-foot .chip[data-scene]')
    );
    if (chips.length < 2) return;

    var i = 0;
    chips.forEach(function (c, idx) {
      if (c.classList.contains('chip--on')) i = idx;
    });

    var pausedByUser = false;
    var pausedByHover = false;
    var autoClick = false;
    var timer = 0;
    var INTERVAL = 5200;
    var RESUME = 12000;

    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (pausedByUser || pausedByHover || document.hidden) {
          schedule();
          return;
        }
        i = (i + 1) % chips.length;
        autoClick = true;
        chips[i].click();
        autoClick = false;
        schedule();
      }, INTERVAL);
    }

    // 捕获阶段：先于 lab.js 的 handler 更新索引
    chips.forEach(function (c, idx) {
      c.addEventListener('click', function () {
        i = idx;
        if (autoClick) return; // 自动轮播不触发「用户暂停」
        pausedByUser = true;
        clearTimeout(timer);
        timer = setTimeout(function () {
          pausedByUser = false;
          schedule();
        }, RESUME);
      }, true);
    });

    var demo = document.getElementById('demoWin');
    if (demo) {
      demo.addEventListener('pointerenter', function () { pausedByHover = true; });
      demo.addEventListener('pointerleave', function () { pausedByHover = false; });
    }
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && !pausedByUser && !pausedByHover) schedule();
    });

    schedule();
  })();

  /* ============================================================
     3.5 高精度指针专属：主按钮磁吸 + 能力卡 3D 倾斜
     只在 hover:hover & pointer:fine 设备启用；触屏与 reduced-motion 跳过。
     全部用 CSS 变量驱动，不与 lab.js 的 transform 直接写冲突。
     ============================================================ */
  (function fineInteractive() {
    var fine = window.matchMedia &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!fine) return;

    // 主按钮磁吸：默认强度，避免与已有 data-magnetic 重复绑定
    Array.prototype.forEach.call(
      document.querySelectorAll('.btn-solid:not([data-magnetic]), .btn-ghost:not([data-magnetic])'),
      function (el) {
        var strength = 0.18;
        el.addEventListener('mousemove', function (e) {
          var r = el.getBoundingClientRect();
          var dx = (e.clientX - (r.left + r.width / 2)) * strength;
          var dy = (e.clientY - (r.top + r.height / 2)) * strength;
          el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
        }, { passive: true });
        el.addEventListener('mouseleave', function () { el.style.transform = ''; });
      }
    );

    // 能力卡 3D 倾斜：写入 --rx/--ry，与 CSS 里的 translateY 合成
    Array.prototype.forEach.call(document.querySelectorAll('.cap-card'), function (card) {
      card.addEventListener('mousemove', function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5;
        var py = (e.clientY - r.top) / r.height - 0.5;
        card.style.setProperty('--ry', (px * 6).toFixed(2) + 'deg');
        card.style.setProperty('--rx', (-py * 6).toFixed(2) + 'deg');
      }, { passive: true });
      card.addEventListener('mouseleave', function () {
        card.style.setProperty('--ry', '0deg');
        card.style.setProperty('--rx', '0deg');
      });
    });
  })();

  /* ============================================================
     4. 视口进入时的轻量脉冲
     给刚滚入视口的玻璃卡一个一次性柔光脉冲，扩面现有 IntersectionObserver。
     使用一次性 animation，不常驻，性能开销极低。
     ============================================================ */
  (function enterPulse() {
    if (!('IntersectionObserver' in window)) return;
    var targets = Array.prototype.slice.call(
      document.querySelectorAll('.cap-card, .cmp-card, .lab-stage, .community-card, .foot-card')
    );
    if (!targets.length) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-pulsed');
        io.unobserve(en.target);
      });
    }, { threshold: 0.18 });
    targets.forEach(function (t) { io.observe(t); });
  })();

})();
