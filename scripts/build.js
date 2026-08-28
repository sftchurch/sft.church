// Assemble the deployable site into dist/.
//
// Copies everything the browser needs (HTML, images, robots.txt, event.json)
// and nothing else — no scripts, docs, package files or workflow end up on the
// live site. Refuses to run without event.json so a failed calendar fetch can
// never deploy a site whose "Upcoming event" card silently disappeared: the
// workflow goes red and the previous deploy stays live.
//
// Run: node scripts/build.js   (after `npm run fetch`)

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist');

// Repo files that are not part of the site.
const EXCLUDE = new Set([
  '.git', '.github', 'node_modules', 'scripts', 'docs', 'dist',
  'package.json', 'package-lock.json', 'README.md', 'CLAUDE.md', 'LICENSE',
  '.gitignore', '.DS_Store', 'calendar.ics',
]);

const eventFile = path.join(ROOT, 'event.json');
if (!fs.existsSync(eventFile)) {
  console.error('ERROR: event.json is missing — run `npm run fetch` first. Refusing to build a site without it.');
  process.exit(1);
}
try {
  JSON.parse(fs.readFileSync(eventFile, 'utf8')); // null (no upcoming event) is valid
} catch (err) {
  console.error(`ERROR: event.json is not valid JSON (${err.message}). Refusing to build.`);
  process.exit(1);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);

const copied = [];
for (const entry of fs.readdirSync(ROOT)) {
  if (EXCLUDE.has(entry)) continue;
  fs.cpSync(path.join(ROOT, entry), path.join(OUT, entry), { recursive: true });
  copied.push(entry);
}

console.log(`dist/ ready: ${copied.sort().join(', ')}`);
