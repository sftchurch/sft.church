// Parse the TimelyChurch iCal feed and write event.json (the next church event).
//
// Uses the node-ical library (a real RFC 5545 parser) instead of hand-rolled
// regexes, so line-unfolding, escaping (\n \, \; \\), UTF-8, time zones, STATUS
// and all-day events are handled correctly. Reads ./calendar.ics (fetched by the
// workflow) and writes event.json — the single next upcoming "SFT - " church
// event, consumed by index.html on the homepage.
//
// Run: node scripts/fetch-events.js [path-to-ics]   (defaults to ./calendar.ics)
//
// Only events whose title starts with one of EVENT_TITLE_PREFIXES (comma-
// separated, default "SFT - ,SFT-") are considered. That prefix is what
// separates church-wide events from weekly services and other ministries'
// events on a shared calendar. Set the variable to "" to show every event.

const fs = require('fs');
const ical = require('node-ical');

const ICS_FILE = process.argv[2] || 'calendar.ics';
const PREFIXES = (process.env.EVENT_TITLE_PREFIXES ?? 'SFT - ,SFT-')
  .split(',')
  .map(p => p.trim())
  .filter(Boolean);
const parsed = ical.sync.parseICS(fs.readFileSync(ICS_FILE, 'utf8'));

// Guard: if the fetch returned something that isn't a real calendar (e.g. a
// Cloudflare "Just a moment..." challenge page, which has 0 VEVENTs), fail loudly
// instead of overwriting event.json with null/stale data.
const vevents = Object.values(parsed).filter(e => e && e.type === 'VEVENT');
if (vevents.length === 0) {
  console.error('ERROR: 0 VEVENTs parsed — the feed fetch likely failed (challenge page or empty response). Leaving event.json unchanged.');
  process.exit(1);
}

// node-ical normally returns plain strings, but some props can be { val, params }.
function text(v) {
  if (v == null) return null;
  if (typeof v === 'object' && 'val' in v) v = v.val;
  const s = String(v).trim();
  return s || null;
}

const now = new Date();

// Main-church events are titled "SFT - <name>" (or "SFT- <name>"). This is the
// whole-church calendar, so the prefix is what distinguishes church events from
// weekly services ("Sunday Service") and Young Adults events ("SFT YA - ...").
// No prefixes configured → keep every event.
const churchEvents = Object.values(parsed)
  .filter(e => e && e.type === 'VEVENT')
  .map(e => ({
    summary: text(e.summary),
    start: e.start,
    end: e.end || null,
    location: text(e.location),
    description: text(e.description),
    status: text(e.status),
  }))
  .filter(e => e.summary && e.start)
  .filter(e => PREFIXES.length === 0 || PREFIXES.some(p => e.summary.startsWith(p)))
  // Hide cancelled events (STATUS:CANCELLED) now that the feed sets STATUS.
  .filter(e => (e.status || '').toUpperCase() !== 'CANCELLED')
  .filter(e => e.start > now)
  .sort((a, b) => a.start - b.start);

const nextEvent = churchEvents.length > 0 ? {
  summary: churchEvents[0].summary,
  start: churchEvents[0].start.toISOString(),
  end: churchEvents[0].end ? churchEvents[0].end.toISOString() : null,
  location: churchEvents[0].location || null,
  description: churchEvents[0].description || null,
  updated: now.toISOString(),
} : null;

fs.writeFileSync('event.json', JSON.stringify(nextEvent, null, 2));
console.log('Event data:', nextEvent ? nextEvent.summary : 'No upcoming events');
