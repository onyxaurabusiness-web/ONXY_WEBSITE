// Builds the static site from partials. Usage: node scripts/build.js
//  - generates the shop pages (collection and collection/<can|glass>/<slug>) from data/products.json (scripts/build-shop.js),
//    and fills the home page slider and collection and the header's product list from the same file
//  - adds the favicon set and the site-wide structured data (Organization, WebSite) to every page
//  - writes sitemap.xml from the pages and data/products.json
//  - injects partials/header.html and partials/footer.html into every page (root, /journal and /collection)
//  - inlines partials/art/<name>.svg where a page has <!--ART:name--><!--/ART-->
//  - fills reading times for journal essays (<!--RT--> in an essay, <!--RT:slug--> on the index)
//  - renders approved testimonials from assets/testimonials.json into the home page (scripts/build-testimonials.js)
//  - creates quiet placeholder pages for menu destinations that do not exist yet (files tagged data-stub)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const shop = require('./build-shop');
const header = read('partials/header.html').trim().replace(/<!--MENU-PRODUCTS-->[\s\S]*?<!--\/MENU-PRODUCTS-->/, () => '<!--MENU-PRODUCTS-->' + shop.menuList() + '<!--/MENU-PRODUCTS-->'), footer = read('partials/footer.html').trim();

const nShop = shop.write(); // collection.html and collection/<can|glass>/<slug>.html, from data/products.json
const tCount = require('./build-testimonials')(); // fills the home page testimonials from assets/testimonials.json

const stubs = {
  source: ['The Source', 'Where it begins.', 'Every bottle can be traced to one place.'],
  craft: ['The Craft', 'How it is made.', 'The water is only half the work.'],
  collection: ['Collection', 'One standard. Three expressions.', 'Every bottle is sourced, tested and sealed to the same standard.'],
  gold: ['Gold', 'Gold.', 'Allocated, not sold.'],
  journal: ['Journal', 'Slow essays.', 'Published rarely.'],
  partnerships: ['Partnerships', 'OnyxAura, in your space.', 'A small number of cabins, tables and brands carry the house.'],
  privacy: ['Privacy', 'Privacy.', 'We use what you share only to reply to you.'],
  terms: ['Terms of enquiry', 'Terms of enquiry.', 'Plain and short.']
};

const stubPage = (key, title, h1, line) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} — ONYXAURA</title>
<meta name="description" content="${line}">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#070707">
<link rel="canonical" href="https://www.onyxaura.in/${key}">
<link rel="icon" href="/assets/logo-mark.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;1,6..96,400&family=Hanken+Grotesk:wght@300;400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/site.css">
</head>
<body data-page="${key}" data-stub>
<!--HEADER--><!--/HEADER-->
<main>
<section class="page-hero">
  <div class="wrap">
    <p class="caps gold" style="margin-bottom:26px">${title}</p>
    <h1>${h1}</h1>
    <p class="lead">${line}</p>
    <p class="note" style="margin-top:40px">This page is being prepared.</p>
    <div class="btnrow"><a class="btn ghost" href="/">Return home</a></div>
  </div>
</section>
</main>
<!--FOOTER--><!--/FOOTER-->
<script src="/assets/site.js"></script>
</body>
</html>
`;

for (const [key, [title, h1, line]] of Object.entries(stubs)) {
  const f = path.join(root, key + '.html');
  if (fs.existsSync(f) && !read(key + '.html').includes('data-stub')) continue; // never overwrite a real page
  fs.writeFileSync(f, stubPage(key, title, h1, line));
}

const ICONS = '\n<link rel="icon" href="/favicon.ico" sizes="32x32">\n<link rel="icon" href="/icon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">\n';
// every page carries the WebSite node, and the Organization unless the page already describes it
function siteLd(h) {
  h = h.replace(/\n?<!--SITE-LD-->[\s\S]*?<!--\/SITE-LD-->/, '');
  const has = t => new RegExp('"@type":\\s*"' + t + '"').test(h);
  const nodes = [has('WebSite') ? null : shop.siteLd, has('Organization') ? null : shop.orgLd].filter(Boolean);
  if (!nodes.length) return h;
  return h.replace('</head>', '<!--SITE-LD--><script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }) + '</script><!--/SITE-LD-->\n</head>');
}
// sitemap.xml: every indexable page (not the 404, the cart, the order confirmation or the testimonial form), with the date it last changed in git
function writeSitemap(files) {
  const cp = require('child_process'), today = new Date().toISOString().slice(0, 10);
  const skip = /^(404|order|checkout|testimonial)\.html$/;
  const urls = files.filter(f => !skip.test(f) && !/<meta name="robots" content="noindex/.test(read(f))).map(f => {
    let d = ''; try { d = cp.execSync('git log -1 --format=%cs -- "' + f + '"', { cwd: root }).toString().trim(); } catch (e) {}
    const dirty = (() => { try { return cp.execSync('git status --porcelain -- "' + f + '"', { cwd: root }).toString().trim() !== ''; } catch (e) { return true; } })();
    const loc = '/' + f.replace(/\.html$/, '').replace(/^index$/, '');
    const pr = loc === '/' ? '1.0' : /^\/(collection|gold)/.test(loc) ? '0.9' : /^\/journal\//.test(loc) ? '0.6' : '0.7';
    return '  <url><loc>' + shop.SITE + loc + '</loc><lastmod>' + (dirty || !d ? today : d) + '</lastmod><priority>' + pr + '</priority></url>';
  }).sort();
  fs.writeFileSync(path.join(root, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<!-- GENERATED by scripts/build.js -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>\n');
}

const hdrRe = /<!--HEADER-->[\s\S]*?<!--\/HEADER-->/;
const ftrRe = /<!--FOOTER-->[\s\S]*?<!--\/FOOTER-->/;
const artRe = /<!--ART:(\w+)-->[\s\S]*?<!--\/ART-->/g;
const rtSlugRe = /<!--RT:([\w-]+)-->[\s\S]*?<!--\/RT-->/g;
const rtRe = /<!--RT-->[\s\S]*?<!--\/RT-->/g;
const art = n => read('partials/art/' + n + '.svg').trim();

const jdir = path.join(root, 'journal');
const essays = fs.existsSync(jdir) ? fs.readdirSync(jdir).filter(x => x.endsWith('.html')) : [];
const countWords = html => {
  const m = html.match(/<article class="essay">([\s\S]*?)<\/article>/);
  return m ? m[1].replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').split(/\s+/).filter(Boolean).length : 0;
};
const rt = {};
essays.forEach(f => { rt[f.replace('.html', '')] = Math.max(1, Math.round(countWords(read('journal/' + f)) / 200)) + ' min read'; });

const cdir = path.join(root, 'collection');
const products = ['can', 'glass'].flatMap(c => fs.existsSync(path.join(cdir, c)) ? fs.readdirSync(path.join(cdir, c)).filter(x => x.endsWith('.html')).map(x => c + '/' + x) : []);
const pages = fs.readdirSync(root).filter(x => x.endsWith('.html')).concat(essays.map(f => 'journal/' + f), products.map(f => 'collection/' + f));
for (const f of pages) {
  let h = read(f);
  const page = (h.match(/<body[^>]*data-page="([^"]+)"/) || [])[1] || path.basename(f, '.html');
  // legacy pages: swap the old header, banner and footer for markers on first run
  h = h.replace(/<header class="nav">[\s\S]*?<\/header>\s*<div class="for-bar">[\s\S]*?<\/div>/, '<!--HEADER--><!--/HEADER-->')
       .replace(/<footer>[\s\S]*?<\/footer>/, '<!--FOOTER--><!--/FOOTER-->');
  const hd = header.replace('data-key="' + page + '"', 'data-key="' + page + '" data-current');
  h = h.replace(hdrRe, () => '<!--HEADER-->\n' + hd + '\n<!--/HEADER-->')
       .replace(ftrRe, () => '<!--FOOTER-->\n' + footer + '\n<!--/FOOTER-->')
       .replace(artRe, (m, n) => '<!--ART:' + n + '-->' + art(n) + '<!--/ART-->')
       .replace(rtSlugRe, (m, n) => '<!--RT:' + n + '-->' + (rt[n] || '') + '<!--/RT-->')
       .replace(rtRe, () => '<!--RT-->' + (rt[path.basename(f, '.html')] || '') + '<!--/RT-->')
       .replace(/<!--SLIDES-->[\s\S]*?<!--\/SLIDES-->/, () => '<!--SLIDES-->\n' + shop.slides() + '\n<!--/SLIDES-->')
       .replace(/<!--COLLECTION-->[\s\S]*?<!--\/COLLECTION-->/, () => '<!--COLLECTION-->\n' + shop.homeCollection() + '\n<!--/COLLECTION-->')
       .replace(/<!--SHOWCASE-->[\s\S]*?<!--\/SHOWCASE-->/, () => '<!--SHOWCASE-->\n' + shop.showcase() + '\n<!--/SHOWCASE-->')
       .replace(/<link rel="icon" href="\/assets\/logo-mark\.svg" type="image\/svg\+xml">/, '<!--ICONS--><!--/ICONS-->')
       .replace(/<!--ICONS-->[\s\S]*?<!--\/ICONS-->/, () => '<!--ICONS-->' + ICONS + '<!--/ICONS-->');
  h = siteLd(h);
  fs.writeFileSync(path.join(root, f), h);
}
writeSitemap(pages);
console.log('built ' + pages.length + ' pages (' + nShop + ' product pages); ' + tCount + ' testimonial(s) on the home page; sitemap written');
