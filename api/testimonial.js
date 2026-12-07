// Vercel serverless function: POST /api/testimonial
// Receives a testimonial from /testimonial and emails it to the team for approval.
// Nothing is published automatically: an approved entry is pasted into assets/testimonials.json
// (the email carries it ready to paste) and the site is rebuilt with `node scripts/build.js`.
// Env: RESEND_API_KEY (required), TO_EMAIL (default hello@onyxaura.in), FROM_EMAIL (default onboarding@resend.dev)
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const PRODUCTS = ['Himalayan Spring Water (can)', 'Himalayan Spring Water (glass)', 'Black Water (glass)', 'Black Water (can)', 'Gold Water', 'At a hotel, flight or event', 'Other'];

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false }); }

  let d = req.body;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
  if (!d || typeof d !== 'object') return res.status(400).json({ ok: false, error: 'bad_request' });
  if (d.website) return res.status(200).json({ ok: true }); // honeypot

  const t = {
    text: clean(d.text, 700),
    name: clean(d.name, 60),
    place: clean(d.place, 60),
    product: PRODUCTS.includes(d.product) ? d.product : '',
    occasion: clean(d.occasion, 40),
    rating: Math.max(0, Math.min(5, parseInt(d.rating, 10) || 0)),
    email: clean(d.email, 120),
    consent: d.consent === true || d.consent === 'yes' || d.consent === 'on'
  };
  const em = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (t.text.length < 20) return res.status(400).json({ ok: false, error: 'text' });
  if (!t.name) return res.status(400).json({ ok: false, error: 'name' });
  if (!em.test(t.email)) return res.status(400).json({ ok: false, error: 'email' });
  if (!t.consent) return res.status(400).json({ ok: false, error: 'consent' });

  const key = process.env.RESEND_API_KEY;
  if (!key) return res.status(503).json({ ok: false, error: 'not_configured' });

  const today = new Date().toISOString().slice(0, 10);
  const entry = { name: t.name, place: t.place, product: t.product, rating: t.rating || undefined, text: t.text, date: today, consent: true };
  const json = JSON.stringify(entry, null, 2);
  const stars = t.rating ? '★'.repeat(t.rating) + '☆'.repeat(5 - t.rating) : 'no rating';
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222;max-width:640px">
<h2 style="font-family:Georgia,serif;font-weight:normal">New testimonial for approval</h2>
<blockquote style="font-family:Georgia,serif;font-size:18px;line-height:1.5;border-left:3px solid #C5B358;margin:0 0 18px;padding:4px 0 4px 16px">&ldquo;${esc(t.text)}&rdquo;</blockquote>
<table style="font-size:14px">
<tr><td style="padding:4px 14px 4px 0;color:#666">Name</td><td>${esc(t.name)}</td></tr>
<tr><td style="padding:4px 14px 4px 0;color:#666">City</td><td>${esc(t.place || '—')}</td></tr>
<tr><td style="padding:4px 14px 4px 0;color:#666">Water</td><td>${esc(t.product || '—')}</td></tr>
<tr><td style="padding:4px 14px 4px 0;color:#666">Where</td><td>${esc(t.occasion || '—')}</td></tr>
<tr><td style="padding:4px 14px 4px 0;color:#666">Rating</td><td>${esc(stars)}</td></tr>
<tr><td style="padding:4px 14px 4px 0;color:#666">Email</td><td>${esc(t.email)} (never published)</td></tr>
<tr><td style="padding:4px 14px 4px 0;color:#666">Consent</td><td>Agreed to publication of their words, name and city</td></tr>
</table>
<p style="margin-top:22px">To publish it, add this entry to the top of <b>items</b> in <code>assets/testimonials.json</code>, run <code>node scripts/build.js</code> and deploy. Edit only spelling, never meaning; if in doubt, reply to the sender and ask.</p>
<pre style="background:#f4f1ec;padding:14px;font-size:13px;white-space:pre-wrap">${esc(json)}</pre>
</div>`;

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'ONYXAURA Website <' + (process.env.FROM_EMAIL || 'onboarding@resend.dev') + '>',
        to: [process.env.TO_EMAIL || 'hello@onyxaura.in'],
        reply_to: t.email,
        subject: 'Testimonial for approval — ' + t.name + (t.place ? ', ' + t.place : '') + (t.rating ? ' — ' + t.rating + '/5' : ''),
        html
      })
    });
    if (!r.ok) return res.status(502).json({ ok: false });
    return res.status(200).json({ ok: true });
  } catch (e) { return res.status(502).json({ ok: false }); }
};
