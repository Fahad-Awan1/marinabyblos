// Understanding what a guest typed: no API, no AI, just careful rules.
// Pure functions (no DOM) so they can be tested in Node: scripts/test-chat.mjs

/* ---------- normalising and matching ---------- */
export const norm = (s) => String(s).toLowerCase()
  .normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[’'`´]/g, '')
  .replace(/[^\p{L}\p{M}\p{N}\s/:.\-]/gu, ' ')
  .replace(/(^|\s)[.:/\-]+/g, '$1').replace(/[.:/\-]+(?=\s|$)/g, '')
  .replace(/\s+/g, ' ').trim();

const isLatin = (w) => /^[a-z0-9]+$/.test(w);

function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let min = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      min = Math.min(min, cur[j]);
    }
    if (min > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/**
 * Turns a list of keywords/phrases (any language) into something scoreOf can use.
 * "room^0.6" gives a weak word (weight 0.6). Longer phrases are tried first.
 */
export const compile = (words) => words.map((w) => {
  const [raw, wt] = String(w).split('^');
  const p = norm(raw);
  return { p, n: p.split(' ').length, latin: /^[a-z0-9 ]+$/.test(p), w: wt ? Number(wt) : 1 };
}).filter((x) => x.p).sort((a, b) => b.n - a.n || b.p.length - a.p.length);

// a typed word matches a keyword word if equal, plural/singular, or one letter off (two for long words)
function same(t, w, minLen = 5) {
  if (t === w || t === `${w}s` || w === `${t}s`) return true;
  if (!isLatin(t) || !isLatin(w) || w.length < minLen || t.length < 4) return false;
  const slack = w.length >= 9 ? 2 : 1;
  return lev(t, w, slack) <= slack;
}

/**
 * How well a normalised text matches a compiled keyword list. A phrase hit counts its word count
 * (times its weight); a spelling slip counts 0.9. A typed word is only counted once.
 */
export function scoreOf(compiled, n, tokens) {
  const padded = ` ${n} `;
  const used = new Set();
  const mark = (w) => { used.add(w); used.add(`${w}s`); if (w.endsWith('s')) used.add(w.slice(0, -1)); };
  const pending = [];
  let s = 0;
  for (const c of compiled) {
    const words = c.p.split(' ');
    if (words.every((w) => used.has(w))) continue;
    if (padded.includes(` ${c.p} `) || padded.includes(` ${c.p}s `) || (c.p.endsWith('s') && padded.includes(` ${c.p.slice(0, -1)} `))) {
      s += c.n * c.w;
      words.forEach(mark);
    } else if (c.latin) pending.push(c);
  }
  for (const c of pending) {
    const words = c.p.split(' ');
    for (let i = 0; i + words.length <= tokens.length; i++) {
      if (words.every((w, k) => !used.has(tokens[i + k]) && same(tokens[i + k], w, words.length > 1 ? 6 : 5))) {
        s += 0.9 * c.n * c.w;
        words.forEach((_, k) => mark(tokens[i + k]));
        break;
      }
    }
  }
  return s;
}

/* ---------- language (only used for the short polite lines) ---------- */
const ROMAN_URDU = new Set(['kya', 'hai', 'hain', 'kaise', 'kese', 'kaisa', 'kahan', 'kidhar', 'kitne', 'kitna', 'ka', 'ki', 'ke', 'ko', 'mujhe', 'mjhe', 'chahiye', 'chahie', 'karna', 'karo', 'kar', 'batao', 'bataiye', 'bataye', 'shukriya', 'shukria', 'kamra', 'kamre', 'nahi', 'nahin', 'aap', 'ap', 'tum', 'hum', 'main', 'mein', 'raat', 'kal', 'aaj', 'parso', 'khana', 'dikhao', 'dikhaye', 'dikhaiye', 'wala', 'wali', 'bohat', 'bahut', 'acha', 'theek', 'thik', 'madad', 'jaana', 'rehna', 'rahna', 'lagega', 'milega', 'hoga', 'sakte', 'sakta', 'sakti']);
export function detectLang(raw) {
  const t = String(raw);
  if (/[ऀ-ॿ]/.test(t)) return 'hi';
  if (/[؀-ۿ]/.test(t)) return /[ٹڈڑںےہھگچپ]/.test(t) ? 'ur' : 'ar';
  const hits = norm(t).split(' ').filter((w) => ROMAN_URDU.has(w)).length;
  return hits >= 2 || (hits === 1 && norm(t).split(' ').length <= 3 && /\b(shukri|kaise|kese|kahan|kitne|batao|chahiye)/.test(norm(t))) ? 'rur' : 'en';
}

/* ---------- numbers ---------- */
const WORDNUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, ek: 1, do: 2, teen: 3, char: 4, chaar: 4, panch: 5, paanch: 5 };
const NUMRE = `\\d{1,2}|${Object.keys(WORDNUM).join('|')}`;
const num = (w) => (/^\d+$/.test(w) ? Number(w) : WORDNUM[w]);

/* ---------- dates ---------- */
const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const nightsBetween = (a, b) => Math.round((parseIso(b) - parseIso(a)) / 86400000);

const MON = 'january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec';
const MON_IDX = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const monthIndex = (w) => MON_IDX[w.slice(0, 3)];
const WEEKDAY = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
const ORD = '(?:st|nd|rd|th)?';

function mkDate(day, month, year, today) {
  if (!(day >= 1 && day <= 31 && month >= 0 && month <= 11)) return null;
  const y = year ? (year < 100 ? 2000 + year : year) : today.getFullYear();
  let dt = new Date(y, month, day);
  if (dt.getMonth() !== month) return null;
  if (!year && dt < today) { dt = new Date(y + 1, month, day); if (dt.getMonth() !== month) return null; }
  return dt;
}

/**
 * Finds stay dates in a normalised text.
 * Returns { checkin, checkout, nights, checkoutOnly } (ISO strings, any may be missing).
 */
export function parseDates(t, now = new Date()) {
  const today = startOfDay(now);
  let s = ` ${t} `;
  const found = [];
  let nights = null;
  let weekend = false;
  const eat = (re, build) => {
    s = s.replace(re, (...a) => {
      const ok = build(a, a[a.length - 2]);
      return ok ? ' '.repeat(a[0].length) : a[0];
    });
  };
  const push = (pos, dt) => found.push({ pos, dt });

  // a range of nights: "2-3 nights"
  eat(new RegExp(`\\b(\\d{1,2})\\s*(?:-|to)\\s*(\\d{1,2})\\s*(?:nights?|days?)\\b`, 'g'), (a) => { nights = Number(a[2]); return true; });
  // "12-15 dec", "12 to 15 december"
  eat(new RegExp(`\\b(\\d{1,2})${ORD}\\s*(?:-|to|till|until|through|thru|se|tak)\\s*(\\d{1,2})${ORD}\\s*(?:of\\s+)?(${MON})\\b(?:\\s+(\\d{4}))?`, 'g'), (a, o) => {
    const m = monthIndex(a[3]);
    const x = mkDate(+a[1], m, a[4] && +a[4], today);
    const y = mkDate(+a[2], m, a[4] && +a[4], today);
    if (!x || !y || y <= x) return false;
    push(o, x); push(o + 1, y);
    return true;
  });
  eat(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g, (a, o) => { const dt = mkDate(+a[3], +a[2] - 1, +a[1], today); if (dt) push(o, dt); return !!dt; });
  eat(new RegExp(`\\b(\\d{1,2})${ORD}\\s*(?:of\\s+)?(${MON})\\b(?:\\s+(\\d{4}))?`, 'g'), (a, o) => { const dt = mkDate(+a[1], monthIndex(a[2]), a[3] && +a[3], today); if (dt) push(o, dt); return !!dt; });
  eat(new RegExp(`\\b(${MON})\\s+(\\d{1,2})(?!\\d)${ORD}\\b(?:\\s*,?\\s*(\\d{4}))?`, 'g'), (a, o) => { const dt = mkDate(+a[2], monthIndex(a[1]), a[3] && +a[3], today); if (dt) push(o, dt); return !!dt; });
  eat(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?(?!\d)/g, (a, o) => { const dt = mkDate(+a[1], +a[2] - 1, a[3] && +a[3], today); if (dt) push(o, dt); return !!dt; });

  // relative days
  eat(/\b(?:day after tomorrow|parso)\b/g, (a, o) => { push(o, addDays(today, 2)); return true; });
  eat(/\b(?:tomorrow|tmrw|tomorow|tommorow|kal)\b/g, (a, o) => { push(o, addDays(today, 1)); return true; });
  eat(/\b(?:today|tonight|aaj)\b/g, (a, o) => { push(o, today); return true; });
  eat(new RegExp(`\\b(?:in|after)\\s+(${NUMRE})\\s+days?\\b`, 'g'), (a, o) => { push(o, addDays(today, num(a[1]))); return true; });
  eat(/\bnext week\b/g, (a, o) => { push(o, addDays(today, 7)); return true; });
  eat(/\b(?:this |coming )?weekend\b/g, (a, o) => { weekend = true; push(o, addDays(today, (5 - today.getDay() + 7) % 7)); return true; });
  eat(new RegExp(`\\b(?:(this|next|coming|on)\\s+)?(${Object.keys(WEEKDAY).join('|')})\\b`, 'g'), (a, o) => {
    let diff = (WEEKDAY[a[2]] - today.getDay() + 7) % 7;
    if (diff === 0 && a[1] !== 'this' && a[1] !== 'on') diff = 7;
    push(o, addDays(today, diff));
    return true;
  });

  // how long
  const nr = s.match(new RegExp(`\\b(${NUMRE})\\s*(?:nights?|raat|raatein|raaten|din|days?)\\b`));
  if (nr) nights = num(nr[1]);
  else if (/\b(?:for|a|one|1|ek)\s+week\b/.test(s)) nights = 7;
  else if (/\bovernight\b/.test(s)) nights = 1;
  if (nights == null && weekend) nights = 2;

  found.sort((a, b) => a.pos - b.pos);
  const out = { nights: nights || null };
  const [d1, d2] = found.map((f) => f.dt);
  if (d1 && d2) {
    const [a, b] = d2 > d1 ? [d1, d2] : [d2, d1];
    if (b > a) { out.checkin = iso(a); out.checkout = iso(b); out.nights = nightsBetween(out.checkin, out.checkout); }
  } else if (d1) {
    const leaving = /\b(?:check ?out|checking out|leave|leaving|depart|departing)\b/.test(t) && !/\b(?:check ?in|checking in|arrive|arriving|from)\b/.test(t);
    if (leaving) { out.checkout = iso(d1); out.checkoutOnly = true; } else {
      out.checkin = iso(d1);
      if (nights) out.checkout = iso(addDays(d1, nights));
    }
  }
  return out;
}

/* ---------- guests ---------- */
/** Finds adults / children / rooms / total guests in a normalised text. Missing values stay undefined. */
export function parseGuests(t) {
  const g = {};
  const kids = t.match(new RegExp(`\\b(${NUMRE})\\s*(?:kids?|child|children|bachay|bachche|bacche|bacha|babies|baby|infants?|toddlers?)\\b`));
  if (kids) g.children = num(kids[1]);
  const adults = t.match(new RegExp(`\\b(${NUMRE})\\s*(?:adults?|people|persons?|guests?|pax|members?|ppl|jana|log|travell?ers?|friends)\\b`));
  if (adults && !(/^(a|an)$/.test(adults[1]))) g.adults = num(adults[1]);
  const STRICT = NUMRE.replace('|a|an|', '|'); // "we are a couple" must not mean one guest
  const total = t.match(new RegExp(`\\b(?:family|group|party|team)\\s+of\\s+(${STRICT})\\b`)) || t.match(new RegExp(`\\b(?:we are|we r|there are|there will be|hum)\\s+(${STRICT})\\b`)) || t.match(new RegExp(`\\b(${STRICT})\\s+of us\\b`));
  if (total) { g.total = num(total[1]); if (g.adults == null) g.adults = g.total - (g.children || 0); }
  if (g.adults == null && /\b(?:couple|honeymoon|wife|husband|partner|girlfriend|boyfriend|anniversary)\b/.test(t)) g.adults = 2;
  if (g.adults == null && /\b(?:solo|alone|myself|just me|only me|single traveller|single traveler)\b/.test(t)) g.adults = 1;
  const rooms = t.match(new RegExp(`\\b(${NUMRE})\\s*rooms?\\b`));
  if (rooms) g.rooms = num(rooms[1]);
  if (g.adults != null && g.adults < 1) delete g.adults;
  return g;
}

/** "under 600", "below AED 700", "600 aed", "budget 650". */
export function parseBudget(t) {
  const m = t.match(/\b(?:under|below|less than|within|upto|up to|max|maximum|budget(?: of| is)?|around|about|under aed|tak|se kam)\s*(?:aed|dhs|dirhams?)?\s*(\d{3,5})\b/) || t.match(/\b(\d{3,5})\s*(?:aed|dhs|dirhams?)\b/);
  return m ? Number(m[1]) : null;
}

/** "the first one", "second", "last" → index into a list of n things (or null). */
export function ordinalPick(t, n) {
  if (!n) return null;
  const m = [[/\b(?:first|1st|pehla|pehli)\b/, 0], [/\b(?:second|2nd|doosra|dusra)\b/, 1], [/\b(?:third|3rd|teesra)\b/, 2], [/\b(?:fourth|4th|chautha)\b/, 3], [/\b(?:last|akhri|aakhri)\b/, n - 1]].find(([re]) => re.test(t));
  return m && m[1] < n ? m[1] : null;
}

/* ---------- short lines in the guest's language ---------- */
export const LOCAL = {
  greeting: {
    ar: 'أهلاً وسهلاً بكم في فندق مارينا بيبلوس! كيف يمكنني مساعدتكم؟',
    ur: 'مرینا بائیبلوس ہوٹل میں خوش آمدید! بتائیے، آپ کی کیا مدد کی جا سکتی ہے؟',
    hi: 'मरीना बिब्लोस होटल में आपका स्वागत है! बताइए, आपकी क्या मदद की जा सकती है?',
    rur: 'Marina Byblos Hotel mein khush aamdeed! Bataiye, aap ki kya madad ki ja sakti hai?',
  },
  thanks: {
    ar: 'شكراً لكم! يسعدنا خدمتكم.',
    ur: 'شکریہ! آپ کی خدمت ہمارے لیے خوشی کی بات ہے۔',
    hi: 'धन्यवाद! आपकी सेवा करके खुशी हुई।',
    rur: 'Shukriya! Aap ki khidmat humare liye khushi ki baat hai.',
  },
  bye: {
    ar: 'مع السلامة! نتطلع لاستضافتكم في دبي مارينا.',
    ur: 'خدا حافظ! دبئی مرینا میں آپ کا انتظار رہے گا۔',
    hi: 'अलविदा! दुबई मरीना में आपके स्वागत की प्रतीक्षा रहेगी।',
    rur: 'Khuda hafiz! Dubai Marina mein aap ka intezar rahega.',
  },
  fallback: {
    ar: 'عذراً، هذه المعلومة غير متوفرة لدي.',
    ur: 'معذرت، یہ معلومات میرے پاس موجود نہیں۔',
    hi: 'क्षमा करें, यह जानकारी मेरे पास नहीं है।',
    rur: 'Maazrat, yeh maloomat mere paas maujood nahi.',
  },
  howareyou: {
    ar: 'أنا بخير، شكراً! كيف يمكنني مساعدتكم؟',
    ur: 'میں ٹھیک ہوں، شکریہ! بتائیے، کیا مدد چاہیے؟',
    hi: 'मैं ठीक हूँ, धन्यवाद! बताइए, क्या मदद चाहिए?',
    rur: 'Main theek hoon, shukriya! Bataiye, kya madad chahiye?',
  },
};
