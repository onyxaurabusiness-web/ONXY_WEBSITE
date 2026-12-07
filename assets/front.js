/* ONYXAURA home · the hero slider.
   - a 400ms crossfade; only the slide on show can be read or focused (the others are aria-hidden and inert)
   - previous / next buttons, one button per slide, arrow keys, and a swipe on touch screens
   - it turns every 6 seconds with a pause button; it waits while the pointer or focus is on it, while it is off screen
     or the tab is hidden, and never turns on its own when the reader prefers reduced motion */
(function () {
  'use strict';
  var root = document.querySelector('[data-hs]');
  if (!root) return;
  var slides = [].slice.call(root.querySelectorAll('.hs-slide'));
  var dots = [].slice.call(root.querySelectorAll('[data-hs-dot]'));
  if (slides.length < 2) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cur = 0, timer = 0, userPaused = reduce, held = false, seen = true, DELAY = 6000;

  function go(i, fromUser) {
    i = (i + slides.length) % slides.length;
    if (i === cur) return;
    slides[cur].classList.remove('on'); slides[cur].setAttribute('aria-hidden', 'true'); slides[cur].inert = true;
    slides[i].classList.add('on'); slides[i].removeAttribute('aria-hidden'); slides[i].inert = false;
    dots.forEach(function (d, k) { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    cur = i;
    if (fromUser) restart();
  }
  function stop() { clearTimeout(timer); timer = 0; }
  function restart() { stop(); if (!userPaused && !held && seen && !document.hidden) timer = setTimeout(function () { go(cur + 1); restart(); }, DELAY); }

  root.querySelector('[data-hs-prev]').addEventListener('click', function () { go(cur - 1, true); });
  root.querySelector('[data-hs-next]').addEventListener('click', function () { go(cur + 1, true); });
  dots.forEach(function (d) { d.addEventListener('click', function () { go(+d.getAttribute('data-hs-dot'), true); }); });
  root.addEventListener('keydown', function (e) {
    if (e.target.closest('a')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1, true); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1, true); }
  });

  /* swipe: a clear sideways movement changes the slide; an up or down movement scrolls the page as usual */
  var sx = 0, sy = 0, tracking = false;
  var stage = root.querySelector('.hs-stage');
  stage.addEventListener('touchstart', function (e) { var t = e.touches[0]; sx = t.clientX; sy = t.clientY; tracking = true; }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    if (!tracking) return; tracking = false;
    var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) go(cur + (dx < 0 ? 1 : -1), true);
  }, { passive: true });

  /* the pause button (added here, so it only exists when the slider can turn on its own) */
  if (!reduce) {
    var ctl = root.querySelector('.hs-ctl');
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'hs-play';
    var ICON_PAUSE = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 2h3v10H3zM8 2h3v10H8z"/></svg>';
    var ICON_PLAY = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5 12 7l-9 5.5z"/></svg>';
    var paint = function () { btn.innerHTML = userPaused ? ICON_PLAY : ICON_PAUSE; btn.setAttribute('aria-label', userPaused ? 'Play the slides' : 'Pause the slides'); };
    btn.addEventListener('click', function () { userPaused = !userPaused; paint(); restart(); });
    paint(); ctl.appendChild(btn);

    root.addEventListener('mouseenter', function () { held = true; stop(); });
    root.addEventListener('mouseleave', function () { held = false; restart(); });
    root.addEventListener('focusin', function () { held = true; stop(); });
    root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) { held = false; restart(); } });
    document.addEventListener('visibilitychange', restart);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; restart(); }).observe(root);
    restart();
  }
})();
