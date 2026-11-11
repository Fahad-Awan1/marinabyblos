import '../styles/chat.css';
import { ScrollTrigger, reduceMotion } from './gsap.js';
import { scroll, stopScroll, startScroll } from './smooth.js';
import { bookingUrl } from './booking.js';
import { respond, newMemory, START_CHIPS } from './chat/brain.js';

/*
 * Leven, the concierge chat. A floating button opens a panel. The answers come from a hard-coded
 * brain (src/js/chat/brain.js): no API, no server, no key. Room and restaurant cards open the
 * matching place on the page; the booking button hands over a link with dates and guests filled in.
 *
 * To plug in a real AI later, replace the one `respond(...)` call in ask() with a call to your API
 * that returns the same { events, chips } shape.
 */
const GREETING = 'Hello, I’m Leven, the virtual concierge of Leyen Hotel. I can show you our rooms, tell you about dining, the pool and spa, or help you start a booking. How can I help?';
const phone = window.matchMedia('(max-width: 640px)');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const isoDay = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDay(d); };
const fmtDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------- safe rich text: **bold**, [links](https|tel|mailto), "-" lists. Never innerHTML. ---------- */
const safeHref = (u) => (/^(https?:\/\/|tel:|mailto:)/i.test(u) ? u : null);
function inline(parent, text) {
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) parent.append(text.slice(last, m.index));
    if (m[1]) parent.append(el('strong', '', m[1]));
    else {
      const href = safeHref(m[3]);
      if (href) {
        const a = el('a', '', m[2]);
        a.href = href;
        if (href.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; }
        parent.append(a);
      } else parent.append(m[2]);
    }
    last = re.lastIndex;
  }
  if (last < text.length) parent.append(text.slice(last));
}
function renderRich(root, text) {
  root.textContent = '';
  const bullet = /^\s*([-•*]|\d+[.)])\s+/;
  for (const block of text.replace(/\r/g, '').split(/\n{2,}/)) {
    const lines = block.split('\n').filter((l) => l.trim());
    if (!lines.length) continue;
    if (lines.every((l) => bullet.test(l))) {
      const list = el(lines.every((l) => /^\s*\d/.test(l)) ? 'ol' : 'ul');
      lines.forEach((l) => { const li = el('li'); inline(li, l.replace(bullet, '')); list.append(li); });
      root.append(list);
    } else {
      const p = el('p');
      lines.forEach((l, i) => { if (i) p.append(el('br')); inline(p, l); });
      root.append(p);
    }
  }
}

/* ---------- go to a place on the page ---------- */
const flyTo = (y) => { if (scroll.lenis) scroll.lenis.scrollTo(y, { duration: 1.8 }); else window.scrollTo({ top: y, behavior: 'smooth' }); };

// the rooms section scrolls sideways while pinned, so the target is worked out from its scroll trigger
function goToRoom(id) {
  const root = document.querySelector('[data-rooms]');
  const room = document.getElementById(`room-${id}`);
  if (!root || !room) return;
  const track = root.querySelector('.rooms__track');
  const st = ScrollTrigger.getAll().find((t) => t.trigger === root && t.pin);
  let y;
  if (st) {
    const distance = Math.max(0, track.scrollWidth - innerWidth);
    const left = room.getBoundingClientRect().left - track.getBoundingClientRect().left;
    const gutter = parseFloat(getComputedStyle(track).paddingLeft) || 0;
    const x = Math.min(distance, Math.max(0, left - gutter));
    y = st.start + (distance ? x / distance : 0) * (st.end - st.start);
  } else {
    y = root.getBoundingClientRect().top + window.scrollY;
  }
  flyTo(y);
  setTimeout(() => {
    room.classList.add('is-flash');
    setTimeout(() => room.classList.remove('is-flash'), 2400);
  }, 1900);
}

// the dining section: scroll to it, then pick that venue in the fan
function goToVenue(tag) {
  const root = document.getElementById('dining');
  if (!root) return;
  flyTo(root.getBoundingClientRect().top + window.scrollY - 24);
  setTimeout(() => {
    const card = [...root.querySelectorAll('.fan .card')].find((c) => c.querySelector('.card__tag')?.textContent.trim().toLowerCase() === tag.toLowerCase());
    card?.click();
  }, 1900);
}

export function initChat() {
  if (document.querySelector('.chat')) return;
  const memory = newMemory();
  let lastStay = null;
  let busy = false;
  let open = false;

  /* ---------- markup ---------- */
  const navMark = document.querySelector('.nav .mark');
  const mark = () => {
    if (!navMark) return el('span');
    const c = navMark.cloneNode(true);
    c.removeAttribute('style');
    return c;
  };

  const root = el('div', 'chat');
  const launcher = el('button', 'chat__launcher');
  launcher.type = 'button';
  launcher.setAttribute('aria-label', 'Chat with Leven, our concierge');
  launcher.setAttribute('aria-expanded', 'false');
  launcher.setAttribute('aria-controls', 'chat-panel');
  launcher.append(mark(), el('span', 'chat__launcher-label', 'Ask Leven'));

  const panel = el('section', 'chat__panel');
  panel.id = 'chat-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Chat with Leven');
  panel.setAttribute('data-lenis-prevent', '');
  panel.inert = true;

  const head = el('header', 'chat__head');
  const avatar = el('span', 'chat__avatar');
  avatar.append(mark());
  const who = el('div', 'chat__who');
  who.append(el('strong', '', 'Leven'), el('span', '', 'Concierge · Virtual assistant'));
  const close = el('button', 'chat__close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close chat');
  head.append(avatar, who, close);

  const log = el('div', 'chat__log');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-live', 'polite');
  log.setAttribute('data-lenis-prevent', '');

  const chips = el('div', 'chat__chips');
  chips.setAttribute('data-lenis-prevent', '');

  const form = el('form', 'chat__form');
  const input = el('textarea', 'chat__input');
  input.rows = 1;
  input.maxLength = 300;
  input.placeholder = 'Ask about rooms, dining, booking…';
  input.setAttribute('aria-label', 'Your message');
  input.dir = 'auto';
  const send = el('button', 'chat__send');
  send.type = 'submit';
  send.setAttribute('aria-label', 'Send message');
  const arrow = el('i', 'arrow');
  arrow.setAttribute('aria-hidden', 'true');
  send.append(arrow);
  form.append(input, send);

  const note = el('p', 'chat__note', 'Leven is a virtual assistant. Please confirm important details with the hotel.');
  panel.append(head, log, chips, form, note);
  root.append(launcher, panel);
  document.body.append(root);
  requestAnimationFrame(() => root.classList.add('is-ready'));

  /* ---------- open / close ---------- */
  const fitViewport = () => {
    const vv = window.visualViewport;
    if (!vv) return;
    panel.style.setProperty('--vvh', `${vv.height}px`);
    panel.style.setProperty('--vvt', `${vv.offsetTop}px`);
  };
  window.visualViewport?.addEventListener('resize', fitViewport);
  window.visualViewport?.addEventListener('scroll', fitViewport);

  const scrollDown = (force = true) => {
    if (force || log.scrollHeight - log.scrollTop - log.clientHeight < 140) log.scrollTop = log.scrollHeight;
  };

  function setChips(list) {
    chips.textContent = '';
    (list || []).forEach((c) => { const b = el('button', 'chat__chip', c); b.type = 'button'; chips.append(b); });
    chips.hidden = !chips.children.length;
  }

  function setOpen(v) {
    open = v;
    root.classList.toggle('is-open', v);
    document.documentElement.classList.toggle('chat-open', v);
    launcher.setAttribute('aria-expanded', String(v));
    panel.inert = !v;
    if (v) {
      fitViewport();
      if (phone.matches) stopScroll();
      if (!log.children.length) { addBot(GREETING); setChips(START_CHIPS); }
      scrollDown();
      if (!phone.matches) setTimeout(() => input.focus(), 250);
    } else {
      if (phone.matches) startScroll();
      launcher.focus({ preventScroll: true });
    }
  }
  launcher.addEventListener('click', () => setOpen(true));
  close.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) setOpen(false); });

  /* ---------- message pieces ---------- */
  function addBot(text) {
    const m = el('div', 'msg msg--bot');
    m.dir = 'auto';
    renderRich(m, text);
    log.append(m);
    return m;
  }
  function addUser(text) {
    const m = el('div', 'msg msg--user', text);
    m.dir = 'auto';
    log.append(m);
    scrollDown();
  }
  const typing = () => { const t = el('div', 'msg msg--bot msg--typing'); t.append(el('i'), el('i'), el('i')); t.setAttribute('aria-label', 'Leven is typing'); return t; };

  // the answer appears word by word, like someone typing
  async function typeOut(text) {
    const bubble = el('div', 'msg msg--bot');
    bubble.dir = 'auto';
    log.append(bubble);
    const parts = text.match(/\S+\s*/g) || [text];
    if (reduceMotion) { renderRich(bubble, text); scrollDown(false); return; }
    const delay = Math.max(8, Math.min(32, 1500 / parts.length));
    let acc = '';
    for (const p of parts) {
      acc += p;
      renderRich(bubble, acc);
      scrollDown(false);
      await sleep(delay);
    }
  }

  const stayOrDefault = () => lastStay || { checkin: addDays(1), checkout: addDays(3), adults: 2, children: 0, rooms: 1 };

  function roomCard(r) {
    const card = el('article', 'rcard');
    const pic = el('button', 'rcard__pic');
    pic.type = 'button';
    pic.setAttribute('aria-label', `View the ${r.name} on the website`);
    const img = new Image();
    img.src = r.photo.src;
    img.srcset = r.photo.srcset;
    img.sizes = '240px';
    img.alt = r.alt;
    img.width = 240;
    img.height = 180;
    img.loading = 'lazy';
    pic.append(img);
    const body = el('div', 'rcard__body');
    body.append(el('h4', 'rcard__name', r.name), el('p', 'rcard__view', r.view));
    const facts = el('p', 'rcard__facts');
    [r.size, r.sleeps, r.bed].forEach((f) => facts.append(el('span', '', f)));
    body.append(facts, el('p', 'rcard__price', r.priceFrom ? `From AED ${r.priceFrom} / night` : 'Rate shown on the booking page'));
    const actions = el('div', 'rcard__actions');
    const view = el('button', 'rcard__btn rcard__btn--ghost', 'View room');
    view.type = 'button';
    const book = el('a', 'rcard__btn rcard__btn--book', 'Book');
    book.target = '_blank';
    book.rel = 'noopener';
    book.href = bookingUrl(stayOrDefault());
    book.addEventListener('click', () => { book.href = bookingUrl(stayOrDefault()); });
    const go = () => { if (phone.matches) setOpen(false); goToRoom(r.id); };
    pic.addEventListener('click', go);
    view.addEventListener('click', go);
    actions.append(view, book);
    body.append(actions);
    card.append(pic, body);
    return card;
  }

  function venueCard(v) {
    const card = el('article', 'rcard vcard');
    const pic = el('button', 'rcard__pic');
    pic.type = 'button';
    pic.setAttribute('aria-label', `See ${v.name} on the website`);
    const img = new Image();
    img.src = v.photo.src;
    img.srcset = v.photo.srcset;
    img.sizes = '240px';
    img.alt = '';
    img.width = 240;
    img.height = 180;
    img.loading = 'lazy';
    pic.append(img);
    const body = el('div', 'rcard__body');
    body.append(el('h4', 'rcard__name', v.name), el('p', 'rcard__view', v.kind), el('p', 'rcard__facts', v.hours), el('p', 'vcard__text', v.text));
    const actions = el('div', 'rcard__actions');
    const view = el('button', 'rcard__btn rcard__btn--ghost', 'View');
    view.type = 'button';
    actions.append(view);
    if (v.link) {
      const a = el('a', 'rcard__btn rcard__btn--book', v.link.label);
      a.href = v.link.href;
      a.target = '_blank';
      a.rel = 'noopener';
      actions.append(a);
    }
    const go = () => { if (phone.matches) setOpen(false); goToVenue(v.tag); };
    pic.addEventListener('click', go);
    view.addEventListener('click', go);
    body.append(actions);
    card.append(pic, body);
    return card;
  }

  function bookCard(stay, nights) {
    const card = el('div', 'bookcard');
    card.append(el('p', 'bookcard__title', `${fmtDay(stay.checkin)} → ${fmtDay(stay.checkout)} · ${plural(nights, 'night')}`));
    const guests = [plural(stay.adults, 'adult'), stay.children ? (stay.children === 1 ? '1 child' : `${stay.children} children`) : null, plural(stay.rooms, 'room')].filter(Boolean).join(' · ');
    card.append(el('p', 'bookcard__sub', guests));
    const a = el('a', 'bookcard__btn', 'Check live availability & book');
    a.href = bookingUrl(stay);
    a.target = '_blank';
    a.rel = 'noopener';
    card.append(a);
    return card;
  }

  const cards = (build, items) => {
    const wrap = el('div', 'chat__cards');
    wrap.setAttribute('data-lenis-prevent', '');
    items.forEach((i) => wrap.append(build(i)));
    log.append(wrap);
  };

  /* ---------- ask ---------- */
  async function ask(text) {
    if (busy || !text.trim()) return;
    busy = true;
    form.classList.add('is-busy');
    setChips([]);
    addUser(text);
    const wait = typing();
    log.append(wait);
    scrollDown();

    // The hard-coded brain answers instantly; the pause makes it feel like a concierge typing.
    const out = respond(text, memory); // <- replace with an API call later (same { events, chips } shape)
    const first = out.events.find((e) => e.t === 'text')?.text || '';
    if (!reduceMotion) await sleep(Math.min(350 + first.length * 4, 1200));
    wait.remove();

    for (const ev of out.events) {
      if (ev.t === 'text') await typeOut(ev.text);
      else if (ev.t === 'rooms') { cards(roomCard, ev.items); if (!reduceMotion) await sleep(200); }
      else if (ev.t === 'venues') { cards(venueCard, ev.items); if (!reduceMotion) await sleep(200); }
      else if (ev.t === 'book') { lastStay = ev.stay; log.append(bookCard(ev.stay, ev.nights)); if (!reduceMotion) await sleep(200); }
      scrollDown(false);
    }
    setChips(out.chips);
    busy = false;
    form.classList.remove('is-busy');
    scrollDown(false);
    if (!phone.matches) input.focus();
  }

  /* ---------- input ---------- */
  const grow = () => { input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight, 120)}px`; };
  const submit = () => { const t = input.value.trim(); if (!t || busy) return; input.value = ''; grow(); ask(t); };
  form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  input.addEventListener('input', grow);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
  chips.addEventListener('click', (e) => { const b = e.target.closest('.chat__chip'); if (b) ask(b.textContent); });
}
