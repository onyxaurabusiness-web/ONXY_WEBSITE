// Renders assets/testimonials.json into the home page, between <!--TESTIMONIALS--> and <!--/TESTIMONIALS-->.
// Only entries with consent: true are shown. With none, the section invites the first one.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>';

module.exports = function render() {
  let data = { items: [] };
  try { data = JSON.parse(fs.readFileSync(path.join(root, 'assets/testimonials.json'), 'utf8')); } catch (e) { console.warn('testimonials.json unreadable: ' + e.message); }
  const items = (data.items || []).filter(t => t && t.consent === true && t.text && t.name);
  let html;
  if (!items.length) {
    html = `<div class="tm-empty rv">
      <p class="big">The first words on this page will be yours.</p>
      <div>
        <p>We are a young house, and we would rather leave this space quiet than fill it with words nobody wrote. If you have tasted OnyxAura at home, on a flight, at a hotel or after a workout, tell us how it was. Every note is read by a person, and only words you agree to share appear here.</p>
        <div class="tm-cta"><a class="btn primary" href="/testimonial">Share your experience</a><a class="btn ghost" href="/collection">Taste it first</a></div>
      </div>
    </div>`;
  } else {
    const cards = items.map(t => {
      const r = Math.max(0, Math.min(5, parseInt(t.rating, 10) || 0));
      const stars = r ? `<div class="tm-stars" role="img" aria-label="${r} out of 5">${star.repeat(r)}${star.replace('<svg', '<svg class="off"').repeat(5 - r)}</div>` : '';
      const meta = [t.product, t.date ? new Date(t.date + 'T00:00:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : ''].filter(Boolean).join(' &middot; ');
      return `<figure class="tm-card">${stars}<blockquote>&ldquo;${esc(t.text)}&rdquo;</blockquote><figcaption class="tm-who"><b>${esc(t.name)}</b>${t.place ? `<span>${esc(t.place)}</span>` : ''}${meta ? `<span class="tm-p">${meta}</span>` : ''}</figcaption></figure>`;
    }).join('\n      ');
    html = `<div class="tm-track" tabindex="0" aria-label="Testimonials">
      ${cards}
    </div>
    <div class="tm-foot"><div class="tm-ctrl"><button type="button" data-tm="-1" aria-label="Previous testimonial">&larr;</button><button type="button" data-tm="1" aria-label="Next testimonial">&rarr;</button></div><a class="tlink" href="/testimonial">Share your experience <span aria-hidden="true">&rarr;</span></a></div>`;
  }
  const f = path.join(root, 'index.html');
  const page = fs.readFileSync(f, 'utf8');
  const out = page.replace(/<!--TESTIMONIALS-->[\s\S]*?<!--\/TESTIMONIALS-->/, () => '<!--TESTIMONIALS-->\n    ' + html + '\n    <!--/TESTIMONIALS-->');
  fs.writeFileSync(f, out);
  return items.length;
};
