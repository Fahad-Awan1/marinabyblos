// npm run audit:chat
// Checks that nothing on the site (index.html) or in the Canva draft is missing from the chatbot's
// hard-coded knowledge (api/_lib/knowledge.js), and that every file the chat shows exists.
import fs from 'node:fs';
import { ROOMS, DINING, renderKnowledge } from '../src/js/chat/knowledge.js';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const kb = renderKnowledge();

const strip = (s) => s.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const text = strip(html);
const norm = (s) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ');
const digits = (s) => s.replace(/\D/g, '');
const time = (t) => t.replace(/\b(\d):/g, '0$1:');
const kbN = norm(kb);
const kbT = time(kb);
const kbD = digits(kb);

const missing = [];
const checked = { phones: 0, emails: 0, times: 0, prices: 0, sizes: 0, links: 0, names: 0, canva: 0 };
const need = (kind, label, ok) => { checked[kind]++; if (!ok) missing.push(`${kind}: ${label}`); };

// phones and emails
for (const p of new Set([...html.matchAll(/\+\d[\d ]{7,}\d/g)].map((m) => m[0]))) need('phones', p, kbD.includes(digits(p)));
for (const p of new Set([...html.matchAll(/tel:(\+\d+)/g)].map((m) => m[1]))) need('phones', p, kbD.includes(digits(p)));
// (your@email.com is only the newsletter field's placeholder)
for (const e of new Set((html.match(/[\w.-]+@[\w.-]+\.\w+/g) || []).filter((x) => x !== 'your@email.com'))) need('emails', e, kb.includes(e));

// opening hours and times shown on the page
for (const t of new Set(text.match(/\b\d{1,2}:\d{2}\b/g) || [])) need('times', t, kbT.includes(time(t)));

// prices, sizes
for (const p of new Set(text.match(/AED \d+/g) || [])) need('prices', p, kb.includes(p));
for (const s of new Set(text.match(/\d+ m²/g) || [])) need('sizes', s, kb.includes(s));

// the main hotel links the page uses
for (const m of new Set([...html.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((x) => x[1]))) {
  if (/fonts\.|static\.wixstatic|gstatic/.test(m)) continue;
  need('links', m, kb.includes(m.replace(/\/$/, '')));
}

// names: venues, amenities, facilities chapters and rooms (every word must appear in the knowledge)
const words = (s) => norm(s).split(/[^a-z0-9²]+/).filter((w) => w.length > 2 && !['the', 'and', 'for'].includes(w));
const groups = [
  ...html.matchAll(/class="vi__name">([^<]+)</g), ...html.matchAll(/class="amen__t">([^<]+)</g),
  ...html.matchAll(/<h3>([^<]*(?:<em>[^<]*<\/em>)?[^<]*)<\/h3>/g), ...html.matchAll(/class="room__name">([^<]+)</g),
];
for (const g of groups) { const label = strip(g[1]).trim(); if (label) need('names', label, words(label).every((w) => kbN.includes(w))); }

// facts from the Canva draft that are not on the page itself
const canva = [
  '+971 52 168 2190', 'captainstable@marinabybloshotel.com', '150–180', 'pet-friendly', 'Continental', 'Ground floor',
  '1 king bed or 2 single beds', 'sofa bed', 'AED 500', 'AED 600', 'AED 700', 'Dubai Marina Mall', 'DMCC Metro', 'Media City',
  'Internet City', 'JAFZA', 'Smart TV', 'Bathtub', 'Valet parking', 'Smart room controls', 'Universal charging', 'QR code',
  'Room service 24/7', 'Early Bird', '3 nights', 'Loyalty', 'darts', 'coffee shop', 'buffet breakfast', 'à la carte',
  'Sky Bar'.replace('Sky Bar', 'Skybar'), 'Jumeirah Beach', 'The Walk at JBR', '182', 'heated', 'Tripadvisor', '4.1', '10%',
  'Standard Room', 'Junior Suite', 'Executive Suite', 'Deluxe Room', 'Marina view', 'City view',
];
for (const c of canva) need('canva', c, kbN.includes(norm(c)));

// the chat shows these files and the page must offer these anchors
const files = [];
for (const r of ROOMS) {
  files.push(r.photo.src, ...[...r.photo.srcset.matchAll(/(\/img\/\S+)\s/g)].map((m) => m[1]));
  if (!html.includes(`id="room-${r.id}"`)) missing.push(`anchor: index.html has no id="room-${r.id}" (chat "View room" needs it)`);
}
for (const d of DINING) if (d.photo) files.push(...[...d.photo.srcset.matchAll(/(\/img\/\S+)\s/g)].map((m) => m[1]));
for (const f of new Set(files)) if (!fs.existsSync(new URL(`../public${f}`, import.meta.url))) missing.push(`photo file missing: public${f}`);

console.log('Checked:', Object.entries(checked).map(([k, v]) => `${v} ${k}`).join(', '), `+ ${new Set(files).size} card photo files`);
if (missing.length) { console.error(`\nMISSING from the chatbot knowledge (${missing.length}):\n- ${missing.join('\n- ')}`); process.exit(1); }
console.log('OK: nothing missing.');
