/* ETERIA — shared interface behaviour.
   Mobile / tablet navigation drawer, in-page navigation spy, full-screen
   landing index (IntersectionObserver), FAQ disclosure animation,
   reveal-on-scroll, news table of contents, desktop gradient crosshair and
   analytics hooks. */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var body = doc.body;
  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = !!(motionQuery && motionQuery.matches);

  if (motionQuery) {
    var onMotionPreference = function () { reduce = motionQuery.matches; };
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
    root.classList.toggle('nav-open', open);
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

  /* ---------- In-page navigation spy (home page) ----------
     A menu dash only marks the section the reader is actually inside.
     Cross-page links keep their server-rendered aria-current="page". */
  var spyLinks = doc.querySelectorAll('.nav > a[href^="#"]');
  if (spyLinks.length) {
    var spyEntries = [];
    Array.prototype.forEach.call(spyLinks, function (link) {
      var id = (link.getAttribute('href') || '').slice(1);
      var el = id ? doc.getElementById(id) : null;
      if (el) spyEntries.push({ link: link, el: el });
    });
    if (spyEntries.length) {
      var spyTick = false;
      var updateSpy = function () {
        spyTick = false;
        var header = doc.querySelector('.site-header');
        var probe = (header ? header.getBoundingClientRect().height : 0) + 24;
        spyEntries.forEach(function (entry) {
          var rect = entry.el.getBoundingClientRect();
          if (rect.top <= probe && rect.bottom > probe) entry.link.setAttribute('aria-current', 'location');
          else entry.link.removeAttribute('aria-current');
        });
      };
      window.addEventListener('scroll', function () {
        if (!spyTick) { spyTick = true; window.requestAnimationFrame(updateSpy); }
      }, { passive: true });
      window.addEventListener('resize', updateSpy, { passive: true });
      window.addEventListener('hashchange', updateSpy);
      updateSpy();
    }
  }

  /* ---------- Full-screen screen index (home page) ----------
     The active screen is the section crossing the viewport centre, tracked by
     IntersectionObserver (with a passive scroll fallback). Clicking an index
     link only navigates; the active state always comes from real scroll. */
  var screenNav = doc.querySelector('.screen-nav');
  var snapScreens = doc.querySelectorAll('.snap-section');
  if (screenNav && snapScreens.length) {
    var screenLinks = screenNav.querySelectorAll('a[data-screen]');
    var screenCount = screenNav.querySelector('.screen-nav-count b');
    var currentScreen = null;
    var setScreen = function (id) {
      if (!id || id === currentScreen) return;
      currentScreen = id;
      Array.prototype.forEach.call(snapScreens, function (section) {
        section.classList.toggle('is-current', section.id === id);
      });
      Array.prototype.forEach.call(screenLinks, function (link) {
        if (link.getAttribute('data-screen') === id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
      if (screenCount) {
        var activeIndex = screenNav.querySelector('a[data-screen="' + id + '"] .sn-index');
        if (activeIndex) screenCount.textContent = activeIndex.textContent;
      }
    };
    var lastScreenId = snapScreens[snapScreens.length - 1].id;
    var footer = doc.querySelector('.site-footer');
    if ('IntersectionObserver' in window) {
      var screenIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          if (entry.target === footer) setScreen(lastScreenId);
          else if (entry.target.id) setScreen(entry.target.id);
        });
      }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
      Array.prototype.forEach.call(snapScreens, function (section) { screenIO.observe(section); });
      /* While the footer crosses the centre line the index keeps the last screen lit. */
      if (footer) screenIO.observe(footer);
    } else {
      var screenTick = false;
      var updateScreen = function () {
        screenTick = false;
        var mid = window.innerHeight / 2;
        var found = null;
        Array.prototype.forEach.call(snapScreens, function (section) {
          var rect = section.getBoundingClientRect();
          if (rect.top <= mid && rect.bottom > mid) found = section.id;
        });
        if (!found && footer && footer.getBoundingClientRect().top <= mid) found = lastScreenId;
        if (found) setScreen(found);
      };
      window.addEventListener('scroll', function () {
        if (!screenTick) { screenTick = true; window.requestAnimationFrame(updateScreen); }
      }, { passive: true });
      window.addEventListener('resize', updateScreen, { passive: true });
      updateScreen();
    }
  }

  /* ---------- FAQ disclosure animation ----------
     Native <details> stays the source of truth; height/opacity is animated
     only when motion is allowed, otherwise toggling stays instant. */
  var faqItems = doc.querySelectorAll('.faq-item');
  Array.prototype.forEach.call(faqItems, function (item) {
    var summary = item.querySelector('summary');
    var answer = item.querySelector('.faq-answer');
    if (!summary || !answer) return;
    var anim = null;
    var closing = false;

    function commit() {
      if (!anim) return;
      var finished = anim;
      anim = null;
      finished.onfinish = null;
      finished.cancel();
      if (closing) { item.removeAttribute('open'); closing = false; }
      item.removeAttribute('data-faq-state');
      answer.style.height = '';
    }

    summary.addEventListener('click', function (event) {
      if (reduce || typeof answer.animate !== 'function') return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (anim) commit();

      if (item.hasAttribute('open')) {
        var from = answer.getBoundingClientRect().height;
        closing = true;
        item.setAttribute('data-faq-state', 'closing');
        answer.style.height = from + 'px';
        var closeAnim = answer.animate(
          [{ height: from + 'px', opacity: 1 }, { height: '0px', opacity: 0 }],
          { duration: 200, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' }
        );
        anim = closeAnim;
        closeAnim.onfinish = function () {
          if (anim !== closeAnim) return;
          anim = null;
          closing = false;
          item.removeAttribute('open');
          item.removeAttribute('data-faq-state');
          closeAnim.cancel();
          answer.style.height = '';
        };
      } else {
        item.setAttribute('open', '');
        closing = false;
        var target = answer.scrollHeight;
        item.setAttribute('data-faq-state', 'opening');
        answer.style.height = target + 'px';
        var openAnim = answer.animate(
          [{ height: '0px', opacity: 0 }, { height: target + 'px', opacity: 1 }],
          { duration: 240, easing: 'cubic-bezier(0.22, 0.8, 0.28, 1)' }
        );
        anim = openAnim;
        openAnim.onfinish = function () {
          if (anim !== openAnim) return;
          anim = null;
          item.removeAttribute('data-faq-state');
          answer.style.height = '';
        };
      }
    });
  });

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
