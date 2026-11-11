// npm run test:chat: proves the hard-coded chatbot answers every kind of question (no API involved).
import { respond, newMemory, INTENT_LIST } from '../src/js/chat/brain.js';
import { parseDates, parseGuests, parseBudget, norm } from '../src/js/chat/understand.js';
import { ROOMS } from '../src/js/chat/knowledge.js';

const NOW = new Date(2026, 10, 11, 9, 0, 0); // Wed 11 Nov 2026
let pass = 0;
let fail = 0;
const failures = [];
const ok = (cond, name, extra = '') => { if (cond) pass += 1; else { fail += 1; failures.push(`${name}${extra ? `  -> ${extra}` : ''}`); } };
const text = (r) => r.events.filter((e) => e.t === 'text').map((e) => e.text).join('\n');
const kinds = (r) => r.events.map((e) => e.t);
const say = (mem, msg) => respond(msg, mem, NOW);
const fresh = (msg) => respond(msg, newMemory(), NOW);

// 1) every intent answers its own example sentences
let examples = 0;
for (const i of INTENT_LIST) {
  for (const ex of i.examples) {
    examples += 1;
    const r = fresh(ex);
    ok(r.intent === i.id, `intent "${i.id}" <- "${ex}"`, `got "${r.intent}"`);
  }
}

// 2) sanity of every reply: real text, safe links, chips, no html
const allowed = /^(https?:\/\/|tel:|mailto:)/;
for (const i of INTENT_LIST) {
  for (const ex of i.examples) {
    const r = fresh(ex);
    const t = text(r);
    ok(t.length > 5 && !/undefined|\[object|NaN|null/.test(t), `clean text for "${ex}"`, t.slice(0, 80));
    ok([...t.matchAll(/\]\(([^)]+)\)/g)].every((m) => allowed.test(m[1])), `safe links for "${ex}"`);
    ok(Array.isArray(r.chips) && r.chips.length >= 2 && r.chips.every((c) => typeof c === 'string' && c.length > 1), `chips for "${ex}"`);
    ok(!/<[a-z][\s\S]*>/i.test(t), `no html for "${ex}"`);
  }
}

// 3) spelling slips, other languages, shouting, punctuation
const loose = [
  ['resturant', 'dining_all'], ['swiming pool', 'pool'], ['bookng', 'book'], ['availabilty', 'book'], ['what is the hotel adress', 'location'],
  ['ROOMS!!!', 'rooms_all'], ['   pool???   ', 'pool'], ['Hello!!!', 'greeting'], ['what r ur prices', 'prices'], ['breakfst timing', 'breakfast'],
  ['kya aap ka pool hai', 'pool'], ['gym hai kya', 'gym'], ['wifi hai?', 'wifi'], ['spa kab khulta hai', 'spa'], ['mujhe kamra chahiye', 'book'],
  ['السلام عليكم', 'greeting'], ['أريد حجز غرفة', 'book'], ['ما هو سعر الغرفة', 'prices'], ['कमरे दिखाओ', 'rooms_all'], ['पूल कब खुलता है', 'pool'],
  ['کمرے کی قیمت', 'prices'], ['شکریہ', 'thanks'], ['marhaba', 'greeting'], ['allah hafiz', 'bye'],
];
for (const [msg, want] of loose) { const r = fresh(msg); ok(r.intent === want, `loose "${msg}"`, `got "${r.intent}" want "${want}"`); }

// 4) answers must use the real facts
const factChecks = [
  ['what are the prices', [/AED 500/, /AED 600/, /AED 700/, /Standard Room/]],
  ['check in time', [/14:00/, /12:00/]],
  ['pool timings', [/07:00–23:00/, /heated|temperature-controlled/i]],
  ['spa', [/08:30–03:00/]],
  ['gym', [/treadmill/i, /not published|don't have/i]],
  ['breakfast', [/06:30–10:30/, /Captain/]],
  ['dinner', [/19:00–21:30/, /\+971 52 168 2190/]],
  ['nell gwynne', [/08:00–03:00/, /150–180/, /pet-friendly/]],
  ['amadeus', [/19:00–03:00/]],
  ['skybar', [/19:00–23:00/]],
  ['aqua marina', [/19:00–06:00/]],
  ['phone number', [/\+971 4 448 8222/, /\+971 52 630 6231/, /reservation@marinabybloshotel\.com/]],
  ['where are you', [/Al Hubob Street/, /goo\.gl\/maps/]],
  ['how many rooms', [/182/]],
  ['are pets allowed', [/not allowed/, /Nell Gwynne/]],
  ['is smoking allowed', [/non-smoking/]],
  ['loyalty', [/10%/]],
  ['meeting room', [/100 m²/, /theatre/i]],
  ['salon', [/11:00–20:00/]],
  ['what is the cancellation policy', [/don't have/]],
  ['rating', [/4\.1/, /Tripadvisor/i]],
  ['executive suite', [/65 m²/, /up to 4/i, /AED 700/]],
  ['junior suite', [/42 m²/, /AED 600/]],
  ['deluxe room', [/27 m²/, /Marina view/, /AED 500/]],
];
for (const [msg, res] of factChecks) { const t = text(fresh(msg)); for (const re of res) ok(re.test(t), `fact "${msg}" ${re}`, t.slice(0, 100)); }

// 5) cards and suggestions
{
  const r = fresh('show me your rooms');
  ok(kinds(r).includes('rooms') && r.events.find((e) => e.t === 'rooms').items.length === 4, 'rooms: 4 cards');
  ok(r.events.find((e) => e.t === 'rooms').items.map((x) => x.id).join() === ROOMS.map((x) => x.id).join(), 'rooms: order');
  const d = fresh('restaurants');
  ok(d.events.find((e) => e.t === 'venues').items.length === 5, 'dining: 5 venue cards');
  ok(fresh('family of 4').events.find((x) => x.t === 'rooms')?.items.map((x) => x.id).join() === 'executive', 'family of 4 -> Executive Suite');
  ok(fresh('we are 2 people').events.find((x) => x.t === 'rooms')?.items[0].id === 'deluxe', 'couple -> Deluxe first');
  ok(/at least 2 rooms/.test(text(fresh('we are 7 people'))), 'group of 7 -> 2 rooms');
  const big = fresh('we are 20 people');
  ok(/reservations/i.test(text(big)) && !kinds(big).includes('rooms'), 'group of 20 -> contact');
  const bd = fresh('do you have 3 bedroom rooms');
  ok(/don't have 2- or 3-bedroom/.test(text(bd)) && bd.events.find((x) => x.t === 'rooms').items.length === 2, '3 bedroom: honest + closest');
  ok(fresh('rooms under 650 aed').events.find((x) => x.t === 'rooms').items.map((x) => x.id).join() === 'deluxe,junior', 'budget 650 -> deluxe, junior');
  const b2 = fresh('something under 400 aed');
  ok(/AED 500/.test(text(b2)) && !kinds(b2).includes('rooms'), 'budget 400 -> lowest is 500');
  ok(fresh('biggest room').events.find((x) => x.t === 'rooms').items[0].id === 'executive', 'biggest -> executive');
}

// 6) date, guest and budget parsing
const D = (s) => parseDates(norm(s), NOW);
const G = (s) => parseGuests(norm(s));
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a));
eq([D('12-15 dec').checkin, D('12-15 dec').checkout], ['2026-12-12', '2026-12-15'], 'dates: 12-15 dec');
eq([D('from 12 december to 15 december').checkin, D('from 12 december to 15 december').checkout], ['2026-12-12', '2026-12-15'], 'dates: from..to..');
eq([D('dec 20 to dec 22').checkin, D('dec 20 to dec 22').checkout], ['2026-12-20', '2026-12-22'], 'dates: month-day');
eq(D('2026-12-01 to 2026-12-04').nights, 3, 'dates: iso nights');
eq(D('20/12 to 23/12').checkin, '2026-12-20', 'dates: numeric');
eq(D('tomorrow for 2 nights'), { nights: 2, checkin: '2026-11-12', checkout: '2026-11-14' }, 'dates: tomorrow 2 nights');
eq(D('kal ek raat').checkin, '2026-11-12', 'dates: kal');
eq(D('next friday').checkin, '2026-11-13', 'dates: next friday');
eq([D('this weekend').checkin, D('this weekend').nights], ['2026-11-13', 2], 'dates: this weekend');
eq(D('in 3 days for 4 nights').checkin, '2026-11-14', 'dates: in 3 days');
eq(D('30 dec to 2 jan').checkout, '2027-01-02', 'dates: across new year');
eq(D('5 jan').checkin, '2027-01-05', 'dates: past month rolls to next year');
eq(D('2-3 nights').nights, 3, 'dates: nights range');
eq(D('for a week from 1 dec').checkout, '2026-12-08', 'dates: a week');
eq(D('hello').checkin, undefined, 'dates: none');
eq(G('2 adults and 1 child'), { children: 1, adults: 2 }, 'guests: 2 adults 1 child');
eq(G('family of 4').total, 4, 'guests: family of 4');
eq(G('three adults two kids 2 rooms'), { children: 2, adults: 3, rooms: 2 }, 'guests: words');
eq(G('we are a couple').adults, 2, 'guests: couple');
eq(G('solo traveller').adults, 1, 'guests: solo');
eq(parseBudget(norm('under AED 700')), 700, 'budget: under aed 700');
eq(parseBudget(norm('600 aed')), 600, 'budget: 600 aed');

// 7) whole conversations
const stayOf = (r) => r.events.find((e) => e.t === 'book');
{
  const m = newMemory();
  let r = say(m, 'I want to book a room');
  ok(/which dates/i.test(text(r)) && !stayOf(r), 'flow: asks dates');
  r = say(m, '12-15 dec');
  ok(/how many guests/i.test(text(r)) && !stayOf(r), 'flow: asks guests');
  r = say(m, '2 adults 1 child');
  const b = stayOf(r);
  ok(b && b.stay.checkin === '2026-12-12' && b.stay.checkout === '2026-12-15' && b.stay.adults === 2 && b.stay.children === 1 && b.stay.rooms === 1 && b.nights === 3, 'flow: booking card', JSON.stringify(b));
  ok(m.flow === null, 'flow: finished');
}
{
  const r = say(newMemory(), 'book 2 adults from 12 to 15 december');
  ok(stayOf(r)?.stay.adults === 2 && stayOf(r)?.nights === 3, 'flow: all in one message');
}
{
  const m = newMemory();
  say(m, 'book for tomorrow');
  let r = say(m, '3');
  ok(/how many guests/i.test(text(r)) && /15 Nov/.test(text(r)), 'flow: bare number answers "how many nights"', text(r).slice(0, 120));
  r = say(m, '2');
  ok(stayOf(r)?.stay.adults === 2 && stayOf(r)?.nights === 3, 'flow: bare number answers "how many guests"', JSON.stringify(stayOf(r)));
}
{
  const r = say(newMemory(), 'book family of 6 for 2 nights from 20 dec');
  ok(stayOf(r)?.stay.rooms === 2 && /2 rooms/.test(text(r)), 'flow: 6 guests -> 2 rooms', text(r).slice(0, 120));
  const m = newMemory(); say(m, 'book');
  ok(/30 nights/.test(text(say(m, 'today for 40 nights'))), 'flow: more than 30 nights refused');
  const m2 = newMemory(); say(m2, 'book');
  ok(/up to 8 adults/.test(text(say(m2, '12-15 dec 12 adults'))), 'flow: more than 8 adults refused');
}
{
  const m = newMemory();
  say(m, 'book a room');
  let r = say(m, 'what time is check in');
  ok(/14:00/.test(text(r)) && /When you're ready/.test(text(r)), 'flow: side question keeps the flow');
  r = say(m, '1-3 dec for 2 adults');
  ok(!!stayOf(r), 'flow: continues after side question');
  const m2 = newMemory(); say(m2, 'book a room'); r = say(m2, 'never mind');
  ok(m2.flow === null && /left the booking/.test(text(r)), 'flow: can be cancelled');
}
{
  const m = newMemory();
  say(m, 'tell me about the junior suite');
  let r = say(m, 'how much is it');
  ok(/Junior Suite/.test(text(r)) && /AED 600/.test(text(r)), 'memory: "how much is it"');
  r = say(m, 'yes');
  ok(/dates/i.test(text(r)) && m.flow === 'booking', 'memory: yes -> booking starts');
  r = say(m, '1-4 dec 2 adults');
  ok(/Junior Suite/.test(text(r)) && !!stayOf(r), 'memory: booking mentions the room');
  const m2 = newMemory();
  say(m2, 'show me rooms');
  r = say(m2, 'the second one');
  ok(/Standard Room/.test(text(r)), 'memory: "the second one"');
  r = say(m2, 'no thanks');
  ok(/anything else/i.test(text(r)), 'memory: no');
  const m3 = newMemory();
  say(m3, 'what rooms do you have'); say(m3, 'yes please');
  ok(m3.flow === 'booking', 'memory: offer to book accepted');
  const m4 = newMemory(); say(m4, 'tell me about the hotel');
  ok(kinds(say(m4, 'yes')).includes('rooms'), 'memory: about -> yes -> rooms');
}
{
  for (const odd of ['', '   ', '???', 'asdkjh qwe', '😀', 'a'.repeat(900), '<script>alert(1)</script>', 'ok', 'hmm']) {
    const r = fresh(odd);
    ok(text(r).length > 5 && r.chips.length >= 2, `odd input "${odd.slice(0, 20)}"`);
    ok(!/<script/.test(text(r)), `no echo of html "${odd.slice(0, 20)}"`);
  }
  ok(fresh('asdkjh qwe').intent === 'fallback', 'gibberish -> fallback');
  ok(/عذراً|معذرت|क्षमा|Maazrat/.test(text(fresh('خردل وبصل'))), 'fallback in Arabic');
  ok(/مرحب|أهلاً/.test(text(fresh('مرحبا'))), 'greeting answered in Arabic');
  ok(/स्वागत/.test(text(fresh('नमस्ते'))), 'greeting answered in Hindi');
  ok(/Shukriya/.test(text(fresh('shukriya'))), 'thanks answered in Roman Urdu');
}
// 8) every intent is reachable
const reached = new Set(INTENT_LIST.map((i) => fresh(i.examples[0]).intent));
ok(reached.size === INTENT_LIST.length, 'every intent is reachable', `${reached.size}/${INTENT_LIST.length}`);

console.log(`Intents: ${INTENT_LIST.length}, example sentences: ${examples}`);
console.log(`Checks passed: ${pass}, failed: ${fail}`);
if (fail) { console.log(`\nFAILED:\n- ${failures.join('\n- ')}`); process.exit(1); }
console.log('All good.');
