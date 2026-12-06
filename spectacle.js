/* 檀阁瑞木 TANGRAM 官网 · 视觉奇观层（Spectacle）
   低开销高回报的动画：只用 transform / opacity / 自定义属性，
   不新增 backdrop-filter，不触发重排重绘。
     1. 能量边框：关键卡片边缘的流光追逐（conic-gradient 旋转，合成层）
     2. 聚光跟随：指针在卡片上时的柔光核心（复用已有 --mx/--my）
     3. 首屏标题金属流光：文字渐变缓慢流动
     4. 滚动视差纵深：能力卡图片随滚动轻微位移
     5. 数字条激活：滚入视口时环形与数字同步点亮
   约定：零外部依赖；prefers-reduced-motion 全部停用。 */
(function () {
  'use strict';

  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  if (mq && mq.matches) return;

  /* ============================================================
     1. 能量边框：给首屏演示窗、实验室、下载卡加旋转流光环
     用伪元素 conic-gradient + transform rotate，GPU 合成。
     ============================================================ */
  (function energyBorders() {
    var targets = document.querySelectorAll('.demo, .lab-stage, .dl-card');
    Array.prototype.forEach.call(targets, function (el) {
      if (el.classList.contains('has-energy')) return;
      el.classList.add('has-energy');
    });
  })();

  /* ============================================================
     2. 聚光核心：指针悬停卡片时，在卡片中心生成跟随的柔光核心
     只写 CSS 变量（--gx/--gy），不写 style.left/top，避免重排。
     ============================================================ */
  (function spotlight() {
    var fine = window.matchMedia &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!fine) return;
    Array.prototype.forEach.call(document.querySelectorAll('.cap-card, .cmp-card'), function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--gx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      }, { passive: true });
    });
  })();

  /* ============================================================
     3. 滚动视差纵深：能力卡图片随滚动轻微位移，制造 3D 纵深感
     用 rAF 节流，只写 transform。
     ============================================================ */
  (function depthParallax() {
    var figs = Array.prototype.slice.call(document.querySelectorAll('.cap-card .fig-frame img'));
    if (!figs.length) return;
    var ticking = false;
    function update() {
      var vh = window.innerHeight;
      for (var i = 0; i < figs.length; i++) {
        var img = figs[i];
        var r = img.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) continue;
        var center = (r.top + r.height / 2) / vh - 0.5; // -0.5 ~ 0.5
        img.style.transform = 'scale(1.08) translate3d(0,' + (center * -18).toFixed(1) + 'px,0)';
      }
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  })();

  /* ============================================================
     4. 数字条激活：滚入视口时给数字条加激活态（一次性）
     ============================================================ */
  (function statActivation() {
    if (!('IntersectionObserver' in window)) return;
    var stats = document.querySelector('.stats');
    if (!stats) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          stats.classList.add('is-activated');
          io.disconnect();
        }
      });
    }, { threshold: 0.3 });
    io.observe(stats);
  })();

})();
