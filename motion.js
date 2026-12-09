/* 檀阁瑞木 TANGRAM · 动效层
   职责：滚动揭示、顶栏状态、进度条、浮层视差、舞台 3D、卡片倾斜、磁吸、数字滚动、
        章节导轨、吸底下载、首屏指针光斑。
   约定：单一 rAF 队列；读写分离避免强制重排；离屏动画暂停；prefers-reduced-motion 全部旁路。 */
(function () {
  'use strict';

  var mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var mqFine = window.matchMedia ? window.matchMedia('(hover:hover) and (pointer:fine)') : null;
  var reduceMotion = !!(mqReduce && mqReduce.matches);
  var finePointer = !!(mqFine && mqFine.matches);
  var hasIO = 'IntersectionObserver' in window;

  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  /* ================= 章节标题逐字 ================= */
  $$('.sec-title[data-split]').forEach(function (h) {
    var text = (h.textContent || '').trim();
    if (!text) return;
    var frag = document.createDocumentFragment();
    var n = 0;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (ch.trim() === '') { frag.appendChild(document.createTextNode(' ')); continue; }
      var sp = document.createElement('span');
      sp.className = 'ch';
      sp.textContent = ch;
      sp.style.setProperty('--ci', n++);
      frag.appendChild(sp);
    }
    h.textContent = '';
    h.appendChild(frag);
    h.setAttribute('aria-label', text);
  });

  /* ================= 首屏标题逐字 ================= */
  var heroTitle = document.querySelector('.hero-title');
  if (heroTitle) {
    heroTitle.classList.add('is-splitting');
    try {
      if (!reduceMotion) {
        var ci = 0;
        $$('.w', heroTitle).forEach(function (w) {
          if (w.querySelector('.emoji')) { ci++; return; }
          var t = w.textContent || '';
          var buf = document.createDocumentFragment();
          for (var k = 0; k < t.length; k++) {
            var c = t.charAt(k);
            if (c.trim() === '') { buf.appendChild(document.createTextNode(' ')); continue; }
            var sp = document.createElement('span');
            sp.className = 'c';
            sp.textContent = c;
            sp.style.setProperty('--ci', ci++);
            buf.appendChild(sp);
          }
          w.textContent = '';
          w.appendChild(buf);
        });
      }
    } catch (err) { /* 拆字失败则保留整词，不影响可读性 */ }
    heroTitle.classList.remove('is-splitting');
    heroTitle.classList.add('is-chars');
  }

  /* ================= 滚动揭示 ================= */
  var revealEls = $$('[data-reveal]');
  if (revealEls.length) {
    revealEls.forEach(function (el) {
      var d = el.getAttribute('data-delay');
      if (d) el.style.setProperty('--d', d + 'ms');
    });

    if (reduceMotion || !hasIO) {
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

  /* ================= 布局度量（缓存，避免每帧读 scrollHeight） ================= */
  var vh = window.innerHeight;
  var docH = document.documentElement.scrollHeight;
  var heroH = 0;
  var heroEl = document.querySelector('.hero');
  var footMark = document.querySelector('.foot-mark');
  var footTop = 0;
  function measure() {
    vh = window.innerHeight;
    docH = document.documentElement.scrollHeight;
    heroH = heroEl ? heroEl.offsetHeight : vh;
    var foot = document.querySelector('.foot');
    footTop = foot ? foot.offsetTop : docH;
  }
  measure();

  /* ================= 顶栏 / 进度条 ================= */
  var nav = $('nav');
  var progress = $('progress') ? $('progress').firstElementChild : null;
  var progressScale = 0;
  var footShift = 0;

  /* ================= 离屏动画暂停（省电、少占 GPU） ================= */
  if (hasIO) {
    var offIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        en.target.classList.toggle('is-off', !en.isIntersecting);
      });
    }, { threshold: 0 });
    if (heroEl) offIO.observe(heroEl);
    var tickerEl = document.querySelector('.ticker');
    if (tickerEl) offIO.observe(tickerEl);
  }

  /* ================= 浮层视差（两段式：先读后写） ================= */
  var floatItems = reduceMotion ? [] : $$('[data-float]').map(function (el) {
    return { el: el, stage: el.closest('.stage'), k: parseFloat(el.getAttribute('data-float')) || 0, y: 0 };
  }).filter(function (it) { return !!it.stage; });

  var stageRects = [];
  function readStageRects() {
    stageRects.length = 0;
    var map = {};
    for (var i = 0; i < floatItems.length; i++) {
      var st = floatItems[i].stage;
      if (!st || map[i] === st) continue;
      var dup = false;
      for (var m = 0; m < stageRects.length; m++) if (stageRects[m].el === st) { dup = true; break; }
      if (dup) continue;
      var r = st.getBoundingClientRect();
      stageRects.push({ el: st, mid: r.top + r.height / 2, visible: r.bottom > -140 && r.top < vh + 140 });
    }
  }
  function writeFloat() {
    for (var s = 0; s < stageRects.length; s++) {
      var sr = stageRects[s];
      if (!sr.visible) continue;
      var sy = Math.round(clamp((sr.mid - vh / 2) / vh, -1, 1) * -18 * 10) / 10;
      if (Math.abs(sy - (sr.sy || 0)) < 0.3) continue;
      sr.sy = sy;
      sr.el.style.setProperty('--sy', sy + 'px');
    }
    for (var i = 0; i < floatItems.length; i++) {
      var it = floatItems[i];
      var rec = null;
      for (var j = 0; j < stageRects.length; j++) {
        if (stageRects[j].el === it.stage) { rec = stageRects[j]; break; }
      }
      if (!rec || !rec.visible) continue;
      var t = clamp((rec.mid - vh / 2) / vh, -1, 1);
      var y = +(t * it.k * 16).toFixed(2);
      if (Math.abs(y - it.y) < 0.05) continue;
      it.y = y;
      it.el.style.setProperty('--py', y + 'px');
    }
  }

  /* ================= 首屏视差 ================= */
  var heroInner = document.querySelector('.hero-inner');
  var heroShift = 0, heroFade = 1;
  function writeHero() {
    if (!heroInner || reduceMotion) return;
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    var next = Math.round(clamp(y * 0.14, 0, 96) * 100) / 100;
    if (Math.abs(next - heroShift) > 0.5) {
      heroShift = next;
      heroInner.style.setProperty('--hero-shift', next + 'px');
    }
    // 首屏随滚动淡出：位移下沉 + 透明衰减，形成一层浅浅的景深
    var f = Math.round(clamp(1 - y / Math.max(heroH * 0.72, 1), 0, 1) * 50) / 50;
    if (Math.abs(f - heroFade) > 0.02) {
      heroFade = f;
      heroInner.style.opacity = f >= 1 ? '' : String(f);
    }
  }

  /* ================= 舞台入场编排 ================= */
  var stages = $$('.stage');
  if (stages.length && hasIO && !reduceMotion) {
    var sio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var st = en.target;
        $$('.ui', st).forEach(function (ui, i) { ui.style.setProperty('--ui-i', i); });
        st.classList.add('is-live');
        sio.unobserve(st);
      });
    }, { threshold: 0.22, rootMargin: '0px 0px -4% 0px' });
    stages.forEach(function (st) { sio.observe(st); });
  } else if (stages.length) {
    stages.forEach(function (st) { st.classList.add('is-live'); });
  }

  /* ================= 舞台 3D 倾斜 + 高光 ================= */
  if (!reduceMotion && finePointer) {
    stages.forEach(function (stage) {
      var glare = document.createElement('span');
      glare.className = 'stage-glare';
      glare.setAttribute('aria-hidden', 'true');
      stage.appendChild(glare);

      var raf = 0;
      var tx = 0, ty = 0, cx = 0, cy = 0, gx = 50, gy = 50;

      function loop() {
        cx += (tx - cx) * 0.16;
        cy += (ty - cy) * 0.16;
        stage.style.setProperty('--rx', (-cy * 2.4).toFixed(2) + 'deg');
        stage.style.setProperty('--ry', (cx * 2.8).toFixed(2) + 'deg');
        stage.style.setProperty('--gx', gx + '%');
        stage.style.setProperty('--gy', gy + '%');
        if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) {
          raf = requestAnimationFrame(loop);
        } else {
          raf = 0;
        }
      }

      stage.addEventListener('pointermove', function (e) {
        var r = stage.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
        gx = ((e.clientX - r.left) / r.width * 100).toFixed(1);
        gy = ((e.clientY - r.top) / r.height * 100).toFixed(1);
        stage.classList.add('is-tilting');
        if (!raf) raf = requestAnimationFrame(loop);
      });
      stage.addEventListener('pointerleave', function () {
        tx = 0; ty = 0;
        stage.classList.remove('is-tilting');
        if (!raf) raf = requestAnimationFrame(loop);
      });
    });
  }

  /* ================= 卡片指针聚光 ================= */
  if (!reduceMotion && finePointer) {
    $$('[data-tilt],.dl').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
      });
    });
  }

  /* ================= 首屏指针光斑 ================= */
  var hero = document.querySelector('.hero');
  if (hero && !reduceMotion && finePointer) {
    var spotRaf = 0, sx = 0, sy = 0, px = 0, py = 0, pointing = false;
    function spotLoop() {
      px += (sx - px) * 0.18;
      py += (sy - py) * 0.18;
      hero.style.setProperty('--sx', px.toFixed(1) + 'px');
      hero.style.setProperty('--sy', py.toFixed(1) + 'px');
      if (Math.abs(sx - px) > 0.4 || Math.abs(sy - py) > 0.4) spotRaf = requestAnimationFrame(spotLoop);
      else spotRaf = 0;
    }
    hero.addEventListener('pointermove', function (e) {
      if (!pointing) { pointing = true; hero.classList.add('is-pointing'); }
      var r = hero.getBoundingClientRect();
      sx = e.clientX - r.left;
      sy = e.clientY - r.top;
      if (!spotRaf) spotRaf = requestAnimationFrame(spotLoop);
    });
    hero.addEventListener('pointerleave', function () {
      pointing = false;
      hero.classList.remove('is-pointing');
    });
  }

  /* ================= 深色带：光跟手走 ================= */
  var inkBand = document.querySelector('.band--ink');
  if (inkBand && !reduceMotion && finePointer) {
    inkBand.addEventListener('pointermove', function (e) {
      var r = inkBand.getBoundingClientRect();
      inkBand.style.setProperty('--ax', (e.clientX - r.left).toFixed(0) + 'px');
      inkBand.style.setProperty('--ay', (e.clientY - r.top).toFixed(0) + 'px');
      inkBand.classList.add('is-pointing');
    });
    inkBand.addEventListener('pointerleave', function () {
      inkBand.classList.remove('is-pointing');
    });
  }

  /* ================= 章节导轨 / 吸底下载 ================= */
  var rail = $('rail');
  var railLinks = rail ? $$('a[data-spy]', rail) : [];
  var quick = $('quick');
  var downloadEl = $('download');
  var footEl = document.querySelector('.foot');
  var dlNear = false, footNear = false;

  function setActive(id) {
    for (var i = 0; i < railLinks.length; i++) {
      var on = railLinks[i].getAttribute('data-spy') === id;
      railLinks[i].classList.toggle('is-active', on);
      if (on) railLinks[i].setAttribute('aria-current', 'true');
      else railLinks[i].removeAttribute('aria-current');
    }
  }

  if (rail) {
    var spyTargets = [];
    railLinks.forEach(function (a) {
      var el = document.getElementById(a.getAttribute('data-spy'));
      if (el) spyTargets.push(el);
    });
    if (hasIO && spyTargets.length) {
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) setActive(en.target.id);
        });
      }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
      spyTargets.forEach(function (el) { spy.observe(el); });
    }
  }

  if (hasIO) {
    if (downloadEl) {
      new IntersectionObserver(function (es) {
        es.forEach(function (en) { dlNear = en.isIntersecting; });
        requestTick();
      }, { threshold: 0.12 }).observe(downloadEl);
    }
    if (footEl) {
      new IntersectionObserver(function (es) {
        es.forEach(function (en) { footNear = en.isIntersecting; });
        requestTick();
      }, { threshold: 0.05 }).observe(footEl);
    }
  }

  /* ================= 单一 rAF 调度 ================= */
  var ticking = false;
  function frame() {
    ticking = false;
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;

    if (nav) nav.classList.toggle('is-scrolled', y > 8);

    if (progress) {
      var h = docH - vh;
      var p = h > 0 ? clamp(y / h, 0, 1) : 0;
      if (Math.abs(p - progressScale) > 0.001) {
        progressScale = p;
        progress.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      }
    }

    if (progress && progress.parentNode) {
      progress.parentNode.classList.toggle('is-on', progressScale > 0.004);
    }

    if (rail) rail.classList.toggle('is-on', y > 220);

    if (quick) {
      var showQuick = y > heroH * 0.82 && !dlNear && !footNear;
      if (showQuick !== quick.classList.contains('is-on')) {
        quick.classList.toggle('is-on', showQuick);
        quick.setAttribute('aria-hidden', showQuick ? 'false' : 'true');
        var go = $('quickGo');
        if (go) {
          if (showQuick) go.removeAttribute('tabindex');
          else go.setAttribute('tabindex', '-1');
        }
      }
    }

    if (floatItems.length) {
      readStageRects();
      writeFloat();
    }

    writeHero();

    if (footMark) {
      var d = y + vh - footTop;
      var fy = d > 0 ? Math.min(d * 0.05, 56) : 0;
      if (Math.abs(fy - footShift) > 0.4) {
        footShift = fy;
        footMark.style.transform = 'translate3d(0,' + fy.toFixed(1) + 'px,0)';
      }
    }
  }
  function requestTick() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(frame);
  }
  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', requestTick);

  if ('ResizeObserver' in window) {
    new ResizeObserver(function () { measure(); requestTick(); }).observe(document.documentElement);
  }
  window.addEventListener('load', function () { measure(); requestTick(); });
  requestTick();

  /* ================= 卡片倾斜 ================= */
  if (!reduceMotion && finePointer) {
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
  if (!reduceMotion && finePointer) {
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
    counters.forEach(function (el) {
      el.textContent = '0' + (el.getAttribute('data-suffix') || '');
    });
    var run = function (el) {
      var to = parseFloat(el.getAttribute('data-count')) || 0;
      var suffix = el.getAttribute('data-suffix') || '';
      if (reduceMotion) { el.textContent = to + suffix; return; }
      var start = performance.now();
      var tick = function (now) {
        var p = clamp((now - start) / 1100, 0, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(to * eased) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    if (hasIO) {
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

  /* ================= 点击涟漪 ================= */
  $$('.btn-blue,.pill-btn').forEach(function (el) {
    el.addEventListener('pointerdown', function (e) {
      if (reduceMotion) return;
      var r = el.getBoundingClientRect();
      var size = Math.max(r.width, r.height) * 2.1;
      var sp = document.createElement('span');
      sp.className = 'ripple';
      sp.style.width = sp.style.height = size + 'px';
      sp.style.left = (e.clientX - r.left - size / 2).toFixed(0) + 'px';
      sp.style.top = (e.clientY - r.top - size / 2).toFixed(0) + 'px';
      el.appendChild(sp);
      setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 700);
    });
  });

  /* ================= 演示剧场 ================= */
  var theater = $('theater');
  if (theater) {
    var tStage = $('theaterStage');
    var tFrame = $('theaterFrame');
    var tToggle = $('theaterToggle');
    var tRestart = $('theaterRestart');
    var tFs = $('theaterFs');
    var museUrl = (theater.getAttribute('data-muse') || '').trim();
    var userPaused = false;
    var museLoaded = false;

    function setPlaying(on) {
      theater.classList.toggle('is-paused', !on);
      theater.classList.toggle('is-playing', on);
      if (tToggle) {
        tToggle.setAttribute('aria-label', on ? '暂停演示' : '播放演示');
        tToggle.setAttribute('aria-pressed', String(!on));
      }
    }

    function loadMuse() {
      if (!museUrl || museLoaded || !tStage) return false;
      var wrap = document.createElement('div');
      wrap.className = 'theater-muse';
      var ifr = document.createElement('iframe');
      ifr.src = museUrl;
      ifr.title = '产品走查视频';
      ifr.setAttribute('allow', 'autoplay; fullscreen; picture-in-picture');
      ifr.setAttribute('allowfullscreen', '');
      wrap.appendChild(ifr);
      tStage.textContent = '';
      tStage.appendChild(wrap);
      theater.classList.add('has-muse');
      museLoaded = true;
      return true;
    }

    function play() {
      userPaused = false;
      if (loadMuse()) return;
      setPlaying(true);
    }

    function toggle() {
      if (theater.classList.contains('is-paused')) play();
      else { userPaused = true; setPlaying(false); }
    }

    if (tToggle) tToggle.addEventListener('click', toggle);
    if (tStage) tStage.addEventListener('click', toggle);
    var tBig = $('theaterBig');
    if (tBig) tBig.addEventListener('click', function (e) { e.stopPropagation(); play(); });

    if (tRestart) {
      tRestart.addEventListener('click', function () {
        if (museLoaded && tStage) {
          var f = tStage.querySelector('iframe');
          if (f) f.src = museUrl;
          setPlaying(true);
          return;
        }
        try {
          if (tStage) tStage.getAnimations({ subtree: true }).forEach(function (a) { a.currentTime = 0; });
          var fill = $('theaterFill');
          if (fill && fill.getAnimations) fill.getAnimations().forEach(function (a) { a.currentTime = 0; });
        } catch (err) { /* 旧浏览器不支持 getAnimations，忽略 */ }
        play();
      });
    }

    if (tFs) {
      tFs.addEventListener('click', function () {
        var el = tFrame || theater;
        if (document.fullscreenElement) { document.exitFullscreen(); return; }
        if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      });
    }

    // 进入视口自动播放；离开视口暂停（用户手动暂停则不再自动恢复）
    if (hasIO && !reduceMotion) {
      var tio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting && !userPaused) play();
          else if (!en.isIntersecting) setPlaying(false);
        });
      }, { threshold: 0.35 });
      tio.observe(theater);
    } else if (!reduceMotion) {
      play();
    } else {
      setPlaying(false);
    }
  }

  /* ================= 系统动效偏好变化 ================= */
  if (mqReduce && mqReduce.addEventListener) {
    mqReduce.addEventListener('change', function () {
      if (mqReduce.matches) {
        $$('.stage').forEach(function (st) { st.classList.add('is-live'); });
      }
    });
  }
})();
