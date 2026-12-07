// Every page of the site, found from the .html files (so new pages are checked without editing this list).
const fs = require('fs'), path = require('path');
const root = process.env.SITE_ROOT || path.join(__dirname, '..');
function walk(dir, base = '') {
  return fs.readdirSync(path.join(root, dir)).flatMap(f => {
    const rel = dir ? dir + '/' + f : f;
    if (fs.statSync(path.join(root, rel)).isDirectory()) return ['journal', 'collection', 'collection/can', 'collection/glass'].includes(rel) ? walk(rel) : [];
    return f.endsWith('.html') ? ['/' + rel.replace(/\.html$/, '').replace(/^index$/, '')] : [];
  });
}
module.exports = walk('').sort();
