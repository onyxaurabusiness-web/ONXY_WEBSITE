/* ONYXAURA home · Our journey. The founder's route, from the cockpit to the bottle, drawn as a flight chart.
   Scrolling flies a plane along it, the instruments read altitude and heading, and each waypoint opens one leg of the story;
   the arrows, the leg buttons and the waypoints themselves jump along the route. The legs are plain list items in the page,
   so without script (or for a screen reader) the whole story reads top to bottom. */
(function () {
  'use strict';
  var sec = document.querySelector('[data-journey]');
  if (!sec) return;
  var NS = 'http://www.w3.org/2000/svg';
  var svg = sec.querySelector('.jy-chart svg'), layer = sec.querySelector('.jy-route-layer');
  var legs = Array.prototype.slice.call(sec.querySelectorAll('.jy-legs > li')), N = legs.length;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!svg || !layer || N < 2) return;
  sec.style.setProperty('--n', N);

  var P = legs.map(function (li) {
    return { x: +li.getAttribute('data-x'), y: +li.getAttribute('data-y'), alt: +li.getAttribute('data-alt'), fix: li.getAttribute('data-fix'), name: li.getAttribute('data-place'), west: li.getAttribute('data-side') === 'w' };
  });
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    (parent || layer).appendChild(e);
    return e;
  }

  // the route: one curve per leg, Catmull-Rom style, so it flows through every fix
  function seg(i) {
    var p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2, k = 1 / 6;
    return 'C' + (p1.x + (p2.x - p0.x) * k).toFixed(1) + ' ' + (p1.y + (p2.y - p0.y) * k).toFixed(1) + ' ' +
      (p2.x - (p3.x - p1.x) * k).toFixed(1) + ' ' + (p2.y - (p3.y - p1.y) * k).toFixed(1) + ' ' + p2.x + ' ' + p2.y;
  }
  var d = 'M' + P[0].x + ' ' + P[0].y, lens = [], cum = [0];
  for (var i = 0; i < N - 1; i++) {
    var probe = el('path', { d: 'M' + P[i].x + ' ' + P[i].y + seg(i) });
    lens.push(probe.getTotalLength()); layer.removeChild(probe);
    d += seg(i); cum.push(cum[i] + lens[i]);
  }
  var total = cum[N - 1];
  el('path', { d: d, 'class': 'jy-route-base' });
  var trail = el('path', { d: d, 'class': 'jy-route', 'stroke-dasharray': total.toFixed(1), 'stroke-dashoffset': total.toFixed(1) });

  var wps = P.map(function (p, i) {
    var g = el('g', { 'class': 'jy-wp', transform: 'translate(' + p.x + ' ' + p.y + ')' });
    el('circle', { r: 26, 'class': 'glow', fill: 'url(#jyGlow)' }, g);
    el('circle', { r: 16, 'class': 'hit' }, g);
    el('path', { d: 'M-11 0H-7M7 0H11M0-11V-7M0 7V11', 'class': 'tick' }, g);
    el('circle', { r: 5, 'class': 'dot' }, g);
    var x = p.west ? -18 : 18, anchor = p.west ? 'end' : 'start';
    el('text', { x: x, y: -6, 'text-anchor': anchor, 'class': 'fix' }, g).textContent = p.fix;
    el('text', { x: x, y: 12, 'text-anchor': anchor, 'class': 'nm' }, g).textContent = p.name;
    g.addEventListener('click', function () { go(i); });
    return g;
  });
  var plane = el('g', { 'class': 'jy-plane' });
  el('path', { d: 'M15 0L6-2.4L-1-13H-4.6L-.8-2.4H-9L-12.6-7H-15L-13 0L-15 7H-12.6L-9 2.4H-.8L-4.6 13H-1L6 2.4Z' }, plane);

  // instruments and the leg buttons
  var altEl = sec.querySelector('[data-alt]'), hdgEl = sec.querySelector('[data-hdg]'), legEl = sec.querySelector('[data-leg]');
  var dotsBox = sec.querySelector('.jy-dots'), pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var dots = legs.map(function (li, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', 'Leg ' + (i + 1) + ': ' + li.querySelector('h3').textContent);
    b.addEventListener('click', function () { go(i); });
    dotsBox.appendChild(b);
    return b;
  });
  Array.prototype.forEach.call(sec.querySelectorAll('[data-jy]'), function (b) {
    b.addEventListener('click', function () { go(active + parseInt(b.getAttribute('data-jy'), 10)); });
  });

  var cur = 0, active = -1, running = false;
  // on a small chart the plane would be a speck: keep it at least about 18 px long on screen
  var planeScale = 1;
  function sizePlane() { planeScale = Math.min(2.4, Math.max(1, 560 / (svg.getBoundingClientRect().width || 800))); }
  sizePlane();
  function travel() { return Math.max(1, sec.offsetHeight - window.innerHeight); }
  function fromScroll() { var r = sec.getBoundingClientRect(); return Math.min(1, Math.max(0, -r.top / travel())) * (N - 1); }
  function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function setActive(a) {
    active = a;
    legs.forEach(function (li, k) { li.classList.toggle('on', k === a); });
    wps.forEach(function (g, k) { g.classList.toggle('on', k === a); g.classList.toggle('past', k < a); });
    dots.forEach(function (b, k) { b.classList.toggle('on', k === a); b.setAttribute('aria-pressed', k === a ? 'true' : 'false'); });
    legEl.textContent = pad(a + 1) + ' / ' + pad(N);
    sec.querySelector('[data-jy="-1"]').disabled = a === 0;
    sec.querySelector('[data-jy="1"]').disabled = a === N - 1;
  }
  function draw(pos) {
    var i = Math.min(N - 2, Math.floor(pos)), f = Math.min(1, pos - i), dist = cum[i] + lens[i] * f;
    var pt = trail.getPointAtLength(dist), ahead = trail.getPointAtLength(Math.min(total, dist + 3)), back = trail.getPointAtLength(Math.max(0, dist - 3));
    var ang = Math.atan2(ahead.y - back.y, ahead.x - back.x) * 180 / Math.PI;
    plane.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ') rotate(' + ang.toFixed(1) + ') scale(' + planeScale.toFixed(2) + ')');
    trail.setAttribute('stroke-dashoffset', (total - dist).toFixed(1));
    var alt = P[i].alt + (P[i + 1].alt - P[i].alt) * ease(f);
    altEl.textContent = alt < 5 ? 'GND' : (Math.round(alt / 10) * 10).toLocaleString('en-US');
    var hdg = Math.round(ang + 90 + 360) % 360;     // the chart's north is up: east is 090
    hdgEl.textContent = ('00' + (hdg || 360)).slice(-3) + '°';
    var a = Math.min(N - 1, Math.round(pos));
    if (a !== active) setActive(a);
  }
  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    var target = fromScroll();
    cur = reduce || Math.abs(target - cur) < .001 ? target : cur + (target - cur) * .12;
    draw(cur);
  }
  function go(i) {
    i = Math.max(0, Math.min(N - 1, i));
    var top = sec.getBoundingClientRect().top + window.pageYOffset + travel() * (i / (N - 1)) + 2;
    window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
  }

  sec.classList.add('flying');
  setActive(0); draw(0);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { if (!running) { running = true; requestAnimationFrame(frame); } }
      else running = false;
    }, { rootMargin: '200px 0px' }).observe(sec);
  } else { running = true; requestAnimationFrame(frame); }
  window.addEventListener('resize', function () { sizePlane(); cur = fromScroll(); draw(cur); });
})();
