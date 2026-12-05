/* 檀阁瑞木 TANGRAM 官网 · 交互层
   职责：
     1. 玻璃实验室 —— 滑块实时驱动玻璃光学参数，重建 SVG 位移贴图
     2. 命令面板（Ctrl/⌘ K）—— 全站快捷跳转、搜索、主题切换
     3. 回到顶部 —— 带环形滚动进度
     4. Toast —— 轻量反馈
   约定：零外部依赖；prefers-reduced-motion 下动效降级但功能保留。 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = !!(mq && mq.matches);

  /* ============================================================
     1. 玻璃实验室
     ------------------------------------------------------------
     位移贴图按圆角矩形 SDF 生成：
       · depth = 到边缘的内部距离
       · depth < height 的环带沿法线向内推（厚玻璃边缘折射）
       · R/G 通道编码 x/y 位移，中性值 128
     色散：R/G/B 三通道用不同 scale 位移，差异越大彩边越明显。 */
  var pane = $('labPane');
  var stage = $('labStage');
  var stat = $('labStat');
  var hint = $('labHint');

  var DEFAULTS = { blur: 18, sat: 180, refract: 96, disp: 29, radius: 32, edge: 62 };
  var PRESETS = {
    'default': DEFAULTS,
    'thick':   { blur: 10, sat: 200, refract: 150, disp: 46, radius: 40, edge: 86 },
    'frosted': { blur: 38, sat: 150, refract: 30, disp: 6,  radius: 26, edge: 38 },
    'crystal': { blur: 4,  sat: 240, refract: 128, disp: 58, radius: 54, edge: 96 },
    'flat':    { blur: 0,  sat: 100, refract: 0,  disp: 0,  radius: 12, edge: 18 }
  };
  var state = Object.assign({}, DEFAULTS);

  var supportsLens = !!(window.CSS && CSS.supports && CSS.supports('backdrop-filter', 'url(#x)'));

  /* ---- SDF：圆角矩形有符号距离，内部为负 ---- */
  function sdRoundBox(px, py, hw, hh, r) {
    var qx = Math.abs(px) - (hw - r);
    var qy = Math.abs(py) - (hh - r);
    var ox = Math.max(qx, 0), oy = Math.max(qy, 0);
    return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(qx, qy), 0) - r;
  }

  var mapCache = new Map();

  /* ---- 生成位移贴图 ---- */
  function buildMap(w, h, radius, amount) {
    var key = [w, h, radius, amount].join('x');
    if (mapCache.has(key)) return mapCache.get(key);

    var scale = Math.min(1, 320 / Math.max(w, h));
    var mw = Math.max(2, Math.round(w * scale));
    var mh = Math.max(2, Math.round(h * scale));
    var cv = document.createElement('canvas');
    cv.width = mw; cv.height = mh;
    var ctx = cv.getContext('2d');
    var img = ctx.createImageData(mw, mh);
    var d = img.data;

    var hw = w / 2, hh = h / 2;
    var r = Math.min(radius, Math.min(hw, hh));
    // refractionHeight：折射环带宽度。kyant0 约束 ∈ [0, minCornerRadius]
    var height = Math.max(6, Math.min(r, Math.min(w, h) * 0.3));

    for (var y = 0; y < mh; y++) {
      for (var x = 0; x < mw; x++) {
        var px = (x + 0.5) / mw * w - hw;
        var py = (y + 0.5) / mh * h - hh;
        var depth = -sdRoundBox(px, py, hw, hh, r);

        var nx = 0, ny = 0, k = 0;
        if (depth < height) {
          var e = 1;
          var gx = sdRoundBox(px + e, py, hw, hh, r) - sdRoundBox(px - e, py, hw, hh, r);
          var gy = sdRoundBox(px, py + e, hw, hh, r) - sdRoundBox(px, py - e, hw, hh, r);
          var gl = Math.sqrt(gx * gx + gy * gy) || 1;
          nx = gx / gl; ny = gy / gl;
          var t = 1 - Math.max(0, depth) / height;
          k = t * t * (3 - 2 * t); // smoothstep
        }

        var dx = -nx * k * amount;
        var dy = -ny * k * amount;
        var i = (y * mw + x) * 4;
        var norm = amount > 0 ? amount : 1;
        d[i]     = Math.max(0, Math.min(255, Math.round(128 + dx / norm * 127)));
        d[i + 1] = Math.max(0, Math.min(255, Math.round(128 + dy / norm * 127)));
        d[i + 2] = 128;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    var url = cv.toDataURL('image/png');
    mapCache.set(key, url);
    return url;
  }

  /* ---- 建立滤镜 ---- */
  function ensureFilter() {
    var f = $('lg-lab-lens');
    if (f) return f;
    var svgNS = 'http://www.w3.org/2000/svg';
    f = document.createElementNS(svgNS, 'filter');
    f.setAttribute('id', 'lg-lab-lens');
    // region 必须大于元素：位移取样会越过元素边界，太小则取样被截断
    f.setAttribute('x', '-30%'); f.setAttribute('y', '-30%');
    f.setAttribute('width', '160%'); f.setAttribute('height', '160%');
    f.setAttribute('color-interpolation-filters', 'sRGB');
    f.innerHTML =
      '<feColorMatrix in="SourceGraphic" type="saturate" values="1.8" result="sat"/>' +
      '<feGaussianBlur in="sat" stdDeviation="18" result="blur"/>' +
      '<feImage result="map" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none"/>' +
      '<feDisplacementMap in="blur" in2="map" scale="96" xChannelSelector="R" yChannelSelector="G" result="dR"/>' +
      '<feColorMatrix in="dR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cR"/>' +
      '<feDisplacementMap in="blur" in2="map" scale="67" xChannelSelector="R" yChannelSelector="G" result="dG"/>' +
      '<feColorMatrix in="dG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="cG"/>' +
      '<feDisplacementMap in="blur" in2="map" scale="38" xChannelSelector="R" yChannelSelector="G" result="dB"/>' +
      '<feColorMatrix in="dB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="cB"/>' +
      '<feBlend in="cR" in2="cG" mode="screen" result="rg"/>' +
      '<feBlend in="rg" in2="cB" mode="screen"/>';
    var defs = document.querySelector('.lg-defs defs');
    if (defs) defs.appendChild(f);
    return f;
  }

  /* ---- 把 state 应用到 DOM ---- */
  var lensRaf = 0;
  function apply() {
    if (!pane) return;

    // 基础层参数（所有浏览器都生效）
    var sat = (state.sat / 100).toFixed(2);
    pane.style.setProperty('--lab-radius', state.radius + 'px');
    pane.style.setProperty('--lab-edge', (state.edge / 100).toFixed(2));
    pane.style.setProperty('--lab-disp', String(state.disp));
    pane.style.setProperty('--lab-filter',
      'blur(' + state.blur + 'px) saturate(' + sat + ')');

    // 增强层：真实折射（仅 Chromium）
    if (supportsLens && state.refract > 0) {
      cancelAnimationFrame(lensRaf);
      lensRaf = requestAnimationFrame(function () {
        var w = pane.offsetWidth, h = pane.offsetHeight;
        if (!w || !h) return;
        var url = buildMap(w, h, Math.round(state.radius), state.refract);
        var f = ensureFilter();
        var feImg = f.querySelector('feImage');
        if (feImg) feImg.setAttribute('href', url);
        f.querySelector('feColorMatrix').setAttribute('values', sat);
        f.querySelector('feGaussianBlur').setAttribute('stdDeviation', String(state.blur));
        // 色散：R 通道位移最大、B 最小，差值即「色散展开」
        var sG = state.refract;
        var sR = state.refract + state.disp;
        var sB = Math.max(0, state.refract - state.disp);
        var maps = f.querySelectorAll('feDisplacementMap');
        if (maps[0]) maps[0].setAttribute('scale', String(sR));
        if (maps[1]) maps[1].setAttribute('scale', String(sG));
        if (maps[2]) maps[2].setAttribute('scale', String(sB));
        pane.style.backdropFilter = 'url(#lg-lab-lens)';
        pane.style.webkitBackdropFilter = 'url(#lg-lab-lens)';
        if (stat) stat.textContent = '位移场 ' + w + '×' + h + ' · ' + (Math.round(w * h / 1000)) + 'k 采样';
      });
    } else {
      pane.style.backdropFilter = '';
      pane.style.webkitBackdropFilter = '';
      if (stat) stat.textContent = state.refract === 0 ? '折射已关闭' : '当前浏览器不支持折射';
    }

    if (hint) {
      hint.textContent = supportsLens
        ? (state.refract > 0 ? '折射已启用 · 位移场实时生成' : '折射强度为 0 · 仅模糊与饱和度')
        : '当前浏览器不支持 backdrop 折射 · 仅 CSS 模糊';
    }
  }

  /* ---- 滑块绑定 ---- */
  var CONTROLS = [
    { id: 'labBlur',    key: 'blur',    fmt: function (v) { return v + 'px'; } },
    { id: 'labSat',     key: 'sat',     fmt: function (v) { return (v / 100).toFixed(2); } },
    { id: 'labRefract', key: 'refract', fmt: function (v) { return String(v); } },
    { id: 'labDisp',    key: 'disp',    fmt: function (v) { return String(v); } },
    { id: 'labRadius',  key: 'radius',  fmt: function (v) { return v + 'px'; } },
    { id: 'labEdge',    key: 'edge',    fmt: function (v) { return v + '%'; } }
  ];

  function syncTrackFill(input) {
    var min = parseFloat(input.min), max = parseFloat(input.max);
    var p = ((parseFloat(input.value) - min) / (max - min)) * 100;
    input.style.setProperty('--p', p.toFixed(1) + '%');
  }

  function writeOutputs() {
    CONTROLS.forEach(function (c) {
      var input = $(c.id);
      var out = $(c.id + 'Out');
      if (!input || !out) return;
      input.value = String(state[c.key]);
      out.textContent = c.fmt(state[c.key]);
      syncTrackFill(input);
    });
  }

  function markPreset(name) {
    Array.prototype.forEach.call(document.querySelectorAll('.lab-preset'), function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-preset') === name);
    });
  }

  if (pane) {
    CONTROLS.forEach(function (c) {
      var input = $(c.id);
      if (!input) return;
      input.addEventListener('input', function () {
        state[c.key] = parseFloat(input.value);
        var out = $(c.id + 'Out');
        if (out) out.textContent = c.fmt(state[c.key]);
        syncTrackFill(input);
        markPreset(null);
        apply();
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll('.lab-preset'), function (btn) {
      btn.addEventListener('click', function () {
        var name = btn.getAttribute('data-preset');
        var p = PRESETS[name];
        if (!p) return;
        Object.assign(state, p);
        writeOutputs();
        markPreset(name);
        apply();
      });
    });

    var reset = $('labReset');
    if (reset) {
      reset.addEventListener('click', function () {
        Object.assign(state, DEFAULTS);
        writeOutputs();
        markPreset('default');
        apply();
      });
    }

    writeOutputs();
    apply();

    var rt = null;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(apply, 200);
    }, { passive: true });
  }

  /* ============================================================
     2. Toast
     ============================================================ */
  var toastStack = $('toastStack');
  function toast(msg) {
    if (!toastStack) return;
    var el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML =
      '<span class="toast-ico" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12.5l5 5 10-11"/></svg>' +
      '</span><span></span>';
    el.lastChild.textContent = msg;
    toastStack.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('is-in'); });
    setTimeout(function () {
      el.classList.remove('is-in');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 320);
    }, 2200);
  }
  window.__tgaToast = toast;

  /* ============================================================
     3. 回到顶部（环形进度）
     ============================================================ */
  var toTop = $('toTop');
  var arc = toTop ? toTop.querySelector('.to-top-arc') : null;
  if (toTop) {
    var ticking = false;
    var onScroll = function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var y = window.pageYOffset || root.scrollTop || 0;
        var vh = window.innerHeight || 1;
        var docH = Math.max(document.body.scrollHeight, root.scrollHeight) - vh;
        var p = docH > 0 ? Math.min(y / docH, 1) : 0;
        toTop.classList.toggle('is-on', y > vh * 0.6);
        if (arc) arc.setAttribute('stroke-dashoffset', String(100 - p * 100));
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });
  }

  /* ============================================================
     4. 命令面板
     ============================================================ */
  var cmdk = $('cmdk');
  var cmdkInput = $('cmdkInput');
  var cmdkList = $('cmdkList');
  var cmdkOpenBtn = $('cmdkOpen');
  var cmdkScrim = $('cmdkScrim');

  var ICONS = {
    jump: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    theme: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
    lab: '<path d="M9 3v6.5L4.2 18a2 2 0 0 0 1.7 3h12.2a2 2 0 0 0 1.7-3L15 9.5V3M8 3h8"/>',
    top: '<path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/>'
  };

  /* 按标题挑图标：命令多了以后比在数据里写死更省事 */
  function iconFor(c) {
    if (c.group !== '动作') return ICONS.jump;
    if (c.title.indexOf('主题') !== -1) return ICONS.theme;
    if (c.title.indexOf('复制') !== -1) return ICONS.copy;
    if (c.title.indexOf('顶部') !== -1) return ICONS.top;
    if (c.title.indexOf('预设') !== -1) return ICONS.lab;
    return ICONS.jump;
  }

  var COMMANDS = [
    { group: '跳转', title: '写在前面', sub: '为什么做这个东西', run: function () { go('#about'); } },
    { group: '跳转', title: '它能做什么', sub: '四项核心能力', run: function () { go('#capabilities'); } },
    { group: '跳转', title: '玻璃实验室', sub: '亲手调玻璃的光学参数', run: function () { go('#lab'); } },
    { group: '跳转', title: '下载', sub: '五个平台，永远指向最新构建', run: function () { go('#download'); } },
    { group: '跳转', title: '常见问题', sub: '联网、配置、更新、数据', run: function () { go('#faq'); } },
    { group: '跳转', title: '一起聊聊', sub: 'QQ 交流群', run: function () { go('#community'); } },
    { group: '动作', title: '切换深色 / 浅色主题', sub: '也会记住你的选择', run: function () {
      var b = $('themeToggle'); if (b) b.click();
      toast('主题已切换');
    } },
    { group: '动作', title: '回到顶部', sub: '也可以按 Home 键', run: function () {
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    } },
    { group: '动作', title: '复制下载地址', sub: 'tangram-windows-x64.exe 直链', run: function () {
      copy('https://github.com/3477856804/tangram-agent-releases/releases/latest/download/tangram-windows-x64.exe');
    } },
    { group: '动作', title: '玻璃预设：厚玻璃', sub: '折射 150 · 色散 46', run: function () {
      go('#lab'); setPreset('thick');
    } },
    { group: '动作', title: '玻璃预设：水晶', sub: '折射 128 · 色散 58', run: function () {
      go('#lab'); setPreset('crystal');
    } },
    { group: '动作', title: '玻璃预设：磨砂', sub: '模糊 38 · 折射 30', run: function () {
      go('#lab'); setPreset('frosted');
    } }
  ];

  function go(hash) {
    var el = document.querySelector(hash);
    if (!el) return;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  function setPreset(name) {
    var b = document.querySelector('.lab-preset[data-preset="' + name + '"]');
    if (b) b.click();
  }

  function copy(text) {
    var done = function () { toast('已复制到剪贴板'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('复制失败，请手动复制'); }
      document.body.removeChild(ta);
    }
  }

  var items = [];
  var active = 0;

  function render(filter) {
    var q = (filter || '').trim().toLowerCase();
    var list = COMMANDS.filter(function (c) {
      if (!q) return true;
      return (c.title + ' ' + c.sub + ' ' + c.group).toLowerCase().indexOf(q) !== -1;
    });
    items = list;
    active = 0;
    cmdkList.innerHTML = '';

    if (!list.length) {
      var empty = document.createElement('li');
      empty.className = 'cmdk-empty';
      empty.textContent = '没有匹配的命令';
      cmdkList.appendChild(empty);
      return;
    }

    var lastGroup = null;
    list.forEach(function (c, i) {
      if (c.group !== lastGroup) {
        lastGroup = c.group;
        var g = document.createElement('li');
        g.className = 'cmdk-group-label';
        g.setAttribute('role', 'presentation');
        g.textContent = c.group;
        cmdkList.appendChild(g);
      }
      var li = document.createElement('li');
      li.className = 'cmdk-item';
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      li.setAttribute('data-i', String(i));
      li.innerHTML =
        '<span class="cmdk-item-ico" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
        iconFor(c) +
        '</svg></span>' +
        '<span class="cmdk-item-text"><span class="cmdk-item-title"></span><br><span class="cmdk-item-sub"></span></span>';
      li.querySelector('.cmdk-item-title').textContent = c.title;
      li.querySelector('.cmdk-item-sub').textContent = c.sub;
      li.addEventListener('mouseenter', function () { setActive(i); });
      li.addEventListener('click', function () { exec(i); });
      cmdkList.appendChild(li);
    });
  }

  function setActive(i) {
    active = i;
    var nodes = cmdkList.querySelectorAll('.cmdk-item');
    Array.prototype.forEach.call(nodes, function (n, idx) {
      n.setAttribute('aria-selected', idx === i ? 'true' : 'false');
      if (idx === i && n.scrollIntoView) {
        // 只在容器内滚动，避免带动页面
        var top = n.offsetTop, bottom = top + n.offsetHeight;
        var st = cmdkList.scrollTop, sh = cmdkList.clientHeight;
        if (top < st) cmdkList.scrollTop = top - 8;
        else if (bottom > st + sh) cmdkList.scrollTop = bottom - sh + 8;
      }
    });
  }

  function exec(i) {
    var c = items[i];
    if (!c) return;
    close();
    // 等面板收起再执行，避免滚动被 focus 打断
    setTimeout(function () { c.run(); }, 60);
  }

  var lastFocus = null;

  function open() {
    if (!cmdk) return;
    lastFocus = document.activeElement;
    cmdk.classList.add('is-open');
    cmdk.setAttribute('aria-hidden', 'false');
    cmdkInput.value = '';
    render('');
    setTimeout(function () { cmdkInput.focus(); }, 40);
    document.body.style.overflow = 'hidden';
  }

  function close() {
    if (!cmdk || !cmdk.classList.contains('is-open')) return;
    cmdk.classList.remove('is-open');
    cmdk.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  if (cmdk) {
    if (cmdkOpenBtn) cmdkOpenBtn.addEventListener('click', open);
    if (cmdkScrim) cmdkScrim.addEventListener('click', close);

    cmdkInput.addEventListener('input', function () { render(cmdkInput.value); });

    cmdkInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (items.length) setActive((active + 1) % items.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (items.length) setActive((active - 1 + items.length) % items.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        exec(active);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    });

    // 全局快捷键：Ctrl/⌘ K 开关；面板打开时 ESC 关闭
    document.addEventListener('keydown', function (e) {
      var k = (e.key || '').toLowerCase();
      if ((e.metaKey || e.ctrlKey) && k === 'k') {
        e.preventDefault();
        if (cmdk.classList.contains('is-open')) close(); else open();
        return;
      }
      if (k === 'escape' && cmdk.classList.contains('is-open')) {
        e.preventDefault();
        close();
      }
    });
  }

  /* ============================================================
     5. 复制命令按钮（下载区与首屏终端）
     ============================================================ */
  Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (btn) {
    btn.addEventListener('click', function () {
      copy(btn.getAttribute('data-copy') || '');
    });
  });


  /* ============================================================
     6. 工作原理：步骤切换 + SVG 链路描边
     ------------------------------------------------------------
     描边进度按「卡片在视口中的位置」驱动：卡片从视口底部走到中部时，
     链路从左点亮到右。节点在选中步骤之前标为 is-done，之后不亮。 */
  var howSteps = Array.prototype.slice.call(document.querySelectorAll('.how-step'));
  var howNodes = Array.prototype.slice.call(document.querySelectorAll('.how-node'));
  var howDetails = Array.prototype.slice.call(document.querySelectorAll('.how-detail-item'));
  var howLive = $('howLive');
  var howCard = document.querySelector('.how-card');

  function setHowStep(idx) {
    howSteps.forEach(function (b, i) {
      b.classList.toggle('is-on', i === idx);
      b.setAttribute('aria-selected', i === idx ? 'true' : 'false');
    });
    howDetails.forEach(function (d, i) { d.classList.toggle('is-on', i === idx); });
    howNodes.forEach(function (n, i) {
      n.classList.toggle('is-on', i === idx);
      n.classList.toggle('is-done', i < idx);
    });
  }

  if (howSteps.length) {
    howSteps.forEach(function (b, i) {
      b.addEventListener('click', function () { setHowStep(i); });
    });
    // SVG 节点也可点
    howNodes.forEach(function (n, i) {
      n.addEventListener('click', function () { setHowStep(i); });
    });
    // 键盘左右方向键切换
    howSteps.forEach(function (b, i) {
      b.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          var next = (i + (e.key === 'ArrowRight' ? 1 : -1) + howSteps.length) % howSteps.length;
          howSteps[next].focus();
          setHowStep(next);
        }
      });
    });
    setHowStep(0);
  }

  if (howLive && howCard) {
    var howTick = false;
    var onHowScroll = function () {
      if (howTick) return;
      howTick = true;
      requestAnimationFrame(function () {
        howTick = false;
        var r = howCard.getBoundingClientRect();
        var vh = window.innerHeight || 1;
        // 卡片顶从视口 85% 走到 35% 的过程中，链路从 0 亮到 100%
        var p = (vh * 0.85 - r.top) / (vh * 0.5);
        p = Math.max(0, Math.min(1, p));
        howLive.setAttribute('stroke-dashoffset', String(100 - p * 100));
      });
    };
    window.addEventListener('scroll', onHowScroll, { passive: true });
    window.addEventListener('resize', onHowScroll, { passive: true });
    onHowScroll();
  }

  /* ============================================================
     7. 对比条形图：进入视口后增长
     ============================================================ */
  var cmpCards = Array.prototype.slice.call(document.querySelectorAll('.cmp-card'));
  if (cmpCards.length) {
    if (reduce || !('IntersectionObserver' in window)) {
      cmpCards.forEach(function (c) { c.classList.add('is-in'); });
    } else {
      var cmpIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-in');
          cmpIO.unobserve(e.target);
        });
      }, { rootMargin: '0px 0px -12% 0px', threshold: 0.18 });
      cmpCards.forEach(function (c) { cmpIO.observe(c); });
    }
  }



  /* ============================================================
     8. 文字逐字揭示
     把 [data-split] 元素拆成逐字 span，按字符序错峰入场。
     只拆文本节点，不动子元素，避免破坏已有标记。 */
  var splitEls = Array.prototype.slice.call(document.querySelectorAll('[data-split]'));
  splitEls.forEach(function (el) {
    if (el.getAttribute('data-split-done') === '1') return;
    var step = parseInt(el.getAttribute('data-split-step') || '32', 10);
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    var idx = 0;
    texts.forEach(function (node) {
      var frag = document.createDocumentFragment();
      Array.prototype.forEach.call(node.nodeValue, function (ch) {
        if (ch === ' ' || ch === '\u00a0') {
          frag.appendChild(document.createTextNode(ch));
          return;
        }
        var sp = document.createElement('span');
        sp.className = 'split-char';
        sp.textContent = ch;
        sp.style.setProperty('--cd', Math.min(idx * step, 900) + 'ms');
        idx++;
        frag.appendChild(sp);
      });
      node.parentNode.replaceChild(frag, node);
    });
    el.setAttribute('data-split-done', '1');
  });

  if (splitEls.length) {
    if (reduce || !('IntersectionObserver' in window)) {
      splitEls.forEach(function (el) { el.classList.add('is-in'); });
    } else {
      var sIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-in');
          sIO.unobserve(e.target);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.15 });
      splitEls.forEach(function (el) { sIO.observe(el); });
    }
  }

  /* ============================================================
     9. 卡片聚光：记录光标在卡片内的相对位置
     ============================================================ */
  var finePointer = window.matchMedia
    ? window.matchMedia('(hover: hover) and (pointer: fine)').matches : false;
  if (finePointer && !reduce) {
    Array.prototype.forEach.call(document.querySelectorAll('.spot'), function (el) {
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--sx', (e.clientX - r.left).toFixed(1) + 'px');
        el.style.setProperty('--sy', (e.clientY - r.top).toFixed(1) + 'px');
      }, { passive: true });
    });
  }

  /* ============================================================
     10. 磁吸按钮：光标靠近时向光标方向轻微吸附
     ============================================================ */
  if (finePointer && !reduce) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-magnetic]'), function (el) {
      var strength = parseFloat(el.getAttribute('data-magnetic')) || 0.28;
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) * strength;
        var dy = (e.clientY - (r.top + r.height / 2)) * strength;
        el.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
      }, { passive: true });
      el.addEventListener('mouseleave', function () { el.style.transform = ''; });
    });
  }

  /* ============================================================
     11. 首屏演示窗：场景切换
     每个场景是一段真实流程：用户提问 → 模型回应 → 沙箱输出。
     切换时先淡出再重建终端行，行号写入 --i 做错峰打字。 */
  var SCENES = {
    run: {
      ask: '帮我把这个仓库跑起来',
      reply: '我在沙箱里执行，输出和退出码如实回显。',
      lines: [
        ['p', '$', 'git clone ./tangram-agent'],
        ['p', '$', 'npm install'],
        ['p', '$', 'npm run dev'],
        ['ok', '✓', '已启动 · exit 0 · 12.4s']
      ]
    },
    test: {
      ask: '改完跑一遍测试',
      reply: '共 148 个用例，失败的会连同输出一起给你。',
      lines: [
        ['p', '$', 'npm test'],
        ['dim', '·', 'PASS  src/core/sandbox.spec.ts'],
        ['dim', '·', 'PASS  src/model/gguf.spec.ts'],
        ['ok', '✓', '148 passed · exit 0 · 6.1s']
      ]
    },
    model: {
      ask: '换个更小的模型',
      reply: '按设备实际内存推荐：8GB 内存跑 7B Q4 没问题。',
      lines: [
        ['p', '$', 'tangram model pull qwen2.5-7b-q4'],
        ['dim', '·', '检测到 8.0 GB 可用内存'],
        ['dim', '·', '下载 4.4 GB → 本机磁盘'],
        ['ok', '✓', '已加载 · 纯 CPU 推理']
      ]
    },
    fail: {
      ask: '装一下那个依赖',
      reply: '装失败了，错误原样给你，不编成功。',
      lines: [
        ['p', '$', 'pip install legacy-sdk'],
        ['err', '✗', 'ERROR: requires Python <3.9'],
        ['warn', '!', '当前 3.11.0 · 已停止安装'],
        ['err', '✗', 'exit 1 · 未修改环境']
      ]
    }
  };

  var demoBody = document.querySelector('.demo-body');
  var demoAsk = $('demoAsk');
  var demoReply = $('demoReply');
  var demoTerm = $('demoTerm');
  var sceneBtns = Array.prototype.slice.call(document.querySelectorAll('.demo-foot .chip[data-scene]'));
  var demoCopy = $('demoCopy');
  var curScene = 'run';

  function paintScene(key, animate) {
    var sc = SCENES[key];
    if (!sc || !demoTerm) return;
    if (demoAsk) demoAsk.textContent = sc.ask;
    if (demoReply) demoReply.textContent = sc.reply;
    demoTerm.innerHTML = '';
    demoTerm.classList.remove('is-typing');
    sc.lines.forEach(function (ln, i) {
      var row = document.createElement('div');
      row.className = 'term-line';
      row.style.setProperty('--i', String(i));
      var mark = document.createElement('span');
      mark.className = ln[0];
      mark.textContent = ln[1];
      var txt = document.createElement('span');
      txt.textContent = ' ' + ln[2];
      row.appendChild(mark);
      row.appendChild(txt);
      demoTerm.appendChild(row);
    });
    if (animate) {
      // 强制回流后再加类，否则 transition 不触发
      void demoTerm.offsetWidth;
      demoTerm.classList.add('is-typing');
    } else {
      demoTerm.classList.add('is-typing');
    }
  }

  if (sceneBtns.length) {
    paintScene('run', false);
    sceneBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-scene');
        if (key === curScene) return;
        curScene = key;
        sceneBtns.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('chip--on', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        if (reduce || !demoBody) {
          paintScene(key, false);
          return;
        }
        demoBody.classList.add('is-swapping');
        setTimeout(function () {
          paintScene(key, true);
          demoBody.classList.remove('is-swapping');
        }, 240);
      });
    });
  }

  if (demoCopy) {
    demoCopy.addEventListener('click', function () {
      var sc = SCENES[curScene];
      if (!sc) return;
      var text = sc.lines.map(function (ln) { return ln[1] + ' ' + ln[2]; }).join('\n');
      copy(text);
      demoCopy.classList.add('is-done');
      setTimeout(function () { demoCopy.classList.remove('is-done'); }, 1600);
    });
  }

  /* ============================================================
     12. 数字条环形进度
     ============================================================ */
  Array.prototype.forEach.call(document.querySelectorAll('.stat-ring-fg'), function (c) {
    var v = parseFloat(c.getAttribute('data-ring') || '100');
    c.style.setProperty('--off', String(100 - Math.max(0, Math.min(100, v))));
  });


})();
