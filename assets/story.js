/* ONYXAURA · the brand story, walked through chapter by chapter.
   Every chapter is plain text in the page (read by search engines and by anyone without the script);
   this file turns them into a rail you can click, a drawing that draws itself for each chapter,
   three places inside "Our journey", arrows, keys and swipes. */
(function () {
  'use strict';
  var root = document.querySelector('[data-story]');
  if (!root) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var chs = [].slice.call(root.querySelectorAll('.bs-ch'));
  var n = chs.length;
  var rail = root.querySelector('.bs-rail');
  var art = root.querySelector('.bs-art');
  var cap = root.querySelector('.bs-art .cap');
  var prev = root.querySelector('[data-bs="-1"]'), next = root.querySelector('[data-bs="1"]');
  var of = root.querySelector('.bs-of');
  var scenes = {};
  root.querySelectorAll('.bs-art .scene').forEach(function (s) { scenes[s.getAttribute('data-scene')] = s; });
  /* every stroke gets a length of 1, so one dash can draw it */
  root.querySelectorAll('.bs-art .scene :is(path,circle,ellipse,rect,line,polyline)').forEach(function (el) { el.setAttribute('pathLength', '1'); });

  root.classList.add('bs-on');
  rail.style.setProperty('--n', n);
  rail.setAttribute('role', 'tablist');
  rail.setAttribute('aria-label', 'Chapters of the OnyxAura story');
  var roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
  var tabs = chs.map(function (ch, i) {
    ch.id = ch.id || 'bs-ch-' + i;
    ch.setAttribute('role', 'tabpanel');
    var li = document.createElement('li');
    li.setAttribute('role', 'presentation');
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.id = 'bs-tab-' + i;
    b.setAttribute('aria-controls', ch.id);
    ch.setAttribute('aria-labelledby', b.id);
    b.innerHTML = '<span class="n">' + roman[i] + '</span><span class="l">' + ch.getAttribute('data-rail') + '</span>';
    b.addEventListener('click', function () { show(i); });
    li.appendChild(b);
    rail.appendChild(li);
    return b;
  });

  /* "Our journey": three places, one thought */
  var stopBtns = [].slice.call(root.querySelectorAll('[data-stop-btn]'));
  var stops = [].slice.call(root.querySelectorAll('.bs-stop'));
  var stop = 0;
  function setStop(k) {
    stop = Math.max(0, Math.min(stops.length - 1, k));
    stopBtns.forEach(function (b, i) { b.setAttribute('aria-pressed', i === stop ? 'true' : 'false'); });
    stops.forEach(function (s, i) { s.classList.toggle('on', i === stop); });
    var ch = chs[cur];
    if (ch && ch.querySelector('.bs-stops')) scene(stops[stop].getAttribute('data-scene'), stops[stop].getAttribute('data-cap'));
    nav();
  }
  stopBtns.forEach(function (b, i) { b.addEventListener('click', function () { setStop(i); }); });

  var cur = -1;
  function scene(name, caption) {
    Object.keys(scenes).forEach(function (k) {
      var s = scenes[k];
      if (k === name) { s.classList.remove('on'); void s.getBoundingClientRect(); s.classList.add('on'); }
      else s.classList.remove('on');
    });
    if (cap) cap.textContent = caption || '';
  }
  function hasStops(i) { return !!chs[i].querySelector('.bs-stops'); }
  function nav() {
    prev.disabled = cur === 0 && !(hasStops(cur) && stop > 0);
    next.disabled = cur === n - 1;
    of.innerHTML = '<b>' + String(cur + 1).padStart(2, '0') + '</b> / ' + String(n).padStart(2, '0');
  }
  function show(i, opts) {
    i = Math.max(0, Math.min(n - 1, i));
    var changed = i !== cur;
    cur = i;
    chs.forEach(function (c, k) { c.classList.toggle('on', k === i); c.setAttribute('aria-hidden', k === i ? 'false' : 'true'); });
    tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === i ? 'true' : 'false'); t.tabIndex = k === i ? 0 : -1; });
    rail.style.setProperty('--p', ((i + 1) / n).toFixed(3));
    if (hasStops(i)) setStop(opts && opts.fromEnd ? stops.length - 1 : (changed ? 0 : stop));
    else scene(chs[i].getAttribute('data-scene'), chs[i].getAttribute('data-cap'));
    nav();
    /* keep the current chapter in view on the phone rail */
    var li = tabs[i].parentNode;
    if (rail.scrollWidth > rail.clientWidth + 4) rail.scrollTo({ left: li.offsetLeft - parseFloat(getComputedStyle(rail).paddingLeft || 0), behavior: reduce ? 'auto' : 'smooth' });
    if (opts && opts.focus) tabs[i].focus({ preventScroll: true });
  }
  /* next and previous walk through the three places before leaving "Our journey" */
  function move(d) {
    if (hasStops(cur)) {
      if (d > 0 && stop < stops.length - 1) return setStop(stop + 1);
      if (d < 0 && stop > 0) return setStop(stop - 1);
    }
    if (d < 0 && cur > 0 && hasStops(cur - 1)) return show(cur - 1, { fromEnd: true });
    show(cur + d);
  }
  prev.addEventListener('click', function () { move(-1); });
  next.addEventListener('click', function () { move(1); });
  rail.addEventListener('keydown', function (e) {
    var k = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    show(Math.abs(k) > 1 ? (k < 0 ? 0 : n - 1) : cur + k, { focus: true });
  });

  /* swipe the stage on a phone */
  var stage = root.querySelector('.bs-stage'), sx = 0, sy = 0, on = false;
  stage.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') return; on = true; sx = e.clientX; sy = e.clientY; });
  stage.addEventListener('pointerup', function (e) {
    if (!on) return; on = false;
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) move(dx < 0 ? 1 : -1);
  });
  stage.addEventListener('pointercancel', function () { on = false; });

  /* the first drawing waits until the section is on screen, so it is seen drawing */
  show(0);
  if ('IntersectionObserver' in window && !reduce) {
    Object.keys(scenes).forEach(function (k) { scenes[k].classList.remove('on'); });
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      show(cur);
    }, { threshold: 0.3 });
    io.observe(art);
  }
})();
