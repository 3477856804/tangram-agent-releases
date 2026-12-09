/* 檀阁瑞木 TANGRAM · 官网交互
   职责：导航状态、构建信息、更新公告、复制、产品窗演示、原理步骤切换。
   约定：零依赖；无网络时全部有降级文案；prefers-reduced-motion 下不自动播放。 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- Toast ---------- */
  var toastEl = $('toast');
  var toastTimer = 0;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 1900);
  }

  /* ---------- 复制 ---------- */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (e) { reject(e); }
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-copy]') : null;
    if (!btn) return;
    e.preventDefault();
    var text = btn.getAttribute('data-copy');
    copyText(text).then(function () {
      toast('直链已复制');
      btn.classList.add('is-copied');
      setTimeout(function () { btn.classList.remove('is-copied'); }, 1200);
    }).catch(function () { toast('复制失败，请手动选择链接'); });
  });

  /* ---------- 移动导航 ---------- */
  var menuBtn = $('menuBtn');
  var navLinks = $('navLinks');
  function closeMenu() {
    if (!menuBtn || !navLinks) return;
    navLinks.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', '打开导航');
  }
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', function () {
      var open = !navLinks.classList.contains('open');
      navLinks.classList.toggle('open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
    });
    navLinks.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) closeMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMenu();
    });
  }

  /* ---------- 构建信息（只取大小与日期，不展示版本号） ---------- */
  var humanSize = function (bytes) {
    if (!bytes || bytes <= 0) return '—';
    var mb = bytes / 1048576;
    return mb >= 100 ? Math.round(mb) + ' MB' : mb.toFixed(1) + ' MB';
  };
  var dateOnly = function (iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日';
  };

  var metaEl = $('buildMeta');
  var dateEl = $('buildDateInline');
  var API = 'https://api.github.com/repos/3477856804/tangram-agent-releases/releases/latest';
  var FALLBACK_META = '链接始终指向最新构建，App 内会自动检查更新。';

  function setMeta(text) { if (metaEl) metaEl.textContent = text; }
  function setDate(text) { if (dateEl) dateEl.textContent = text; }

  function applyRelease(data) {
    var sizes = {};
    (data.assets || []).forEach(function (a) { sizes[a.name] = a.size; });

    Array.prototype.forEach.call(document.querySelectorAll('.dl-card'), function (card) {
      var holder = card.querySelector('[data-size]');
      var copyBtn = card.querySelector('[data-copy]');
      if (!holder || !copyBtn) return;
      var path = copyBtn.getAttribute('data-copy') || '';
      var name = path.split('/').pop();
      holder.textContent = sizes[name] ? humanSize(sizes[name]) : '—';
    });

    var when = dateOnly(data.published_at || data.created_at);
    if (when) {
      setMeta('最近一次构建 ' + when + ' · 共 ' + ((data.assets || []).length || 5) + ' 个安装包 · 由自动构建产出');
      setDate(when);
    } else {
      setMeta(FALLBACK_META);
    }
  }

  try {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 6000) : null;
    var opts = { headers: { Accept: 'application/vnd.github+json' } };
    if (ctrl) opts.signal = ctrl.signal;

    fetch(API, opts)
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (data) { if (timer) clearTimeout(timer); applyRelease(data); })
      .catch(function () { if (timer) clearTimeout(timer); setMeta(FALLBACK_META); });
  } catch (e) { setMeta(FALLBACK_META); }

  /* ---------- 更新公告 ---------- */
  (function announcements() {
    var out = $('updateText');
    if (!out || !window.fetch) return;
    fetch('/api/announcements', { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('bad'); return r.json(); })
      .then(function (data) {
        var msg = data && data.messages && data.messages[0];
        if (msg && (msg.body || msg.title)) out.textContent = msg.body || msg.title;
      })
      .catch(function () { /* 保持静态文案 */ });
  })();

  /* ---------- 产品窗演示 ---------- */
  var scenes = {
    run: {
      ask: '帮我把这个仓库跑起来',
      reply: '我在沙箱里执行，输出和退出码如实回显。',
      lines: [
        ['cmd', '$ cd ~/projects/tangram'],
        ['cmd', '$ npm install'],
        ['dim', 'added 148 packages in 6.2s'],
        ['cmd', '$ npm run dev'],
        ['ok', '➜  Local:  http://127.0.0.1:5173/'],
        ['dim', 'exit 0 · 已写回会话']
      ]
    },
    test: {
      ask: '跑一下测试，失败就把原因贴出来',
      reply: '12 个用例全部通过，摘要贴在这里。',
      lines: [
        ['cmd', '$ npm test'],
        ['dim', '> vitest run'],
        ['ok', '✓ 12 passed (1.84s)'],
        ['dim', 'exit 0 · 0 failed']
      ]
    },
    model: {
      ask: '内存不够，换个跑得动的模型',
      reply: '按本机 16 GB 内存，换成 Q4_K_M 量化。',
      lines: [
        ['cmd', '$ tangram model list'],
        ['dim', 'qwen2.5-7b-instruct-q4_k_m.gguf   4.4 GB'],
        ['dim', 'qwen2.5-3b-instruct-q4_k_m.gguf   2.0 GB'],
        ['cmd', '$ tangram model use q4_k_m'],
        ['ok', '已切换 · 纯 CPU 推理 · 断网可用']
      ]
    },
    fail: {
      ask: '构建一下，别糊弄我',
      reply: '没有 build 脚本，构建没发生——我不会假装成功。',
      lines: [
        ['cmd', '$ npm run build'],
        ['err', 'npm ERR! Missing script: "build"'],
        ['err', 'exit 1'],
        ['dim', '未生成任何产物 · stderr 已回传']
      ]
    }
  };

  var term = $('demoTerm');
  var askEl = $('demoAsk');
  var replyEl = $('demoReply');
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-scene]'));
  var copyDemo = $('demoCopy');
  var current = 'run';
  var runId = 0;
  var playing = false;

  function renderStatic(scene) {
    if (!term) return;
    term.textContent = '';
    scene.lines.forEach(function (line) {
      var s = document.createElement('span');
      s.className = 'term-line';
      s.setAttribute('data-kind', line[0]);
      s.textContent = line[1];
      term.appendChild(s);
    });
  }

  function play(sceneKey) {
    var scene = scenes[sceneKey] || scenes.run;
    current = sceneKey;
    runId += 1;
    var myId = runId;

    if (askEl) askEl.textContent = scene.ask;
    if (replyEl) replyEl.textContent = scene.reply;

    chips.forEach(function (c) {
      var on = c.getAttribute('data-scene') === sceneKey;
      c.classList.toggle('is-on', on);
      c.setAttribute('aria-selected', String(on));
    });

    if (!term) return;
    term.textContent = '';

    if (reduceMotion) { renderStatic(scene); return; }
    playing = true;

    var lineIndex = 0;
    var caret = document.createElement('i');
    caret.className = 'term-caret';

    function nextLine() {
      if (myId !== runId) return;
      if (lineIndex >= scene.lines.length) {
        playing = false;
        if (caret.parentNode) caret.parentNode.removeChild(caret);
        return;
      }
      var line = scene.lines[lineIndex++];
      var el = document.createElement('span');
      el.className = 'term-line';
      el.setAttribute('data-kind', line[0]);
      term.appendChild(el);
      el.appendChild(caret);
      if (term.scrollHeight > term.clientHeight) term.scrollTop = term.scrollHeight;

      var text = line[1];
      var i = 0;
      var speed = line[0] === 'dim' ? 6 : 12;
      (function type() {
        if (myId !== runId) return;
        if (i <= text.length) {
          el.textContent = text.slice(0, i);
          el.appendChild(caret);
          i += 1;
          setTimeout(type, speed + (Math.random() * 10 | 0));
        } else {
          el.textContent = text;
          el.appendChild(caret);
          setTimeout(nextLine, line[0] === 'cmd' ? 260 : 170);
        }
      })();
    }
    setTimeout(nextLine, 260);
  }

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      var key = chip.getAttribute('data-scene');
      if (key === current && playing) return;
      play(key);
    });
  });

  if (copyDemo) {
    copyDemo.addEventListener('click', function () {
      var scene = scenes[current] || scenes.run;
      var cmd = scene.lines.filter(function (l) { return l[0] === 'cmd'; })
        .map(function (l) { return l[1].replace(/^\$\s*/, ''); }).join(' && ');
      copyText(cmd).then(function () { toast('命令已复制'); })
        .catch(function () { toast('复制失败，请手动选择'); });
    });
  }

  if (term) {
    if (reduceMotion) renderStatic(scenes.run);
    else {
      // 首屏可见时再播放，避免无谓的后台动画
      if ('IntersectionObserver' in window) {
        var demoIO = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (en.isIntersecting) { play('run'); demoIO.disconnect(); }
          });
        }, { threshold: 0.25 });
        demoIO.observe(term);
      } else {
        play('run');
      }
    }
  }

  /* ---------- 原理步骤切换 ---------- */
  var steps = Array.prototype.slice.call(document.querySelectorAll('.step'));
  var panes = Array.prototype.slice.call(document.querySelectorAll('.detail-pane'));
  var stepsWrap = $('steps');
  var stepTimer = 0;
  var stepIndex = 0;
  var stepRunning = false;

  function showStep(i) {
    stepIndex = (i + steps.length) % steps.length;
    steps.forEach(function (s, n) {
      var on = n === stepIndex;
      s.classList.toggle('is-on', on);
      var btn = s.querySelector('.step-btn');
      if (btn) btn.setAttribute('aria-selected', String(on));
    });
    panes.forEach(function (p, n) { p.classList.toggle('is-on', n === stepIndex); });
  }

  function scheduleStep() {
    clearTimeout(stepTimer);
    if (!stepRunning || reduceMotion || !steps.length) return;
    stepTimer = setTimeout(function () {
      showStep(stepIndex + 1);
      scheduleStep();
    }, 6800);
  }

  if (steps.length) {
    steps.forEach(function (step, i) {
      var btn = step.querySelector('.step-btn');
      if (!btn) return;
      btn.addEventListener('click', function () {
        showStep(i);
        scheduleStep();
      });
    });

    if (!reduceMotion && 'IntersectionObserver' in window && stepsWrap) {
      var stepIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          stepRunning = en.isIntersecting;
          if (stepRunning) scheduleStep();
          else clearTimeout(stepTimer);
        });
      }, { threshold: 0.2 });
      stepIO.observe(stepsWrap);
    }
  }

  /* ---------- 问答：一次只开一个 ---------- */
  var details = Array.prototype.slice.call(document.querySelectorAll('.faq-list details'));
  details.forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (!d.open) return;
      details.forEach(function (other) { if (other !== d) other.open = false; });
    });
  });

})();
