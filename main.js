(function () {
  'use strict';

  var I18N = window.KOKCHA_I18N;
  var LANGS = ['uz', 'ru', 'en'];
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ---------- i18n: Uzbek text is read from the HTML ---------- */
  var uz = I18N.uz;
  function capture(attr, read) {
    $$('[' + attr + ']').forEach(function (el) {
      var key = el.getAttribute(attr);
      if (!(key in uz)) uz[key] = read(el);
    });
  }
  capture('data-i18n', function (el) { return el.innerHTML.trim(); });
  capture('data-i18n-alt', function (el) { return el.getAttribute('alt'); });
  capture('data-i18n-aria', function (el) { return el.getAttribute('aria-label'); });

  var lang = 'uz';
  function t(key) {
    var d = I18N[lang];
    if (d && d[key] != null) return d[key];
    return uz[key] != null ? uz[key] : key;
  }

  function applyLang(next) {
    lang = LANGS.indexOf(next) > -1 ? next : 'uz';
    document.documentElement.lang = lang;
    $$('[data-i18n]').forEach(function (el) { el.innerHTML = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-alt]').forEach(function (el) { el.setAttribute('alt', t(el.getAttribute('data-i18n-alt'))); });
    $$('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); });
    document.title = t('meta.title');
    $$('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang)); });
    try { localStorage.setItem('kk-lang', lang); } catch (e) { /* private mode */ }
    if (lightbox.isOpen()) lightbox.render();
  }

  function initialLang() {
    try {
      var saved = localStorage.getItem('kk-lang');
      if (LANGS.indexOf(saved) > -1) return saved;
    } catch (e) { /* ignore */ }
    var nav = (navigator.language || 'uz').slice(0, 2).toLowerCase();
    return LANGS.indexOf(nav) > -1 ? nav : 'uz';
  }

  $$('.lang button').forEach(function (b) {
    b.addEventListener('click', function () { applyLang(b.getAttribute('data-lang')); });
  });

  /* ---------- header ---------- */
  var header = $('.header');
  var progress = $('.progress');
  var ticking = false, scrolled = null, maxScroll = 1;
  // Page height is measured only on load/resize, never inside the scroll frame (avoids forced layout).
  function measure() { maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight); }
  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  function onScroll() {
    var y = window.scrollY, s = y > 20;
    if (s !== scrolled) { scrolled = s; header.classList.toggle('is-scrolled', s); }
    if (progress) progress.style.transform = 'scaleX(' + Math.min(1, y / maxScroll) + ')';
  }
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { onScroll(); ticking = false; });
  }, { passive: true });
  onScroll();

  var navLinks = $$('.nav a');
  var burger = $('.burger');
  var mnav = $('#mnav');
  function setMenu(open) {
    burger.setAttribute('aria-expanded', String(open));
    mnav.classList.toggle('is-open', open);
    document.documentElement.classList.toggle('no-scroll', open);
    if (open) mnav.removeAttribute('inert'); else mnav.setAttribute('inert', '');
  }
  burger.addEventListener('click', function () { setMenu(burger.getAttribute('aria-expanded') !== 'true'); });
  $$('a', mnav).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });

  /* ---------- reveal + stagger + count-up + active nav link ---------- */
  $$('[data-stagger]').forEach(function (p) {
    Array.prototype.forEach.call(p.children, function (c, n) { c.style.setProperty('--i', n); });
  });
  $$('.gallery .g-item').forEach(function (el, n) { el.style.setProperty('--d', (n % 3) * 0.11 + 's'); });

  function countUp(el) {
    var m = /^(\d+)(\D*)$/.exec(el.textContent.trim());
    if (!m || reduceMotion) return;
    var end = +m[1], suffix = m[2], start = end > 1000 ? end - 40 : 0, t0 = null, dur = 1600;
    function frame(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(start + (end - start) * e) + suffix;
      if (p < 1) requestAnimationFrame(frame);
    }
    el.textContent = start + suffix;
    requestAnimationFrame(frame);
  }
  var counters = $$('.stats strong, .hero__facts strong').filter(function (el) { return /^\d+\D*$/.test(el.textContent.trim()); });

  if ('IntersectionObserver' in window) {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); }
      });
    }, { threshold: 0.1 });
    $$('.reveal, [data-stagger]').forEach(function (el) { revealIO.observe(el); });

    var countIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { countUp(e.target); countIO.unobserve(e.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { countIO.observe(el); });

    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section[id]').forEach(function (s) { navIO.observe(s); });
  } else {
    $$('.reveal, [data-stagger]').forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- slider ---------- */
  $$('[data-slider]').forEach(function (root) {
    var slides = $$('.slide', root);
    var dotsWrap = $('.slider__dots', root);
    var i = 0, timer = null, visible = false;
    var counter = document.createElement('span');
    counter.className = 'slider__count';
    counter.setAttribute('aria-hidden', 'true');
    root.appendChild(counter);
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    var dots = slides.map(function (_, n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', (n + 1) + ' / ' + slides.length);
      b.addEventListener('click', function () { go(n); restart(); });
      dotsWrap.appendChild(b);
      return b;
    });
    function go(n) {
      slides[i].classList.remove('is-active');
      dots[i].classList.remove('is-active');
      i = (n + slides.length) % slides.length;
      slides[i].classList.add('is-active');
      dots[i].classList.add('is-active');
      counter.textContent = pad(i + 1) + ' / ' + pad(slides.length);
    }
    function restart() {
      clearInterval(timer);
      var playing = !reduceMotion && visible;
      root.classList.toggle('is-paused', !playing);
      if (!playing) return;
      // restart the progress fill on the active dot so it matches the timer
      dots[i].classList.remove('is-active');
      void dots[i].offsetWidth;
      dots[i].classList.add('is-active');
      timer = setInterval(function () { go(i + 1); }, 5000);
    }
    $('.slider__btn--prev', root).addEventListener('click', function () { go(i - 1); restart(); });
    $('.slider__btn--next', root).addEventListener('click', function () { go(i + 1); restart(); });
    var x0 = null;
    root.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) { go(dx < 0 ? i + 1 : i - 1); restart(); }
      x0 = null;
    });
    // Only autoplay while the slider is on screen.
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        restart();
      }).observe(root);
    }
    go(0);
  });

  /* ---------- interior hotspots ---------- */
  var explorer = $('#explorer');
  if (explorer) {
    var tabs = $$('.tabs button', explorer);
    var activate = function (id) {
      $$('[data-spot]', explorer).forEach(function (el) {
        el.classList.toggle('is-active', el.getAttribute('data-spot') === id);
      });
    };
    var showView = function (v) {
      tabs.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === v)); });
      $$('.explorer__view', explorer).forEach(function (el) { el.classList.toggle('is-active', el.getAttribute('data-view') === v); });
      $$('.explorer__list', explorer).forEach(function (el) { el.hidden = el.getAttribute('data-view') !== v; });
      var first = $('.explorer__list[data-view="' + v + '"] [data-spot]', explorer);
      if (first) activate(first.getAttribute('data-spot'));
    };
    tabs.forEach(function (b) { b.addEventListener('click', function () { showView(b.getAttribute('data-view')); }); });
    $$('[data-spot]', explorer).forEach(function (el) {
      el.addEventListener('click', function () { activate(el.getAttribute('data-spot')); });
    });
    showView('0');
  }

  /* ---------- gallery filters + lightbox ---------- */
  var items = $$('.g-item');
  $$('.chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      var f = chip.getAttribute('data-filter');
      $$('.chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c === chip)); });
      items.forEach(function (it) { it.classList.toggle('is-hidden', f !== 'all' && it.getAttribute('data-cat') !== f); });
    });
  });

  var lightbox = (function () {
    var root = $('#lightbox');
    var img = $('#lbImg');
    var cap = $('#lbCap');
    var count = $('#lbCount');
    var list = [], idx = 0, opener = null;

    function render() {
      var btn = list[idx];
      var src = $('img', btn);
      img.src = btn.getAttribute('data-full') || src.getAttribute('src');
      img.alt = src.getAttribute('alt');
      cap.textContent = t(btn.getAttribute('data-cap'));
      count.textContent = (idx + 1) + ' / ' + list.length;
    }
    function open(btn) {
      list = items.filter(function (it) { return !it.classList.contains('is-hidden'); })
        .map(function (it) { return $('.g-btn', it); });
      idx = Math.max(0, list.indexOf(btn));
      opener = btn;
      render();
      root.hidden = false;
      document.documentElement.classList.add('no-scroll');
      requestAnimationFrame(function () { root.classList.add('is-open'); });
      $('.lb__close', root).focus();
    }
    function close() {
      root.classList.remove('is-open');
      document.documentElement.classList.remove('no-scroll');
      setTimeout(function () { root.hidden = true; }, 250);
      if (opener) opener.focus();
    }
    function step(d) { idx = (idx + d + list.length) % list.length; render(); }

    $$('.g-btn').forEach(function (b) { b.addEventListener('click', function () { open(b); }); });
    $('.lb__close', root).addEventListener('click', close);
    $('.lb__prev', root).addEventListener('click', function () { step(-1); });
    $('.lb__next', root).addEventListener('click', function () { step(1); });
    root.addEventListener('click', function (e) { if (e.target === root) close(); });
    var x0 = null;
    root.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
      x0 = null;
    });

    return { isOpen: function () { return !root.hidden; }, render: render, close: close, step: step };
  })();

  document.addEventListener('keydown', function (e) {
    if (lightbox.isOpen()) {
      if (e.key === 'Escape') lightbox.close();
      else if (e.key === 'ArrowLeft') lightbox.step(-1);
      else if (e.key === 'ArrowRight') lightbox.step(1);
    } else if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      burger.focus();
    }
  });

  $('#year').textContent = new Date().getFullYear();
  applyLang(initialLang());
})();
