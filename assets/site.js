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

  /* Shared between the header spy and the controlled home deck. */
  var deckApi = null;
  var setHeaderSpy = function () {};
  var screenSetter = null;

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
      if (el) spyEntries.push({ id: id, link: link, el: el });
    });
    if (spyEntries.length) {
      setHeaderSpy = function (id) {
        spyEntries.forEach(function (entry) {
          if (id && entry.id === id) entry.link.setAttribute('aria-current', 'location');
          else entry.link.removeAttribute('aria-current');
        });
      };
      var spyTick = false;
      var updateSpy = function () {
        spyTick = false;
        if (deckApi) {
          setHeaderSpy(deckApi.sectionId());
          return;
        }
        var header = doc.querySelector('.site-header');
        var probe = (header ? header.getBoundingClientRect().height : 0) + 24;
        var found = null;
        spyEntries.forEach(function (entry) {
          var rect = entry.el.getBoundingClientRect();
          if (rect.top <= probe && rect.bottom > probe) found = entry.id;
        });
        setHeaderSpy(found);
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
    screenSetter = setScreen;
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

  /* ---------- Controlled full-screen deck (home page) ----------
     JS turns main + footer into one fixed deck and moves exactly one screen per
     wheel / swipe / key gesture. A nested scroll pane keeps native scrolling
     until it reaches its edge; the next pull then moves the deck. Transitions
     use only opacity + a small translate (no blur, glow or shadows). */
  (function () {
    var deckEl = doc.getElementById('deck');
    var trackEl = doc.getElementById('deckTrack');
    var deckSections = doc.querySelectorAll('.snap-section');
    var deckFooter = doc.querySelector('.site-footer');
    if (!deckEl || !trackEl || !deckSections.length || !deckFooter) return;
    if (root.classList.contains('deck-ready')) return;

    var screens = [];
    Array.prototype.forEach.call(deckSections, function (section) {
      screens.push({ el: section, id: section.id, sectionId: section.id, kind: 'section' });
    });
    var lastSectionId = screens[screens.length - 1].id;
    screens.push({ el: deckFooter, id: '', sectionId: lastSectionId, kind: 'footer' });

    var active = 0;
    var locked = false;
    var enabled = false;
    var token = 0;
    var timers = [];
    var activeAnims = [];
    var wheelAcc = 0;
    var wheelDir = 0;
    var wheelTail = false;
    var lastWheelAt = -1e9;
    var WHEEL_STEP = 30;
    var WHEEL_QUIET = 160;
    var TOUCH_STEP = 44;
    var SLIDE_MS = 560;
    var SLIDE_EASE = 'cubic-bezier(0.22, 0.8, 0.28, 1)';
    var JUMP_OUT_MS = 150;
    var JUMP_IN_MS = 290;
    var MIN_LOCK_MS = 480;
    var canAnimate = typeof trackEl.animate === 'function';

    function isNavOpen() { return body.classList.contains('nav-open'); }

    function contentOf(screen) {
      return screen.el.querySelector('.snap-inner') || screen.el.querySelector('.wrap');
    }

    function offsetOf(screen) {
      var y = 0;
      var el = screen.el;
      while (el && el !== trackEl) {
        y += el.offsetTop || 0;
        el = el.offsetParent;
      }
      return Math.round(y * 100) / 100;
    }

    function applyY(y) {
      trackEl.style.transform = 'translate3d(0,' + (-y) + 'px,0)';
    }

    function clearAnims() {
      activeAnims.forEach(function (anim) {
        try { anim.cancel(); } catch (err) {}
      });
      activeAnims = [];
    }

    function clearTimers() {
      timers.forEach(function (id) { window.clearTimeout(id); });
      timers = [];
    }

    function later(fn, ms) {
      var id = window.setTimeout(function () {
        timers = timers.filter(function (item) { return item !== id; });
        fn();
      }, ms);
      timers.push(id);
      return id;
    }

    function setInert(el, on) {
      if (on) {
        if ('inert' in el) el.inert = true;
        else el.setAttribute('inert', '');
        el.setAttribute('aria-hidden', 'true');
      } else {
        if ('inert' in el) el.inert = false;
        else el.removeAttribute('inert');
        el.removeAttribute('aria-hidden');
      }
    }

    function syncInert() {
      screens.forEach(function (screen, index) {
        setInert(screen.el, index !== active);
      });
    }

    function isScrollableBox(el) {
      if (!el) return false;
      var oy = window.getComputedStyle(el).overflowY;
      return (oy === 'auto' || oy === 'scroll' || oy === 'overlay') && el.scrollHeight > el.clientHeight + 1;
    }

    function getScrollable(node) {
      var el = node && node.nodeType === 1 ? node : (node && node.parentElement) || null;
      while (el && el !== deckEl) {
        if (isScrollableBox(el)) return el;
        el = el.parentElement;
      }
      return null;
    }

    function canScroll(el, dir) {
      if (!el) return false;
      if (dir > 0) return el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      return el.scrollTop > 1;
    }

    function resetScreenScroll(screen) {
      if (screen.kind === 'footer') {
        deckFooter.scrollTop = 0;
        return;
      }
      var panes = screen.el.querySelectorAll('.screen-scroll');
      Array.prototype.forEach.call(panes, function (pane) { pane.scrollTop = 0; });
      var inner = screen.el.querySelector('.snap-inner');
      if (inner) inner.scrollTop = 0;
    }

    function resolveHash(hash) {
      var id = String(hash || '').replace(/^#/, '');
      if (!id || id === 'main') return 0;
      for (var i = 0; i < screens.length; i++) {
        if (screens[i].kind === 'section' && screens[i].id === id) return i;
      }
      return -1;
    }

    function updateHash(screen, push) {
      var id = screen.kind === 'section' ? screen.id : lastSectionId;
      if (!id || ('#' + id) === window.location.hash) return;
      if (!window.history || !window.history.pushState) return;
      try {
        window.history[push ? 'pushState' : 'replaceState'](null, '', '#' + id);
      } catch (err) {}
    }

    function publish(screen, opts) {
      var sid = screen.sectionId;
      if (screenSetter) screenSetter(sid);
      else {
        Array.prototype.forEach.call(deckSections, function (section) {
          section.classList.toggle('is-current', section.id === sid);
        });
      }
      setHeaderSpy(sid);
      if ((!opts || !opts.init) && !(opts && opts.keepHash)) updateHash(screen, !!(opts && opts.push));
    }

    function commitActive(index, opts) {
      active = index;
      syncInert();
      publish(screens[index], opts);
    }

    function finishInstant(index, opts) {
      token++;
      clearTimers();
      clearAnims();
      trackEl.style.opacity = '';
      active = index;
      syncInert();
      applyY(offsetOf(screens[index]));
      publish(screens[index], opts);
      locked = false;
      wheelAcc = 0;
      wheelDir = 0;
      wheelTail = false;
    }

    function goTo(index, opts) {
      opts = opts || {};
      if (index < 0 || index >= screens.length) return false;
      if (opts.instant || reduce || !canAnimate) {
        finishInstant(index, opts);
        if (!opts.instant && opts.source && opts.source !== 'history' && opts.source !== 'focus' && opts.source !== 'key-hold') {
          locked = true;
          var lockToken = token;
          later(function () {
            if (lockToken === token) locked = false;
          }, MIN_LOCK_MS);
        }
        return true;
      }
      if (locked) return false;
      if (index === active) {
        if (opts.resetScroll) resetScreenScroll(screens[index]);
        return false;
      }
      if (opts.resetScroll) resetScreenScroll(screens[index]);

      var fromIndex = active;
      var fromScreen = screens[fromIndex];
      var toScreen = screens[index];
      var dir = index > fromIndex ? 1 : -1;
      var fromY = offsetOf(fromScreen);
      var toY = offsetOf(toScreen);
      var myToken = ++token;
      locked = true;
      wheelAcc = 0;
      wheelDir = 0;
      commitActive(index, opts);

      var outContent = contentOf(fromScreen);
      var inContent = contentOf(toScreen);

      if (Math.abs(index - fromIndex) === 1) {
        /* Adjacent screen: slide one viewport while content fades/shifts. */
        var deckAnim = trackEl.animate(
          [
            { transform: 'translate3d(0,' + (-fromY) + 'px,0)' },
            { transform: 'translate3d(0,' + (-toY) + 'px,0)' }
          ],
          { duration: SLIDE_MS, easing: SLIDE_EASE, fill: 'both' }
        );
        activeAnims.push(deckAnim);
        if (outContent) {
          activeAnims.push(outContent.animate(
            [
              { opacity: 1, transform: 'translate3d(0,0,0)' },
              { opacity: 0.12, transform: 'translate3d(0,' + (-dir * 18) + 'px,0)' }
            ],
            { duration: Math.round(SLIDE_MS * 0.72), easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' }
          ));
        }
        if (inContent) {
          activeAnims.push(inContent.animate(
            [
              { opacity: 0, transform: 'translate3d(0,' + (dir * 26) + 'px,0)' },
              { opacity: 1, transform: 'translate3d(0,0,0)' }
            ],
            { duration: Math.round(SLIDE_MS * 0.86), delay: 45, easing: SLIDE_EASE, fill: 'both' }
          ));
        }
        later(function () {
          if (myToken !== token) return;
          clearAnims();
          trackEl.style.opacity = '';
          applyY(toY);
          locked = false;
        }, SLIDE_MS + 70);
      } else {
        /* Distant jump: dissolve to the background, swap, dissolve back in.
           No intermediate blocks are travelled through. */
        applyY(fromY);
        activeAnims.push(trackEl.animate(
          [{ opacity: 1 }, { opacity: 0 }],
          { duration: JUMP_OUT_MS, easing: 'ease-in', fill: 'both' }
        ));
        if (outContent) {
          activeAnims.push(outContent.animate(
            [{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(0,' + (-dir * 10) + 'px,0)' }],
            { duration: JUMP_OUT_MS, easing: 'ease-in', fill: 'both' }
          ));
        }
        later(function () {
          if (myToken !== token) return;
          clearAnims();
          applyY(toY);
          activeAnims.push(trackEl.animate(
            [{ opacity: 0 }, { opacity: 1 }],
            { duration: JUMP_IN_MS, easing: 'ease-out', fill: 'both' }
          ));
          if (inContent) {
            activeAnims.push(inContent.animate(
              [{ transform: 'translate3d(0,' + (dir * 14) + 'px,0)' }, { transform: 'translate3d(0,0,0)' }],
              { duration: JUMP_IN_MS + 40, easing: SLIDE_EASE, fill: 'both' }
            ));
          }
          later(function () {
            if (myToken !== token) return;
            clearAnims();
            trackEl.style.opacity = '';
            applyY(toY);
            locked = false;
          }, JUMP_IN_MS + 80);
        }, JUMP_OUT_MS + 10);
      }
      return true;
    }

    /* ----- Wheel: one notch/flick = one screen, with nested-pane priority ----- */
    function onWheel(event) {
      if (!enabled || isNavOpen() || event.ctrlKey) return;
      var raw = event.deltaY;
      if (!raw) return;
      if (event.deltaMode === 1) raw *= 16;
      else if (event.deltaMode === 2) raw *= window.innerHeight;
      if (Math.abs(event.deltaX) > Math.abs(raw)) return;
      var now = (window.performance && window.performance.now) ? window.performance.now() : Date.now();
      var dir = raw > 0 ? 1 : -1;

      if (locked) {
        lastWheelAt = now;
        wheelTail = true;
        if (event.cancelable) event.preventDefault();
        return;
      }
      if (wheelTail) {
        if (now - lastWheelAt < WHEEL_QUIET) {
          lastWheelAt = now;
          if (event.cancelable) event.preventDefault();
          return;
        }
        wheelTail = false;
      }

      var scroller = getScrollable(event.target);
      if (scroller && canScroll(scroller, dir)) {
        wheelAcc = 0;
        wheelDir = 0;
        lastWheelAt = now;
        return;
      }

      if (event.cancelable) event.preventDefault();
      lastWheelAt = now;
      if (wheelDir !== dir) {
        wheelDir = dir;
        wheelAcc = 0;
      }
      wheelAcc += Math.abs(raw);
      if (wheelAcc < WHEEL_STEP) return;
      wheelAcc = 0;
      wheelDir = 0;
      goTo(active + dir, { source: 'wheel' });
      wheelTail = true;
    }

    /* ----- Touch: native inner scroll first, deck swipe at its edges ----- */
    var touch = { id: null, x0: 0, y0: 0, x: 0, y: 0, dir: 0, mode: '', drag: 0, consumed: false, scroller: null };

    function findTouch(list, id) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].identifier === id) return list[i];
      }
      return null;
    }

    function onTouchStart(event) {
      if (!enabled || isNavOpen()) return;
      if (event.touches.length !== 1) { touch.id = null; return; }
      var t = event.touches[0];
      touch.id = t.identifier;
      touch.x0 = t.clientX;
      touch.y0 = t.clientY;
      touch.x = t.clientX;
      touch.y = t.clientY;
      touch.dir = 0;
      touch.mode = '';
      touch.drag = 0;
      /* A gesture that starts during a transition is ignored for its whole
         duration, even if the lock ends while the finger is still moving. */
      touch.consumed = locked;
      touch.scroller = locked ? null : getScrollable(event.target);
    }

    function onTouchMove(event) {
      if (!enabled || isNavOpen() || touch.id === null) return;
      var t = findTouch(event.touches, touch.id);
      if (!t) return;
      if (locked || touch.consumed) {
        if (event.cancelable) event.preventDefault();
        touch.x = t.clientX;
        touch.y = t.clientY;
        return;
      }
      if (touch.mode === 'ignore') return;
      var dx = t.clientX - touch.x0;
      var dy = t.clientY - touch.y0;
      if (!touch.mode) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        if (Math.abs(dx) > Math.abs(dy)) { touch.mode = 'ignore'; return; }
        touch.mode = 'vertical';
        touch.dir = dy < 0 ? 1 : -1;
        touch.drag = 0;
      }
      if (touch.mode !== 'vertical') return;
      var stepY = t.clientY - touch.y;
      touch.x = t.clientX;
      touch.y = t.clientY;
      if (touch.scroller && canScroll(touch.scroller, touch.dir)) {
        touch.drag = 0;
        return;
      }
      if (event.cancelable) event.preventDefault();
      var along = touch.dir === 1 ? -stepY : stepY;
      if (along > 0) touch.drag += along;
      else touch.drag = Math.max(0, touch.drag + along);
      if (touch.drag >= TOUCH_STEP) {
        touch.consumed = true;
        goTo(active + touch.dir, { source: 'touch' });
      }
    }

    function onTouchEnd(event) {
      if (!enabled) return;
      if (event.touches && event.touches.length) {
        if (touch.id !== null && !findTouch(event.touches, touch.id)) touch.id = null;
        return;
      }
      touch.id = null;
      touch.mode = '';
      touch.drag = 0;
      touch.consumed = false;
      touch.scroller = null;
    }

    /* ----- Keyboard: arrows / Page / Space step or scroll the active pane ----- */
    function isEditable(el) {
      if (!el || !el.tagName) return false;
      var tag = el.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || !!el.isContentEditable;
    }

    function isInteractive(el) {
      return !!(el && el.closest && el.closest('a, button, summary, input, textarea, select, [role="button"], [contenteditable="true"]'));
    }

    function keyboardScroller(target) {
      var scroller = getScrollable(target);
      if (scroller) return scroller;
      var screen = screens[active];
      if (screen.kind === 'footer') {
        return isScrollableBox(deckFooter) ? deckFooter : null;
      }
      var panes = screen.el.querySelectorAll('.screen-scroll');
      for (var i = 0; i < panes.length; i++) {
        if (isScrollableBox(panes[i])) return panes[i];
      }
      var inner = screen.el.querySelector('.snap-inner');
      if (isScrollableBox(inner)) return inner;
      return null;
    }

    function onKeyDown(event) {
      if (!enabled || isNavOpen()) return;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (isEditable(event.target)) return;
      var key = event.key;
      var dir = 0;
      var isPage = false;
      if (key === 'ArrowDown' || key === 'PageDown') {
        dir = 1;
        isPage = key === 'PageDown';
      } else if (key === 'ArrowUp' || key === 'PageUp') {
        dir = -1;
        isPage = key === 'PageUp';
      } else if (key === ' ' || key === 'Spacebar') {
        if (isInteractive(event.target)) return;
        dir = event.shiftKey ? -1 : 1;
        isPage = true;
      } else if (key === 'Home') {
        event.preventDefault();
        if (!locked && active !== 0) goTo(0, { source: 'key', resetScroll: true });
        return;
      } else if (key === 'End') {
        event.preventDefault();
        if (!locked && active !== screens.length - 1) goTo(screens.length - 1, { source: 'key', resetScroll: true });
        return;
      } else {
        return;
      }
      if (locked) {
        event.preventDefault();
        return;
      }
      if (event.repeat) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      var scroller = keyboardScroller(event.target, dir);
      if (scroller && canScroll(scroller, dir)) {
        var amount = isPage ? Math.max(120, Math.round(window.innerHeight * 0.72)) : 72;
        if (typeof scroller.scrollBy === 'function') {
          scroller.scrollBy({ top: dir * amount, behavior: reduce ? 'auto' : 'smooth' });
        } else {
          scroller.scrollTop += dir * amount;
        }
        return;
      }
      goTo(active + dir, { source: 'key' });
    }

    /* ----- Anchors, history, focus and resize ----- */
    function onClick(event) {
      if (!enabled) return;
      var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
      if (!link) return;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (event.button !== undefined && event.button !== 0) return;
      var href = link.getAttribute('href') || '';
      if (href.charAt(0) !== '#' || href.length < 2) return;
      var index = resolveHash(href);
      if (index < 0) return;
      event.preventDefault();
      if (locked) return;
      var isMain = href === '#main';
      if (index === active) {
        resetScreenScroll(screens[index]);
      } else {
        goTo(index, { source: 'anchor', resetScroll: true, push: true });
      }
      if (isMain) {
        var mainEl = doc.getElementById('main');
        if (mainEl) {
          if (!mainEl.hasAttribute('tabindex')) mainEl.setAttribute('tabindex', '-1');
          try { mainEl.focus({ preventScroll: true }); } catch (err) { mainEl.focus(); }
        }
      }
    }

    function onLocationChange() {
      if (!enabled) return;
      var index = resolveHash(window.location.hash);
      if (index === active) return;
      goTo(index, { source: 'history', resetScroll: true, instant: locked, keepHash: true });
    }

    function onFocusIn(event) {
      if (!enabled || locked) return;
      var node = event.target;
      if (!node || !node.closest) return;
      for (var i = 0; i < screens.length; i++) {
        if (i !== active && screens[i].el.contains(node)) {
          goTo(i, { source: 'focus', instant: true });
          return;
        }
      }
    }

    var resizeTick = false;
    function onResize() {
      if (!enabled || resizeTick) return;
      resizeTick = true;
      window.requestAnimationFrame(function () {
        resizeTick = false;
        token++;
        clearTimers();
        clearAnims();
        trackEl.style.opacity = '';
        applyY(offsetOf(screens[active]));
        locked = false;
        wheelAcc = 0;
        wheelDir = 0;
        wheelTail = false;
        touch.id = null;
      });
    }

    doc.addEventListener('wheel', onWheel, { passive: false });
    doc.addEventListener('touchstart', onTouchStart, { passive: true });
    doc.addEventListener('touchmove', onTouchMove, { passive: false });
    doc.addEventListener('touchend', onTouchEnd, { passive: true });
    doc.addEventListener('touchcancel', onTouchEnd, { passive: true });
    doc.addEventListener('keydown', onKeyDown);
    doc.addEventListener('click', onClick);
    doc.addEventListener('focusin', onFocusIn);
    window.addEventListener('popstate', onLocationChange);
    window.addEventListener('hashchange', onLocationChange);
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });

    deckApi = {
      sectionId: function () { return screens[active].sectionId; },
      active: function () { return active; },
      locked: function () { return locked; }
    };

    /* Initial placement: respect a deep link hash, otherwise start at the top.
       Adding deck-ready before measuring switches the fixed-deck CSS on. */
    root.classList.add('deck-ready');
    if (window.history && 'scrollRestoration' in window.history) {
      try { window.history.scrollRestoration = 'manual'; } catch (err) {}
    }
    var initial = resolveHash(window.location.hash);
    if (initial < 0) initial = 0;
    active = initial;
    try { window.scrollTo(0, 0); } catch (err) {}
    syncInert();
    applyY(offsetOf(screens[active]));
    publish(screens[active], { init: true });
    enabled = true;
  })();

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
