/* OnyxAura, the collection (2026-12-13).
   Each product holds the screen while its details arrive one by one; the outlined word drifts behind it and the bottle settles.
   Transforms and classes only, one requestAnimationFrame per scroll, and only for the products on screen.
   Reduced motion shows everything at once; without JavaScript nothing is hidden. */
(function () {
  'use strict';
  var els = [].slice.call(document.querySelectorAll('.cl-p'));
  if (!els.length) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.add('cl-js');

  var items = els.map(function (el) {
    return { el: el, pin: el.querySelector('.cl-pin'), word: el.querySelector('.cl-word'), fig: el.querySelector('.cl-fig'),
      lines: [].slice.call(el.querySelectorAll('[data-r]')), on: true, shown: -1 };
  });
  var queued = false;
  function c01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function r2(x) { return Math.round(x * 100) / 100; }

  function frame() {
    queued = false;
    var H = window.innerHeight;
    items.forEach(function (it) {
      if (!it.on) return;
      var r = it.el.getBoundingClientRect(), ph = it.pin.offsetHeight, top = parseFloat(getComputedStyle(it.pin).top) || 0;
      var enter = c01((H - r.top) / (H - top || 1));                   // 0 as the product rises into view, 1 as it settles
      var total = r.height - ph, hold = total > 0 ? c01((top - r.top) / total) : 0;   // then it holds the screen
      if (it.word) it.word.style.transform = 'translate3d(calc(-50% + ' + r2((0.5 - hold) * 16) + 'vw),-50%,0)';
      if (it.fig) it.fig.style.transform = 'translate3d(0,' + r2((1 - enter) * 0.1 * H - hold * 0.025 * H) + 'px,0) scale(' + (0.9 + 0.1 * enter).toFixed(4) + ')';
      var s = enter * 0.4 + hold * 0.6, n = 0;                         // the details, one line after another
      it.lines.forEach(function (l, i) { if (s >= 0.3 + i * 0.05) n = i + 1; });
      if (n !== it.shown) { it.shown = n; it.lines.forEach(function (l, i) { l.classList.toggle('on', i < n); }); }
    });
  }
  function ask() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { items.forEach(function (it) { if (it.el === e.target) it.on = e.isIntersecting; }); });
      ask();
    }, { rootMargin: '25% 0px' });
    items.forEach(function (it) { io.observe(it.el); });
  }
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', ask);
  frame();
})();
