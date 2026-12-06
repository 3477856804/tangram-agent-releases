/* 檀阁瑞木 TANGRAM 官网 · 电影级开场序列（Cinematic Boot）
   受钢铁侠 HUD / 面罩合拢启发，但克制：
     · 只在首次访问播放一次（sessionStorage 记住，刷新不烦人）
     · 约 2.6 秒，可点「跳过」立即结束
     · prefers-reduced-motion 完全不播放
     · 序列结束后移除 DOM 与事件，零残留监听
   另有「超人飞升」式滚动速度线：仅快速滚动时短暂出现。 */
(function () {
  'use strict';

  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  if (mq && mq.matches) return; // 无障碍：完全跳过

  /* ============================================================
     1. 开场启动序列
     ============================================================ */
  (function boot() {
    var KEY = 'tga-booted';
    var seen = false;
    try { seen = sessionStorage.getItem(KEY) === '1'; } catch (e) {}
    if (seen) return;

    var wrap = document.createElement('div');
    wrap.className = 'boot';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML =
      '<div class="boot-veil"></div>' +
      '<div class="boot-core">' +
        '<span class="boot-glow"></span>' +
        '<svg class="boot-rings" viewBox="0 0 240 240" aria-hidden="true">' +
          '<circle class="boot-ring boot-ring--1" cx="120" cy="120" r="104"/>' +
          '<circle class="boot-ring boot-ring--2" cx="120" cy="120" r="80"/>' +
          '<circle class="boot-ring boot-ring--3" cx="120" cy="120" r="56"/>' +
          '<path class="boot-hex" d="M120 24 L203 72 L203 168 L120 216 L37 168 L37 72 Z"/>' +
          '<circle class="boot-arc" cx="120" cy="120" r="92" pathLength="100"/>' +
        '</svg>' +
        '<div class="boot-title"><span>T</span><span>A</span><span>N</span><span>G</span><span>R</span><span>A</span><span>M</span></div>' +
        '<div class="boot-sub">SYSTEM ONLINE · LOCAL FIRST</div>' +
      '</div>' +
      '<div class="boot-scan"></div>' +
      '<button type="button" class="boot-skip">跳过</button>';
    document.body.appendChild(wrap);
    // 开场期间暂停背景层的持续动画，避免 40+ 动画同时启动造成首屏卡顿
    root.classList.add('boot-active');

    var done = false;
    function finish() {
      if (done) return;
      done = true;
      wrap.classList.add('is-out');
      root.classList.remove('boot-active'); // 立即恢复背景动画
      try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
      setTimeout(function () {
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      }, 900);
    }

    var skip = wrap.querySelector('.boot-skip');
    if (skip) skip.addEventListener('click', finish);
    // 兜底：4 秒后无论如何结束，防止动画卡住挡住用户
    setTimeout(finish, 4000);
  })();

  /* ============================================================
     2. 滚动速度线：快速滚动时短暂出现，模拟「飞升」速度感
     只在滚动速度超过阈值时激活，停手即淡出，不常驻。
     ============================================================ */
  (function speedLines() {
    var stage = document.querySelector('.bg-stage');
    if (!stage) return;
    var layer = document.createElement('div');
    layer.className = 'speed-lines';
    layer.setAttribute('aria-hidden', 'true');
    stage.appendChild(layer);

    var lastY = window.pageYOffset || 0;
    var lastT = performance.now();
    var raf = 0;
    var hideTimer = 0;

    function onScroll() {
      var now = performance.now();
      var y = window.pageYOffset || 0;
      var dt = Math.max(1, now - lastT);
      var speed = Math.abs(y - lastY) / dt; // px/ms
      lastY = y;
      lastT = now;

      // 速度超过阈值才激活，避免正常阅读时闪烁
      if (speed > 1.6) {
        layer.classList.add('is-on');
        var angle = (y - lastY) > 0 ? 'down' : 'up';
        layer.setAttribute('data-dir', angle);
        clearTimeout(hideTimer);
        hideTimer = setTimeout(function () { layer.classList.remove('is-on'); }, 320);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
  })();

})();
