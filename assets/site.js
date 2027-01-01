/* ETERIA — shared UI behaviour: mobile nav, scroll progress, reveal, mobile CTA bar, news TOC, analytics hooks. */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* Mobile navigation */
  var toggle = doc.getElementById('menuToggle');
  var nav = doc.getElementById('nav');
  if (toggle && nav) {
    var setNav = function (open) {
      nav.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    };
    toggle.addEventListener('click', function (e) {
      e.stopPropagation();
      setNav(!nav.classList.contains('open'));
    });
    nav.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('a')) setNav(false);
    });
    doc.addEventListener('click', function (e) {
      if (nav.classList.contains('open') && !nav.contains(e.target) && !toggle.contains(e.target)) setNav(false);
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) { setNav(false); toggle.focus(); }
    });
  }

  /* Scroll progress hairline in header */
  var bar = doc.querySelector('.scroll-progress');
  if (bar) {
    var ticking = false;
    var updateBar = function () {
      ticking = false;
      var h = root.scrollHeight - window.innerHeight;
      var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
      bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(updateBar); }
    }, { passive: true });
    window.addEventListener('resize', updateBar, { passive: true });
    updateBar();
  }

  /* Reveal on scroll — content stays visible if JS or IntersectionObserver is unavailable */
  var items = doc.querySelectorAll('.reveal');
  if (items.length) {
    if (reduce || !('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(items, function (el) { el.classList.add('in'); });
    } else {
      root.classList.add('anim');
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.1, rootMargin: '0px 0px -4% 0px' });
      Array.prototype.forEach.call(items, function (el) { io.observe(el); });
    }
  }

  /* Hide the mobile CTA bar when the final CTA / footer is already on screen */
  var mobileBar = doc.querySelector('.mobile-bar');
  if (mobileBar && 'IntersectionObserver' in window) {
    var targets = doc.querySelectorAll('.final-cta, .cta-box, .site-footer');
    var visible = [];
    var barObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var i = visible.indexOf(entry.target);
        if (entry.isIntersecting) { if (i === -1) visible.push(entry.target); }
        else if (i !== -1) visible.splice(i, 1);
      });
      mobileBar.classList.toggle('is-hidden', visible.length > 0);
    }, { threshold: 0.18 });
    Array.prototype.forEach.call(targets, function (el) { barObserver.observe(el); });
  }

  /* Highlight the current news item in the table of contents */
  var tocLinks = doc.querySelectorAll('.news-toc a[href^="#news-"]');
  if (tocLinks.length) {
    var entries = [];
    Array.prototype.forEach.call(tocLinks, function (link) {
      var el = doc.getElementById(link.getAttribute('href').slice(1));
      if (el) entries.push({ link: link, el: el });
    });
    if (entries.length) {
      var tocTick = false;
      var updateToc = function () {
        tocTick = false;
        var current = entries[0];
        var line = 140;
        entries.forEach(function (entry) {
          if (entry.el.getBoundingClientRect().top <= line) current = entry;
        });
        entries.forEach(function (entry) {
          entry.link.classList.toggle('is-active', entry === current);
        });
      };
      window.addEventListener('scroll', function () {
        if (!tocTick) { tocTick = true; window.requestAnimationFrame(updateToc); }
      }, { passive: true });
      window.addEventListener('resize', updateToc, { passive: true });
      updateToc();
    }
  }

  /* Outbound / CTA click tracking hook (Yandex.Metrika / GA can subscribe later) */
  window.dataLayer = window.dataLayer || [];
  window.eteriaTrack = window.eteriaTrack || function (name, params) {
    var payload = { event: name };
    if (params) for (var key in params) if (Object.prototype.hasOwnProperty.call(params, key)) payload[key] = params[key];
    window.dataLayer.push(payload);
  };
  doc.addEventListener('click', function (e) {
    var link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!link) return;
    var href = link.getAttribute('href') || '';
    var target = '';
    if (href.indexOf('t.me/eteria_server_bot') !== -1) target = 'bot';
    else if (href.indexOf('t.me/eteria_server') !== -1) target = 'channel';
    else if (href.indexOf('tiktok.com') !== -1) target = 'tiktok';
    else if (href.indexOf('news.html') !== -1) target = 'news';
    else if (href.indexOf('guide.html') !== -1) target = 'guide';
    if (target && window.eteriaTrack) {
      window.eteriaTrack('cta_click', { target: target, label: (link.textContent || '').trim().slice(0, 60) });
    }
  });
})();
