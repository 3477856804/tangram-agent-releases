/* 檀阁瑞木 TANGRAM · 官网交互
   职责：平台选择器、首屏打字机、终端逐行输出、发布数据、公告、问答互斥。
   约定：零依赖；所有网络请求都有降级文案；prefers-reduced-motion 下不自动播放。 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ================= 平台选择器 ================= */
  var PLATFORMS = {
    windows: { label: 'Windows', hint: 'x64 · 单文件便携版' },
    macos: { label: 'macOS', hint: 'Apple Silicon · .dmg' },
    linux: { label: 'Linux', hint: 'x64 · .AppImage' },
    android: { label: 'Android', hint: 'arm64 · .apk' },
    ios: { label: 'iOS', hint: 'arm64 · .ipa 需自签' }
  };

  var picker = $('picker');
  var pickerBtn = $('pickerBtn');
  var pickerMenu = $('pickerMenu');
  var pickerOs = $('pickerOs');
  var pickerHint = $('pickerHint');
  var downloadNow = $('downloadNow');
  var quickOs = $('quickOs');
  var quickGo = $('quickGo');
  var dlCards = $$('.dl-grid .dl');

  function detectPlatform() {
    var ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    if (/Mac OS X|Macintosh/i.test(ua)) return 'macos';
    if (/Linux|X11/i.test(ua) && !/Android/i.test(ua)) return 'linux';
    return 'windows';
  }

  function setPlatform(key, focus) {
    var p = PLATFORMS[key] || PLATFORMS.windows;
    if (pickerOs) pickerOs.textContent = p.label;
    if (pickerHint) pickerHint.textContent = p.hint;
    if (downloadNow) downloadNow.setAttribute('href', '/dl/' + key);
    if (quickOs) quickOs.textContent = p.label;
    if (quickGo) {
      quickGo.setAttribute('href', '/dl/' + key);
      quickGo.setAttribute('aria-label', '下载 ' + p.label + ' 版本');
    }
    dlCards.forEach(function (card) {
      var on = card.getAttribute('href') === '/dl/' + key;
      card.classList.toggle('is-current', on);
      if (on) card.setAttribute('aria-current', 'true');
      else card.removeAttribute('aria-current');
    });
    $$('li', pickerMenu).forEach(function (li) {
      li.setAttribute('aria-selected', String(li.getAttribute('data-plat') === key));
    });
    if (focus && pickerBtn) pickerBtn.focus();
  }

  function openMenu(open) {
    if (!pickerMenu || !pickerBtn) return;
    pickerMenu.classList.toggle('is-open', open);
    pickerBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      var sel = pickerMenu.querySelector('li[aria-selected="true"]') || pickerMenu.querySelector('li');
      if (sel) sel.classList.add('is-cursor');
    } else {
      $$('li', pickerMenu).forEach(function (li) { li.classList.remove('is-cursor'); });
    }
  }

  if (picker && pickerBtn && pickerMenu) {
    setPlatform(detectPlatform(), false);

    pickerBtn.addEventListener('click', function () {
      openMenu(pickerBtn.getAttribute('aria-expanded') !== 'true');
    });

    pickerMenu.addEventListener('click', function (e) {
      var li = e.target.closest ? e.target.closest('li[data-plat]') : null;
      if (!li) return;
      setPlatform(li.getAttribute('data-plat'), true);
      openMenu(false);
    });

    pickerMenu.addEventListener('keydown', function (e) {
      var items = $$('li', pickerMenu);
      var idx = items.indexOf(pickerMenu.querySelector('.is-cursor'));
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        idx = e.key === 'ArrowDown' ? Math.min(items.length - 1, idx + 1) : Math.max(0, idx - 1);
        items.forEach(function (li) { li.classList.remove('is-cursor'); });
        items[idx].classList.add('is-cursor');
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        var cur = pickerMenu.querySelector('.is-cursor');
        if (cur) { setPlatform(cur.getAttribute('data-plat'), true); openMenu(false); }
      } else if (e.key === 'Escape') {
        openMenu(false); pickerBtn.focus();
      }
    });

    document.addEventListener('click', function (e) {
      if (!picker.contains(e.target)) openMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') openMenu(false);
    });
  }

  /* ================= 首屏打字机 ================= */
  var typeTarget = document.querySelector('[data-typing]');
  if (typeTarget) {
    var full = typeTarget.getAttribute('data-typing') || '';
    if (reduceMotion) {
      typeTarget.textContent = full;
      var sub = typeTarget.closest('.hero-sub');
      if (sub) sub.classList.add('is-done');
    } else {
      var caret = document.createElement('span');
      caret.className = 'caret';
      caret.setAttribute('aria-hidden', 'true');
      setTimeout(function () {
        var i = 0;
        typeTarget.textContent = '';
        typeTarget.appendChild(caret);
        var step = function () {
          if (i >= full.length) {
            var s = typeTarget.closest('.hero-sub');
            if (s) s.classList.add('is-done');
            return;
          }
          // 每次输出 1–2 个字，更像人打字
          var chunk = full.slice(i, i + (Math.random() > 0.72 ? 2 : 1));
          i += chunk.length;
          caret.insertAdjacentText('beforebegin', chunk);
          setTimeout(step, 34 + Math.random() * 46);
        };
        step();
      }, 780);
    }
  }

  /* ================= 终端逐行 ================= */
  var termCode = document.querySelector('[data-terminal] code');
  if (termCode) {
    var LINES = [
      '$ tangram run "整理下载目录里的报表"',
      '▸ 读取 12 个文件 · 本地解析',
      '▸ 合并 → 汇总-2026.xlsx',
      '✓ 完成 · 0 字节上传',
      '$ '
    ];
    if (reduceMotion) {
      termCode.textContent = LINES.join('\n');
    } else {
      var termBox = termCode.closest('.ui-term');
      var started = false;
      var runTerm = function () {
        if (started) return;
        started = true;
        var li = 0, ci = 0, out = '';
        var cur = document.createElement('span');
        cur.className = 'cursor';
        termCode.appendChild(cur);
        var tick = function () {
          if (li >= LINES.length) { cur.remove(); return; }
          var line = LINES[li];
          if (ci < line.length) {
            out += line.charAt(ci);
            ci++;
            termCode.firstChild ? null : null;
            termCode.textContent = out;
            termCode.appendChild(cur);
            setTimeout(tick, 26 + Math.random() * 40);
          } else {
            out += '\n';
            li++; ci = 0;
            termCode.textContent = out;
            termCode.appendChild(cur);
            setTimeout(tick, 320);
          }
        };
        tick();
      };
      if ('IntersectionObserver' in window && termBox) {
        var to = new IntersectionObserver(function (es) {
          es.forEach(function (en) {
            if (en.isIntersecting) { runTerm(); to.disconnect(); }
          });
        }, { threshold: 0.35 });
        to.observe(termBox);
      } else {
        runTerm();
      }
    }
  }

  /* ================= 复制 ================= */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (err) { reject(err); }
    });
  }

  var toastEl = $('toast');
  var toastTimer = 0;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 1900);
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-copy]') : null;
    if (!btn) return;
    e.preventDefault();
    copyText(btn.getAttribute('data-copy')).then(function () {
      toast('直链已复制');
    }).catch(function () {
      toast('复制失败，请手动选择链接');
    });
  });

  /* ================= 发布数据 ================= */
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
  var FILE_OF = {
    windows: 'tangram-windows-x64.exe',
    macos: 'tangram-macos-arm64.dmg',
    linux: 'tangram-linux-x64.AppImage',
    android: 'tangram-android-arm64.apk',
    ios: 'tangram-ios-arm64-unsigned.ipa'
  };

  function applyRelease(data) {
    var sizes = {};
    (data.assets || []).forEach(function (a) { sizes[a.name] = a.size; });

    $$('.dl').forEach(function (card) {
      var holder = card.querySelector('[data-size]');
      if (!holder) return;
      var key = (card.getAttribute('href') || '').split('/').pop();
      var name = FILE_OF[key];
      holder.textContent = name && sizes[name] ? humanSize(sizes[name]) : '最新构建';
    });

    var when = dateOnly(data.published_at || data.created_at);
    if (when) {
      if (metaEl) metaEl.textContent = '最近一次构建 · ' + when + ' · 共 ' + ((data.assets || []).length || 5) + ' 个安装包';
      if (dateEl) dateEl.textContent = when;
    }
  }

  if (window.fetch) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
    fetch(API, { signal: ctrl ? ctrl.signal : undefined, headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) { if (!r.ok) throw new Error('bad status'); return r.json(); })
      .then(applyRelease)
      .catch(function () { /* 静默降级：保留占位文案 */ })
      .then(function () { clearTimeout(timer); });
  }

  /* ================= 更新公告 ================= */
  var updateText = $('updateText');
  if (window.fetch && updateText) {
    fetch('/api/announcements', { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('bad status'); return r.json(); })
      .then(function (d) {
        var msg = d && (d.current || d.text || d.message);
        if (msg && typeof msg === 'string') updateText.textContent = msg;
      })
      .catch(function () { /* 保留默认文案 */ });
  }

  /* ================= 问答：同时只开一个 ================= */
  var faqDetails = $$('.faq details');
  faqDetails.forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (!d.open) return;
      faqDetails.forEach(function (other) {
        if (other !== d && other.open) other.open = false;
      });
    });
  });

  /* ================= 年份 ================= */
  var yearEl = $('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
