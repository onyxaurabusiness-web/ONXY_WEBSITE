/* ONYXAURA · The Himalaya, in numbers.
   A plain-JavaScript port of the SqueezeCarousel component (carousel-squeeze.tsx): one panel gets the room,
   the rest narrow into columns and slats down the right; opening one widens it and slides the strip along,
   and the copy underneath cross-fades to match. The site has no React, so the geometry lives in CSS
   (assets/home.css, .sq-*) and this file only moves numbers.
   Additions for this site: a film in the open panel only (a lighter file on phones, none on data saver or
   reduced motion), swipe on touch, a pause control, and nothing loads until the section is close. */
(function () {
  'use strict';
  var root = document.querySelector('[data-squeeze]');
  if (!root) return;

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saver = !!(navigator.connection && navigator.connection.saveData);
  var list = root.querySelector('.sq-data');
  var items = [].slice.call(list.children);
  var count = items.length;
  if (count < 2) return;

  /* the row is four columns and a tail of slats; fewer slides, shorter tail (as in the component) */
  var slats = Math.max(1, Math.min(3, count - 4));
  var visible = 4 + slats;
  var MS = reduce ? 0 : 1000;
  var INTERVAL = +root.getAttribute('data-autoplay') || 0;
  /* the hovered column takes more room; its neighbours give a little up to pay for it */
  var SHARES = [-0.06, 0.61, 0.3, 0.15], STRETCHED = [0, 0.71, 0.4, 0.25], SQUEEZED = [-0.12, 0.59, 0.28, 0.13];

  var slides = items.map(function (li) {
    return {
      li: li,
      base: li.getAttribute('data-video'),
      tag: li.getAttribute('data-tag') || '',
      alt: li.getAttribute('data-alt') || '',
      card: li.querySelector('.sq-card').innerHTML
    };
  });
  var wrap = function (i) { return ((i % count) + count) % count; };

  /* ---------- build the stage ---------- */
  root.classList.add('sq-on');
  var bar = document.createElement('div');
  bar.className = 'sq-bar';
  bar.innerHTML =
    '<p class="sq-count" aria-hidden="true"><b data-sq-now>01</b><span>/ ' + String(count).padStart(2, '0') + '</span><i data-sq-name></i></p>' +
    '<div class="sq-ctrl">' +
      (INTERVAL ? '<button type="button" class="sq-btn sq-pp" data-sq-pp aria-pressed="false" aria-label="Pause the films"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="pz" d="M4.5 3h2.4v10H4.5zM9.1 3h2.4v10H9.1z"/><path class="pl" d="M5 2.8 13 8l-8 5.2z"/></svg></button>' : '') +
      '<button type="button" class="sq-btn" data-sq-step="-1" aria-label="Previous number"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.6 2.6 5.1 7.1h9.1v1.8H5.1l4.5 4.5-1.2 1.2-6-6L1.8 8l.6-.6 6-6 1.2 1.2Z"/></svg></button>' +
      '<button type="button" class="sq-btn" data-sq-step="1" aria-label="Next number"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.4 2.6l4.5 4.5H1.8v1.8h9.1l-4.5 4.5 1.2 1.2 6-6 .6-.6-.6-.6-6-6-1.2 1.2Z"/></svg></button>' +
    '</div>';
  var view = document.createElement('div');
  view.className = 'sq-view';
  view.style.setProperty('--sq-slats', slats);
  var strip = document.createElement('div');
  strip.className = 'sq-strip';
  strip.setAttribute('role', 'tablist');
  strip.setAttribute('aria-label', root.getAttribute('data-label') || 'The Himalaya, in numbers');
  view.appendChild(strip);
  var prog = document.createElement('div');
  prog.className = 'sq-prog';
  prog.setAttribute('aria-hidden', 'true');
  prog.innerHTML = '<i></i>';
  root.insertBefore(bar, list);
  root.insertBefore(view, list);
  root.insertBefore(prog, list);
  list.id = list.id || 'sq-panel';
  list.setAttribute('role', 'tabpanel');
  list.setAttribute('aria-live', 'polite');

  var nowEl = bar.querySelector('[data-sq-now]'), nameEl = bar.querySelector('[data-sq-name]'), ppBtn = bar.querySelector('[data-sq-pp]');

  /* ---------- the strip: state ---------- */
  var seed = 0;
  var cards = [];          // { key, slide, el }
  var column = 0;          // which column a card sits in: its place in the strip plus this
  var slid = 0;            // how far the strip is slid, counted in slats
  var hover = -1;
  var timers = [];
  var open = 0;
  var near = false;        // films load only once the section is close
  var userPaused = false, hoverPaused = false, offscreen = true;

  for (var p = 0; p < visible; p++) cards.push({ key: seed++, slide: wrap(p) });

  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  function makePanel(card) {
    var s = slides[card.slide];
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'sq-panel';
    b.setAttribute('role', 'tab');
    b.id = 'sq-tab-' + card.key;
    b.setAttribute('aria-controls', list.id);
    b.setAttribute('aria-label', String(s.card).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || s.tag);  // the words on the panel, so the spoken name matches what is shown
    b.innerHTML =
      '<img class="sq-pic" src="' + s.base + (small() ? '-600' : '-960') + '.webp" alt="' + s.alt.replace(/"/g, '&quot;') + '" draggable="false" decoding="async" width="960" height="640">' +
      '<span class="sq-shade" aria-hidden="true"></span>' +
      '<span class="sq-over" aria-hidden="true">' + s.card + '</span>' +
      '<span class="sq-tag" aria-hidden="true">' + s.tag + '</span>';
    b.addEventListener('click', function () {
      if (swiped) return;
      var col = cards.indexOf(card) + column;
      if (col > 0) step(col);
    });
    b.addEventListener('mousemove', function () {
      if (reduce || !wide()) return;
      var col = cards.indexOf(card) + column;
      setHover(col >= 0 && col <= 3 ? col : -1);
    });
    card.el = b;
    return b;
  }

  function small() { return window.innerWidth < 760; }
  function wide() { return root.clientWidth > 640; }

  function widthOf(col) { return col < 0 || col > 3 ? 'var(--sq-slat)' : 'var(--sq-c' + col + ')'; }

  /* bring the DOM in line with `cards`: new cards only ever join at the head or the tail */
  function sync() {
    var keep = {};
    cards.forEach(function (c) { keep[c.key] = 1; });
    [].slice.call(strip.children).forEach(function (el) {
      if (!keep[el.id.slice(7)]) { var v = el.querySelector('video'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); } el.remove(); }
    });
    var firstExisting = null;
    for (var i = 0; i < cards.length; i++) if (cards[i].el && cards[i].el.parentNode) { firstExisting = i; break; }
    cards.forEach(function (c, i) {
      if (c.el && c.el.parentNode) return;
      var el = c.el || makePanel(c);
      if (firstExisting !== null && i < firstExisting) strip.insertBefore(el, cards[firstExisting].el);
      else strip.appendChild(el);
    });
  }

  function render(still) {
    sync();
    strip.classList.toggle('still', !!still);
    strip.style.transform = 'translateX(calc(' + slid + ' * (var(--sq-slat) + var(--sq-gap))))';
    cards.forEach(function (c, place) {
      var col = place + column, front = col === 0, el = c.el;
      el.style.width = widthOf(col);
      el.style.marginLeft = place === 0 ? '0px' : (col < 4 ? 'var(--sq-gap)' : 'var(--sq-slat-gap)');
      el.classList.toggle('front', front);
      el.classList.toggle('col', col > 0 && col < 4);
      el.setAttribute('aria-selected', front ? 'true' : 'false');
      el.tabIndex = front ? 0 : -1;
    });
    var f = cards[-column];
    var was = open;
    open = f ? f.slide : 0;
    if (open !== was || !render.done) announce();
    render.done = true;
    films();
  }

  function announce() {
    items.forEach(function (li, i) {
      var on = i === open;
      li.classList.toggle('on', on);
      li.setAttribute('aria-hidden', on ? 'false' : 'true');
      li.querySelectorAll('a,button').forEach(function (a) { a.tabIndex = on ? 0 : -1; });
    });
    nowEl.textContent = String(open + 1).padStart(2, '0');
    nameEl.textContent = slides[open].tag.replace(/^\d+\s*·\s*/, '');
    var f = cards[-column];
    if (f && f.el && !reduce) countUp(f.el);
    restartProgress();
  }

  /* the number in the open panel counts up each time it opens */
  function countUp(el) {
    el.querySelectorAll('[data-n]').forEach(function (n) {
      var to = parseFloat(n.getAttribute('data-n')), t0 = performance.now();
      (function tick(now) {
        var k = Math.min(1, (now - t0) / 900), e = 1 - Math.pow(1 - k, 3);
        n.textContent = Math.round(to * e);
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    });
  }

  /* ---------- films: only the open panel plays ---------- */
  function films() {
    cards.forEach(function (c, place) {
      var front = place + column === 0, el = c.el;
      if (!el) return;
      var v = el.querySelector('video');
      if (front && near && !reduce && !saver) {
        if (!v) {
          v = document.createElement('video');
          v.className = 'sq-vid';
          v.muted = true; v.loop = true; v.playsInline = true;
          v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
          v.setAttribute('disablepictureinpicture', ''); v.tabIndex = -1;
          v.preload = 'auto';
          v.poster = el.querySelector('.sq-pic').src;
          v.src = slides[c.slide].base + (small() ? '-600' : '-960') + '.mp4';
          v.addEventListener('playing', function () { el.classList.add('live'); });
          el.insertBefore(v, el.querySelector('.sq-shade'));
        }
        if (!userPaused && !offscreen) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
        else v.pause();
      } else if (v) {
        v.pause();
      }
    });
  }

  /* ---------- stepping ---------- */
  /* a step back slides the strip home on the next frame; if that frame is late (a busy phone, a background tab)
     the slide is finished here first, so the strip can never be trimmed to the wrong cards */
  var pendingBack = 0;
  function flushBack() {
    if (!pendingBack) return false;
    column += pendingBack; slid += pendingBack; pendingBack = 0;
    strip.classList.remove('still');
    return true;
  }
  function settle() {
    flushBack();
    var start = -column;
    cards = cards.slice(start, start + visible);
    column = 0; slid = 0;
    render(true);
    requestAnimationFrame(function () { requestAnimationFrame(function () { strip.classList.remove('still'); }); });
  }

  function step(by) {
    if (!by) return;
    clearTimers();
    if (flushBack()) render(false);
    if (by > 0) {
      for (var k = 0; k < by; k++) cards.push({ key: seed++, slide: wrap(cards[cards.length - 1].slide + 1) });
      column -= by; slid -= by;
      render(false);
    } else {
      var n = -by, add = [];
      for (var j = n; j >= 1; j--) add.push({ key: seed++, slide: wrap(cards[0].slide - j) });
      cards = add.concat(cards);
      /* the strip grows at the front: keep the picture still for one frame, then let it ease home */
      column -= n; slid -= n;
      render(true);
      void strip.offsetWidth;
      pendingBack = n;
      requestAnimationFrame(function () { if (flushBack()) render(false); });
    }
    timers.push(setTimeout(settle, MS + 40));
    schedule();
  }

  function go(to) {
    if (to === open) return;
    var d = wrap(to - open);
    step(d <= count / 2 ? d : d - count);
  }

  function setHover(col) {
    if (col === hover) return;
    hover = col;
    for (var i = 0; i < 4; i++) view.style.setProperty('--s' + i, col < 0 ? SHARES[i] : (col === i ? STRETCHED[i] : SQUEEZED[i]));
  }

  /* ---------- autoplay ---------- */
  var auto = null;
  function running() { return INTERVAL && !reduce && !userPaused && !hoverPaused && !offscreen && !document.hidden; }
  function schedule() {
    clearTimeout(auto);
    root.classList.toggle('sq-paused', !running());
    if (running()) auto = setTimeout(function () { step(1); }, INTERVAL);
  }
  function restartProgress() {
    if (!INTERVAL || reduce) return;
    prog.style.setProperty('--sq-int', INTERVAL + 'ms');
    var i = prog.firstChild;
    i.style.animation = 'none'; void i.offsetWidth; i.style.animation = '';
  }

  /* ---------- controls ---------- */
  bar.querySelectorAll('[data-sq-step]').forEach(function (b) {
    b.addEventListener('click', function () { step(+b.getAttribute('data-sq-step')); });
  });
  if (ppBtn) ppBtn.addEventListener('click', function () {
    userPaused = !userPaused;
    ppBtn.setAttribute('aria-pressed', userPaused ? 'true' : 'false');
    ppBtn.setAttribute('aria-label', userPaused ? 'Play the films' : 'Pause the films');
    films(); schedule();
  });
  strip.addEventListener('keydown', function (e) {
    var by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (by === undefined) return;
    e.preventDefault();
    step(by);
    var f = cards[-column]; if (f && f.el) f.el.focus({ preventScroll: true });
  });
  root.addEventListener('mouseenter', function () { hoverPaused = true; schedule(); });
  root.addEventListener('mouseleave', function () { hoverPaused = false; setHover(-1); schedule(); });
  root.addEventListener('focusin', function () { hoverPaused = true; schedule(); });
  root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) { hoverPaused = false; schedule(); } });
  document.addEventListener('visibilitychange', schedule);

  /* swipe, for phones: a sideways flick steps; a vertical one scrolls the page as usual */
  var sx = 0, sy = 0, tracking = false, swiped = false;
  view.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') return; tracking = true; swiped = false; sx = e.clientX; sy = e.clientY; });
  view.addEventListener('pointerup', function (e) {
    if (!tracking) return; tracking = false;
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      swiped = true; step(dx < 0 ? 1 : -1);
      setTimeout(function () { swiped = false; }, 60);
    }
  });
  view.addEventListener('pointercancel', function () { tracking = false; });

  /* ---------- load and play only near the screen ---------- */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { if (es[0].isIntersecting && !near) { near = true; films(); } }, { rootMargin: '400px 0px' }).observe(root);
    new IntersectionObserver(function (es) { offscreen = !es[0].isIntersecting; films(); schedule(); }, { threshold: 0.15 }).observe(view);
  } else { near = true; offscreen = false; }

  for (var i = 0; i < 4; i++) view.style.setProperty('--s' + i, SHARES[i]);
  render(true);
  requestAnimationFrame(function () { requestAnimationFrame(function () { strip.classList.remove('still'); }); });
  schedule();
  window.addEventListener('resize', function () { setHover(-1); });
  root.sqGo = go;
})();
