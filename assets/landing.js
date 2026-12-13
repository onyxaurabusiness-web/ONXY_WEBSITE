/* ONYXAURA home page (index.html). No libraries; nothing runs while it is off screen.
   1. Cabin to Sky: as the page scrolls, the view moves from the cabin, through the window, into the open sky.
      One requestAnimationFrame per scroll event, only while the opening is on screen; transforms and opacity only.
      The window and the sky stay hidden until they are placed (after the fonts, 1.2 s at most), so nothing jumps on load.
   2. The statement lights up word by word (assets/site.js, [data-statement]).
   3. Respecting the old: the film loads near the section, plays muted, and pauses off screen and in a hidden tab.
   4. The collection: one water at a time, with tabs, arrows, arrow keys and a swipe. It never turns on its own.
   5. Our story: the opening photograph grows to the screen, three chapters share one pinned screen, the places swipe.
   6. Gold: liquid gold (a port of React Bits' Silk) behind the section, at low resolution and only while on screen.
   With reduced motion nothing pins or zooms, the film keeps its still, and slides and chapters change by a fade or at once. */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function span(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }      // how far p is through [a, b], from 0 to 1
  function smooth(t) { return t * t * (3 - 2 * t); }
  function r1(n) { return Math.round(n * 10) / 10; }

  /* ---------- 1. Cabin to Sky ---------- */
  var sec = document.querySelector('[data-flight]');
  if (sec) (function () {
    var stage = sec.querySelector('.fl-stage'), text = sec.querySelector('.fl-text');
    var cabin = sec.querySelector('.fl-cabin'), wing = sec.querySelector('.fl-wing');
    var copy = sec.querySelector('.fl-copy'), end = sec.querySelector('.fl-end');
    var bg = sec.querySelector('.fl-bg'), route = sec.querySelector('.fl-route'), path = sec.querySelector('.fl-path'), reveal = sec.querySelector('.fl-rv');
    var plane = sec.querySelector('.fl-plane');
    var clouds = [].slice.call(sec.querySelectorAll('.fl-cl')).map(function (el) {
      return { el: el, vb: el.getAttribute('viewBox').split(/[\s,]+/).map(Number), dir: parseFloat(el.getAttribute('data-dir')) || 0, x: 0, y: 0 };
    });
    var SUN = [1010, 742];                 // the sun on the horizon, in the sky drawing's own units (viewBox 0 0 1600 1000)
    var W = 0, H = 0, cx = 0, cy = 0, K = 1, s0 = 1, ox = 0, oy = 0, pw = 130, ph = 38, stickTop = 0;
    var pts = [], last = -1, queued = false, live = false, shown = false;

    /* where the window sits: beside the words on wide screens, below them on tall ones; the sky is lined up behind it */
    function layout() {
      W = stage.clientWidth; H = stage.clientHeight;
      if (!W || !H) return false;
      stickTop = parseFloat(getComputedStyle(stage).top) || 0;
      var tl = text.offsetLeft, tw = text.offsetWidth, tb = text.offsetTop + text.offsetHeight, wh;
      if (W >= H) {
        var free = Math.max(tl + tw + 32, W * 0.46);
        cx = Math.min((free + W) / 2, W * 0.74); cy = H * 0.5;
        wh = Math.min(H * 0.66, 660, (W - free) * 1.1);
      } else {
        var top = tb + 24, bot = H - 20;
        wh = clamp((bot - top) * 0.9, 140, 400);
        cy = Math.max((top + bot) / 2, top + wh / 2); cx = W / 2;
      }
      var k = K = wh / 290;                    // pixels per unit of the cabin drawing (the window is 200 by 290 units)
      cabin.setAttribute('viewBox', [-cx / k, -cy / k, W / k, H / k].map(r1).join(' '));

      s0 = Math.max(W / 1600, H / 1000);   // the sky covers the stage; the sun lands a little left of the window centre
      ox = clamp(cx - 24 * k - SUN[0] * s0, W - 1600 * s0, 0);
      oy = clamp(cy + 64 * k - SUN[1] * s0, H - 1000 * s0, 0);
      var vb = [-ox / s0, -oy / s0, W / s0, H / s0].map(r1).join(' ');
      bg.setAttribute('viewBox', vb); route.setAttribute('viewBox', vb);
      clouds.forEach(function (c) {
        c.x = ox + c.vb[0] * s0; c.y = oy + c.vb[1] * s0;
        c.el.style.width = r1(c.vb[2] * s0) + 'px'; c.el.style.height = r1(c.vb[3] * s0) + 'px';
      });
      if (!pts.length && path.getTotalLength) {
        var L = path.getTotalLength();
        for (var i = 0; i <= 120; i++) { var q = path.getPointAtLength(L * i / 120); pts.push([q.x, q.y]); }
      }
      pw = clamp(150 * s0, 96, 180); ph = pw * 96 / 330;
      plane.style.width = r1(pw) + 'px';
      return true;
    }

    function progress() {
      var r = sec.getBoundingClientRect(), total = sec.offsetHeight - stage.offsetHeight;
      return total > 0 ? clamp((stickTop - r.top) / total, 0, 1) : 0;
    }

    function render(p) {
      var c = span(p, 0.03, 0.2);                                  // the words leave first
      copy.style.opacity = 1 - c;
      copy.style.transform = 'translate3d(0,' + r1(-28 * c) + 'px,0)';   // always a transform: switching it off and on made a layer each time
      copy.style.visibility = c >= 1 ? 'hidden' : '';

      var z = smooth(span(p, 0.05, 0.6)), s = Math.pow(10, z);    // then the camera moves through the window
      var tx = cx + (W / 2 - cx) * z, ty = cy + (H / 2 - cy) * z;
      var f = span(p, 0.48, 0.6), q = s * K;
      /* the zoom moves the drawing's own view, so the browser only ever draws one screen of it, sharp at every step.
         Stretching the drawn layer ten times over (as before) made it redraw that huge layer on the way back up: the glitch. */
      if (f < 1) cabin.setAttribute('viewBox', (-tx / q).toFixed(3) + ' ' + (-ty / q).toFixed(3) + ' ' + (W / q).toFixed(3) + ' ' + (H / q).toFixed(3));
      cabin.style.opacity = shown ? 1 - f : 0;   // never hidden: hiding it made the browser rebuild a ten-times layer on the way back up
      wing.style.opacity = shown ? 1 - span(p, 0.1, 0.3) : 0;

      var part = smooth(span(p, 0.34, 0.86));                      // the clouds part
      clouds.forEach(function (cl) {
        cl.el.style.transform = 'translate3d(' + r1(cl.x + cl.dir * part * W * 0.3) + 'px,' + r1(cl.y + part * 0.03 * H) + 'px,0)';
      });

      var t = span(p, 0.44, 1);                                    // the aircraft crosses, drawing its route behind it
      if (t <= 0 || t >= 1 || !pts.length) {
        plane.style.opacity = 0;
        reveal.setAttribute('x', t >= 1 ? -100 : 1800); reveal.setAttribute('width', t >= 1 ? 1900 : 0);
      } else {
        var fi = t * 120, i = Math.min(119, fi | 0), u = fi - i, a = pts[i], b = pts[i + 1];
        var x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u;
        var ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI - 180;
        plane.style.opacity = Math.min(1, t * 14, (1 - t) * 14);
        plane.style.transform = 'translate3d(' + r1(ox + x * s0 - pw / 2) + 'px,' + r1(oy + y * s0 - ph / 2) + 'px,0) rotate(' + r1(ang) + 'deg)';
        reveal.setAttribute('x', r1(x)); reveal.setAttribute('width', r1(1800 - x));
      }

      var e = span(p, 0.74, 0.9);                                  // and the line arrives
      end.style.opacity = e;
      end.style.transform = 'translate3d(0,' + r1(18 * (1 - e)) + 'px,0)';
    }

    function frame() { queued = false; var p = progress(); if (p !== last) { last = p; render(p); } }
    function onScroll() { if (live && !queued) { queued = true; requestAnimationFrame(frame); } }
    function refresh() { if (layout()) { last = -1; reduce ? render(0) : frame(); } }

    /* the window and the sky stay hidden until they are placed, and they are placed once the fonts are in (1.2 s at most),
       so the first frame never shows them in the wrong place; then they fade in */
    function show() {
      if (shown) return;
      shown = true; sec.classList.add('fl-in'); refresh(); sec.classList.add('fl-on');
      setTimeout(function () { sec.classList.remove('fl-in'); }, 700);
    }
    refresh();
    var fr = document.fonts && document.fonts.ready;
    if (fr && fr.then) { Promise.race([fr, new Promise(function (ok) { setTimeout(ok, 1200); })]).then(show); fr.then(function () { if (shown) refresh(); }); }
    else show();
    var rq = 0, lw = stage.clientWidth, lh = stage.clientHeight;
    window.addEventListener('resize', function () {   // the address bar sliding away changes nothing: only a real size change re-lays the scene
      cancelAnimationFrame(rq);
      rq = requestAnimationFrame(function () { var w = stage.clientWidth, hh = stage.clientHeight; if (w === lw && hh === lh) return; lw = w; lh = hh; refresh(); });
    });
    if (reduce) return;
    if (hasIO) new IntersectionObserver(function (es) { live = es[0].isIntersecting; last = -1; frame(); }, { rootMargin: '160px 0px' }).observe(sec);   // drawn at once on the way in and out, so it never returns a frame late
    else live = true;
    window.addEventListener('scroll', onScroll, { passive: true });
  })();

  /* ---------- 3. Respecting the old: the film ----------
     The original file, loaded only when the section is about a screen away, muted, paused off-screen and in a hidden tab.
     Save-Data and reduced motion keep the still. If a phone refuses autoplay (low-power mode), the play button waits. */
  var on = document.querySelector('[data-oldnew]');
  if (on) (function () {
    var v = on.querySelector('video'), btn = on.querySelector('.on-pause');
    var nc = navigator.connection, saver = !!(nc && nc.saveData);
    var loaded = false, seen = false, held = false;
    if (!v || !btn) return;
    function label() { btn.classList.toggle('paused', held); btn.setAttribute('aria-label', held ? 'Play the film' : 'Pause the film'); }
    function load() {
      if (loaded || saver || reduce) return;
      loaded = true; v.src = v.getAttribute('data-src'); btn.hidden = false;
    }
    function sync() {
      if (!loaded) return;
      if (seen && !held && !document.hidden) {
        var pr = v.play();
        if (pr && pr.catch) pr.catch(function (e) { if (e && e.name === 'NotAllowedError') { held = true; label(); } });
      } else v.pause();
    }
    btn.addEventListener('click', function () { held = !held; label(); sync(); });
    document.addEventListener('visibilitychange', sync);
    if (hasIO) {
      new IntersectionObserver(function (es) { if (es[0].isIntersecting) load(); }, { rootMargin: '100% 0px' }).observe(on);
      new IntersectionObserver(function (es) { seen = es[0].isIntersecting; if (seen) on.classList.add('in'); sync(); }, { threshold: 0.2 }).observe(on);
    } else { on.classList.add('in'); seen = true; load(); sync(); }
  })();

  /* ---------- 4. The collection: one water at a time ----------
     After MotionSites' smoothie-slider: the old slide is wiped away (its frame slides out while its contents hold still and drift
     a little) and the new one's layers arrive at different speeds. Transforms and opacity only. A sideways swipe of 45 px, or a
     quick flick, changes the water; an up or down movement scrolls the page as usual. It never plays by itself. */
  var sl = document.querySelector('[data-slider]');
  if (sl) (function () {
    var stage = sl.querySelector('.sl-stage'), slides = [].slice.call(sl.querySelectorAll('.sl-slide'));
    var tabs = [].slice.call(sl.querySelectorAll('.sl-tabs [role=tab]')), liveEl = sl.querySelector('[data-sl-live]');
    var upright = window.matchMedia ? window.matchMedia('(max-aspect-ratio: 3/4)') : { matches: false };
    var cur = 0, busy = false, want = -1, D = 950, EASE = 'cubic-bezier(.76,0,.2,1)', OUT = 'cubic-bezier(.2,0,0,1)';
    if (!stage || slides.length < 2) return;
    function bits(s) { return { mask: s.querySelector('.sl-mask'), inner: s.querySelector('.sl-in'), word: s.querySelector('.sl-word'), bottle: s.querySelector('.sl-bottle'), info: s.querySelector('.sl-info') }; }
    function wordAt(d) { return upright.matches ? 'translate3d(0,' + d + 'px,0)' : 'translate3d(' + d + 'px,0,0)'; }   // the word box is turned on upright phones
    function mark(n, quiet) {
      sl.setAttribute('data-tone', slides[n].getAttribute('data-tone'));
      tabs.forEach(function (t, i) { t.setAttribute('aria-selected', i === n ? 'true' : 'false'); t.tabIndex = i === n ? 0 : -1; });
      if (liveEl && !quiet) liveEl.textContent = (n + 1) + ' of ' + slides.length + ': ' + slides[n].querySelector('.sl-name').textContent + ', ' + slides[n].querySelector('.sl-fmt').textContent;
    }
    function settle(list) {
      list.forEach(function (s) {
        var p = bits(s);
        [p.mask, p.inner, p.word, p.bottle, p.info].forEach(function (el) { if (el && el.getAnimations) el.getAnimations().forEach(function (x) { x.cancel(); }); });
        p.word.style.transform = ''; p.bottle.style.transform = '';
      });
    }
    function go(n, dir) {
      n = (n + slides.length) % slides.length;
      if (n === cur) return;
      if (busy) { want = n; return; }
      var a = slides[cur], b = slides[n];
      dir = dir || (n > cur ? 1 : -1);
      mark(n);
      if (reduce || !b.animate) { b.classList.add('is-on'); a.classList.remove('is-on'); settle([a, b]); cur = n; return; }
      busy = true;
      a.classList.add('is-out'); b.classList.add('is-on');
      var W = stage.clientWidth, pa = bits(a), pb = bits(b), o = { duration: D, easing: EASE, fill: 'both' };
      pa.mask.animate([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(' + (-W * dir) + 'px,0,0)' }], o);
      pa.inner.animate([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(' + (W * dir * 0.86) + 'px,0,0)' }], o);
      pb.word.animate([{ transform: wordAt(W * 0.4 * dir) }, { transform: wordAt(0) }], o);
      pb.bottle.animate([{ transform: 'translate3d(' + (W * 0.15 * dir) + 'px,0,0)' }, { transform: 'translate3d(0,0,0)' }], o);
      pb.info.animate([{ opacity: 0, transform: 'translate3d(' + (W * 0.06 * dir) + 'px,0,0)' }, { opacity: 1, transform: 'translate3d(0,0,0)' }], { duration: D * 0.75, delay: D * 0.3, easing: OUT, fill: 'both' });
      setTimeout(function () {
        a.classList.remove('is-on', 'is-out'); settle([a, b]);
        cur = n; busy = false;
        if (want >= 0 && want !== cur) { var w = want; want = -1; go(w); } else want = -1;
      }, D * 1.05 + 40);
    }
    /* swipe or drag: the bottle and the word follow the finger, and the change takes over from where they are */
    var x0 = null, y0 = 0, t0 = 0, dx = 0, drag = null, moved = false;
    stage.addEventListener('pointerdown', function (e) {
      moved = false;
      if (busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
      x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; dx = 0; drag = null;
    });
    stage.addEventListener('pointermove', function (e) {
      if (x0 === null) return;
      var mx = e.clientX - x0, my = e.clientY - y0;
      if (drag === null) {
        if (Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my) * 1.2) { drag = true; moved = true; sl.classList.add('sl-drag'); try { stage.setPointerCapture(e.pointerId); } catch (err) {} }
        else if (Math.abs(my) > 10) { x0 = null; return; }
        else return;
      }
      dx = mx;
      var p = bits(slides[cur]);
      p.bottle.style.transform = 'translate3d(' + r1(dx * 0.45) + 'px,0,0)';
      p.word.style.transform = wordAt(r1(dx * 0.8));
    });
    function release(e) {
      if (x0 === null) return;
      x0 = null; sl.classList.remove('sl-drag');
      if (!drag) return;
      drag = null;
      var p = bits(slides[cur]), vel = dx / Math.max(16, e.timeStamp - t0);
      var dir = (Math.abs(dx) > 45 || Math.abs(vel) > 0.35) ? (dx < 0 ? 1 : -1) : 0;
      if (dir) { go(cur + dir, dir); return; }
      [p.bottle, p.word].forEach(function (el) {               // not far enough: it springs back
        var from = el.style.transform; el.style.transform = '';
        if (from && el.animate) el.animate([{ transform: from }, { transform: el === p.word ? wordAt(0) : 'translate3d(0,0,0)' }], { duration: 380, easing: OUT });
      });
    }
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);
    stage.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
    [].forEach.call(sl.querySelectorAll('.sl-arrow'), function (btn) { btn.addEventListener('click', function () { var d = +btn.getAttribute('data-dir'); go(cur + d, d); }); });
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { go(i); });
      t.addEventListener('keydown', function (e) {
        var k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!k) return;
        e.preventDefault();
        var n = (i + k + tabs.length) % tabs.length; tabs[n].focus(); go(n, k);
      });
    });
    stage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1, 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1, -1); }
    });
    mark(0, true);
  })();

  /* ---------- 5. Our story ----------
     i. the opening photograph grows from a card to the screen while the title parts; ii. one pinned screen walks through three
     chapters; iv. chips and a swipe track for the places, with drag for a mouse. A thin gold line shows how far through you are. */
  var sty = document.getElementById('story');
  if (sty) (function () {
    var open = sty.querySelector('[data-expand]'), steps = sty.querySelector('[data-steps]'), vis = sty.querySelector('[data-vision]');
    var media = open && open.querySelector('.sty-media'), t1 = open && open.querySelector('.sty-t1'), t2 = open && open.querySelector('.sty-t2');
    var photos = steps ? [].slice.call(steps.querySelectorAll('.sty-photos img')) : [];
    var texts = steps ? [].slice.call(steps.querySelectorAll('.sty-texts li')) : [];
    var bars = steps ? [].slice.call(steps.querySelectorAll('.sty-bars i')) : [];
    var lineBox = sty.querySelector('.sty-line'), line = lineBox && lineBox.querySelector('i');
    var wide = window.matchMedia('(min-width: 900px)');
    var topA = 0, topB = 0, active = 0, queued = false, inView = false;
    function c01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
    function measure() {
      topA = open ? parseFloat(getComputedStyle(open.firstElementChild).top) || 0 : 0;
      topB = steps ? parseFloat(getComputedStyle(steps.firstElementChild).top) || 0 : 0;
    }
    function pinned(el, top) { var r = el.getBoundingClientRect(), total = el.offsetHeight - el.firstElementChild.offsetHeight; return total > 0 ? c01((top - r.top) / total) : 0; }
    function chapter(n) {
      if (n === active) return;
      active = n;
      photos.forEach(function (im, i) { im.classList.toggle('on', i === n); });
      texts.forEach(function (li, i) { li.classList.toggle('on', i === n); });
      bars.forEach(function (b, i) { b.classList.toggle('on', i === n); });
    }
    function frame() {
      queued = false;
      var pa = open ? pinned(open, topA) : 0, pb = steps ? pinned(steps, topB) : 0;
      var r = sty.getBoundingClientRect(), all = sty.offsetHeight - window.innerHeight, ps = all > 0 ? c01(-r.top / all) : 0;
      if (open && media && !reduce) {
        var e = smooth(c01(pa / 0.8)), k = 0.42 + 0.58 * e;
        media.style.transform = 'scale(' + k.toFixed(4) + ')';
        media.style.borderRadius = r1(28 * (1 - e) / k) + 'px';      // a rounded card that opens to the whole screen
        var a = c01((e - 0.12) / 0.45), b = c01((e - 0.32) / 0.45);   // the title rises onto the photograph as it opens, and stays there
        t1.style.opacity = a.toFixed(3); t1.style.transform = 'translate3d(0,' + r1(36 * (1 - a)) + 'px,0)';
        t2.style.opacity = b.toFixed(3); t2.style.transform = 'translate3d(0,' + r1(36 * (1 - b)) + 'px,0)';
      }
      if (steps && texts.length) {
        chapter(Math.min(texts.length - 1, Math.floor(pb * texts.length)));
        bars.forEach(function (b, i) { b.style.setProperty('--f', c01(pb * texts.length - i).toFixed(3)); });
      }
      if (line) line.style.transform = (wide.matches ? 'scaleY(' : 'scaleX(') + ps.toFixed(4) + ')';
    }
    function onScroll() { if (inView && !queued) { queued = true; requestAnimationFrame(frame); } }
    measure();
    if (hasIO) new IntersectionObserver(function (es) { inView = es[0].isIntersecting; if (lineBox) lineBox.classList.toggle('on', inView); if (inView) onScroll(); }).observe(sty);
    else inView = true;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { measure(); onScroll(); });
    frame();

    if (!vis) return;
    var track = vis.querySelector('[data-track]'), cards = [].slice.call(track.children), badge = vis.querySelector('.sty-drag');
    var chips = [].slice.call(vis.querySelectorAll('.sty-chips button'));
    var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches, tq = false;
    function nearest() {
      if (track.scrollLeft >= track.scrollWidth - track.clientWidth - 4) return cards.length - 1;
      var step = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : 1;
      return Math.max(0, Math.min(cards.length - 1, Math.round(track.scrollLeft / step)));
    }
    function setChip(n) { chips.forEach(function (c, i) { c.setAttribute('aria-current', i === n ? 'true' : 'false'); }); }
    function goCard(n) { track.scrollTo({ left: cards[n].offsetLeft - cards[0].offsetLeft, behavior: reduce ? 'auto' : 'smooth' }); }
    chips.forEach(function (c, i) { c.addEventListener('click', function () { setChip(i); goCard(i); }); });
    track.addEventListener('scroll', function () { if (!tq) { tq = true; requestAnimationFrame(function () { tq = false; setChip(nearest()); }); } }, { passive: true });
    var mx0 = null, sl0 = 0, dragged = false;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      mx0 = e.clientX; sl0 = track.scrollLeft; dragged = false;
    });
    window.addEventListener('pointermove', function (e) {
      if (mx0 === null) return;
      var d = e.clientX - mx0;
      if (!dragged && Math.abs(d) > 6) { dragged = true; track.classList.add('dragging'); }
      if (dragged) track.scrollLeft = sl0 - d;
    });
    window.addEventListener('pointerup', function () {
      if (mx0 === null) return;
      mx0 = null;
      if (!dragged) return;
      var n = nearest(); setChip(n); goCard(n);
      setTimeout(function () { track.classList.remove('dragging'); }, 500);
    });
    track.addEventListener('click', function (e) { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
    if (fine && badge) {
      track.addEventListener('pointermove', function (e) { badge.style.transform = 'translate3d(' + (e.clientX + 16) + 'px,' + (e.clientY + 16) + 'px,0)'; badge.classList.add('on'); });
      track.addEventListener('pointerleave', function () { badge.classList.remove('on'); });
    }
  })();

  /* ---------- 6. Gold: liquid gold ----------
     A vanilla port of React Bits' Silk (github.com/DavidHDev/react-bits, MIT + Commons Clause): its pattern, relief, gloss and
     pointer bend, in one WebGL2 pass at reduced resolution, about 30 frames a second, only while the section is on screen.
     The pointer moves the light on a desktop; on a phone the scroll moves the silk. The CSS gold underneath is all that shows
     under reduced motion, Save-Data, on low-memory devices or without WebGL2. */
  var gold = document.querySelector('[data-gold]');
  if (gold) (function () {
    var cv = gold.querySelector('.gold-silk'), nc = navigator.connection;
    if (!cv || reduce || (nc && nc.saveData) || (navigator.deviceMemory && navigator.deviceMemory < 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4)) return;
    var gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) return;
    var VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
    var FS = '#version 300 es\nprecision highp float;\n' +
      'uniform vec2 uView;uniform float uTime;uniform vec4 uPointer;uniform vec2 uDrag;uniform vec2 uShift;uniform vec3 uLight;uniform vec3 uColor;out vec4 o;\n' +
      'const float e=2.71828182845904523536;\n' +
      'float noise(vec2 t){vec2 r=e*sin(e*t);return fract(r.x*r.y*(1.+t.x));}\n' +
      'vec2 rot(vec2 uv,float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c)*uv;}\n' +
      'vec2 bend(vec2 uv){vec2 asp=vec2(uView.x/uView.y,1.);vec2 off=(uv-uPointer.xy)*asp;float t=uPointer.z*exp(-dot(off,off)/(uPointer.w*uPointer.w));return uv-uDrag*t;}\n' +
      'float silk(vec2 v){vec2 uv=rot(v*uView/max(uView.x,uView.y)*1.4,-.2);vec2 tx=uv+uShift;float to=uTime;tx.y+=.03*sin(8.*tx.x-to);' +
      'return .6+.4*sin(5.*(tx.x+tx.y+cos(3.*tx.x+5.*tx.y)+.02*to)+sin(20.*(tx.x+tx.y-.1*to)));}\n' +
      'void main(){vec2 v=gl_FragCoord.xy/uView;vec2 c=bend(v);float p=silk(c);float rnd=noise(gl_FragCoord.xy);float n=clamp((p-.2)/.8,0.,1.);\n' +
      'vec2 st=2./uView;float gx=silk(c+vec2(st.x,0.))-p,gy=silk(c+vec2(0.,st.y))-p;vec3 nm=normalize(vec3(-gx*26.,-gy*26.,1.));\n' +
      'vec3 L=normalize(vec3(uLight.xy,.85));float relief=1.+(dot(nm,L)-L.z)*.9;vec3 h=normalize(L+vec3(0.,0.,1.));\n' +
      'float gloss=pow(max(dot(nm,h),0.),48.)*smoothstep(.25,.85,n);float crest=pow(n,5.);float shine=(gloss*.85+crest*.4)*.5*(1.+uLight.z*.6);\n' +
      'float fold=smoothstep(.28,.9,p);float spec=smoothstep(.72,.98,p);vec3 col=mix(uColor*.66,min(uColor*1.18,vec3(1.)),fold)*mix(1.,relief,.6);\n' +
      'col=mix(col,vec3(1.,.97,.88),clamp(spec*.7+shine*.22,0.,1.));col+=(rnd+noise(gl_FragCoord.xy*.63+vec2(17.,41.))-1.)*.03;\n' +
      'o=vec4(clamp(max(col,uColor*.75),0.,1.),1.);}';
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return;
    var prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);   // one triangle covers the screen
    var loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {};
    ['uView', 'uTime', 'uPointer', 'uDrag', 'uShift', 'uLight', 'uColor'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
    gl.uniform3f(U.uColor, 0.788, 0.647, 0.298);                                              // #C9A54C
    var run = false, raf = 0, last = 0, t0 = performance.now(), first = true, lw = 0;
    var ptr = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, s: 0, ts: 0, vx: 0, vy: 0 };
    function size() {
      var r = gold.getBoundingClientRect(); if (!r.width || !r.height) return;
      var k = Math.min(0.5 * (window.devicePixelRatio || 1), 720 / r.width, Math.sqrt(350000 / (r.width * r.height)));
      var w = Math.max(2, Math.round(r.width * k)), h = Math.max(2, Math.round(r.height * k));
      lw = r.width;
      if (w === cv.width && h === cv.height) return;        // resizing a canvas clears it: only when the size really changes
      cv.width = w; cv.height = h;
      gl.viewport(0, 0, w, h); gl.uniform2f(U.uView, w, h);
      if (!first) paint(performance.now());                 // and draw at once, so it never shows an empty frame
    }
    function draw(now) {
      raf = run ? requestAnimationFrame(draw) : 0;
      if (now - last < 32) return;
      last = now; paint(now);
    }
    function paint(now) {
      ptr.x += (ptr.tx - ptr.x) * 0.12; ptr.y += (ptr.ty - ptr.y) * 0.12; ptr.s += (ptr.ts - ptr.s) * 0.08; ptr.ts *= 0.95; ptr.vx *= 0.9; ptr.vy *= 0.9;
      var r = gold.getBoundingClientRect(), sp = (window.innerHeight - r.top) / (window.innerHeight + r.height);
      gl.uniform1f(U.uTime, (now - t0) / 1000 * 0.5);
      gl.uniform4f(U.uPointer, ptr.x, ptr.y, ptr.s, 0.2);
      gl.uniform2f(U.uDrag, ptr.vx, ptr.vy);
      gl.uniform2f(U.uShift, 0, sp * 0.5);
      gl.uniform3f(U.uLight, (ptr.x - 0.5) * 1.4, (ptr.y - 0.5) * 1.4 + 0.3, ptr.s);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (first) { first = false; gold.classList.add('silk-on'); }
    }
    gold.addEventListener('pointermove', function (e) {
      var r = gold.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height;
      ptr.vx = (x - ptr.tx) * 2.2; ptr.vy = (y - ptr.ty) * 2.2; ptr.tx = x; ptr.ty = y; ptr.ts = 1;
    }, { passive: true });
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); run = false; gold.classList.remove('silk-on'); });
    size();
    if ('ResizeObserver' in window) new ResizeObserver(function () { size(); }).observe(gold);
    else window.addEventListener('resize', function () { if (gold.getBoundingClientRect().width !== lw) size(); });
    if (hasIO) new IntersectionObserver(function (es) { run = es[0].isIntersecting; if (run && !raf) raf = requestAnimationFrame(draw); }, { rootMargin: '200px 0px' }).observe(gold);
    else { run = true; raf = requestAnimationFrame(draw); }
  })();
})();
