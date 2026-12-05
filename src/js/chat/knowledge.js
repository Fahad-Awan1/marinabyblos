// Everything the concierge chatbot knows about the hotel. HARD-CODED on purpose, no API:
// this file is the single source of truth for the bot's answers, so edit facts here and nowhere else.
// Sources: the Canva draft ("Hotel draft website") and the content already on the site.
// Run `npm run audit:chat` to check that nothing on the site is missing from this file.

export const HOTEL = {
  name: 'Marina Byblos Hotel',
  stars: 'deluxe 4-star',
  rooms: 182,
  intro: 'A modern, deluxe 4-star hotel in the heart of Dubai Marina with 182 non-smoking rooms and suites, designed for both business and leisure stays: comfort, location and warm hospitality.',
  address: 'Al Hubob Street, Dubai Marina, Dubai, UAE',
  map: 'https://goo.gl/maps/znB3bJk9wKdj6Coo8',
  coordinates: 'N 25.08, E 55.14',
  checkIn: '14:00',
  checkOut: '12:00',
};

export const CONTACT = {
  reservationsPhone: '+971 4 448 8222',
  whatsapp: '+971 52 630 6231',
  whatsappLink: 'https://wa.me/971526306231',
  email: 'reservation@marinabybloshotel.com',
  captainsTablePhone: '+971 52 168 2190',
  captainsTableEmail: 'captainstable@marinabybloshotel.com',
};

export const LINKS = {
  booking: 'https://marinabyblos.revchillbook.com/en/bookcore/availability/tomorrow/marinabyblos',
  manageBooking: 'https://marinabyblos.revchillbook.com/en/bookcore/my-booking/?lang=en',
  loyalty: 'https://marinabyblos.revchillbook.com/en/bookcore/loyalty/account#home',
  captainsTable: 'https://www.marinabybloshotel.com/captains-table',
  nellGwynne: 'https://nellgwynne.com/',
  skybar: 'https://www.marinabybloshotel.com/skybar-pool',
  aquaMarina: 'https://www.marinabybloshotel.com/terrace',
  amadeus: 'https://www.amadeusdubai.com/menu',
  rooms: 'https://www.marinabybloshotel.com/rooms',
  revchill: 'http://www.revchill.com',
  offers: 'https://www.marinabybloshotel.com/offers-and-event',
  gallery: 'https://www.marinabybloshotel.com/gallery',
  contact: 'https://www.marinabybloshotel.com/contact-us',
  facilities: 'https://www.marinabybloshotel.com/facilities',
  terms: 'https://www.marinabybloshotel.com/terms-and-conditions',
  instagram: 'https://www.instagram.com/marinabybloshotel/',
  facebook: 'https://www.facebook.com/marinabybloshotel',
  linkedin: 'https://www.linkedin.com/company/marina-byblos-hotel/',
  youtube: 'https://www.youtube.com/channel/UCFaVdgZXlKYbnF_ZELl22mQ',
  tripadvisor: 'https://www.tripadvisor.com/Hotel_Review-g295424-d2281355-Reviews-Marina_Byblos_Hotel-Dubai_Emirate_of_Dubai.html',
  googleReview: 'https://g.page/r/CWcSvByzmXNNEAE/review',
};

// Room photos are the WebP variants built by `npm run images` (see index.html, data-wix="photos/...").
const photo = (base, q = 78) => ({
  src: `/img/${base}-800x600-q${q}.webp`,
  srcset: [[480, 360], [800, 600], [1080, 810]].map(([w, h]) => `/img/${base}-${w}x${h}-q${q}.webp ${w}w`).join(', '),
});

export const ROOMS = [
  {
    id: 'deluxe',
    name: 'Deluxe Room',
    view: 'Marina view',
    size: '27 m²',
    sleeps: 'Up to 3 guests',
    bed: '1 king bed or 2 single beds',
    priceFrom: 500,
    photo: photo('photos_room_deluxe_marina_png'),
    alt: 'Deluxe Room with a window onto Dubai Marina',
    note: 'The only room type listed with a Marina view.',
  },
  {
    id: 'standard',
    name: 'Standard Room',
    view: 'City view',
    size: '27 m²',
    sleeps: '2 adults + 1 child',
    bed: 'Double (king) or twin beds',
    priceFrom: null,
    photo: photo('photos_room_standard_city_png'),
    alt: 'Standard Room with king bed, TV wall, desk and round mirror',
    note: 'No starting rate is published for this room: refer the guest to the booking page or reservations.',
  },
  {
    id: 'junior',
    name: 'Junior Suite',
    view: 'City view',
    size: '42 m²',
    sleeps: 'Up to 3 guests',
    bed: '1 king bed and a sofa bed',
    priceFrom: 600,
    photo: photo('photos_room_junior_suite_png'),
    alt: 'Junior Suite with a sofa bed and screen dividing the bedroom',
    note: 'Separate seating area divided from the bed by a screen.',
  },
  {
    id: 'executive',
    name: 'Executive Suite',
    view: 'City view',
    size: '65 m²',
    sleeps: 'Up to 4 guests',
    bed: '1 king bed and a sofa bed',
    priceFrom: 700,
    photo: photo('photos_room_executive_suite_png'),
    alt: 'Executive Suite living room with sofa and dining table',
    note: 'The largest room and the one that sleeps the most guests (4). Living room with sofa and dining table.',
  },
];

export const ROOM_AMENITIES = [
  'Smart TV', 'In-room telephone', 'Bathtub', 'Free high-speed Wi-Fi', 'Smart room controls',
  'Universal charging', 'Room service 24/7', 'QR code menu and services', 'Minibar', 'Tea & coffee',
  'Premium toiletries',
];

export const DINING = [
  {
    id: 'captains-table',
    name: "Captain's Table",
    kind: 'All-day dining restaurant & café',
    cuisine: 'Continental',
    location: 'Ground floor',
    hours: 'Breakfast 06:30–10:30 · Lunch 12:00–15:30 · Dinner 19:00–21:30 (daily)',
    text: 'A relaxed yet refined, family-friendly restaurant. International buffet breakfast in a bright, welcoming setting; a cosy coffee shop through the day, good for casual meetings or a quick refreshment; in the evening à la carte and set-menu dinners plus a dinner buffet.',
    contact: `Phone ${CONTACT.captainsTablePhone} · ${CONTACT.captainsTableEmail}`,
    link: LINKS.captainsTable,
    extra: 'Menu can be downloaded and tables reserved through the hotel website.',
  },
  {
    id: 'nell-gwynne',
    name: 'Nell Gwynne British Pub',
    kind: 'British pub & sports bar',
    cuisine: 'British',
    location: 'Ground floor',
    hours: 'Daily 08:00–03:00',
    text: 'An authentic English pub: classic British food, live sports on big screens, live entertainment, plus pool and darts. Indoor and outdoor seating, capacity 150–180 guests. The outdoor seating area is pet-friendly.',
    contact: null,
    link: LINKS.nellGwynne,
    extra: null,
  },
  {
    id: 'skybar',
    name: 'Skybar on 10',
    kind: 'Rooftop pool bar',
    cuisine: null,
    location: '10th floor rooftop, by the pool',
    hours: 'Daily 19:00–23:00',
    text: 'An absolute poolside experience: refreshing drinks and open-air views, the perfect getaway from the busy verve of Dubai.',
    contact: null,
    link: LINKS.skybar,
    extra: null,
  },
  {
    id: 'aqua-marina',
    name: 'Aqua Marina',
    kind: 'Outdoor terrace',
    cuisine: null,
    location: null,
    hours: 'Daily 19:00–06:00',
    text: "The new go-to place for a night out with friends under Dubai's starlit sky.",
    contact: null,
    link: LINKS.aquaMarina,
    extra: null,
  },
  {
    id: 'amadeus',
    name: 'Amadeus',
    kind: 'Night club (live entertainment)',
    cuisine: null,
    location: null,
    hours: 'Daily 19:00–03:00',
    text: 'Exceptional evenings and an upscale clubbing experience with the best sounds in Dubai.',
    contact: null,
    link: LINKS.amadeus,
    extra: null,
  },
  {
    id: 'in-room',
    name: 'In-room dining',
    kind: 'Room service',
    cuisine: null,
    location: 'Delivered to the room',
    hours: '24 hours, every day',
    text: 'Room service is available around the clock; the menu is on the in-room QR code.',
    contact: null,
    link: null,
    extra: null,
  },
];

// Photos and card labels for the restaurant cards (files are the ones the dining section of the page already uses).
const pic = (base, ext, sizes) => ({ src: `/img/${base}-${sizes[0][0]}x${sizes[0][1]}-q78.${ext}`, srcset: sizes.map(([w, h]) => `/img/${base}-${w}x${h}-q78.${ext} ${w}w`).join(', ') });
const VENUE_CARD = {
  'captains-table': { tag: "Captain's Table", linkLabel: 'Menu & reservations', photo: pic('photos_captains_table_png', 'webp', [[480, 640], [570, 760]]) },
  'nell-gwynne': { tag: 'Nell Gwynne', linkLabel: 'Website', photo: pic('photos_nell_gwynne_terrace_png', 'webp', [[460, 613]]) },
  skybar: { tag: 'Skybar on 10', linkLabel: 'Offers & menu', photo: pic('feea98_b67349f13e84436bafdcabcd1a36de3e_mv2_jpg', 'avif', [[480, 640], [800, 1067]]) },
  'aqua-marina': { tag: 'Aqua Marina', linkLabel: 'Offers & menu', photo: pic('feea98_a492e34e27ae422385a0eb00d134555e_mv2_jpg', 'avif', [[480, 640], [800, 1067]]) },
  amadeus: { tag: 'Amadeus', linkLabel: 'Menu', photo: pic('feea98_b3b9d36d27ce4cdf8442535d7e110eec_mv2_jpg', 'avif', [[480, 640], [800, 1067]]) },
};
for (const d of DINING) Object.assign(d, { tag: null, linkLabel: null, photo: null }, VENUE_CARD[d.id]);

export const FACILITIES = [
  { name: 'Rooftop swimming pool', hours: 'Daily 07:00–23:00', text: 'Large temperature-controlled (heated) pool, so guests can swim late in the evening. Comfortable loungers and prompt food & beverage service from Skybar on 10. Marina skyline by night.' },
  { name: 'Infinity Spa', hours: 'Daily 08:30–03:00', text: 'A wide selection of treatments by skilled therapists. Treatment menu and prices are not published here.' },
  { name: 'Fitness centre', hours: 'Opening hours not published', text: 'Treadmills, a stationary bike, a universal resistance station, free weights and a spacious stretching area. Open to all hotel guests.' },
  { name: 'Meetings & events', hours: null, text: 'A 100 m² first-floor conference room for up to 100 guests, with projector, screen and internet access. Capacity: theatre style 60–100, cocktail 100, dinner 40.' },
  { name: 'Tip Top ladies salon', hours: 'Daily 11:00–20:00', text: 'Ladies salon at the hotel.' },
  { name: 'Wi-Fi', hours: null, text: 'Free high-speed Wi-Fi in every room.' },
  { name: 'Valet parking', hours: null, text: 'Valet parking is offered. Parking charges are not published here.' },
  { name: 'Front desk & concierge', hours: '24 hours', text: 'Round-the-clock front desk and concierge.' },
  { name: 'Live performance', hours: null, text: 'Live entertainment in the hotel bars and lounges.' },
];

export const OFFERS = [
  { name: 'Book 3 nights, get 1 night free', text: 'Stay-longer offer shown on the hotel website.' },
  { name: 'Early Bird Discount', text: 'Discount for booking ahead.' },
  { name: 'Marina Byblos Loyalty Club (MBH Loyalty Program)', text: 'Free to join. Members save 10% the moment they join and get member rates when they book direct. Sign up: ' + LINKS.loyalty },
  { name: 'Celebration packages & seasonal events', text: 'The hotel runs celebration packages, hotel perks and seasonal events (see the offers page).' },
];

export const NEARBY = [
  'Jumeirah Beach / JBR beach, steps away',
  'The Walk at JBR, Dubai’s most happening outdoor destination',
  'Dubai Marina Mall',
  'DMCC Metro Station, within easy walking distance',
  'Quick access to the business areas of Dubai Media City, Internet City and JAFZA',
];

export const GUEST_FEEDBACK = {
  ratings: 'Google rating 4.1/5. Tripadvisor award 2020.',
  themes: 'Guests praise the friendly, professional staff and reception, the location (walking distance to the beach, shops and restaurants), clean and comfortable rooms with Marina views, delicious and varied food, and the heated pool that allows swimming late in the evening. Some families have returned several times a year since 2016.',
};

export const POLICIES = [
  `Check-in from ${HOTEL.checkIn}; check-out by ${HOTEL.checkOut}.`,
  'All rooms and suites are non-smoking.',
  'Pets are not allowed in the hotel; the outdoor seating area of Nell Gwynne is pet-friendly.',
  'Online booking searches accept up to 8 adults, 6 children (under 12) and 5 rooms. A room sleeps at most 4 guests (Executive Suite).',
  `Booking: online booking engine (live availability and rates), or call ${CONTACT.reservationsPhone}, WhatsApp ${CONTACT.whatsapp}, or email ${CONTACT.email}. Existing bookings can be managed online: ${LINKS.manageBooking}`,
  'The hotel’s booking engine, emails and some older web pages still use the previous "Marina Byblos Hotel" name; it is the same hotel.',
  `Terms & privacy: ${LINKS.terms}`,
];

// Things the hotel has NOT published. The bot must not guess these.
export const NOT_PUBLISHED = [
  'taxes, tourism dirham and service charges', 'whether breakfast is included in a room rate', 'cancellation and refund terms',
  'extra bed or child charges', 'airport transfers or shuttle', 'early check-in / late check-out fees', 'parking charges',
  'spa treatment menu and prices', 'fitness centre opening hours', 'connecting rooms', 'accessibility details',
  'room-by-room live availability', 'terms of the Early Bird and 3-nights offers', 'the rate of the Standard Room',
  'rooms with 2 or 3 bedrooms (the hotel lists none)',
];

const money = (n) => (n == null ? 'starting rate not published' : `from AED ${n} per night`);

export function renderKnowledge() {
  const L = [];
  L.push(`# ${HOTEL.name}`);
  L.push(HOTEL.intro);
  L.push(`Address: ${HOTEL.address}. Map: ${HOTEL.map}`);
  L.push(`Check-in from ${HOTEL.checkIn}, check-out by ${HOTEL.checkOut}.`);
  L.push('');
  L.push('## Contact');
  L.push(`- Reservations phone: ${CONTACT.reservationsPhone}`);
  L.push(`- WhatsApp: ${CONTACT.whatsapp} (${CONTACT.whatsappLink})`);
  L.push(`- Email: ${CONTACT.email}`);
  L.push(`- Captain's Table restaurant: ${CONTACT.captainsTablePhone}, ${CONTACT.captainsTableEmail}`);
  L.push('- Front desk and concierge: 24 hours');
  L.push('');
  L.push(`## Rooms and suites (${HOTEL.rooms} in total; room ids for the show_rooms tool in brackets)`);
  for (const r of ROOMS) {
    L.push(`- [${r.id}] ${r.name} (${r.view}): ${r.size}, ${r.sleeps}, ${r.bed}; ${money(r.priceFrom)}. ${r.note}`);
  }
  L.push(`In-room amenities listed by the hotel: ${ROOM_AMENITIES.join(', ')}. For one specific room type, confirm with reservations.`);
  L.push('All rooms are non-smoking. Rates shown are starting rates per night in AED; the booking page shows the live rate for chosen dates.');
  L.push('');
  L.push('## Restaurants, bars and lounges (five outlets plus in-room dining)');
  for (const d of DINING) {
    const bits = [d.kind, d.cuisine && `${d.cuisine} cuisine`, d.location, `Hours: ${d.hours}`].filter(Boolean).join(' · ');
    L.push(`- ${d.name}: ${bits}. ${d.text}${d.contact ? ' ' + d.contact + '.' : ''}${d.extra ? ' ' + d.extra : ''}${d.link ? ' ' + d.link : ''}`);
  }
  L.push('');
  L.push('## Facilities and services');
  for (const f of FACILITIES) L.push(`- ${f.name}${f.hours ? ` (${f.hours})` : ''}: ${f.text}`);
  L.push('');
  L.push('## Offers and loyalty');
  for (const o of OFFERS) L.push(`- ${o.name}: ${o.text}`);
  L.push(`More: ${LINKS.offers}. A promotional code can be entered on the booking page.`);
  L.push('');
  L.push('## Location and nearby');
  for (const n of NEARBY) L.push(`- ${n}`);
  L.push('');
  L.push('## Guest feedback');
  L.push(`${GUEST_FEEDBACK.ratings} ${GUEST_FEEDBACK.themes}`);
  L.push(`Reviews: ${LINKS.tripadvisor} · Leave a Google review: ${LINKS.googleReview}`);
  L.push('');
  L.push('## Policies and booking');
  for (const p of POLICIES) L.push(`- ${p}`);
  L.push('');
  L.push('## Online');
  L.push(`All rooms & suites page: ${LINKS.rooms} · Online booking engine provided by RevChill (${LINKS.revchill}).`);
  L.push(`Offers & events: ${LINKS.offers} · Gallery: ${LINKS.gallery} · Contact & FAQ: ${LINKS.contact} · Facilities: ${LINKS.facilities}`);
  L.push(`Instagram: ${LINKS.instagram} · Facebook: ${LINKS.facebook} · LinkedIn: ${LINKS.linkedin} · YouTube: ${LINKS.youtube}`);
  L.push('');
  L.push('## NOT published by the hotel (never guess these; refer the guest to reservations)');
  for (const n of NOT_PUBLISHED) L.push(`- ${n}`);
  return L.join('\n');
}
