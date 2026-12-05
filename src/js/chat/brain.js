// The concierge chat's brain: hard-coded answers, NO API. Every reply is written here from the hotel facts in knowledge.js.
//
//   respond(text, memory, now) -> { intent, events, chips, mem }
//
// events: { t:'text', text } | { t:'rooms', items } | { t:'venues', items } | { t:'book', stay, nights }
// To plug in a real AI later, replace this one function with one that calls an API and returns the same shape.
import { HOTEL, CONTACT, LINKS, ROOMS, DINING, FACILITIES, OFFERS, NEARBY, ROOM_AMENITIES, GUEST_FEEDBACK } from './knowledge.js';
import { norm, compile, scoreOf, detectLang, parseDates, parseGuests, parseBudget, ordinalPick, iso, parseIso, addDays, nightsBetween, LOCAL } from './understand.js';

/* ---------- pieces used in many answers ---------- */
const TEL = `[${CONTACT.reservationsPhone}](tel:+97144488222)`;
const WA = `[WhatsApp ${CONTACT.whatsapp}](${CONTACT.whatsappLink})`;
const MAIL = `[${CONTACT.email}](mailto:${CONTACT.email})`;
const TEAM = `Our reservations team will gladly help: ${TEL}, ${WA} or ${MAIL}.`;
const ASK = (what) => `I'm sorry, I don't have ${what}; the hotel hasn't published it and I don't want to guess. ${TEAM}`;

const R = (id) => ROOMS.find((r) => r.id === id);
const V = (id) => DINING.find((d) => d.id === id);
const priceOf = (r) => (r.priceFrom ? `from AED ${r.priceFrom} per night` : 'starting rate shown on the booking page');
const roomLine = (r) => `- **${r.name}** (${r.view}): ${r.size}, ${r.sleeps}, ${r.bed}; ${priceOf(r)}`;
const pubRoom = (r) => ({ id: r.id, name: r.name, view: r.view, size: r.size, sleeps: r.sleeps, bed: r.bed, priceFrom: r.priceFrom, photo: r.photo, alt: r.alt });
const pubVenue = (d) => ({ id: d.id, tag: d.tag, name: d.name, kind: d.kind, hours: d.hours, text: d.text.split('. ')[0].replace(/\.$/, '') + '.', photo: d.photo, link: d.link ? { label: d.linkLabel || 'Website', href: d.link } : null });
const roomsEv = (ids) => ({ t: 'rooms', items: ids.map((id) => pubRoom(R(id))) });
const venuesEv = (ids) => ({ t: 'venues', items: ids.map((id) => pubVenue(V(id))) });

const CHIPS = {
  main: ['Show me your rooms', 'Restaurants & bars', 'Pool, spa & gym', 'Help me book a stay', 'Where are you located?'],
  afterRooms: ['Compare prices', 'Family of 4', 'Book a stay', 'Restaurants & bars'],
  afterRoom: ['Book this stay', 'Compare prices', 'Show me your rooms'],
  afterDining: ['Breakfast timings', 'Nightlife', 'Room service', 'Book a stay'],
  afterFacilities: ['Pool, spa & gym', 'Restaurants & bars', 'Show me your rooms', 'Book a stay'],
  afterLocation: ['What is nearby?', 'Contact the hotel', 'Show me your rooms', 'Book a stay'],
  contact: ['Show me your rooms', 'Help me book a stay', 'Restaurants & bars'],
  afterBooking: ['Show me your rooms', 'Change my dates', 'Restaurants & bars'],
};

/* ---------- memory (one per chat) ---------- */
export const newMemory = () => ({ flow: null, stay: {}, lastRooms: [], lastRoom: null, bookRoom: null, offer: null, turns: 0 });

/* ---------- things a guest may point at ---------- */
const ROOM_WORDS = {
  deluxe: compile(['deluxe', 'deluxe room', 'marina view room', 'marina view', 'dulux']),
  standard: compile(['standard', 'standard room', 'basic room', 'twin room', 'double room']),
  junior: compile(['junior', 'junior suite']),
  executive: compile(['executive', 'executive suite', 'exec suite']),
};
const VENUE_WORDS = {
  'captains-table': compile(['captains table', 'captain table', 'captains', 'captain', 'continental', 'buffet']),
  'nell-gwynne': compile(['nell gwynne', 'nell', 'gwynne', 'british pub', 'english pub', 'pub', 'darts', 'pool table', 'british food']),
  skybar: compile(['skybar', 'sky bar', 'skybar on 10', 'rooftop bar', 'pool bar', '10th floor']),
  'aqua-marina': compile(['aqua marina', 'aqua', 'outdoor terrace', 'terrace', 'starlit']),
  amadeus: compile(['amadeus', 'night club', 'nightclub', 'club', 'clubbing', 'disco', 'dj']),
};
function entity(table, n, tokens) {
  let best = null; let top = 0;
  for (const [id, words] of Object.entries(table)) { const s = scoreOf(words, n, tokens); if (s > top) { top = s; best = id; } }
  return best;
}

/* ---------- booking: ask for what is missing, then hand over a link ---------- */
const fmt = (isoDay) => parseIso(isoDay).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function advanceBooking(ctx, started) {
  const { mem, now, n } = ctx;
  const s = mem.stay;
  const d = parseDates(n, now);
  const g = parseGuests(n);
  const bare = /^\d{1,2}$/.test(n) ? Number(n) : null;
  const info = !!(d.checkin || d.checkout || d.nights || g.adults != null || g.children != null || g.rooms || bare != null);
  if (!started && /\b(?:cancel|never mind|nevermind|forget it|stop|not now|leave it)\b/.test(n)) { mem.flow = null; return { text: 'No problem, I have left the booking for now. Anything else I can help you with?', chips: CHIPS.main }; }
  if (!info && !started) return null;

  if (ctx.room) mem.bookRoom = ctx.room;
  else if (started && /\b(?:it|this|that|this one|that one)\b/.test(n) && mem.lastRoom) mem.bookRoom = mem.lastRoom;
  if (started && /\b(?:change|different|another|modify|other)\b/.test(n)) { delete s.checkin; delete s.checkout; }

  const needGuests = s.adults == null;
  const needNights = !!s.checkin && !s.checkout;
  if (d.checkin) s.checkin = d.checkin;
  if (d.checkout) s.checkout = d.checkout;
  if (d.nights && s.checkin && !d.checkout) s.checkout = iso(addDays(parseIso(s.checkin), d.nights));
  if (bare != null && !d.checkin) { if (needNights) s.checkout = iso(addDays(parseIso(s.checkin), bare)); else if (needGuests) s.adults = bare; }
  if (g.adults != null) s.adults = g.adults;
  if (g.children != null) s.children = g.children;
  if (g.rooms) s.rooms = g.rooms;

  const todayIso = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  if (s.checkin && s.checkin < todayIso) { delete s.checkin; delete s.checkout; return { text: 'That date has already passed. Which dates would you like to stay? For example "12-15 Dec" or "tomorrow for 2 nights".', chips: ['Tomorrow for 2 nights', 'This weekend', 'Next Friday, 3 nights'] }; }
  if (s.checkin && s.checkout && s.checkout <= s.checkin) { delete s.checkout; return { text: 'Check-out must be after check-in. How many nights would you like to stay?', chips: ['1 night', '2 nights', '3 nights', 'A week'] }; }
  if (s.checkin && s.checkout && nightsBetween(s.checkin, s.checkout) > 30) { delete s.checkout; return { text: `Online booking is limited to 30 nights. For a longer stay, ${TEAM}`, chips: CHIPS.contact }; }
  if (s.adults != null && s.adults > 8) { delete s.adults; return { text: `Online booking takes up to 8 adults. For larger groups, ${TEAM}`, chips: CHIPS.contact }; }

  mem.flow = 'booking';
  if (!s.checkin && s.adults == null) return { text: 'I would be glad to help you book. Which dates would you like to stay, and how many guests?', chips: ['Tomorrow for 2 nights', 'This weekend, 2 adults', 'Family of 4, next Friday for 3 nights'] };
  if (!s.checkin) return { text: `${plural(s.adults, 'adult')}${s.children ? ` and ${plural(s.children, 'child').replace('childs', 'children')}` : ''}, lovely. Which dates would you like to stay?`, chips: ['Tomorrow for 2 nights', 'This weekend', 'Next Friday, 3 nights'] };
  if (!s.checkout) return { text: `Check-in on **${fmt(s.checkin)}**. How many nights would you like to stay?`, chips: ['1 night', '2 nights', '3 nights', 'A week'] };
  if (s.adults == null) return { text: `**${fmt(s.checkin)} → ${fmt(s.checkout)}** (${plural(nightsBetween(s.checkin, s.checkout), 'night')}). How many guests will be staying?`, chips: ['2 adults', 'Couple', 'Family of 4', 'Solo traveller'] };

  const guests = s.adults + (s.children || 0);
  let rooms = Math.max(s.rooms || 1, Math.ceil(guests / 4));
  const bumped = rooms > (s.rooms || 1);
  const stay = { checkin: s.checkin, checkout: s.checkout, adults: s.adults, children: s.children || 0, rooms };
  const nights = nightsBetween(s.checkin, s.checkout);
  const room = mem.bookRoom && R(mem.bookRoom);
  mem.flow = null;
  mem.lastStay = stay;
  return {
    text: `Lovely. Here is your stay: **${fmt(stay.checkin)} → ${fmt(stay.checkout)}** (${plural(nights, 'night')}), ${plural(stay.adults, 'adult')}${stay.children ? `, ${plural(stay.children, 'child').replace('childs', 'children')}` : ''}, ${plural(rooms, 'room')}.${bumped ? ` A room sleeps at most 4, so I have set ${rooms} rooms.` : ''}${room ? ` You will choose the ${room.name} on the booking page.` : ''}\n\nThe booking page shows live availability and the final rate.`,
    events: [{ t: 'book', stay, nights }],
    chips: CHIPS.afterBooking,
  };
}

/* ---------- small helpers for answers ---------- */
function forGuests(total) {
  if (total <= 2) return { ids: ['deluxe', 'standard', 'junior'], text: 'For two guests the **Deluxe Room** (Marina view, from AED 500) is a lovely choice, the Standard Room works well too, and the Junior Suite gives you extra space.' };
  if (total === 3) return { ids: ['deluxe', 'junior', 'standard'], text: 'For three guests the **Deluxe Room** and the **Junior Suite** both sleep up to 3. The Standard Room takes 2 adults and 1 child.' };
  if (total === 4) return { ids: ['executive'], text: 'For four guests the **Executive Suite** (65 m², king bed and sofa bed, from AED 700) is the one: it sleeps up to 4.' };
  if (total <= 8) return { ids: ['executive', 'junior'], text: `A room sleeps at most 4, so ${total} guests need at least ${Math.ceil(total / 4)} rooms. The Executive Suite takes 4 guests and the Junior Suite 3. For connecting rooms, ${TEAM}` };
  return { ids: [], text: `For a group of ${total}, ${TEAM}` };
}
const venueText = (d) => `**${d.name}** (${d.kind}${d.cuisine ? `, ${d.cuisine} cuisine` : ''}${d.location ? `, ${d.location}` : ''}). ${d.text}\n\nOpen ${d.hours}.${d.contact ? ` ${d.contact}.` : ''}`;

// dates only start a booking when they clearly are dates ("24/7" is not one)
const STRONG_DATE = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(?:today|tomorrow|tonight|weekend|kal|aaj|parso|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\b\d{4}-\d{2}-\d{2}\b/;
const BOOKISH = /\b(?:book|booking|reserve|reservation|stay|staying|nights?|check ?in|availability|available|arrive|arriving|arrival|dates?)\b/;

/* ---------- the intents ---------- */
// words: keywords/phrases in several languages; examples: what the tests send; cap/mult tune the score.
const INTENTS = [];
const intent = (id, words, examples, reply, opts = {}) => INTENTS.push({ id, words: compile(words), examples, reply, ...opts });

/* small talk */
intent('greeting', ['hi', 'hello', 'hey', 'hii', 'hiya', 'good morning', 'good afternoon', 'good evening', 'salam', 'salaam', 'assalam o alaikum', 'assalamualaikum', 'assalam alaikum', 'aoa', 'namaste', 'namaskar', 'marhaba', 'hola', 'greetings', 'anyone there', 'are you there', 'مرحبا', 'السلام عليكم', 'اهلا', 'नमस्ते', 'हेलो', 'ہیلو', 'السلام علیکم', 'سلام'],
  ['hi', 'hello there', 'assalam o alaikum', 'good morning', 'marhaba', 'नमस्ते', 'are you there'],
  (c) => ({ text: LOCAL.greeting[c.lang] || `Hello and welcome to Marina Byblos Hotel! I'm your virtual concierge. I can show you our rooms, tell you about dining, the pool and spa, or help you start a booking. What would you like to know?`, chips: CHIPS.main }), { mult: 0.5 });
intent('howareyou', ['how are you', 'how r u', 'how are u', 'how do you do', 'whats up', 'wassup', 'kaise ho', 'kese ho', 'kaisa hai', 'aap kaise hain', 'ap kaise hain', 'kaise hain aap', 'كيف حالك', 'आप कैसे हैं', 'کیسے ہو', 'آپ کیسے ہیں'],
  ['how are you', 'kaise ho', 'aap kaise hain', 'how are you doing today'],
  (c) => ({ text: LOCAL.howareyou[c.lang] || `I'm very well, thank you for asking! How can I help you today?`, chips: CHIPS.main }), { mult: 0.9 });
intent('thanks', ['thanks', 'thank you', 'thank u', 'thankyou', 'thx', 'ty', 'cheers', 'much appreciated', 'appreciate it', 'shukriya', 'shukria', 'shukran', 'jazakallah', 'dhanyavad', 'dhanyawad', 'meherbani', 'شكرا', 'شكرا لك', 'धन्यवाद', 'शुक्रिया', 'شکریہ'],
  ['thanks', 'thank you so much', 'shukriya', 'شكرا', 'dhanyavad'],
  (c) => ({ text: LOCAL.thanks[c.lang] || `You're most welcome! Is there anything else I can help you with?`, chips: CHIPS.main }), { mult: 0.8 });
intent('bye', ['bye', 'goodbye', 'good bye', 'see you', 'see ya', 'take care', 'allah hafiz', 'khuda hafiz', 'khudahafiz', 'alvida', 'ma salama', 'thats all', 'nothing else', 'no more questions', 'talk later', 'good night', 'مع السلامة', 'अलविदा', 'خدا حافظ'],
  ['bye', 'goodbye', 'allah hafiz', "that's all", 'مع السلامة'],
  (c) => ({ text: LOCAL.bye[c.lang] || `Thank you for visiting Marina Byblos Hotel. We look forward to welcoming you to Dubai Marina!`, chips: CHIPS.main }), { mult: 0.8 });
intent('whoami', ['who are you', 'what are you', 'your name', 'whats your name', 'what is your name', 'are you a bot', 'are you a robot', 'are you human', 'are you real', 'are you ai', 'are you an ai', 'are you a person', 'is this a bot', 'aap kaun', 'tum kon', 'tum kaun ho', 'ap kon hain', 'who am i talking to', 'who am i chatting with'],
  ['who are you', "what's your name", 'are you a bot', 'are you human', 'tum kaun ho'],
  () => ({ text: `I'm the virtual concierge of Marina Byblos Hotel in Dubai Marina. I can help with rooms, dining, facilities, offers and starting a booking, and for anything I don't know I'll point you to our team.`, chips: CHIPS.main }), { mult: 1.2 });
intent('help', ['help', 'help me', 'what can you do', 'what do you do', 'how can you help', 'options', 'menu please', 'main menu', 'start', 'start over', 'madad', 'madad chahiye', 'kya kar sakte ho', 'kya kar sakti ho', 'مساعدة', 'मदद', 'مدد'],
  ['help', 'what can you do', 'main menu', 'madad chahiye', 'how can you help me'],
  () => ({ text: `Happy to help. I can:\n- show you our **rooms** and prices\n- tell you about **restaurants, bars** and room service\n- explain the **pool, spa, gym** and other facilities\n- share our **location**, what is nearby and how to reach us\n- tell you about **offers** and the loyalty club\n- prepare your **booking** link with your dates and guests\n\nWhat would you like to know?`, chips: CHIPS.main }), { mult: 0.9 });
intent('compliment', ['good', 'great', 'nice', 'awesome', 'amazing', 'wonderful', 'perfect', 'cool', 'excellent', 'love it', 'fantastic', 'brilliant', 'well done', 'impressive', 'superb', 'mashallah', 'wow', 'beautiful', 'lovely', 'acha', 'accha', 'bohat acha', 'zabardast'],
  ['great', 'awesome', 'wow', 'that is lovely', 'zabardast'],
  () => ({ text: `I'm glad you like it! Is there anything else I can help you with?`, chips: CHIPS.main }), { mult: 0.6 });
intent('abuse', ['stupid', 'idiot', 'useless', 'dumb', 'shut up', 'fuck', 'shit', 'bastard', 'rubbish bot', 'hate you', 'nonsense'],
  ['you are useless', 'stupid bot', 'shut up'],
  () => ({ text: `I'm sorry I wasn't helpful. I'd like to get this right: tell me what you need, or speak to our team directly. ${TEAM}`, chips: CHIPS.main }), { mult: 1.5 });

/* the hotel */
intent('about', ['about the hotel', 'about hotel', 'about leyen', 'about leven', 'tell me about the hotel', 'tell me about leyen', 'tell me about leven', 'what is leven', 'hotel overview', 'hotel info', 'hotel information', 'overview', 'what is leyen', 'star hotel', '4 star', 'four star', 'how many stars', 'star rating', 'introduce', 'describe the hotel', 'hotel ke bare mein', 'hotel ki maloomat', 'hotel kaisa hai'],
  ['tell me about the hotel', 'hotel overview', 'what is leyen', 'how many stars is it', 'hotel ke bare mein batao'],
  () => ({ text: `${HOTEL.intro}\n\nIt sits steps from Jumeirah Beach and The Walk at JBR, with a rooftop pool, Infinity Spa, five restaurants and bars, and a 24-hour front desk and concierge.\n\nWould you like to see the rooms?`, offer: 'rooms', chips: CHIPS.main }));
intent('byblos', ['byblos', 'marina byblos', 'marina by blos', 'is this marina byblos', 'formerly', 'old name', 'renamed', 'rebrand', 'marinabyblos', 'new name'],
  ['is this marina byblos', 'old name of the hotel', 'was it renamed'],
  () => ({ text: `Yes, it's the same hotel in Dubai Marina. You may still see the earlier "Marina Byblos Hotel" name on the booking engine, in email addresses and on some older web pages.`, chips: CHIPS.main }));
intent('reviews', ['review', 'reviews', 'rating', 'ratings', 'rated', 'tripadvisor', 'google rating', 'how good', 'is the hotel good', 'is it any good', 'feedback', 'what do guests say', 'guest reviews', 'testimonials', 'worth it', 'worth staying'],
  ['what are your reviews', 'google rating', 'is the hotel good', 'tripadvisor'],
  () => ({ text: `${GUEST_FEEDBACK.ratings}\n\n${GUEST_FEEDBACK.themes}\n\nRead more on [Tripadvisor](${LINKS.tripadvisor}) or leave your own [Google review](${LINKS.googleReview}).`, chips: CHIPS.main }));

/* rooms */
intent('rooms_count', ['how many rooms', 'number of rooms', 'total rooms', '182', 'kitne kamre', 'kitne rooms', 'how big is the hotel'],
  ['how many rooms do you have', 'number of rooms', 'kitne kamre hain'],
  () => ({ text: `We have **${HOTEL.rooms}** rooms and suites, all non-smoking, in four types: Standard Room, Deluxe Room, Junior Suite and Executive Suite.`, chips: CHIPS.afterRooms, offer: 'rooms' }), { mult: 1.5 });
intent('rooms_all', ['rooms', 'room', 'room types', 'room options', 'types of rooms', 'accommodation', 'accommodations', 'suites', 'suite', 'kamre', 'kamra', 'kamray', 'ghurfa', 'ghuraf', 'show rooms', 'show me rooms', 'available rooms', 'what rooms', 'which rooms', 'stay options', 'where to stay', 'room categories', 'غرف', 'غرفة', 'कमरे', 'कमरा', 'کمرے', 'کمرہ'],
  ['show me your rooms', 'what room types do you have', 'kamre dikhao', 'غرف', 'rooms'],
  (c) => { c.mem.lastRooms = ROOMS.map((r) => r.id); return { text: `We have four room types. Swipe through them below: a card opens that room on our website, and **Book** takes you to live availability.`, events: [roomsEv(ROOMS.map((r) => r.id))], chips: CHIPS.afterRooms, offer: 'book' }; }, { mult: 0.8 });
intent('room_specific', ['deluxe', 'deluxe room', 'marina view room', 'dulux', 'standard', 'standard room', 'junior', 'junior suite', 'executive', 'executive suite', 'exec suite', 'details', 'tell me about the'],
  ['tell me about the deluxe room', 'junior suite', 'executive suite details', 'standard room'],
  (c) => {
    const r = R(c.room);
    if (!r) return null;
    c.mem.lastRoom = r.id; c.mem.lastRooms = [r.id];
    return { text: `**${r.name}** (${r.view}): ${r.size}, ${r.sleeps}, ${r.bed}. It is ${priceOf(r)}.\n\n${r.note}\n\nWould you like to book it?`, events: [roomsEv([r.id])], chips: CHIPS.afterRoom, offer: 'book' };
  }, { cap: 1 });
intent('compare', ['compare', 'comparison', 'difference', 'differences', 'difference between', 'versus', 'vs', 'which is better', 'compare rooms', 'compare prices', 'all prices', 'price list', 'rate list'],
  ['compare the rooms', 'what is the difference between the rooms', 'compare prices', 'price list'],
  (c) => { c.mem.lastRooms = ROOMS.map((r) => r.id); return { text: `Here are the four side by side:\n${ROOMS.map(roomLine).join('\n')}\n\nThe booking page shows the live rate for your dates.`, chips: ['Family of 4', 'Show me your rooms', 'Book a stay'], offer: 'book' }; }, { mult: 1.3 });
intent('capacity', ['family', 'families', 'family of', 'group of', 'party of', 'sleeps', 'how many people', 'how many guests', 'how many persons', 'max guests', 'maximum guests', 'capacity', 'occupancy', 'accommodate', 'we are', 'people', 'persons', 'adults', 'friends', 'couple^1.5', 'solo^1.5', 'alone', 'honeymoon', 'log hain', 'parivar', 'room for two', 'room for 2', 'room for a couple'],
  ['we are 4 people', 'family of 5', 'how many people can stay in a room', 'room for a couple', 'solo traveller'],
  (c) => {
    const g = parseGuests(c.n);
    const total = g.total ?? ((g.adults || 0) + (g.children || 0));
    if (!total) return { text: `Our rooms sleep:\n${ROOMS.map((r) => `- ${r.name}: ${r.sleeps.toLowerCase()}`).join('\n')}\n\nTell me how many of you are travelling and I'll suggest the best fit.`, chips: ['2 adults', 'Family of 4', 'Group of 6'], events: [roomsEv(ROOMS.map((r) => r.id))] };
    const f = forGuests(total);
    c.mem.lastRooms = f.ids;
    return { text: f.text, events: f.ids.length ? [roomsEv(f.ids)] : [], chips: CHIPS.afterRoom, offer: 'book' };
  }, { mult: 0.8 });
intent('recommend', ['recommend', 'recommendation', 'suggest', 'suggestion', 'which room', 'which one', 'best room for', 'help me choose', 'help me pick', 'confused', 'not sure which', 'guide me', 'advice', 'what should i choose', 'what do you recommend', 'kaun sa room', 'konsa room', 'kaunsa room', 'konsa behtar'],
  ['which room do you recommend', 'help me choose a room', 'suggest a room', 'kaun sa room behtar hai'],
  (c) => { c.mem.lastRooms = ['deluxe', 'junior', 'executive']; return { text: `It depends on who is travelling:\n- **Couples:** the Deluxe Room, with a Marina view (from AED 500)\n- **Extra space:** the Junior Suite, 42 m² with a sofa bed (from AED 600)\n- **Families or four guests:** the Executive Suite, 65 m² (from AED 700)\n\nTell me how many guests and I'll narrow it down.`, events: [roomsEv(['deluxe', 'junior', 'executive'])], chips: ['2 adults', 'Family of 4', 'Group of 6'] }; }, { mult: 1.2 });
intent('budget', ['cheap^1.5', 'cheapest^2.5', 'budget', 'affordable', 'economical', 'economy', 'lowest price', 'low price', 'lowest rate', 'inexpensive', 'sasta', 'sasti', 'sasta room', 'kam price', 'kam qeemat', 'under', 'below', 'less than', 'within budget'],
  ['cheapest room', 'something under 600 aed', 'budget room', 'sasta room dikhao'],
  (c) => {
    const cap = parseBudget(c.n);
    if (cap) {
      const ok = ROOMS.filter((r) => r.priceFrom && r.priceFrom <= cap);
      if (!ok.length) return { text: `Our lowest published starting rate is **AED 500** per night (Deluxe Room), which is above AED ${cap}. The Standard Room's rate isn't published, so it's worth checking the booking page or asking reservations: ${TEAM}`, chips: CHIPS.contact };
      c.mem.lastRooms = ok.map((r) => r.id);
      return { text: `Within AED ${cap} per night (starting rates): ${ok.map((r) => `**${r.name}** from AED ${r.priceFrom}`).join(', ')}. The Standard Room's rate isn't published, so check the booking page for it.`, events: [roomsEv(ok.map((r) => r.id))], chips: CHIPS.afterRooms, offer: 'book' };
    }
    c.mem.lastRooms = ['deluxe'];
    return { text: `The lowest published starting rate is the **Deluxe Room** (Marina view) from **AED 500** per night. The Standard Room's rate isn't published, so the booking page shows what's available for your dates.`, events: [roomsEv(['deluxe'])], chips: CHIPS.afterRooms, offer: 'book' };
  }, { mult: 1.1 });
intent('largest', ['biggest', 'largest', 'best room', 'best suite', 'luxury', 'luxurious', 'premium', 'top room', 'most expensive', 'spacious', 'big room', 'bigger room', 'bara room', 'sab se bara', 'highest category', 'vip'],
  ['biggest room', 'what is your best suite', 'luxury room', 'sab se bara room'],
  (c) => { c.mem.lastRoom = 'executive'; c.mem.lastRooms = ['executive']; return { text: `Our largest is the **Executive Suite**: 65 m², a king bed and a sofa bed, sleeping up to 4, from AED 700 per night. Its living room has a sofa and dining table.`, events: [roomsEv(['executive'])], chips: CHIPS.afterRoom, offer: 'book' }; }, { mult: 1.2 });
intent('view', ['view', 'views', 'marina view', 'sea view', 'city view', 'balcony', 'window', 'high floor', 'floor', 'skyline', 'overlooking'],
  ['which room has a marina view', 'do you have a sea view', 'city view room', 'balcony'],
  (c) => {
    if (/\b(?:balcony|floor|sea|beach)\b/.test(c.n)) return { text: `The **Deluxe Room** is the one listed with a **Marina view**; the Standard Room, Junior Suite and Executive Suite have city views. ${ASK('details on balconies, floors or sea views')}`, chips: CHIPS.afterRooms };
    c.mem.lastRooms = ['deluxe'];
    return { text: `The **Deluxe Room** has a **Marina view** (from AED 500). The Standard Room, Junior Suite and Executive Suite have **city views**.`, events: [roomsEv(['deluxe'])], chips: CHIPS.afterRooms, offer: 'book' };
  }, { mult: 1.3 });
intent('bedrooms', ['2 bedroom', '2 bedrooms', 'two bedroom', 'two bedrooms', '3 bedroom', '3 bedrooms', 'three bedroom', 'three bedrooms', 'bedroom', 'bedrooms', 'apartment', 'apartments', 'villa', 'connecting', 'adjoining', 'interconnected', 'family suite', 'multi bedroom', 'multiple bedrooms'],
  ['do you have 2 bedroom rooms', '3 bedroom apartment', 'connecting rooms', 'family suite'],
  (c) => { c.mem.lastRooms = ['executive', 'junior']; return { text: `The hotel lists rooms and suites with one bedroom area each, so I don't have 2- or 3-bedroom units to offer. The closest are the **Executive Suite** (65 m², sleeps 4, with a king bed and a sofa bed) and the **Junior Suite** (42 m², sleeps 3); families can also book more than one room.\n\nFor connecting rooms, ${TEAM}`, events: [roomsEv(['executive', 'junior'])], chips: CHIPS.afterRooms }; }, { mult: 1.4 });
intent('beds', ['king', 'twin', 'double bed', 'single bed', 'single beds', 'sofa bed', 'bed type', 'bed types', 'beds', 'two beds', 'separate beds', 'king size'],
  ['do you have king beds', 'twin beds', 'sofa bed', 'what bed types'],
  () => ({ text: `Bed types by room:\n${ROOMS.map((r) => `- **${r.name}:** ${r.bed}`).join('\n')}`, chips: CHIPS.afterRooms }));
intent('room_amenities', ['room amenities', 'in the room^0.3', 'amenities in the room', 'amenities are in the room', 'in room', 'inside the room', 'amenities in room', 'tv', 'smart tv', 'minibar', 'mini bar', 'bathtub', 'bath tub', 'tea', 'coffee maker', 'toiletries', 'charging', 'charger', 'kettle', 'safe', 'hairdryer', 'hair dryer', 'iron', 'slippers', 'what is in the room', 'room facilities', 'room features', 'inside the room', 'air conditioning', 'ac', 'telephone'],
  ['what amenities are in the room', 'do rooms have a minibar', 'is there a bathtub', 'smart tv in room'],
  (c) => {
    const unlisted = /\b(?:safe|kettle|hair ?dryer|iron|slippers|air conditioning|ac)\b/.test(c.n);
    return { text: `The hotel lists these in-room amenities: ${ROOM_AMENITIES.join(', ')}.${unlisted ? `\n\nI don't have details on the item you asked about, so please confirm it with reservations: ${TEAM}` : ''}`, chips: CHIPS.afterRooms };
  });
intent('prices', ['price', 'prices', 'rate', 'rates', 'cost', 'costs', 'how much', 'tariff', 'charges', 'charge', 'per night', 'kitne ka', 'kitna', 'kimat', 'qeemat', 'paise', 'dirham', 'aed', 'dhs', 'expensive', 'fee', 'fees', 'قيمة', 'سعر', 'اسعار', 'कीमत', 'रेट', 'قیمت'],
  ['what are your prices', 'how much is a room', 'kimat kya hai', 'سعر الغرفة', 'price of the deluxe room'],
  (c) => {
    const id = c.room || (c.mem.lastRoom && /\b(?:it|this|that|one)\b/.test(c.n) ? c.mem.lastRoom : null);
    if (id) { const r = R(id); c.mem.lastRoom = id; return { text: `The **${r.name}** is ${priceOf(r)}. The booking page shows the exact rate for your dates.`, events: [roomsEv([id])], chips: CHIPS.afterRoom, offer: 'book' }; }
    c.mem.lastRooms = ROOMS.map((r) => r.id);
    return { text: `Starting rates per night:\n${ROOMS.map((r) => `- **${r.name}:** ${r.priceFrom ? `from AED ${r.priceFrom}` : 'rate shown on the booking page'}`).join('\n')}\n\nThe booking page shows the exact rate for your dates.`, chips: ['Show me your rooms', 'Any offers?', 'Book a stay'], offer: 'book' };
  }, { mult: 1.05 });

/* booking and policies */
intent('book', ['book', 'booking', 'reserve', 'reservation', 'reserving', 'availability', 'available', 'vacancy', 'vacancies', 'check availability', 'want to stay', 'looking to stay', 'i need a room', 'need a room', 'get a room', 'book now', 'kamra book', 'kamra chahiye', 'room chahiye', 'book karna', 'bukng', 'stay', 'change dates', 'change my dates', 'different dates', 'other dates', 'حجز', 'احجز', 'बुक', 'बुकिंग', 'بکنگ'],
  ['I want to book a room', 'check availability', 'kamra book karna hai', 'حجز', 'book a stay'],
  (c) => advanceBooking(c, true), { boost: (c) => { const d = parseDates(c.n, c.now); if (!(d.checkin || d.checkout)) return 0; return STRONG_DATE.test(c.n) || BOOKISH.test(c.n) ? 2 : 0; } });
intent('booking_manage', ['manage booking', 'my booking', 'modify booking', 'change booking', 'amend booking', 'change my booking', 'cancel booking', 'cancel my booking', 'cancel reservation', 'existing booking', 'booking reference', 'confirmation number', 'booking number', 'my reservation', 'reschedule'],
  ['cancel my booking', 'manage my booking', 'I want to modify my reservation', 'booking reference'],
  () => ({ text: `You can view or manage an existing booking online: [Manage my booking](${LINKS.manageBooking}). For changes the page doesn't allow, ${TEAM}`, chips: CHIPS.contact }), { mult: 1.4 });
intent('cancellation', ['cancellation', 'cancellation policy', 'refund', 'refundable', 'free cancellation', 'cancel policy', 'no show', 'no-show', 'non refundable'],
  ['what is the cancellation policy', 'is it refundable', 'free cancellation'],
  () => ({ text: ASK('the cancellation and refund terms here (they depend on the rate you choose)'), chips: CHIPS.contact }), { mult: 1.3 });
intent('payment', ['payment', 'pay', 'credit card', 'debit card', 'visa', 'mastercard', 'cash', 'deposit', 'advance payment', 'prepay', 'pay at hotel', 'pay later', 'payment methods', 'apple pay', 'installment'],
  ['what payment methods do you accept', 'do you take credit cards', 'can i pay at the hotel', 'deposit'],
  () => ({ text: ASK('the accepted payment methods or deposit rules'), chips: CHIPS.contact }), { mult: 1.2 });
intent('checkin', ['check in', 'checkin', 'check-in', 'check out', 'checkout', 'check-out', 'check in time', 'check out time', 'arrival time', 'departure time', 'early check in', 'early check-in', 'late check out', 'late check-out', 'late checkout', 'early arrival', 'what time can i check', 'timing to check'],
  ['what time is check in', 'check out time', 'can i get an early check in', 'late checkout'],
  (c) => {
    const flex = /\b(?:early|late)\b/.test(c.n);
    return { text: `Check-in is from **${HOTEL.checkIn}** and check-out is by **${HOTEL.checkOut}**. The front desk is open 24 hours.${flex ? `\n\n${ASK('early check-in or late check-out terms')}` : ''}`, chips: CHIPS.main };
  }, { mult: 1.2 });
intent('unpublished', [], [], null); // filled below from UNPUBLISHED

/* dining */
intent('dining_all', ['restaurants', 'restaurant', 'dining', 'dine', 'eat', 'eating', 'food', 'bars', 'bar', 'where to eat', 'places to eat', 'cafes', 'khana', 'khane', 'restaurant list', 'menu', 'menus', 'outlets', 'dinner options', 'hungry', 'مطعم', 'مطاعم', 'طعام', 'रेस्टोरेंट', 'खाना', 'کھانا', 'ریسٹورنٹ'],
  ['what restaurants do you have', 'where can I eat', 'khana kahan milega', 'مطاعم', 'bars'],
  () => ({ text: `We have five restaurants, bars and lounges, plus round-the-clock room service. Tap a card to see it on our website.`, events: [venuesEv(['captains-table', 'nell-gwynne', 'skybar', 'aqua-marina', 'amadeus'])], chips: CHIPS.afterDining }), { mult: 0.9 });
const venueIntent = (id, words, examples) => intent(`venue_${id}`, words, examples, () => ({ text: venueText(V(id)), events: [venuesEv([id])], chips: CHIPS.afterDining }), { mult: 1.1 });
venueIntent('captains-table', ['captains table', 'captain table', 'captains', 'captain', 'continental', 'buffet', 'all day dining', 'family restaurant'], ["tell me about Captain's Table", 'continental buffet', 'all day dining restaurant']);
venueIntent('nell-gwynne', ['nell gwynne', 'nell', 'gwynne', 'british pub', 'english pub', 'pub', 'darts', 'pool table', 'british food'], ['nell gwynne pub', 'is there a pub', 'do you have darts']);
venueIntent('skybar', ['skybar', 'sky bar', 'skybar on 10', 'rooftop bar', 'pool bar', '10th floor'], ['tell me about skybar', 'rooftop bar', 'sky bar timings']);
venueIntent('aqua-marina', ['aqua marina', 'aqua', 'outdoor terrace', 'terrace', 'starlit'], ['aqua marina', 'outdoor terrace', 'is there a terrace']);
venueIntent('amadeus', ['amadeus', 'night club', 'nightclub', 'club', 'clubbing', 'disco', 'dj'], ['tell me about amadeus', 'is there a night club', 'dj nights']);
intent('breakfast', ['breakfast', 'brunch', 'nashta', 'morning meal', 'فطور', 'नाश्ता', 'ناشتہ'],
  ['breakfast timings', 'when is breakfast served', 'nashta kab milta hai', 'فطور'],
  () => ({ text: `Breakfast is an international buffet at **Captain's Table** (ground floor), served daily **06:30–10:30** in a bright, welcoming setting.\n\n${ASK('whether breakfast is included in a room rate (it depends on the rate you choose)')}`, events: [venuesEv(['captains-table'])], chips: CHIPS.afterDining }), { mult: 1.2 });
intent('lunch_dinner', ['lunch', 'dinner', 'supper', 'dinner timing', 'lunch timing', 'dinner buffet', 'raat ka khana', 'dopahar ka khana', 'عشاء', 'غداء'],
  ['lunch timings', 'where can i have dinner', 'dinner buffet', 'raat ka khana'],
  () => ({ text: `**Captain's Table** serves lunch **12:00–15:30** and dinner **19:00–21:30** daily: à la carte and set menus, plus an indulgent dinner buffet. Reserve on ${CONTACT.captainsTablePhone}.`, events: [venuesEv(['captains-table'])], chips: CHIPS.afterDining }), { mult: 1.2 });
intent('coffee', ['coffee', 'cafe', 'café', 'chai', 'coffee shop', 'cappuccino', 'latte', 'croissant', 'pastry', 'قهوة', 'चाय', 'کافی', 'چائے'],
  ['is there a coffee shop', 'where can I get coffee', 'chai kahan milegi', 'cafe'],
  () => ({ text: `**Captain's Table** (ground floor) doubles as a cosy coffee shop through the day, good for casual meetings or a quick refreshment.`, events: [venuesEv(['captains-table'])], chips: CHIPS.afterDining }));
intent('room_service', ['room service', 'in room dining', 'in-room dining', 'order to room', 'food in room', 'food to room', 'order food to my room', '24 hour food', 'late night food', 'room mein khana'],
  ['do you have room service', 'in room dining', 'can I order food to my room', 'late night food'],
  () => ({ text: `Yes, room service is available **24 hours a day**; the menu is on the QR code in your room.`, chips: CHIPS.afterDining }), { mult: 1.4 });
intent('dietary', ['halal', 'vegetarian', 'vegan', 'gluten', 'allergy', 'allergies', 'allergic', 'kosher', 'jain', 'dietary', 'lactose', 'nut free', 'pork', 'special diet', 'veg'],
  ['is the food halal', 'vegetarian options', 'i have a nut allergy', 'vegan'],
  () => ({ text: ASK('the dietary options (halal, vegetarian, allergies)') + ` For food questions you can also call Captain's Table on ${CONTACT.captainsTablePhone}.`, chips: CHIPS.afterDining }), { mult: 1.3 });
intent('alcohol', ['alcohol', 'beer', 'wine', 'liquor', 'cocktail', 'cocktails', 'drinks', 'drink', 'spirits', 'whisky', 'whiskey', 'happy hour', 'licensed', 'licence', 'license', 'shisha', 'hookah', 'sheesha'],
  ['do you serve alcohol', 'cocktails', 'is there a happy hour', 'shisha'],
  () => ({ text: `For drinks we have **Skybar on 10** (rooftop pool bar), the **Nell Gwynne** British pub, **Aqua Marina** terrace and the **Amadeus** night club. ${ASK('the drinks menus, licensing or shisha details')}`, events: [venuesEv(['skybar', 'nell-gwynne', 'amadeus'])], chips: CHIPS.afterDining }));
intent('nightlife', ['nightlife', 'night life', 'party', 'parties', 'music', 'live music', 'live entertainment', 'dance', 'dancing', 'night out', 'late night', 'things to do at night', 'evening entertainment', 'entertainment'],
  ['what is the nightlife like', 'is there live music', 'where can we party', 'night out'],
  () => ({ text: `For an evening out: **Amadeus** night club (daily 19:00–03:00, live entertainment), **Aqua Marina** terrace (daily 19:00–06:00) and **Skybar on 10** (daily 19:00–23:00). The pub also has live entertainment.`, events: [venuesEv(['amadeus', 'aqua-marina', 'skybar'])], chips: CHIPS.afterDining }), { mult: 1.2 });
intent('sports', ['live sports', 'sports', 'football', 'soccer', 'cricket', 'match', 'big screen', 'premier league', 'world cup', 'watch the match', 'sports bar'],
  ['where can I watch the football match', 'live sports', 'sports bar', 'cricket match'],
  () => ({ text: `**Nell Gwynne** British pub shows live sports on big screens, with indoor and outdoor seating, pool and darts. It is open daily 08:00–03:00.`, events: [venuesEv(['nell-gwynne'])], chips: CHIPS.afterDining }), { mult: 1.3 });

/* facilities */
const facility = (name) => FACILITIES.find((f) => f.name.toLowerCase().includes(name));
intent('pool', ['pool', 'swimming pool', 'swimming', 'swim', 'rooftop pool', 'heated pool', 'lounger', 'loungers', 'tairaki', 'sunbathing', 'مسبح', 'पूल', 'پول'],
  ['is there a swimming pool', 'pool timings', 'is the pool heated', 'مسبح'],
  () => { const f = facility('pool'); return { text: `**Rooftop swimming pool**, open ${f.hours}. ${f.text}`, chips: CHIPS.afterFacilities }; });
intent('spa', ['spa', 'massage', 'massages', 'treatment', 'treatments', 'wellness', 'relax', 'relaxation', 'infinity spa', 'facial', 'sauna', 'steam', 'jacuzzi', 'therapist', 'body scrub', 'manicure', 'سبا', 'स्पा', 'اسپا'],
  ['do you have a spa', 'massage timings', 'infinity spa', 'sauna'],
  (c) => { const f = facility('spa'); return { text: `**Infinity Spa**, open ${f.hours}. ${f.text}${/\b(?:sauna|steam|jacuzzi|facial|scrub|manicure)\b/.test(c.n) ? `\n\n${ASK('details on that particular treatment')}` : ''}`, chips: CHIPS.afterFacilities }; });
intent('gym', ['gym', 'fitness', 'fitness centre', 'fitness center', 'workout', 'work out', 'exercise', 'treadmill', 'weights', 'cardio', 'health club', 'yoga', 'جيم', 'जिम', 'جم'],
  ['is there a gym', 'fitness centre', 'treadmill', 'جيم'],
  () => { const f = facility('fitness'); return { text: `**Fitness centre.** ${f.text}\n\n${ASK('the fitness centre opening hours')}`, chips: CHIPS.afterFacilities }; });
intent('meetings', ['meeting', 'meetings', 'conference', 'conference room', 'event', 'events', 'banquet', 'seminar', 'boardroom', 'wedding', 'weddings', 'function hall', 'hall', 'training', 'workshop', 'projector'],
  ['do you have a conference room', 'meeting room for 50 people', 'can I host a wedding', 'events'],
  (c) => { const f = facility('meetings'); return { text: `**Meetings & events.** ${f.text}${/\bwedding/.test(c.n) ? `\n\nFor weddings and larger events, ${TEAM}` : `\n\nFor bookings and quotes, ${TEAM}`}`, chips: CHIPS.contact }; });
intent('salon', ['salon', 'hair', 'haircut', 'ladies salon', 'beauty', 'tip top', 'hairdresser', 'blow dry', 'nails', 'parlour', 'parlor'],
  ['is there a salon', 'ladies salon timings', 'haircut', 'beauty parlour'],
  () => { const f = facility('salon'); return { text: `The **Tip Top ladies salon** is open ${f.hours}.`, chips: CHIPS.afterFacilities }; });
intent('wifi', ['wifi', 'wi-fi', 'wi fi', 'internet', 'wireless', 'broadband', 'واي فاي', 'वाईफाई', 'وائی فائی'],
  ['is there wifi', 'internet in the room', 'wifi password', 'واي فاي'],
  () => ({ text: `Yes, **free high-speed Wi-Fi** is available in every room.`, chips: CHIPS.afterFacilities }), { mult: 1.2 });
intent('parking', ['parking', 'valet', 'car park', 'garage', 'my car', 'park my car', 'bring my car', 'موقف', 'پارکنگ'],
  ['is there parking', 'valet parking', 'can I park my car', 'موقف سيارات'],
  () => ({ text: `**Valet parking** is offered at the hotel. ${ASK('the parking charges')}`, chips: CHIPS.afterFacilities }), { mult: 1.2 });
intent('facilities_all', ['facilities', 'amenities', 'services', 'what do you have', 'what facilities', 'what amenities', 'what services', 'services do you offer', 'services offered', 'activities', 'things to do', 'hotel facilities', 'hotel amenities', 'سہولیات', 'सुविधाएं'],
  ['what facilities do you have', 'hotel amenities', 'what services do you offer', 'things to do'],
  () => ({ text: `At the hotel:\n${FACILITIES.map((f) => `- **${f.name}**${f.hours ? ` (${f.hours})` : ''}`).join('\n')}\n\nAsk me about any of them for details.`, chips: CHIPS.afterFacilities }), { mult: 0.95 });
intent('concierge', ['concierge', 'front desk', 'reception', '24 hour', '24 hours', '24/7', '24x7', 'staff', 'help desk', 'opening hours of reception'],
  ['is the front desk open 24 hours', 'concierge services', 'reception', '24/7'],
  () => ({ text: `Our **front desk and concierge are open 24 hours**, every day. You can also call ${TEL} or reach us on ${WA}.`, chips: CHIPS.contact }), { mult: 1.1 });

/* location */
intent('location', ['location', 'address', 'where is', 'where are you', 'where is the hotel', 'map', 'directions', 'how to reach', 'how to get', 'how do i get', 'find you', 'kahan', 'kidhar', 'locate', 'google maps', 'maps', 'located', 'situated', 'dubai marina', 'موقع', 'عنوان', 'पता', 'कहाँ', 'پتہ', 'کہاں'],
  ['where are you located', "what's the address", 'hotel location', 'kahan hai hotel', 'عنوان الفندق'],
  () => ({ text: `We are at **${HOTEL.address}**, right in the heart of Dubai Marina.\n\n[Open in Google Maps](${HOTEL.map})\n\nWe are steps from Jumeirah Beach and The Walk at JBR, with DMCC Metro Station within easy walking distance.`, chips: CHIPS.afterLocation }), { mult: 0.9 });
intent('nearby', ['beach', 'jbr', 'jumeirah beach', 'the walk', 'mall', 'dubai marina mall', 'metro', 'dmcc', 'nearby', 'near', 'close to', 'walking distance', 'attractions', 'shopping', 'shops', 'media city', 'internet city', 'jafza', 'public transport', 'tram', 'around the hotel', 'neighbourhood', 'neighborhood', 'area'],
  ['what is nearby', 'how far is the beach', 'is the metro close', 'shopping nearby'],
  () => ({ text: `Around the hotel:\n${NEARBY.map((x) => `- ${x}`).join('\n')}`, chips: CHIPS.afterLocation }), { mult: 1.1 });
intent('pets', ['pet', 'pets', 'dog', 'dogs', 'cat', 'cats', 'pet friendly', 'pet-friendly', 'animal', 'puppy'],
  ['are pets allowed', 'can i bring my dog', 'pet friendly hotel', 'cats'],
  () => ({ text: `Pets are not allowed in the hotel, but the **outdoor seating area at Nell Gwynne** is pet-friendly, so you can dine there with your furry companion.`, chips: CHIPS.main }), { mult: 1.3 });
intent('smoking', ['smoke', 'smoking', 'non smoking', 'non-smoking', 'cigarette', 'cigar', 'vape', 'vaping', 'smoking room'],
  ['is smoking allowed', 'do you have smoking rooms', 'non smoking', 'can i vape'],
  () => ({ text: `All our rooms and suites are **non-smoking**.`, chips: CHIPS.main }), { mult: 1.3 });
intent('children', ['kids', 'kid', 'children', 'child', 'baby', 'babies', 'infant', 'toddler', 'family friendly', 'family-friendly', 'kids friendly', 'child policy', 'age limit', 'under 12', 'bachay', 'bachon', 'bacchon', 'أطفال', 'बच्चे', 'بچے'],
  ['can i bring kids', 'is it family friendly', 'children policy', 'bachon ke liye'],
  () => ({ text: `Families are welcome. Children under 12 can be added when you book online, and **Captain's Table** is a family-friendly restaurant. Rooms sleep 3 to 4 guests (the Executive Suite takes 4).\n\n${ASK('details on cots, extra beds or a kids club')}`, chips: ['Family of 4', 'Show me your rooms', 'Contact the hotel'] }));

/* offers and contact */
intent('offers', ['offer', 'offers', 'deal', 'deals', 'discount', 'discounts', 'promo', 'promotion', 'promotions', 'promo code', 'promotional code', 'coupon', 'package', 'packages', 'special offer', 'early bird', 'free night', '3 nights', 'three nights', 'celebration package', 'seasonal', 'sale', 'best rate', 'best price', 'member rate'],
  ['any offers', 'do you have discounts', 'early bird', 'book 3 nights get 1 free'],
  () => ({ text: `Current offers:\n${OFFERS.map((o) => `- **${o.name}**`).join('\n')}\n\nSee the details on the [offers page](${LINKS.offers}). You can enter a promotional code on the booking page. ${ASK('the terms of each offer')}`, chips: ['Loyalty club', 'Show me your rooms', 'Book a stay'] }), { mult: 1.1 });
intent('loyalty', ['loyalty', 'member', 'members', 'membership', 'join', 'sign up', 'signup', 'register', 'ten percent', 'points', 'rewards', 'loyalty club', 'mbh', 'member login', '10 percent', 'login', 'log in', 'account'],
  ['tell me about the loyalty club', 'how do i become a member', 'member discount', '10 percent discount for members'],
  () => ({ text: `The **Marina Byblos Loyalty Club** is free to join. Members save **10%** the moment they join and get member rates every time they book direct.\n\n[Join for free](${LINKS.loyalty})`, chips: ['Any offers?', 'Show me your rooms', 'Book a stay'] }), { mult: 1.2 });
intent('contact', ['contact', 'phone', 'call', 'call you', 'number', 'phone number', 'email', 'e-mail', 'whatsapp', 'whats app', 'reach', 'reach you', 'talk to someone', 'speak to someone', 'speak to a human', 'human', 'agent', 'real person', 'representative', 'reservations', 'reservation team', 'customer care', 'customer service', 'support', 'mail', 'social', 'instagram', 'facebook', 'linkedin', 'youtube', 'رقم', 'هاتف', 'फोन', 'नंबर', 'نمبر', 'رابطہ'],
  ['what is your phone number', 'contact the hotel', 'i want to talk to someone', 'whatsapp number', 'رقم الهاتف'],
  () => ({ text: `You can reach us any time:\n- Phone: ${TEL}\n- WhatsApp: ${WA}\n- Email: ${MAIL}\n- Address: ${HOTEL.address}\n\nFollow us on [Instagram](${LINKS.instagram}), [Facebook](${LINKS.facebook}), [LinkedIn](${LINKS.linkedin}) and [YouTube](${LINKS.youtube}).`, chips: CHIPS.contact }), { mult: 1.1 });
intent('complaint', ['complaint', 'complain', 'problem', 'issue', 'bad', 'terrible', 'worst', 'unhappy', 'disappointed', 'not happy', 'dirty', 'rude', 'noisy', 'broken', 'manager', 'escalate', 'dissatisfied', 'not working'],
  ['i have a complaint', 'my room is dirty', 'i am not happy with the service', 'there is a problem'],
  () => ({ text: `I'm very sorry to hear that. Please tell our team straight away so they can put it right: call ${TEL} or ${WA}, or write to ${MAIL}. If you are in the hotel, the front desk is open 24 hours.`, chips: CHIPS.contact }), { mult: 1.3 });
intent('celebration', ['birthday', 'anniversary', 'celebration', 'celebrate', 'surprise', 'proposal', 'romantic', 'flowers', 'cake', 'decoration', 'balloons', 'special occasion', 'engagement'],
  ['it is our anniversary', 'planning a birthday surprise', 'romantic stay', 'celebration'],
  (c) => { c.mem.lastRooms = ['deluxe', 'junior']; return { text: `How lovely! We run **celebration packages** and our team can help arrange something special. For a romantic stay, the **Deluxe Room** with its Marina view or the **Junior Suite** are good choices, and **Skybar on 10** is a lovely spot in the evening.\n\nTo arrange a celebration, ${TEAM}`, events: [roomsEv(['deluxe', 'junior'])], chips: CHIPS.afterRooms }; }, { mult: 1.2 });
intent('business', ['business trip', 'business traveller', 'business traveler', 'work trip', 'working', 'work desk', 'laptop', 'office work', 'business hotel', 'for work', 'corporate trip'],
  ['i am here on a business trip', 'is it good for business travellers', 'i need to work on my laptop', 'for work'],
  () => ({ text: `For business stays we offer free high-speed Wi-Fi in every room, a 100 m² conference room (up to 100 guests) and quick access to Dubai Media City, Internet City and JAFZA, with DMMC Metro within walking distance.`.replace('DMMC', 'DMCC'), chips: ['Meeting rooms', 'Show me your rooms', 'Book a stay'] }), { mult: 1.2 });
intent('language', ['do you speak', 'speak arabic', 'speak hindi', 'speak urdu', 'speak english', 'languages', 'language', 'arabic', 'hindi', 'urdu', 'english', 'russian', 'french', 'chinese'],
  ['do you speak arabic', 'which languages do you speak', 'can i write in urdu', 'english'],
  () => ({ text: `You're welcome to write to me in English, Arabic, Hindi or Urdu (including Roman Urdu); I'll do my best to understand. My detailed answers are in English, and our front-desk team can help you in person at any hour.`, chips: CHIPS.main }), { mult: 1.1 });
intent('out_of_scope', ['weather', 'temperature', 'news', 'joke', 'jokes', 'stock', 'bitcoin', 'politics', 'movie', 'song', 'recipe', 'homework', 'translate', 'calculate', 'capital of', 'president', 'who won', 'lottery', 'horoscope', 'visa', 'currency', 'tipping', 'code', 'python'],
  ['what is the weather', 'tell me a joke', 'who won the match', 'bitcoin price'],
  () => ({ text: `That's a little outside what I can help with. I'm here for questions about Marina Byblos Hotel and your stay in Dubai Marina: rooms, dining, facilities, location, offers and booking.`, chips: CHIPS.main }), { mult: 1.2 });

/* things the hotel has not published: one honest answer each */
const UNPUBLISHED = [
  ['airport transfers, taxis or distances from the airport', ['airport', 'dxb', 'dwc', 'flight', 'airport transfer', 'airport pickup', 'pickup', 'pick up', 'shuttle', 'transfer', 'transport', 'taxi', 'uber', 'careem', 'limousine', 'limo']],
  ['laundry or dry cleaning', ['laundry', 'dry cleaning', 'ironing service', 'washing clothes']],
  ['luggage storage', ['luggage', 'baggage', 'store my bags', 'left luggage', 'bag storage']],
  ['a kids club or babysitting', ['kids club', 'babysitting', 'babysitter', 'nanny', 'playground', 'kids pool', 'kids menu']],
  ['tours and excursions', ['tour', 'tours', 'desert safari', 'excursion', 'sightseeing', 'tickets', 'burj khalifa', 'theme park', 'cruise', 'yacht', 'boat trip', 'dhow']],
  ['taxes and service charges', ['tax', 'taxes', 'tourism dirham', 'tourism fee', 'vat', 'service charge', 'city tax', 'hidden charges', 'resort fee']],
  ['whether breakfast or meals are included', ['breakfast included', 'includes breakfast', 'free breakfast', 'with breakfast', 'bed and breakfast', 'half board', 'full board', 'all inclusive', 'meal plan']],
  ['extra beds, cots or charges for extra guests', ['extra bed', 'extra beds', 'extra person', 'rollaway', 'cot', 'crib', 'baby cot', 'extra guest']],
  ['accessibility', ['wheelchair', 'accessible', 'accessibility', 'disabled', 'handicap', 'disability', 'lift', 'elevator', 'mobility']],
  ['an ATM or currency exchange', ['atm', 'currency exchange', 'exchange money', 'money exchange', 'bank']],
  ['car rental', ['car rental', 'rent a car', 'rental car', 'hire car', 'self drive']],
  ['a private beach or beach club', ['private beach', 'beach towels', 'beach club', 'beach access']],
  ['the ID or documents needed at check-in', ['passport', 'emirates id', 'id required', 'documents required', 'marriage certificate', 'id proof']],
].map(([label, words]) => ({ label, words: compile(words) }));
const unpub = INTENTS.find((i) => i.id === 'unpublished');
unpub.words = []; // scored by `custom` below (the label with the best match wins)
unpub.examples = ['do you offer airport transfers', 'is breakfast included', 'what about taxes', 'wheelchair access', 'extra bed for my child', 'is there laundry service'];
unpub.mult = 1.3;
unpub.custom = (ctx) => { let best = null; let top = 0; for (const u of UNPUBLISHED) { const s = scoreOf(u.words, ctx.n, ctx.tokens); if (s > top) { top = s; best = u; } } return top ? { top, best } : null; };
unpub.reply = (ctx) => { const hit = unpub.custom(ctx); return { text: ASK(hit.best.label), chips: CHIPS.contact }; };

/* ---------- picking the intent ---------- */
const YES = new Set(['yes', 'yeah', 'yep', 'yup', 'sure', 'ok', 'okay', 'please', 'ji', 'haan', 'han', 'ha', 'bilkul', 'go', 'ahead', 'why', 'not', 'definitely', 'of', 'course', 'yess', 'jee', 'sure thing', 'alright', 'pls', 'نعم', 'हाँ', 'جی', 'ہاں']);
const NO = new Set(['no', 'nope', 'nah', 'nahi', 'nahin', 'later', 'skip', 'maybe', 'not', 'now', 'thanks', 'thank', 'you', 'لا', 'नहीं', 'نہیں']);

function score(i, ctx) {
  let s = i.custom ? (i.custom(ctx)?.top || 0) : scoreOf(i.words, ctx.n, ctx.tokens);
  if (i.cap) s = Math.min(s, i.cap);
  return s * (i.mult ?? 1) + (i.boost ? i.boost(ctx) : 0);
}

function runOffer(ctx) {
  const offer = ctx.mem.offer;
  if (offer === 'book') { if (!ctx.room && ctx.mem.lastRoom) ctx.mem.bookRoom = ctx.mem.lastRoom; return advanceBooking(ctx, true); }
  if (offer === 'rooms') return INTENTS.find((i) => i.id === 'rooms_all').reply(ctx);
  return { text: 'Great! What would you like to know?', chips: CHIPS.main };
}

function yesNo(ctx) {
  const t = ctx.tokens;
  if (!t.length || t.length > 4) return null;
  const yes = t.every((w) => YES.has(w)) && t.some((w) => ['yes', 'yeah', 'yep', 'yup', 'sure', 'ok', 'okay', 'please', 'ji', 'haan', 'han', 'ha', 'bilkul', 'definitely', 'course', 'yess', 'jee', 'alright', 'pls', 'ahead', 'نعم', 'हाँ', 'جی', 'ہاں'].includes(w));
  const no = t.some((w) => ['no', 'nope', 'nah', 'nahi', 'nahin', 'later', 'skip', 'لا', 'नहीं', 'نہیں'].includes(w)) && t.every((w) => NO.has(w));
  if (yes && ctx.mem.offer) return { id: 'yes', reply: runOffer(ctx) };
  if (yes) return { id: 'yes', reply: { text: 'Great! What would you like to know?', chips: CHIPS.main } };
  if (no) { ctx.mem.offer = null; return { id: 'no', reply: { text: 'No problem. Is there anything else I can help you with?', chips: CHIPS.main } }; }
  return null;
}

function fallback(ctx) {
  const lead = LOCAL.fallback[ctx.lang] || "I'm sorry, I don't have that detail.";
  return { text: `${lead} ${ctx.lang === 'en' ? `I can help with rooms, dining, facilities, location, offers and booking, or you can ask our team: ${TEL} or ${WA}.` : TEAM}`, chips: CHIPS.main };
}

/** Main entry: one guest message in, the bot's reply out. */
export function respond(input, mem = newMemory(), now = new Date()) {
  const text = String(input ?? '').trim().slice(0, 600);
  const n = norm(text);
  const tokens = n.split(' ').filter(Boolean);
  const ctx = { text, n, tokens, mem, now, lang: detectLang(text), room: entity(ROOM_WORDS, n, tokens), venue: entity(VENUE_WORDS, n, tokens) };
  mem.turns += 1;
  const done = (id, r) => {
    const reply = r || fallback(ctx);
    let body = reply.text;
    if (mem.flow === 'booking' && id !== 'book' && !['yes', 'no'].includes(id)) body += `\n\nWhen you're ready, tell me your dates and number of guests and I'll prepare your booking.`;
    mem.offer = reply.offer || null;
    return { intent: id, events: [{ t: 'text', text: body }, ...(reply.events || [])], chips: reply.chips || CHIPS.main, mem };
  };
  if (!n) return done('empty', { text: `I didn't catch that. What would you like to know about Marina Byblos Hotel?`, chips: CHIPS.main });

  // "the second one", "book it" after cards were shown
  const pick = ordinalPick(n, mem.lastRooms.length);
  if (pick != null && !ctx.room) ctx.room = mem.lastRooms[pick];

  if (mem.flow === 'booking') {
    const step = advanceBooking(ctx, false);
    if (step) return done('book', step);
  }
  const yn = yesNo(ctx);
  if (yn) return done(yn.id, yn.reply);

  let best = null; let top = 0;
  for (const i of INTENTS) { const s = score(i, ctx); if (s > top) { top = s; best = i; } }
  if ((!best || top < 0.5) && ctx.room) { best = INTENTS.find((i) => i.id === 'room_specific'); top = 1; } // "the second one"
  if (!best || top < 0.5) return done('fallback', fallback(ctx));
  let reply = best.reply(ctx);
  if (!reply) { // e.g. room_specific without a room: fall through to the room list
    best = INTENTS.find((i) => i.id === 'rooms_all');
    reply = best.reply(ctx);
  }
  return done(best.id, reply);
}

export const INTENT_LIST = INTENTS;

export const START_CHIPS = CHIPS.main;
