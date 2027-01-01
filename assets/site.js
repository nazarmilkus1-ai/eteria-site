/* ETERIA — shared interface behaviour.
   Mobile / tablet navigation drawer, scroll progress, reveal-on-scroll,
   news table of contents, desktop gradient crosshair, glass fallback and
   analytics hooks. */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var body = doc.body;
  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = !!(motionQuery && motionQuery.matches);
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var lowPower = !!(conn && conn.saveData) || (typeof navigator.deviceMemory === 'number' && navigator.deviceMemory < 2);

  /* Glass fallback: the header is the only blurred surface on the site. */
  if (reduce || lowPower) root.classList.add('no-glass');
  if (motionQuery) {
    var onMotionPreference = function () {
      reduce = motionQuery.matches;
      root.classList.toggle('no-glass', reduce || lowPower);
    };
    if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionPreference);
    else if (motionQuery.addListener) motionQuery.addListener(onMotionPreference);
  }

  /* ---------- Navigation drawer (mobile + tablet) ---------- */
  var toggle = doc.getElementById('menuToggle');
  var nav = doc.getElementById('nav');
  var scrim = doc.querySelector('.nav-scrim');
  var desktopQuery = window.matchMedia ? window.matchMedia('(min-width: 1200px)') : null;

  function setNav(open, returnFocus) {
    if (!toggle || !nav) return;
    body.classList.toggle('nav-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    if (scrim) scrim.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (!open && returnFocus) toggle.focus();
  }

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      setNav(!body.classList.contains('nav-open'), false);
    });
    nav.addEventListener('click', function (event) {
      var link = event.target && event.target.closest ? event.target.closest('a') : null;
      if (link) setNav(false, false);
    });
    if (scrim) scrim.addEventListener('click', function () { setNav(false, true); });
    doc.addEventListener('keydown', function (event) {
      if (!body.classList.contains('nav-open')) return;
      if (event.key === 'Escape') { setNav(false, true); return; }
      if (event.key !== 'Tab') return;
      var focusable = [toggle].concat(Array.prototype.slice.call(
        nav.querySelectorAll('a[href], button:not([disabled])')
      )).filter(function (el) { return el.offsetParent !== null; });
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    if (desktopQuery) {
      var onDesktop = function () { if (desktopQuery.matches) setNav(false, false); };
      if (desktopQuery.addEventListener) desktopQuery.addEventListener('change', onDesktop);
      else if (desktopQuery.addListener) desktopQuery.addListener(onDesktop);
    }
  }

  /* ---------- Scroll progress (header hairline + desktop rail) ---------- */
  var progressBar = doc.querySelector('.scroll-progress');
  var railFill = doc.querySelector('.scroll-rail-fill');
  if (progressBar || railFill) {
    var progressTick = false;
    var updateProgress = function () {
      progressTick = false;
      var max = root.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (progressBar) progressBar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      if (railFill) railFill.style.transform = 'scaleY(' + p.toFixed(4) + ')';
    };
    window.addEventListener('scroll', function () {
      if (!progressTick) { progressTick = true; window.requestAnimationFrame(updateProgress); }
    }, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    updateProgress();
  }

  /* ---------- Reveal on scroll (content stays visible without JS) ---------- */
  var revealItems = doc.querySelectorAll('.reveal');
  if (revealItems.length) {
    if (reduce || !('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(revealItems, function (el) { el.classList.add('in'); });
    } else {
      root.classList.add('anim');
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
      Array.prototype.forEach.call(revealItems, function (el, i) {
        el.style.setProperty('--reveal-delay', (Math.min(i % 4, 3) * 55) + 'ms');
        io.observe(el);
      });
    }
  }

  /* ---------- News table of contents ---------- */
  var tocLinks = doc.querySelectorAll('.news-toc a[href^="#news-"]');
  if (tocLinks.length) {
    var tocEntries = [];
    Array.prototype.forEach.call(tocLinks, function (link) {
      var target = doc.getElementById(link.getAttribute('href').slice(1));
      if (target) tocEntries.push({ link: link, el: target });
    });
    if (tocEntries.length) {
      var tocTick = false;
      var updateToc = function () {
        tocTick = false;
        var current = tocEntries[0];
        tocEntries.forEach(function (entry) {
          if (entry.el.getBoundingClientRect().top <= 150) current = entry;
        });
        tocEntries.forEach(function (entry) {
          var active = entry === current;
          entry.link.classList.toggle('is-active', active);
          if (active) entry.link.setAttribute('aria-current', 'location');
          else entry.link.removeAttribute('aria-current');
        });
      };
      window.addEventListener('scroll', function () {
        if (!tocTick) { tocTick = true; window.requestAnimationFrame(updateToc); }
      }, { passive: true });
      window.addEventListener('resize', updateToc, { passive: true });
      updateToc();
    }
  }

  /* ---------- Desktop-only gradient line cursor ---------- */
  var finePointer = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)').matches : false;
  if (finePointer && !reduce) {
    var cursor = doc.createElement('div');
    cursor.className = 'cursor';
    cursor.setAttribute('aria-hidden', 'true');
    cursor.innerHTML = '<span class="cursor-x"></span><span class="cursor-y"></span>';
    body.appendChild(cursor);
    root.classList.add('has-cursor');

    var cursorX = 0, cursorY = 0, cursorTick = false, cursorSeen = false;
    var paintCursor = function () {
      cursorTick = false;
      cursor.style.transform = 'translate3d(' + cursorX + 'px,' + cursorY + 'px,0)';
    };
    doc.addEventListener('pointermove', function (event) {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      cursorX = event.clientX;
      cursorY = event.clientY;
      if (!cursorSeen) {
        cursorSeen = true;
        cursor.classList.add('is-visible');
      }
      var interactive = event.target && event.target.closest ? event.target.closest('a, button, summary, [role="button"]') : null;
      cursor.classList.toggle('is-link', !!interactive);
      if (!cursorTick) { cursorTick = true; window.requestAnimationFrame(paintCursor); }
    }, { passive: true });
    var hideCursor = function () { cursor.classList.remove('is-visible'); cursorSeen = false; };
    doc.addEventListener('mouseleave', hideCursor);
    window.addEventListener('blur', hideCursor);
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) hideCursor(); });
    doc.addEventListener('pointerdown', function (event) {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      cursor.classList.add('is-down');
    }, { passive: true });
    doc.addEventListener('pointerup', function () { cursor.classList.remove('is-down'); }, { passive: true });
    var onPointerPreference = function () {
      var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      root.classList.toggle('has-cursor', fine && !reduce);
      cursor.classList.toggle('is-visible', fine && !reduce && cursorSeen);
    };
    if (motionQuery) {
      if (motionQuery.addEventListener) motionQuery.addEventListener('change', onPointerPreference);
      else if (motionQuery.addListener) motionQuery.addListener(onPointerPreference);
    }
  }

  /* ---------- Outbound / CTA tracking hook (Metrika / GA can subscribe later) ---------- */
  window.dataLayer = window.dataLayer || [];
  window.eteriaTrack = window.eteriaTrack || function (name, params) {
    var payload = { event: name };
    if (params) {
      for (var key in params) {
        if (Object.prototype.hasOwnProperty.call(params, key)) payload[key] = params[key];
      }
    }
    window.dataLayer.push(payload);
  };
  doc.addEventListener('click', function (event) {
    var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (!link) return;
    var href = link.getAttribute('href') || '';
    var target = '';
    if (href.indexOf('t.me/eteria_server_bot') !== -1) target = 'bot';
    else if (href.indexOf('t.me/eteria_server') !== -1) target = 'channel';
    else if (href.indexOf('tiktok.com') !== -1) target = 'tiktok';
    else if (href.indexOf('news.html') !== -1) target = 'news';
    else if (href.indexOf('guide.html') !== -1) target = 'guide';
    if (target) {
      window.eteriaTrack('cta_click', {
        target: target,
        label: (link.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)
      });
    }
  });
})();
