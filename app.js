(() => {
'use strict';

/* ---------- Settings ---------- */
const C = Object.assign({
  chapterName: 'Chapter Calendar',
  letters: '',
  tagline: 'Chapter events',
  brandColor: '#9b1b30',
  accentColor: '#f2c14e',
  googleCalendarId: '',
  googleApiKey: '',
  timeZone: '',
  weekStartsOn: 0,
  highlightWord: 'mandatory',
  editUrl: 'https://calendar.google.com/calendar/r'
}, window.CALENDAR_CONFIG || {});
C.googleCalendarId = String(C.googleCalendarId || '').trim();
C.googleApiKey = String(C.googleApiKey || '').trim();
C.weekStartsOn = Number(C.weekStartsOn) === 1 ? 1 : 0;

let TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
try { if (C.timeZone) { new Intl.DateTimeFormat('en-US', { timeZone: C.timeZone }); TZ = C.timeZone; } } catch (_) { /* bad zone: use the phone's */ }

const MODE = !C.googleCalendarId ? 'demo' : C.googleApiKey ? 'google' : 'embed';
const CACHE_KEY = 'chapterCal:v1:' + C.googleCalendarId;
const $ = id => document.getElementById(id);

/* ---------- Small DOM helper (text is always set as text, never as HTML) ---------- */
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) {
    if (c == null || c === false || c === '') continue;
    e.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return e;
}

/* ---------- Colors ---------- */
function rgb(hex) {
  let s = String(hex).replace('#', '').trim();
  if (s.length === 3) s = s.replace(/./g, c => c + c);
  const n = parseInt(s, 16);
  return isNaN(n) || s.length !== 6 ? null : [n >> 16 & 255, n >> 8 & 255, n & 255];
}
function lum(c) {
  const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
function contrast(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
function readableOn(fg, bg, min) {
  const target = lum(bg) > 0.4 ? [0, 0, 0] : [255, 255, 255];
  let c = fg;
  for (let t = 0.05; t <= 1.001 && contrast(c, bg) < min; t += 0.05) c = mix(fg, target, t);
  return hex(c);
}
const textOn = bg => contrast(bg, [255, 255, 255]) >= contrast(bg, [23, 19, 26]) ? '#ffffff' : '#17131a';

function applyBrand() {
  const brand = rgb(C.brandColor) || [155, 27, 48];
  const accent = rgb(C.accentColor) || [242, 193, 78];
  const s = document.documentElement.style;
  s.setProperty('--brand', hex(brand));
  s.setProperty('--on-brand', textOn(brand));
  s.setProperty('--accent', hex(accent));
  s.setProperty('--on-accent', textOn(accent));
  s.setProperty('--brand-fg-l', readableOn(brand, [255, 255, 255], 4.5));
  s.setProperty('--brand-fg-d', readableOn(brand, [19, 16, 21], 4.5));
  // Labels use the accent color, unless it would vanish into the background (e.g. white on white): then the chapter color.
  const onBg = (bg, sfx) => {
    const useAccent = contrast(accent, bg) >= 1.6;
    s.setProperty('--hl-bg-' + sfx, hex(useAccent ? accent : brand));
    s.setProperty('--hl-ink-' + sfx, useAccent ? textOn(accent) : textOn(brand));
  };
  onBg([255, 255, 255], 'l');
  onBg([19, 16, 21], 'd');
  const bandAccent = contrast(accent, brand) >= 1.6;
  s.setProperty('--hl-bg-band', bandAccent ? hex(accent) : textOn(brand));
  s.setProperty('--hl-ink-band', bandAccent ? textOn(accent) : hex(brand));
  document.querySelector('meta[name="theme-color"]').setAttribute('content', hex(brand));

  $('chapterName').textContent = C.chapterName;
  $('tagline').textContent = C.tagline;
  document.title = C.tagline ? C.chapterName + ' · ' + C.tagline : C.chapterName;
  const crest = $('crest');
  if (C.letters) crest.textContent = C.letters;
  else crest.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="9" width="36" height="33" rx="6" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="M6 19h36M16 5v8M32 5v8" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><rect x="14" y="25" width="7" height="6" rx="1.5" fill="currentColor"/></svg>';
  $('editLink').href = /^https:\/\//.test(C.editUrl) ? C.editUrl : 'https://calendar.google.com/calendar/r';
}

/* ---------- Dates (all "keys" are YYYY-MM-DD in the calendar's time zone) ---------- */
const keyFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
function keyOf(d) {
  const p = {};
  for (const x of keyFmt.formatToParts(d)) p[x.type] = x.value;
  return `${p.year}-${p.month}-${p.day}`;
}
const utc = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const addDays = (k, n) => new Date(utc(k) + n * 864e5).toISOString().slice(0, 10);
const diffDays = (a, b) => Math.round((utc(a) - utc(b)) / 864e5);
const noon = k => new Date(utc(k) + 432e5);
const KF = o => new Intl.DateTimeFormat(undefined, Object.assign({ timeZone: 'UTC' }, o));
const kWkShort = KF({ weekday: 'short' }), kWkNarrow = KF({ weekday: 'narrow' }), kDay = KF({ day: 'numeric' });
const kLong = KF({ weekday: 'long', month: 'long', day: 'numeric' });
const kLongY = KF({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const kShort = KF({ weekday: 'short', month: 'short', day: 'numeric' });
const kMonth = KF({ month: 'long', year: 'numeric' });
const zoneFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const fTime = new Intl.DateTimeFormat(undefined, { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const longDay = (k, today) => (k.slice(0, 4) !== today.slice(0, 4) ? kLongY : kLong).format(noon(k));

/* ---------- Events ---------- */
const GCOLORS = { 1: '#7986cb', 2: '#33b679', 3: '#8e24aa', 4: '#e67c73', 5: '#f6bf26', 6: '#f4511e', 7: '#039be5', 8: '#616161', 9: '#3f51b5', 10: '#0b8043', 11: '#d50000' };
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const HW = String(C.highlightWord || '').trim();
const HL = HW ? new RegExp('(^|[^\\p{L}])' + reEsc(HW) + '($|[^\\p{L}])', 'iu') : null;
const HL_TAG = HW ? new RegExp('\\s*[([]\\s*' + reEsc(HW) + '\\s*[)\\]]', 'i') : null;
const badgeText = HW ? HW.charAt(0).toUpperCase() + HW.slice(1) : '';

function htmlToText(s) {
  if (!s) return '';
  if (!/[<&]/.test(s)) return s.trim();
  const prepared = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n').replace(/<li[^>]*>/gi, '• ');
  const doc = new DOMParser().parseFromString(prepared, 'text/html');
  for (const x of doc.querySelectorAll('script,style,template')) x.remove();
  for (const a of doc.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href');
    if (/^https?:\/\//.test(href) && a.textContent.trim() !== href) a.append(' (' + href + ')');
  }
  return (doc.body.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function normalize(it) {
  if (!it || !it.start || (!it.start.date && !it.start.dateTime)) return null;
  const allDay = !!it.start.date;
  let start, end, startKey, endKey;
  if (allDay) {
    startKey = it.start.date;
    endKey = addDays((it.end && it.end.date) || addDays(startKey, 1), -1);
    if (endKey < startKey) endKey = startKey;
    start = new Date(utc(startKey));
    end = new Date(utc(endKey) + 864e5);
  } else {
    start = new Date(it.start.dateTime);
    end = new Date((it.end && it.end.dateTime) || it.start.dateTime);
    if (isNaN(start)) return null;
    if (isNaN(end) || end < start) end = new Date(+start);
    startKey = keyOf(start);
    endKey = keyOf(new Date(Math.max(+start, +end - 1)));
  }
  const raw = String(it.summary || '').trim() || 'Untitled event';
  const desc = htmlToText(it.description || '');
  return {
    id: String(it.id || raw + startKey),
    title: (HL_TAG ? raw.replace(HL_TAG, '').trim() : raw) || raw,
    allDay, start, end, startKey, endKey,
    location: String(it.location || '').trim(),
    desc,
    color: GCOLORS[it.colorId] || '',
    flagged: !!HL && (HL.test(raw) || HL.test(desc))
  };
}
const sortEvents = (a, b) => a.startKey < b.startKey ? -1 : a.startKey > b.startKey ? 1
  : (b.allDay - a.allDay) || (a.start - b.start) || a.title.localeCompare(b.title);

const endsAt = e => Math.max(+e.end, +e.start + 36e5);
const isOver = (e, now, today) => e.allDay ? today > e.endKey : endsAt(e) <= +now;
const isNow = (e, now, today) => e.allDay ? e.startKey <= today && today <= e.endKey : +e.start <= +now && +now < endsAt(e);

function timeText(e) {
  if (e.allDay) return e.startKey === e.endKey ? 'All day' : 'Through ' + kShort.format(noon(e.endKey));
  if (+e.end === +e.start) return fTime.format(e.start);
  // formatRange adds dates when the range crosses midnight, so only use it within one day.
  if (keyOf(e.start) === keyOf(e.end) && fTime.formatRange) { try { return fTime.formatRange(e.start, e.end); } catch (_) { /* fall through */ } }
  return fTime.format(e.start) + ' – ' + fTime.format(e.end);
}
function whenText(e, today) {
  if (e.allDay) return e.startKey === e.endKey ? longDay(e.startKey, today) + ' · All day'
    : kShort.format(noon(e.startKey)) + ' – ' + kShort.format(noon(e.endKey));
  if (+e.end - +e.start < 864e5) return longDay(e.startKey, today) + ' · ' + timeText(e);
  return kShort.format(noon(e.startKey)) + ', ' + fTime.format(e.start) + ' – ' + kShort.format(noon(e.endKey)) + ', ' + fTime.format(e.end);
}
function countdown(e, now, today) {
  if (isOver(e, now, today)) return 'Past event';
  if (isNow(e, now, today)) return 'Happening now';
  const mins = (+e.start - +now) / 6e4;
  if (!e.allDay && mins < 60) return 'In ' + Math.max(1, Math.ceil(mins)) + ' min';
  const d = diffDays(e.startKey, today);
  if (d <= 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d < 14) return 'In ' + d + ' days';
  if (d < 60) return 'In ' + Math.round(d / 7) + ' weeks';
  return 'In ' + Math.round(d / 30.4) + ' months';
}

/* ---------- Links ---------- */
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /android/i.test(navigator.userAgent);
const mapUrl = q => (isIOS ? 'https://maps.apple.com/?q=' : 'https://www.google.com/maps/search/?api=1&query=') + encodeURIComponent(q);
const icsFeed = () => 'https://calendar.google.com/calendar/ical/' + encodeURIComponent(C.googleCalendarId) + '/public/basic.ics';
const googleAdd = () => 'https://calendar.google.com/calendar/u/0?cid=' + btoa(C.googleCalendarId).replace(/=+$/, '');
const eventUrl = e => location.origin + location.pathname + '#event-' + encodeURIComponent(e.id);
const stamp = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const ymd = k => k.replace(/-/g, '');

function googleTemplate(e) {
  const dates = e.allDay ? ymd(e.startKey) + '/' + ymd(addDays(e.endKey, 1)) : stamp(e.start) + '/' + stamp(new Date(endsAt(e)));
  const p = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates, details: e.desc, location: e.location });
  return 'https://calendar.google.com/calendar/render?' + p;
}
function icsText(e) {
  const esc = s => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const fold = l => l.length <= 74 ? l : l.match(/.{1,73}/gu).join('\r\n ');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Chapter Calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:' + e.id.replace(/[^\w.-]/g, '') + '@chapter-calendar', 'DTSTAMP:' + stamp(new Date()),
    ...(e.allDay ? ['DTSTART;VALUE=DATE:' + ymd(e.startKey), 'DTEND;VALUE=DATE:' + ymd(addDays(e.endKey, 1))]
      : ['DTSTART:' + stamp(e.start), 'DTEND:' + stamp(new Date(endsAt(e)))]),
    'SUMMARY:' + esc(e.title), e.location && 'LOCATION:' + esc(e.location), e.desc && 'DESCRIPTION:' + esc(e.desc),
    'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).map(fold).join('\r\n');
}
function addToCalendar(e) {
  const text = icsText(e);
  if (isIOS) { location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(text); return; }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  const a = h('a', { href: url, download: (e.title.replace(/[^\w -]+/g, '').trim() || 'event') + '.ics' });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
async function shareEvent(e) {
  const text = e.title + ' — ' + whenText(e, keyOf(new Date())) + (e.location ? ' @ ' + e.location : '');
  if (navigator.share) {
    try { await navigator.share({ title: e.title, text, url: eventUrl(e) }); return; }
    catch (err) { if (err && err.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text + '\n' + eventUrl(e)); toast('Copied. Paste it in the group chat.'); }
  catch (_) { toast('Could not copy on this device.'); }
}
async function copyText(t, msg) {
  try { await navigator.clipboard.writeText(t); toast(msg); } catch (_) { toast('Could not copy on this device.'); }
}

function linkify(text) {
  const out = [];
  text.split(/(https?:\/\/[^\s<>"']+)/g).forEach((part, i) => {
    if (i % 2 && /^https:\/\//.test(part)) {
      let url = part;
      if (url.includes(')') && !url.includes('(')) url = url.slice(0, url.indexOf(')'));
      url = url.replace(/[.,;:!?\]]+$/, '');
      out.push(h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', text: url.replace(/^https:\/\/(www\.)?/, '') }), part.slice(url.length));
    } else out.push(part);
  });
  return out;
}

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- State ---------- */
const S = { events: [], byDay: new Map(), updated: 0, loading: false, error: '', month: null, sel: '', view: 'list', today: '', nextSig: '' };

/* Once a minute: keep the countdown and "updated" line fresh without rebuilding lists the viewer may be using. */
function tick() {
  const now = new Date(), today = keyOf(now);
  if (today !== S.today) { render(); return; }
  if (MODE !== 'embed') renderNext(now, today);
  renderStatus();
}

function setItems(items) {
  S.events = items.map(normalize).filter(Boolean).sort(sortEvents);
  S.byDay = new Map();
  for (const e of S.events) {
    for (let k = e.startKey, n = 0; k <= e.endKey && n < 62; k = addDays(k, 1), n++) {
      if (!S.byDay.has(k)) S.byDay.set(k, []);
      S.byDay.get(k).push(e);
    }
  }
}

/* ---------- Rendering ---------- */
function render() {
  const now = new Date(), today = keyOf(now);
  if (!S.month) { S.month = { y: +today.slice(0, 4), m: +today.slice(5, 7) - 1 }; S.sel = today; }
  S.today = today; S.nextSig = '';
  renderNext(now, today);
  if (MODE !== 'embed') { renderList(now, today); renderMonth(today); }
  renderStatus();
}

function renderNext(now, today) {
  const box = $('next');
  if (MODE === 'embed') {
    box.replaceChildren(h('p', { class: 'label' }, h('span', { class: 'chip', text: 'Live from Google Calendar' })),
      h('h2', { text: 'Everything coming up' }), h('p', { class: 'where', text: 'Tap any event below for details.' }));
    return;
  }
  if (S.loading && !S.events.length) { box.replaceChildren(h('p', { class: 'label', text: 'Loading events…' })); return; }
  const e = S.events.find(x => !isOver(x, now, today));
  const sig = e ? e.id + '|' + countdown(e, now, today) + '|' + today : 'none';
  if (sig === S.nextSig) return;
  S.nextSig = sig;
  if (!e) {
    box.replaceChildren(h('p', { class: 'label', text: 'Next up' }), h('p', { class: 'empty', text: 'Nothing on the calendar yet.' }),
      h('p', { class: 'where', text: 'New events show up here as soon as the exec board adds them.' }));
    return;
  }
  box.replaceChildren(...[
    h('p', { class: 'label' }, 'Next up', h('span', { class: 'chip', text: countdown(e, now, today) }), e.flagged ? h('span', { class: 'badge', text: badgeText }) : null),
    h('h2', { text: e.title }),
    h('p', { class: 'when', text: whenText(e, today) }),
    e.location ? h('p', { class: 'where', text: e.location }) : null,
    h('button', { class: 'btn', type: 'button', onclick: () => openEvent(e), text: 'Details' })
  ].filter(Boolean));
}

function row(e, showDate, dayKey, today) {
  return h('button', {
    class: 'ev' + (dayKey === today ? ' is-today' : ''), type: 'button',
    'aria-label': [e.title, whenText(e, today), e.location, e.flagged && badgeText].filter(Boolean).join(', '),
    onclick: () => openEvent(e)
  },
    h('span', { class: 'date', 'aria-hidden': 'true' }, showDate ? [h('small', { text: dayKey === today ? 'Today' : kWkShort.format(noon(dayKey)) }), h('strong', { text: kDay.format(noon(dayKey)) })] : null),
    h('span', { class: 'body', 'aria-hidden': 'true' },
      h('span', { class: 'title', text: e.title }),
      h('span', { class: 'meta' }, h('i', { class: 'dot', style: e.color ? '--c:' + e.color : null }), timeText(e) + (e.location ? ' · ' + e.location : ''))),
    e.flagged ? h('span', { class: 'badge', 'aria-hidden': 'true', text: badgeText }) : h('span'));
}

function renderList(now, today) {
  const box = $('view-list');
  const up = S.events.filter(e => !isOver(e, now, today));
  if (!up.length) {
    box.replaceChildren(h('div', { class: 'empty-state' }, h('strong', { text: S.loading ? 'Loading…' : 'No upcoming events' }),
      S.loading ? null : 'Check back soon, or look back in the month view.'));
    return;
  }
  const out = [];
  let month = '', list = null, last = '';
  for (const e of up) {
    const k = e.startKey < today ? today : e.startKey;
    if (k.slice(0, 7) !== month) {
      month = k.slice(0, 7); last = '';
      list = h('ol', { class: 'evs' });
      out.push(h('h2', { class: 'mh', text: kMonth.format(noon(month + '-01')) }), list);
    }
    list.append(h('li', null, row(e, k !== last, k, today)));
    last = k;
  }
  box.replaceChildren(...out);
}

function renderMonth(today) {
  const { y, m } = S.month;
  const first = `${y}-${String(m + 1).padStart(2, '0')}-01`;
  const lead = (new Date(utc(first)).getUTCDay() - C.weekStartsOn + 7) % 7;
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  $('mTitle').textContent = kMonth.format(noon(first));
  const cells = [];
  for (let i = 0; i < 7; i++) cells.push(h('span', { class: 'dow', 'aria-hidden': 'true', text: kWkNarrow.format(noon(addDays('2023-01-01', i + C.weekStartsOn))) }));
  let k = addDays(first, -lead);
  for (let i = 0; i < Math.ceil((lead + days) / 7) * 7; i++, k = addDays(k, 1)) {
    const evs = S.byDay.get(k) || [];
    const out = k.slice(0, 7) !== first.slice(0, 7);
    const key = k;
    cells.push(h('button', {
      type: 'button', class: 'day' + (out ? ' out' : '') + (k === today ? ' today' : ''),
      'aria-pressed': String(k === S.sel),
      'aria-label': kLong.format(noon(k)) + ', ' + (evs.length ? evs.length + (evs.length > 1 ? ' events' : ' event') : 'no events'),
      onclick: () => {
        S.sel = key;
        if (out) S.month = { y: +key.slice(0, 4), m: +key.slice(5, 7) - 1 };
        renderMonth(keyOf(new Date()));
      }
    },
      h('span', { class: 'n', text: String(+k.slice(8)) }),
      h('span', { class: 'dots', 'aria-hidden': 'true' }, evs.slice(0, 3).map(e => h('i', { class: 'dot', style: e.color ? '--c:' + e.color : null })), evs.length > 3 ? '+' + (evs.length - 3) : null)));
  }
  $('mGrid').replaceChildren(...cells);

  const evs = S.byDay.get(S.sel) || [];
  $('mDay').replaceChildren(
    h('h3', { text: S.sel === today ? 'Today, ' + kLong.format(noon(S.sel)).replace(/^[^,]+,\s*/, '') : longDay(S.sel, today) }),
    evs.length ? h('ol', { class: 'evs' }, evs.map(e => h('li', null, row(e, false, S.sel, today)))) : h('p', { class: 'muted', text: 'Nothing scheduled.' }));
}

function moveMonth(step) {
  const today = keyOf(new Date());
  let { y, m } = S.month;
  m += step;
  if (m < 0) { m = 11; y--; } else if (m > 11) { m = 0; y++; }
  S.month = { y, m };
  const prefix = `${y}-${String(m + 1).padStart(2, '0')}`;
  S.sel = today.startsWith(prefix) ? today : prefix + '-01';
  renderMonth(today);
}

function ago(t) {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.round(s / 60) + ' min ago';
  if (s < 86400) return Math.round(s / 3600) + ' h ago';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(t);
}

function renderStatus() {
  const n = $('notice');
  let msg = '';
  if (MODE === 'demo') msg = 'Showing sample events. Add your chapter\'s Google Calendar ID in config.js to go live (steps in the README).';
  else if (MODE === 'embed') msg = '';
  else if (S.error) msg = S.error + (S.events.length && S.updated ? ' Showing events saved ' + ago(S.updated) + '.' : '');
  n.textContent = msg; n.hidden = !msg;
  $('updated').textContent = MODE === 'google' && S.updated ? 'Updated ' + ago(S.updated) : MODE === 'demo' ? 'Sample events' : '';
  $('refresh').classList.toggle('spin', S.loading);
  $('refresh').hidden = MODE === 'embed';
}

/* ---------- Sheets ---------- */
function openSheet(children, hash) {
  $('sheetBody').replaceChildren(...children.filter(Boolean));
  const d = $('sheet');
  if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
  $('sheetBody').scrollTop = 0;
  if (hash) history.replaceState(null, '', '#' + hash);
}
function closeSheet() { const d = $('sheet'); if (d.close) d.close(); else d.removeAttribute('open'); }

function openEvent(e) {
  const now = new Date(), today = keyOf(now);
  openSheet([
    h('div', { class: 'sheet-top' }, h('span', { class: 'chip', text: countdown(e, now, today) }), e.flagged ? h('span', { class: 'badge', text: badgeText }) : null),
    h('h2', { id: 'sheetTitle', text: e.title }),
    h('p', { class: 'when' }, h('i', { class: 'dot', style: e.color ? '--c:' + e.color : null }), whenText(e, today)),
    e.location ? h('p', { class: 'where' }, e.location, h('a', { href: mapUrl(e.location), target: '_blank', rel: 'noopener', text: 'Directions' })) : null,
    e.desc ? h('div', { class: 'desc' }, linkify(e.desc)) : null,
    h('div', { class: 'actions' },
      h('button', { class: 'btn primary', type: 'button', onclick: () => addToCalendar(e), text: 'Add to my calendar' }),
      h('a', { class: 'btn', href: googleTemplate(e), target: '_blank', rel: 'noopener', text: 'Google Calendar' }),
      h('button', { class: 'btn', type: 'button', onclick: () => shareEvent(e), text: 'Share' }))
  ], 'event-' + encodeURIComponent(e.id));
}

let installPrompt = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function installSection() {
  if (standalone()) return h('section', { class: 'sheet-sec' }, h('h3', { text: 'You\'re using the app' }), h('p', { text: 'It\'s already on your home screen. Events refresh every time you open it.' }));
  const ios = h('ol', { class: 'steps' },
    h('li', { text: 'Open this page in Safari. If you tapped the link inside a group chat app, use its menu (often ••• or the compass icon) and pick "Open in Safari".' }),
    h('li', { text: 'Tap the Share button (the square with an arrow pointing up).' }),
    h('li', { text: 'Scroll down, tap "Add to Home Screen", then tap Add.' }));
  const android = h('ol', { class: 'steps' },
    h('li', { text: 'Open this page in Chrome. If you tapped the link inside a group chat app, use its menu and pick "Open in browser".' }),
    h('li', { text: 'Tap the ⋮ menu in the top corner.' }),
    h('li', { text: 'Tap "Add to Home screen" or "Install app", then confirm.' }));
  return h('section', { class: 'sheet-sec' },
    h('h3', { id: 'sheetTitle', text: 'Put it on your home screen' }),
    h('p', { text: 'It gets its own icon and opens full screen like any other app. Nothing to download from an app store.' }),
    installPrompt ? h('div', { class: 'actions' }, h('button', {
      class: 'btn primary', type: 'button', text: 'Install app',
      onclick: async () => { const p = installPrompt; installPrompt = null; p.prompt(); try { await p.userChoice; } catch (_) { /* ignore */ } closeSheet(); }
    })) : null,
    isAndroid ? [h('p', { text: 'On Android:' }), android, h('p', { class: 'tip', text: 'On iPhone: open in Safari, tap Share, then "Add to Home Screen".' })]
      : [h('p', { text: 'On iPhone:' }), ios, h('p', { class: 'tip', text: 'On Android: open in Chrome, tap ⋮, then "Add to Home screen".' })]);
}

function subscribeSection() {
  if (MODE === 'demo') return h('section', { class: 'sheet-sec' }, h('h3', { text: 'Get events in your phone\'s calendar' }),
    h('p', { text: 'This turns on once the chapter\'s Google Calendar is connected. Right now the app is showing sample events.' }));
  return h('section', { class: 'sheet-sec' },
    h('h3', { text: 'Get events in your phone\'s calendar' }),
    h('p', { text: 'Subscribe once. Every chapter event appears in your own calendar app with your normal reminders, and changes sync on their own (your phone checks for updates every few hours).' }),
    h('div', { class: 'actions' },
      h('a', { class: 'btn primary', href: icsFeed().replace(/^https:/, 'webcal:'), text: 'iPhone (Apple Calendar)' }),
      h('a', { class: 'btn', href: googleAdd(), target: '_blank', rel: 'noopener', text: 'Google Calendar' }),
      h('button', { class: 'btn', type: 'button', onclick: () => copyText(icsFeed(), 'Calendar link copied. In Outlook choose "Add calendar → From internet".'), text: 'Copy link for Outlook' })));
}

/* ---------- Data loading ---------- */
function demoItems() {
  // Sample events are built on the calendar's own clock, so they read right on any phone.
  const today = keyOf(new Date());
  const zoned = (k, hr, min) => {
    const [y, m, d] = k.split('-').map(Number);
    const wall = Date.UTC(y, m - 1, d, hr, min || 0);
    let t = wall;
    for (let i = 0; i < 2; i++) {
      const p = {};
      for (const x of zoneFmt.formatToParts(new Date(t))) p[x.type] = x.value;
      const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute);
      t += wall - shown;
    }
    return new Date(t);
  };
  const at = (off, hr, min) => zoned(addDays(today, off), hr, min);
  const dk = off => addDays(today, off);
  const timed = (id, summary, off, hr, min, mins, location, description, colorId) => ({
    id, summary, location, description, colorId,
    start: { dateTime: at(off, hr, min).toISOString() }, end: { dateTime: new Date(+at(off, hr, min) + mins * 6e4).toISOString() }
  });
  const allDay = (id, summary, off, days, location, description, colorId) => ({ id, summary, location, description, colorId, start: { date: dk(off) }, end: { date: dk(off + days) } });
  const dow = new Date(utc(today)).getUTCDay();
  const items = [];
  for (let w = -5; w < 12; w++) {
    items.push(timed('meeting' + w, 'Chapter meeting (mandatory)', (7 - dow) % 7 + 7 * w, 19, 0, 90, 'Chapter house, main room', 'Weekly business meeting for all actives. Business casual.', '11'));
    items.push(timed('exec' + w, 'Exec board meeting', (4 - dow + 7) % 7 + 7 * w, 20, 0, 60, 'Library, room 204', 'Officers only. Send agenda items to the president by noon.', '8'));
  }
  items.push(
    timed('fooddrive', 'Philanthropy: canned food drive', 2, 10, 0, 240, 'Student union lawn', 'Bring two canned goods. Shift sign-up sheet: https://example.com/signup', '2'),
    timed('dinner', 'Brotherhood dinner', 4, 18, 30, 120, 'Mario\'s Trattoria, 112 College Ave', 'Chapter is covering the first pizza for each table.', '9'),
    timed('hoops', 'Intramural basketball', 6, 21, 0, 60, 'Rec center, court 3', 'Wear chapter colors. Spectators welcome.', '7'),
    allDay('retreat', 'Winter retreat', 9, 3, 'Lakeview Lodge', 'Carpools leave the chapter house at 9 AM on day one. Packing list:\n• Sleeping bag\n• Warm layers\n• $40 for food', '6'),
    timed('study', 'Study hours', 15, 18, 0, 180, 'Library, 3rd floor', 'Required for members under a 3.0.', ''),
    timed('formal', 'Winter formal', 23, 20, 0, 240, 'Grand Hotel ballroom', 'Formal attire. Dates welcome. Tickets are $45 per couple, pay the treasurer by the Friday before.', '3'),
    timed('alumni', 'Alumni mixer', 33, 17, 30, 150, 'Chapter house', 'Meet chapter alumni. Bring your resume.', '5'),
    timed('party', 'Holiday party', -3, 20, 0, 180, 'Chapter house', '', '4')
  );
  return items;
}

function loadCache() {
  try { const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); return c && Array.isArray(c.items) ? c : null; } catch (_) { return null; }
}
function saveCache(items) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), items })); } catch (_) { /* storage full or off */ }
}

async function fetchGoogle() {
  const now = new Date();
  const min = new Date(now.getFullYear(), now.getMonth() - 6, 1);
  const max = new Date(now.getFullYear(), now.getMonth() + 13, 1);
  const items = [];
  let token = '';
  for (let page = 0; page < 6; page++) {
    const u = new URL('https://www.googleapis.com/calendar/v3/calendars/' + encodeURIComponent(C.googleCalendarId) + '/events');
    const p = {
      key: C.googleApiKey, singleEvents: 'true', orderBy: 'startTime', maxResults: '2500',
      timeMin: min.toISOString(), timeMax: max.toISOString(),
      fields: 'items(id,status,summary,description,location,start,end,colorId),nextPageToken'
    };
    if (token) p.pageToken = token;
    for (const [k, v] of Object.entries(p)) u.searchParams.set(k, v);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    let res;
    try { res = await fetch(u, { signal: ctrl.signal }); } finally { clearTimeout(timer); }
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.json()).error.message; } catch (_) { /* no body */ }
      const err = new Error(detail || res.statusText); err.status = res.status; throw err;
    }
    const j = await res.json();
    items.push(...(j.items || []).filter(x => x.status !== 'cancelled'));
    token = j.nextPageToken;
    if (!token) break;
  }
  return items;
}

async function refresh() {
  if (MODE === 'demo') { setItems(demoItems()); S.updated = Date.now(); render(); return; }
  if (MODE !== 'google' || S.loading) return;
  S.loading = true; renderStatus();
  try {
    const items = await fetchGoogle();
    setItems(items); saveCache(items);
    S.updated = Date.now(); S.error = '';
  } catch (err) {
    if (!navigator.onLine) S.error = 'You\'re offline.';
    else if (err.status === 404) S.error = 'Calendar not found. Make sure it\'s set to public in Google Calendar and the ID in config.js is right.';
    else if (err.status === 400 || err.status === 403) S.error = 'Google Calendar refused the request (' + (err.message || err.status) + '). Check the API key settings in the README.';
    else S.error = 'Couldn\'t reach Google Calendar.';
  } finally {
    S.loading = false;
    render();
  }
}

function showEmbed() {
  $('views').classList.add('embed');
  $('tabs').hidden = true;
  const p = new URLSearchParams({
    src: C.googleCalendarId, ctz: TZ, mode: 'AGENDA', showTitle: '0', showPrint: '0',
    showCalendars: '0', showTz: '0', wkst: String(C.weekStartsOn + 1)
  });
  const box = $('view-embed');
  box.hidden = false;
  box.replaceChildren(h('iframe', { class: 'embed-frame', title: 'Chapter events', src: 'https://calendar.google.com/calendar/embed?' + p, loading: 'lazy' }));
}

/* ---------- Wiring ---------- */
function setView(v) {
  S.view = v;
  $('views').dataset.view = v;
  $('tab-list').setAttribute('aria-selected', String(v === 'list'));
  $('tab-month').setAttribute('aria-selected', String(v === 'month'));
}

function openFromHash() {
  const m = /^#event-(.+)$/.exec(location.hash);
  if (!m) return;
  let id = m[1];
  try { id = decodeURIComponent(id); } catch (_) { /* keep raw */ }
  const e = S.events.find(x => x.id === id);
  if (e) openEvent(e);
}

function start() {
  applyBrand();
  $('tab-list').addEventListener('click', () => setView('list'));
  $('tab-month').addEventListener('click', () => setView('month'));
  $('tabs').addEventListener('keydown', ev => {
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { const v = S.view === 'list' ? 'month' : 'list'; setView(v); $('tab-' + v).focus(); }
  });
  $('mPrev').addEventListener('click', () => moveMonth(-1));
  $('mNext').addEventListener('click', () => moveMonth(1));
  $('mToday').addEventListener('click', () => {
    const today = keyOf(new Date());
    S.month = { y: +today.slice(0, 4), m: +today.slice(5, 7) - 1 }; S.sel = today; renderMonth(today);
  });
  $('refresh').addEventListener('click', refresh);
  $('getApp').addEventListener('click', () => openSheet([installSection(), subscribeSection()]));
  $('getSub').addEventListener('click', () => openSheet([subscribeSection(), installSection()]));
  $('sheetClose').addEventListener('click', closeSheet);
  const d = $('sheet');
  d.addEventListener('click', ev => { if (ev.target === d) closeSheet(); });
  d.addEventListener('close', () => { if (location.hash) history.replaceState(null, '', location.pathname + location.search); });

  addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); installPrompt = ev; });
  addEventListener('appinstalled', () => { installPrompt = null; toast('Installed. Look for it on your home screen.'); });
  addEventListener('hashchange', openFromHash);
  if (standalone()) $('getApp').textContent = 'How it works';

  if (MODE === 'embed') { showEmbed(); render(); return; }

  if (MODE === 'google') {
    const cached = loadCache();
    if (cached) { setItems(cached.items); S.updated = cached.at; }
    else S.loading = true;
  }
  render();
  S.loading = false;
  refresh().then(openFromHash);

  addEventListener('online', refresh);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - S.updated > 5 * 6e4) refresh();
  });
  setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (MODE === 'google' && Date.now() - S.updated > 10 * 6e4) refresh(); else tick();
  }, 6e4);
}

start();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* app still works online */ }));
}
})();
