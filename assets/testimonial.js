/* ONYXAURA · Share your experience (/testimonial).
   A live preview of how the words will read, then POST /api/testimonial, which emails them to the team for
   approval. If the mail service is not set up yet, the visitor's email app opens with everything filled in. */
(function () {
  'use strict';
  var form = document.getElementById('ts-form');
  if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var text = $('ts-text'), count = $('ts-count'), note = $('formNote');
  var star = '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>';

  /* ?product=Black%20Water pre-selects the water (links from product and order pages) */
  var pre = new URLSearchParams(location.search).get('product');
  if (pre) [].forEach.call(form.product.options, function (o) { if (o.value.toLowerCase().indexOf(pre.toLowerCase()) === 0 && !form.product.value) form.product.value = o.value; });

  function val(name) {
    var el = form.elements[name];
    if (!el) return '';
    if (el.length && !el.tagName) { for (var i = 0; i < el.length; i++) if (el[i].checked) return el[i].value; return ''; }
    return String(el.value || '').trim();
  }

  function preview() {
    var t = val('text'), r = +val('rating') || 0;
    count.querySelector('b').textContent = t.length;
    count.classList.toggle('short', t.length > 0 && t.length < 20);
    $('pv-text').textContent = t ? '“' + t + '”' : 'Your words will appear here as you write them.';
    $('pv-text').classList.toggle('ph', !t);
    $('pv-name').textContent = val('name') || 'Your name';
    $('pv-place').textContent = val('place') || 'Your city';
    $('pv-p').textContent = [val('product'), val('occasion')].filter(Boolean).join(' · ');
    var s = '';
    for (var i = 1; i <= 5; i++) s += i <= r ? star : star.replace('<svg', '<svg class="off"');
    $('pv-st').innerHTML = r ? s : '';
  }
  form.addEventListener('input', preview);
  form.addEventListener('change', preview);
  preview();

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    note.className = 'small'; note.textContent = '';
    if (val('website')) return; // honeypot
    var d = {
      text: val('text'), rating: val('rating'), product: val('product'), occasion: val('occasion'),
      name: val('name'), place: val('place'), email: val('email'), consent: $('ts-consent').checked
    };
    var problem = d.text.length < 20 ? ['ts-text', 'Please write at least a sentence or two (20 characters).'] :
      !d.name ? ['ts-name', 'Please add your name, as it should appear.'] :
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) ? ['ts-email', 'Please add a valid email address. It is never published.'] :
      !d.consent ? ['ts-consent', 'Please tick the box so that we may publish your words.'] : null;
    if (problem) { note.className = 'small err'; note.textContent = problem[1]; $(problem[0]).focus(); return; }

    var btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Sending…';
    fetch('/api/testimonial', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var er = new Error(j.error || 'x'); er.code = j.error; throw er; } return j; }); })
      .then(function () { done(); })
      .catch(function (err) {
        if (err && /^(text|name|email|consent)$/.test(err.code)) {
          note.className = 'small err'; note.textContent = 'Please check the form and try again.'; return;
        }
        /* the mail service is not connected yet: hand the words to the visitor's email app */
        var body = [
          'My words: ' + d.text, '', 'Rating: ' + (d.rating ? d.rating + ' of 5' : '-'), 'Water: ' + (d.product || '-'),
          'Where: ' + (d.occasion || '-'), 'Name: ' + d.name, 'City: ' + (d.place || '-'),
          'Consent: I agree that OnyxAura may publish my words, my name and my city on its website and social channels.'
        ].join('\n');
        location.href = 'mailto:hello@onyxaura.in?subject=' + encodeURIComponent('Testimonial — ' + d.name) + '&body=' + encodeURIComponent(body);
        note.className = 'small ok';
        note.textContent = 'Your email app should open with your words ready to send. If it does not, write to hello@onyxaura.in.';
      })
      .then(function () { btn.disabled = false; btn.textContent = 'Send my words'; });
  });

  function done() {
    form.hidden = true;
    var box = $('ts-done');
    box.classList.add('on');
    box.focus();
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
})();
