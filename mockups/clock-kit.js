// Shared by the three clock-screen mockups. The Leven logo as a clock: its nine rays (162 to 18 degrees around
// the sun's centre, 800 521) are the dial. The hand stands still between ticks, snaps onto the next ray, kicks a
// touch past and settles, like a real second hand; the ray it lands on lights up. Same motion as the live intro
// (a tick every 0.6 s), so only the look changes between the options. Not part of the site build.

export const DOME = 'M672 540V521A128 128 0 0 1 928 521V540H883V521A83 83 0 0 0 717 521V540Z';
export const BODY = 'M407 500H717V540H407ZM883 500H1193V540H883ZM407 595H717A83 83 0 0 0 883 595H1193A393 393 0 0 1 407 595ZM438.2 625H691.1A113 113 0 0 0 908.9 625H1161.8A363 363 0 0 1 438.2 625Z';
const NS = 'http://www.w3.org/2000/svg';
const pt = (deg, r) => { const a = deg * Math.PI / 180; return [(800 + r * Math.cos(a)).toFixed(1), (521 - r * Math.sin(a)).toFixed(1)]; };
const line = (deg, r1, r2) => { const [x1, y1] = pt(deg, r1), [x2, y2] = pt(deg, r2); return { x1, y1, x2, y2 }; };

if (new URLSearchParams(location.search).has('embed')) document.documentElement.classList.add('embed');

/** Builds the clock inside `host`. c: the colours; c.arc adds a fine sunrise dial outside the rays. */
export function makeClock(host, c) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'clock');
  svg.setAttribute('viewBox', c.arc ? '320 40 960 975' : '400 120 800 875');
  svg.setAttribute('aria-hidden', 'true');
  let arc = '';
  if (c.arc) {
    for (let d = 180; d >= 0; d -= 3) {
      const major = (180 - d) % 18 === 0, l = line(d, major ? 428 : 436, 456);
      arc += `<line class="${major ? 'major' : ''}" data-d="${d}" x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}" stroke="${c.arcOff}"/>`;
    }
    arc = `<g class="arc">${arc}</g>`;
  }
  const rays = Array.from({ length: 9 }, (_, k) => { const l = line(162 - 18 * k, 128, 393); return `<path class="ray" d="M${l.x1} ${l.y1}L${l.x2} ${l.y2}" stroke="${c.unlit}"/>`; }).join('');
  svg.innerHTML = `${arc}${rays}
    <path class="sun" d="${DOME}" fill="${c.sun}"/>
    <path class="body" fill-rule="evenodd" d="${BODY}" fill="${c.body}"/>
    <path class="hand-hour" d="M800 545V330" stroke="${c.hour}"/>
    <g class="hand-sec"><line x1="800" y1="575" x2="800" y2="150" stroke="${c.sec}"/><circle cx="800" cy="562" r="15" fill="${c.sec}"/></g>
    <circle class="pin" cx="800" cy="521" r="20" fill="${c.pin}" stroke="${c.pinRing}" stroke-width="8"/>`;
  host.appendChild(svg);
  return {
    svg, c,
    rays: [...svg.querySelectorAll('.ray')],
    arcTicks: [...svg.querySelectorAll('.arc line')],
    sec: svg.querySelector('.hand-sec'),
    hour: svg.querySelector('.hand-hour'),
    sun: svg.querySelector('.sun'),
    pin: svg.querySelector('.pin'),
  };
}

const rot = (deg) => `rotate(${deg}deg)`;

/** Plays the ticking: `first` ms before the first tick, a tick every `step` ms, then holds and starts over. */
export function loop(k, { step = 600, first = 900, hold = 2600, onReset = () => {}, onTick = () => {}, onDone = () => {} } = {}) {
  let timers = [], angle = -90;
  const reset = () => {
    timers.forEach(clearTimeout); timers = [];
    k.svg.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    angle = -90;
    k.sec.style.transform = rot(-90);
    k.hour.style.transform = rot(-50);
    k.rays.forEach((r) => { r.style.stroke = k.c.unlit; });
    k.arcTicks.forEach((t) => { t.style.stroke = k.c.arcOff; });
    k.sun.style.transform = '';
    onReset();
  };
  const tick = (i) => {
    const to = -72 + 18 * i, from = angle; angle = to;
    // still, then an instant snap, a kick past the mark and a settle
    k.sec.animate([{ transform: rot(from) }, { transform: rot(to + 2.5), offset: .3 }, { transform: rot(to - .8), offset: .62 }, { transform: rot(to) }],
      { duration: 280, easing: 'cubic-bezier(.3, 0, .2, 1)', fill: 'forwards' });
    k.pin.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 160 });
    k.rays[i].animate([{ stroke: k.c.flash }, { stroke: k.c.lit }], { duration: 700, easing: 'ease-out', fill: 'forwards', delay: 40 });
    // the fine dial lights up to the hand, mark by mark
    k.arcTicks.filter((t) => +t.dataset.d <= 180 - 18 * i && +t.dataset.d > 162 - 18 * i).forEach((t, j) => {
      t.animate([{ stroke: k.c.arcOn }], { duration: 120, delay: 40 + j * 18, fill: 'forwards' });
    });
    onTick(i);
  };
  const run = () => {
    reset();
    k.hour.animate([{ transform: rot(-50) }, { transform: rot(15) }], { duration: first + step * 9, easing: 'linear', fill: 'forwards' });
    for (let i = 0; i < 9; i++) timers.push(setTimeout(() => tick(i), first + step * i));
    const end = first + step * 8 + 400;
    timers.push(setTimeout(() => {
      k.arcTicks.filter((t) => +t.dataset.d < 18).forEach((t, j) => t.animate([{ stroke: k.c.arcOn }], { duration: 120, delay: j * 18, fill: 'forwards' }));
      k.sun.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-26px)' }], { duration: 800, easing: 'cubic-bezier(.34, 1.56, .64, 1)', fill: 'forwards' });
      onDone();
    }, end));
    timers.push(setTimeout(run, end + hold));
  };
  run();
  const btn = document.createElement('button');
  btn.className = 'replay'; btn.type = 'button'; btn.textContent = 'Replay';
  btn.addEventListener('click', run);
  document.body.appendChild(btn);
}

/** The teaser's drifting dust, `n` motes. */
export function dust(host, n = 24) {
  const d = document.createElement('div');
  d.className = 'dust';
  d.innerHTML = Array.from({ length: n }, () => {
    const z = 2 + Math.random() * 3;
    return `<i style="left:${Math.random() * 100}%;--z:${z.toFixed(1)}px;--d:${(9 + Math.random() * 9).toFixed(1)}s;--s:-${(Math.random() * 14).toFixed(1)}s;--x:${(Math.random() * 80 - 40).toFixed(0)}px"></i>`;
  }).join('');
  host.appendChild(d);
}
