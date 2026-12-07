/* ONYXAURA home · the craft in two squares, and the testimonials track.
   - a loupe follows the pointer over each photograph (touch: press and drag), at the full-size image
   - the two photographs drift a little against each other as the page scrolls
   - the steps of the craft sentence light up one after another, each naming its station
   - the testimonials track gets previous/next buttons */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  /* ---------- the loupe ---------- */
  var ZOOM = 2.4;
  var figs = [].slice.call(document.querySelectorAll('.duo-fig'));
  var hint = document.querySelector('[data-duo-hint]');
  if (hint && coarse) hint.textContent = 'Tap a photograph to look closer, or press and hold to move the loupe.';
  figs.forEach(function (fig) {
    var lens = fig.querySelector('.duo-lens'), big = fig.getAttribute('data-zoom'), loaded = false, active = false;
    function load() { if (loaded) return; loaded = true; lens.style.backgroundImage = 'url("' + big + '")'; }
    function place(e) {
      var r = fig.getBoundingClientRect();
      var x = Math.max(0, Math.min(r.width, e.clientX - r.left)), y = Math.max(0, Math.min(r.height, e.clientY - r.top));
      var lw = lens.offsetWidth;
      lens.style.left = x + 'px'; lens.style.top = y + 'px';
      lens.style.backgroundSize = (r.width * ZOOM) + 'px ' + (r.height * ZOOM) + 'px';
      lens.style.backgroundPosition = (-(x * ZOOM - lw / 2)) + 'px ' + (-(y * ZOOM - lw / 2)) + 'px';
    }
    fig.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' || e.pointerType === 'pen') { load(); active = true; place(e); fig.classList.add('lens-on'); } });
    fig.addEventListener('pointermove', function (e) { if (active) place(e); });
    fig.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') { active = false; fig.classList.remove('lens-on'); } });
    /* touch: a swipe always scrolls the page (touch-action: pan-y). The loupe opens only on a tap (and stays until the
       next tap or a scroll) or on a long press (and follows the finger until it lifts). */
    var timer = 0, start = null, pinned = false;
    var on = function (e) { load(); active = true; place(e); fig.classList.add('lens-on'); };
    var off = function () { active = false; pinned = false; fig.classList.remove('lens-on'); };
    fig.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'touch') return;
      start = { x: e.clientX, y: e.clientY };
      clearTimeout(timer); timer = setTimeout(function () { timer = 0; pinned = false; on(e); }, 380);
    });
    fig.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'touch' || !start || active) return;
      if (Math.abs(e.clientX - start.x) > 8 || Math.abs(e.clientY - start.y) > 8) { clearTimeout(timer); timer = 0; }
    });
    fig.addEventListener('pointerup', function (e) {
      if (e.pointerType !== 'touch') return;
      if (timer) { clearTimeout(timer); timer = 0; if (pinned) off(); else { on(e); pinned = true; } }   // a tap
      else if (!pinned) off();                                                                               // the end of a long press
      start = null;
    });
    fig.addEventListener('pointercancel', function () { clearTimeout(timer); timer = 0; start = null; off(); });
    window.addEventListener('scroll', function () { if (pinned) off(); }, { passive: true });
    /* keyboard: the frame and caption show on focus (CSS); Enter opens the full photograph */
    fig.addEventListener('keydown', function (e) { if (e.key === 'Enter') window.open(big, '_blank', 'noopener'); });
  });

  /* ---------- a gentle drift on scroll ---------- */
  if (figs.length && !reduce) {
    var ticking = false;
    var drift = function () {
      ticking = false;
      var vh = window.innerHeight;
      figs.forEach(function (f, i) {
        var r = f.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        var p = (r.top + r.height / 2 - vh / 2) / vh; // -1 .. 1
        f.style.setProperty('--py', (p * (i % 2 ? -14 : 14)).toFixed(1) + 'px');
      });
    };
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(drift); } }, { passive: true });
    drift();
  }

  /* ---------- the craft sentence, step by step ---------- */
  var para = document.querySelector('[data-stations]');
  if (para) {
    var sts = [].slice.call(para.querySelectorAll('.st'));
    var light = function () { sts.forEach(function (s, i) { setTimeout(function () { s.classList.add('lit'); }, reduce ? 0 : i * 260); }); };
    if ('IntersectionObserver' in window && !reduce) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); light(); } }, { threshold: 0.5 });
      io.observe(para);
    } else light();
  }

  /* ---------- testimonials: previous / next ---------- */
  var track = document.querySelector('.tm-track');
  if (track) {
    document.querySelectorAll('[data-tm]').forEach(function (b) {
      b.addEventListener('click', function () {
        var card = track.querySelector('.tm-card');
        var w = card ? card.getBoundingClientRect().width + 16 : track.clientWidth * 0.8;
        track.scrollBy({ left: w * (+b.getAttribute('data-tm')), behavior: reduce ? 'auto' : 'smooth' });
      });
    });
  }
})();
