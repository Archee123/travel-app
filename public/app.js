'use strict';
// Plain JS single-page app. Data lives in Neon (via /api/trips); each trip is one JSON document,
// so opening a trip is 1 request and each save is 1 request. No polling, no background calls.

const $app = document.getElementById('app');
const $dlg = document.getElementById('dlg');
const $form = document.getElementById('dlgform');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
const link = (u, text) => (safeUrl(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(text || 'link')}</a>` : '');

// ---------- API ----------
async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 401) { showLogin(); throw new Error('login'); }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}

// ---------- state ----------
let trip = null; // { id, name, data, updated_at }
let tripsCache = null;

async function saveTrip(quiet) {
  try {
    const saved = await api(`/api/trips?id=${trip.id}`, { method: 'PUT', body: { name: trip.name, data: trip.data, updated_at: trip.updated_at } });
    trip = saved;
    tripsCache = null;
  } catch (e) {
    if (e.message !== 'login') { alert(e.message); await loadTrip(trip.id, true); }
  }
  if (!quiet) render();
}

async function loadTrip(id, force) {
  if (!force && trip && trip.id === id) return trip;
  trip = await api(`/api/trips?id=${id}`);
  trip.data = Object.assign({ legs: [], stays: [], activities: [], currency: 'EUR' }, trip.data || {});
  trip.data.legs.forEach(normaliseLeg);
  return trip;
}

// ---------- field definitions ----------
const MODES = ['train', 'plane', 'bus', 'car', 'ferry', 'taxi', 'walk', 'other'];
// Inline stroke icons (24px grid, currentColor). Tiny, no icon font or extra request.
const ICON_PATHS = {
  train: '<rect x="5" y="3" width="14" height="13" rx="3"/><path d="M5 10h14M9 20l-2 2M15 20l2 2M9 13h.01M15 13h.01"/>',
  plane: '<path d="M10.5 13.5 3 11l1.5-1.5 7 1 4-4.5c1-1 2.6-1.4 3.2-.7.7.6.3 2.2-.7 3.2l-4.5 4 1 7L13 21l-2.5-7.5"/>',
  bus: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M8 21v-3M16 21v-3M8 14.5h.01M16 14.5h.01"/>',
  car: '<path d="M5 16V11l2-5h10l2 5v5M3 16h18v3H3zM5 11h14"/><path d="M7.5 13.5h.01M16.5 13.5h.01"/>',
  ferry: '<path d="M3 17c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0M5 14l1-5h12l1 5M9 9V5h6v4"/>',
  taxi: '<path d="M5 16V11l2-5h10l2 5v5M3 16h18v3H3zM5 11h14M10 3h4v3h-4z"/>',
  walk: '<circle cx="13" cy="4" r="2"/><path d="M10 21l2-6 3 3v3M8 12l3-4 3 2 3 1M11 8l-1 5"/>',
  other: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  hotel: '<path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  daytrip: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  map: '<path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5zM9 4v13M15 6.5v13"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  alert: '<path d="M12 8v5M12 16.5h.01"/><circle cx="12" cy="12" r="9"/>',
  chev: '<path d="M9 6l6 6-6 6"/>', back: '<path d="M15 6l-6 6 6 6"/>', book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5"/>',
};
const icon = (name, label) => `<svg class="icon t-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${ICON_PATHS[name] || ICON_PATHS.other}</svg>`;
const modeBadge = (mode, alt) => `<span class="mode${alt ? ' alt' : ''}">${icon(mode, mode)}</span>`;
const RES = { required: 'Reservation required', recommended: 'Reservation recommended', optional: 'Reservation optional', none: 'No reservation needed', notcovered: 'Not covered by pass' };

const MORE = ['---']; // everything after this marker goes under "More details"
const FIELDS = {
  legs: [
    ['mode', 'Transport', 'select', MODES],
    ['from', 'From'], ['to', 'To'],
    ['date', 'Day', 'date'], ['time', 'Time (optional)', 'time'],
    MORE,
    ['arriveTime', 'Arrival time', 'time'],
    ['railPick', 'Interrail helper: country & train type (fills operator, reservation and link)', 'railpick', null, 'train'],
    ['operator', 'Operator / airline'], ['number', 'Train / flight number'],
    ['reservation', 'Seat reservation (Interrail)', 'select', ['', ...Object.keys(RES)], 'train'],
    ['resFee', 'Reservation fee', 'text', null, 'train'],
    ['price', 'Price (number)', 'number'], ['currency', 'Currency'],
    ['estimate', 'Price is an estimate', 'checkbox'],
    ['url', 'Booking link', 'url'], ['booked', 'Booked', 'checkbox'], ['ref', 'Booking reference'],
    ['notes', 'Notes', 'textarea'],
  ],
  stays: [
    ['url', 'Booking.com (or any) link: paste it and the name and dates fill in', 'url'],
    ['name', 'Hotel / place'], ['city', 'City'],
    ['checkIn', 'Check-in', 'date'], ['checkOut', 'Check-out', 'date'],
    MORE,
    ['price', 'Total price (number)', 'number'], ['currency', 'Currency'], ['estimate', 'Price is an estimate', 'checkbox'],
    ['address', 'Address'], ['booked', 'Booked', 'checkbox'], ['ref', 'Booking reference'], ['notes', 'Notes', 'textarea'],
  ],
  activities: [
    ['title', 'What'], ['city', 'Where (city)'], ['date', 'Day', 'date'],
    MORE,
    ['time', 'Time', 'time'], ['kind', 'Type', 'select', ['activity', 'day trip']],
    ['url', 'Link', 'url'],
    ['price', 'Price (number)', 'number'], ['currency', 'Currency'], ['estimate', 'Price is an estimate', 'checkbox'],
    ['booked', 'Booked', 'checkbox'], ['ref', 'Booking reference'], ['notes', 'Notes', 'textarea'],
  ],
  trip: [
    ['name', 'Trip name'], ['start', 'Start date', 'date'], ['end', 'End date', 'date'],
    ['travellers', 'Who is going'], ['currency', 'Main currency (e.g. EUR, GBP)'],
    ['pass', 'Rail pass (e.g. Interrail Global, 7 days in 1 month, 2nd class)'],
    ['notes', 'Notes', 'textarea'],
  ],
};

// ---------- dialog form ----------
function railPickHtml(v) {
  const opts = ['<option value="">— choose —</option>'];
  for (const [c, info] of Object.entries(RAIL.countries)) {
    opts.push(`<optgroup label="${esc(c)} (${esc(info.op)})">`);
    info.types.forEach((t, i) => {
      const val = `${c}|${i}`;
      opts.push(`<option value="${esc(val)}"${v === val ? ' selected' : ''}>${esc(c)}: ${esc(t[0])} (${esc(t[2])})</option>`);
    });
    opts.push('</optgroup>');
  }
  return `<select name="railPick">${opts.join('')}</select>`;
}

function openForm(title, fields, values, onSave, onDelete) {
  const v = values || {};
  const rows = fields.map(([key, label, type = 'text', options, onlyMode]) => {
    if (key === '---') return '<details><summary>More details (optional)</summary>';
    const wrapAttr = onlyMode ? ` data-only="${onlyMode}"` : '';
    let input;
    if (type === 'select') input = `<select name="${key}">${options.map((o) => `<option${v[key] === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    else if (type === 'textarea') input = `<textarea name="${key}" rows="3">${esc(v[key])}</textarea>`;
    else if (type === 'checkbox') return `<label${wrapAttr}><input type="checkbox" name="${key}"${v[key] ? ' checked' : ''}>${esc(label)}</label>`;
    else if (type === 'railpick') input = railPickHtml(v[key]);
    else input = `<input type="${type}" name="${key}" value="${esc(v[key])}"${type === 'number' ? ' step="any"' : ''}>`;
    return `<label${wrapAttr}>${esc(label)}${input}</label>`;
  });
  if (fields.includes(MORE)) rows.push('</details>');
  $form.innerHTML = `<h2>${esc(title)}</h2>${rows.join('')}
    <div class="btns">${onDelete ? '<button type="button" data-act="del" class="btn-danger">Delete</button>' : ''}
    <button type="button" data-act="cancel" class="btn-quiet">Cancel</button><button type="submit" class="btn-primary">Save</button></div>`;

  const modeSel = $form.elements.mode;
  const syncMode = () => $form.querySelectorAll('[data-only]').forEach((el) => { el.hidden = modeSel && el.dataset.only !== modeSel.value; });
  if (modeSel) { modeSel.onchange = syncMode; syncMode(); }

  const pick = $form.elements.railPick;
  if (pick) pick.onchange = () => {
    const [c, i] = pick.value.split('|');
    const info = RAIL.countries[c]; if (!info) return;
    const t = info.types[+i];
    $form.elements.operator.value = t[3] && !/oebb|bahn|mav/.test(t[3]) ? t[0].split(/ \(| to /)[0] : info.op;
    $form.elements.reservation.value = t[1];
    $form.elements.resFee.value = t[2] + ' (Interrail published fee, ' + RAIL.checked + ')';
    $form.elements.url.value = t[3] || info.url;
  };

  const urlEl = $form.elements.url;
  if (urlEl && $form.elements.checkIn) urlEl.oninput = () => {
    const b = parseBookingUrl(urlEl.value);
    for (const k of ['name', 'checkIn', 'checkOut']) if (b[k] && !$form.elements[k].value) $form.elements[k].value = b[k];
  };

  $form.onclick = async (e) => {
    const act = e.target.dataset.act;
    if (act === 'cancel') $dlg.close();
    if (act === 'del' && confirm('Delete this?')) { $dlg.close(); await onDelete(); }
  };
  $form.onsubmit = async (e) => {
    e.preventDefault();
    const out = {};
    for (const [key, , type] of fields) {
      const el = key !== '---' && $form.elements[key];
      if (!el) continue;
      out[key] = type === 'checkbox' ? el.checked : type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value.trim();
      if (['from', 'to', 'city', 'name', 'title'].includes(key)) out[key] = titleCase(out[key]);
    }
    $dlg.close();
    await onSave(out);
  };
  $dlg.showModal();
}

// ---------- helpers ----------
// booking.com/hotel/fr/le-grand-hotel.en-gb.html?checkin=2027-05-01&checkout=2027-05-03
function parseBookingUrl(u) {
  try {
    const url = new URL(u), out = {};
    const m = url.pathname.match(/\/hotel\/[a-z]{2}\/([^./]+)/i);
    if (m) out.name = m[1].replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    const q = (k) => url.searchParams.get(k);
    const old = (p) => q(p + '_year') && `${q(p + '_year')}-${String(q(p + '_month')).padStart(2, '0')}-${String(q(p + '_monthday')).padStart(2, '0')}`;
    const ci = q('checkin') || old('checkin'), co = q('checkout') || old('checkout');
    if (/^\d{4}-\d{2}-\d{2}$/.test(ci || '')) out.checkIn = ci;
    if (/^\d{4}-\d{2}-\d{2}$/.test(co || '')) out.checkOut = co;
    return out;
  } catch { return {}; }
}
// older journeys stored depart/arrive as one date-time; split into day + optional times
function normaliseLeg(l) {
  if (l.depart && !l.date) { l.date = l.depart.slice(0, 10); l.time = l.depart.slice(11, 16); }
  if (l.arrive && !l.arriveTime) l.arriveTime = l.arrive.slice(11, 16);
  delete l.depart; delete l.arrive;
  return l;
}
const fmtDate = (d) => (d ? new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '');
const fmtTime = (d) => (d && d.length > 10 ? d.slice(11, 16) : '');
const dayOf = (d) => (d ? d.slice(0, 10) : '');
const money = (it, cur) => (it.price === '' || it.price == null ? '' : `${it.estimate ? '~' : ''}${it.price} ${esc(it.currency || cur)}${it.estimate ? ' (est.)' : ''}`);
const legTitle = (l) => `${esc(l.from)} → ${esc(l.to)}`;

function routeCities(d) {
  const out = [];
  for (const l of d.legs) {
    if (l.from && out[out.length - 1] !== l.from) out.push(l.from);
    if (l.to) out.push(l.to);
  }
  return out;
}

function totals(d) {
  const sums = {}; let est = false;
  for (const list of [d.legs, d.stays, d.activities]) for (const it of list) {
    if (typeof it.price === 'number' && !isNaN(it.price)) {
      const c = it.currency || d.currency || 'EUR';
      sums[c] = (sums[c] || 0) + it.price;
      if (it.estimate) est = true;
    }
  }
  const s = Object.entries(sums).map(([c, v]) => `${Math.round(v * 100) / 100} ${esc(c)}`).join(' + ');
  return s ? `${est ? '~' : ''}${s}${est ? ' (includes estimates)' : ''}` : '';
}

const chip = (text, kind) => `<span class="t-chip${kind ? ' t-chip--' + kind : ''}">${kind === 'ok' ? icon('check') : kind && kind.startsWith('alert') ? icon('alert') : ''}${esc(text)}</span>`;
function bookedTag(it) {
  return it.booked ? chip('Booked', 'ok') : chip('Not booked');
}
// the one chip that matters most for this item
function statusChip(it) {
  if (it.booked) return chip('Booked', 'ok');
  if (it.mode === 'train' && it.reservation === 'required') return chip('Reserve seat', 'alert');
  if (it.mode === 'train' && it.reservation === 'notcovered') return chip('Ticket needed', 'alert');
  return chip('Not booked');
}


// ---------- map (Leaflet + OpenStreetMap, loaded only when the Map tab is opened) ----------
let leafletReady = null;
function loadLeaflet() {
  if (leafletReady) return leafletReady;
  leafletReady = new Promise((resolve, reject) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/vendor/leaflet/leaflet.css';
    document.head.appendChild(css);
    const js = document.createElement('script'); js.src = '/vendor/leaflet/leaflet.js';
    js.onload = resolve; js.onerror = () => { leafletReady = null; reject(new Error('Could not load the map')); };
    document.head.appendChild(js);
  });
  return leafletReady;
}

const placeKey = (name) => String(name || '').trim().toLowerCase();
const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const modeColor = (m) => cssVar({ train: '--map-train', plane: '--map-plane', bus: '--map-bus', ferry: '--map-ferry' }[m] || '--map-road');

function placeNames(d) {
  const names = [];
  d.legs.forEach((l) => names.push(l.from, l.to));
  d.stays.forEach((s) => names.push(s.city));
  d.activities.forEach((a) => names.push(a.city));
  return [...new Set(names.filter((n) => n && n.trim()).map((n) => n.trim()))];
}

// ---------- places & rail lines (looked up once, then stored in the trip) ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const titleCase = (t) => (t && t === t.toLowerCase() ? t.replace(/(^|[\s\-'(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : t);

// Place search: Photon (komoot), free OpenStreetMap geocoder. Only called for places never seen before;
// results are stored in the trip.
async function photon(q, stationOnly) {
  const r = await fetch(`https://photon.komoot.io/api/?limit=1&lang=en${stationOnly ? '&osm_tag=railway:station' : ''}&q=${encodeURIComponent(q)}`);
  if (!r.ok) throw new Error('lookup failed');
  const f = (await r.json()).features?.[0];
  return f ? { ll: [f.geometry.coordinates[1], f.geometry.coordinates[0]], name: f.properties.name || '', city: f.properties.city || f.properties.town || f.properties.village || '' } : null;
}

// Returns { ll: [lat, lon], city, station }. Journey ends snap to a railway station; a bare city uses its main station.
async function geocode(name, preferStation = true) {
  const main = MAIN_STATIONS[placeKey(name)];
  if (main) return { ll: [main[3], main[4]], city: main[0], station: main[1] };
  let hit = preferStation ? await photon(name, true) : null;
  const isStn = !!hit;
  if (!hit) hit = await photon(name, false);
  if (!hit) return null;
  let city = hit.city || (isStn ? '' : hit.name) || titleCase(name);
  let station = isStn ? hit.name : '';
  if (station.toLowerCase().startsWith(city.toLowerCase())) station = station.slice(city.length).replace(/^[\s,-]+/, '');
  if (station.toLowerCase() === city.toLowerCase()) station = '';
  return { ll: hit.ll, city, station };
}
const placeLL = (p) => (Array.isArray(p) ? p : p && p.ll) || null;

// Train lines follow the real tracks: BRouter's "rail" profile over OpenStreetMap railway data.
const routeKey = (l) => `${placeKey(l.from)}|${placeKey(l.to)}`;
async function railLine(a, b) {
  const r = await fetch(`https://brouter.de/brouter?lonlats=${a[1]},${a[0]}|${b[1]},${b[0]}&profile=rail&alternativeidx=0&format=geojson`);
  if (!r.ok) return null;
  const coords = (await r.json()).features?.[0]?.geometry?.coordinates;
  if (!coords || coords.length < 2) return null;
  // keep it small: every Nth point, rounded to ~10 m, max ~300 points
  const step = Math.max(1, Math.ceil(coords.length / 300));
  const out = coords.filter((_, i) => i % step === 0 || i === coords.length - 1).map((c) => [Math.round(c[1] * 1e4) / 1e4, Math.round(c[0] * 1e4) / 1e4]);
  return out;
}

async function fillCoords(status) {
  const d = trip.data; d.places = d.places || {}; d.routes = d.routes || {};
  let changed = false;
  const missing = placeNames(d).filter((n) => { const p = d.places[placeKey(n)]; return p === undefined || Array.isArray(p); });
  for (let i = 0; i < missing.length; i++) {
    status.textContent = `Finding places on the map (${i + 1}/${missing.length})…`;
    if (i) await sleep(300);
    const isLegEnd = d.legs.some((l) => [placeKey(l.from), placeKey(l.to)].includes(placeKey(missing[i])));
    try { d.places[placeKey(missing[i])] = await geocode(missing[i], isLegEnd); changed = true; } catch { /* try again next time */ }
  }
  const trains = d.legs.filter((l) => l.mode === 'train' && placeLL(d.places[placeKey(l.from)]) && placeLL(d.places[placeKey(l.to)]) && !(routeKey(l) in d.routes));
  for (let i = 0; i < trains.length; i++) {
    status.textContent = `Tracing rail lines (${i + 1}/${trains.length})…`;
    const l = trains[i];
    try { d.routes[routeKey(l)] = await railLine(placeLL(d.places[placeKey(l.from)]), placeLL(d.places[placeKey(l.to)])); changed = true; } catch { /* straight line for now */ }
  }
  status.textContent = '';
  if (changed) await saveTrip(true);
}

async function drawMap(el, status) {
  try { await loadLeaflet(); } catch (e) { status.textContent = e.message; return; }
  await fillCoords(status);
  const d = trip.data, P = d.places || {};
  const ll = (n) => placeLL(P[placeKey(n)]);
  const R = d.routes || {};
  const map = L.map(el);
  // free dark basemap (CARTO Dark Matter, OpenStreetMap data) to match the site
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 19, subdomains: 'abcd',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>' }).addTo(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  const bounds = [];

  // route lines
  d.legs.forEach((l) => {
    const a = ll(l.from), b = ll(l.to);
    if (!a || !b) return;
    const dashed = l.mode === 'plane' || l.mode === 'ferry';
    const path = (l.mode === 'train' && R[routeKey(l)]) || [a, b];
    L.polyline(path, { color: modeColor(l.mode), weight: 4, opacity: 0.95, dashArray: dashed ? '8 8' : null })
      .bindPopup(`<b>${legTitle(l)}</b><br>${esc(fmtDate(l.date))} ${esc(l.time || '')}<br>${esc(l.operator || '')} ${money(l, d.currency)}${l.url ? '<br>' + link(l.url, 'book / info') : ''}`)
      .addTo(map);
  });

  // one pin per place, with everything that happens there
  const route = routeCities(d);
  placeNames(d).forEach((name) => {
    const p = ll(name); if (!p) return;
    bounds.push(p);
    const k = placeKey(name);
    const stays = d.stays.filter((s) => placeKey(s.city) === k);
    const acts = d.activities.filter((a) => placeKey(a.city) === k);
    const stops = route.map((c, i) => (placeKey(c) === k ? i + 1 : 0)).filter(Boolean);
    const info = P[k] || {}, city = info.city || titleCase(name), station = info.station || '';
    const label = `<b>${esc(city)}</b>${station ? '<br>' + esc(station) : ''}`;
    const html = `${label}${stops.length ? ` <span class="muted">(stop ${stops.join(', ')})</span>` : ''}
      ${stays.map((s) => `<br>${icon('hotel')} ${esc(s.name)} · ${esc(fmtDate(s.checkIn))} → ${esc(fmtDate(s.checkOut))} ${link(s.url, 'link')}`).join('')}
      ${acts.map((a) => `<br>${icon(a.kind === 'day trip' ? 'daytrip' : 'pin')} ${esc(a.title)} · ${esc(fmtDate(a.date))} ${link(a.url, 'link')}`).join('')}
      <br><button class="btn-sm" data-fixplace="${esc(name)}">Wrong spot? Fix</button>`;
    L.circleMarker(p, { radius: stays.length ? 9 : 6, color: cssVar('--text'), weight: 2, fillColor: stops.length ? cssVar('--accent') : cssVar('--surface'), fillOpacity: 1 })
      .bindTooltip(label, { permanent: stops.length > 0, direction: 'top', offset: [0, -8] })
      .bindPopup(html).addTo(map);
  });

  if (bounds.length) map.fitBounds(bounds, { padding: [30, 30], maxZoom: 10 }); else map.setView([50, 10], 4);
  const missing = placeNames(d).filter((n) => !ll(n));
  if (missing.length) status.innerHTML = `<span class="warn">Couldn't find: ${missing.map(esc).join(', ')}</span>. Click "Wrong spot? Fix" on a pin or use a fuller name.`;
}

// ---------- AI import (Claude or ChatGPT, free plans) ----------
const IMPORT_EXAMPLE = {
  legs: [{ mode: 'train', from: 'London', to: 'Paris', date: '2027-05-01', time: '09:01', arriveTime: '12:20', operator: 'Eurostar', number: '9014',
    reservation: 'required', resFee: '€35 pass-holder fare', price: 35, currency: 'EUR', estimate: true, url: 'https://www.eurostar.com', notes: 'Book early, pass-holder seats are limited' }],
  stays: [{ name: 'Hotel name', city: 'Paris', checkIn: '2027-05-01', checkOut: '2027-05-03', price: 240, currency: 'EUR', estimate: true, url: 'https://www.booking.com/...' }],
  activities: [{ title: 'Versailles', kind: 'day trip', city: 'Versailles', date: '2027-05-02', time: '10:00', price: 21, currency: 'EUR', estimate: true, url: 'https://en.chateauversailles.fr', notes: 'RER C from Paris' }],
};

function claudePrompt(d) {
  const route = routeCities(d);
  return `I'm planning a trip in my trip planner app.
Trip: ${trip.name}${d.start ? `, ${d.start} to ${d.end || '?'}` : ''}${d.pass ? `. Rail pass: ${d.pass}` : ''}.
${route.length ? `Route so far: ${route.join(' -> ')}` : 'Route: (describe it here)'}
${d.legs.length ? `Journeys so far:\n${d.legs.map((l) => `- ${l.mode} ${l.from} -> ${l.to} ${l.date || ''} ${l.time || ''}`).join('\n')}` : ''}

Please research each train journey (use web search if you can) for an Interrail pass holder: typical departure times, operator, train number if known,
whether a seat reservation is required/recommended/optional/none (or "notcovered" if the pass isn't valid), the reservation fee,
a normal ticket price as a fallback, and the best link to book. Mark anything that is a guess with "estimate": true.
Also suggest stays and activities only if I ask for them.

Reply with ONLY one JSON code block, no other text, in exactly this shape (leave out fields you don't know; dates YYYY-MM-DD, times HH:MM):
${JSON.stringify(IMPORT_EXAMPLE, null, 2)}`;
}

function parseImport(text) {
  // tolerate what free chatbots tend to add: code fences, smart quotes, comments, trailing commas
  const t = text.replace(/```(json)?/gi, '').replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'")
    .replace(/^\s*\/\/.*$/gm, '').replace(/,\s*([}\]])/g, '$1');
  const a = t.indexOf('{'), b = t.lastIndexOf('}'), c = t.indexOf('[');
  let obj;
  if (c !== -1 && (a === -1 || c < a)) obj = { legs: JSON.parse(t.slice(c, t.lastIndexOf(']') + 1)) };
  else obj = JSON.parse(t.slice(a, b + 1));
  const pick = (k) => (Array.isArray(obj[k]) ? obj[k].filter((x) => x && typeof x === 'object') : []);
  return { legs: pick('legs').map(normaliseLeg), stays: pick('stays'), activities: pick('activities') };
}

function openImport() {
  const d = trip.data;
  const prompt = claudePrompt(d), q = encodeURIComponent(prompt);
  $form.innerHTML = `<h2>AI Import</h2>
    <p class="muted">1. Open Claude or ChatGPT (free plans work). The prompt is filled in for you; add your route or questions and send it.<br>
    2. Copy the answer, paste it below and press Import. Journeys, stays and activities are added to this trip.</p>
    <p class="row"><a class="btn" target="_blank" rel="noopener" href="https://claude.ai/new?q=${q}">Open in Claude</a>
      <a class="btn" target="_blank" rel="noopener" href="https://chatgpt.com/?q=${q}">Open in ChatGPT</a>
      <button type="button" data-act="copy" class="btn-quiet">Copy prompt</button> <span id="copied" class="ok"></span></p>
    <p class="muted">If the prompt doesn't appear in the chat, press Copy prompt and paste it in.</p>
    <label>AI answer<textarea name="paste" rows="10" placeholder='{"legs": [ ... ], "stays": [ ... ], "activities": [ ... ]}'></textarea></label>
    <p id="imperr" class="warn"></p>
    <div class="btns"><button type="button" data-act="cancel" class="btn-quiet">Cancel</button><button type="submit" class="btn-primary">Import</button></div>`;
  $form.onclick = async (e) => {
    const act = e.target.dataset.act;
    if (act === 'cancel') $dlg.close();
    if (act === 'copy') {
      try { await navigator.clipboard.writeText(prompt); document.getElementById('copied').textContent = 'Copied'; }
      catch { $form.elements.paste.value = prompt; }
    }
  };
  $form.onsubmit = async (e) => {
    e.preventDefault();
    let got;
    try { got = parseImport($form.elements.paste.value); } catch { document.getElementById('imperr').textContent = "Couldn't read that. Paste the AI's JSON answer exactly as given."; return; }
    const n = got.legs.length + got.stays.length + got.activities.length;
    if (!n) { document.getElementById('imperr').textContent = 'Nothing to import found.'; return; }
    for (const k of ['legs', 'stays', 'activities']) for (const it of got[k]) {
      // same journey/stay already there? update it instead of adding a duplicate
      const same = d[k].find((x) => (k === 'legs' ? placeKey(x.from) === placeKey(it.from) && placeKey(x.to) === placeKey(it.to)
        : k === 'stays' ? placeKey(x.name) === placeKey(it.name) : placeKey(x.title) === placeKey(it.title)));
      if (same) Object.assign(same, it, { id: same.id }); else d[k].push({ currency: d.currency, ...it, id: uid() });
    }
    $dlg.close();
    await saveTrip();
    alert(`Imported ${n} item${n > 1 ? 's' : ''}.`);
  };
  $dlg.showModal();
}

function openQuickRoute() {
  $form.innerHTML = `<h2>Quick route</h2>
    <p class="muted">Type the places in order, one per line. Add a day after a comma if you know it. A journey is created between each pair.</p>
    <label>Places<textarea name="route" rows="8" placeholder="London, 2027-05-01&#10;Paris, 2027-05-03&#10;Milan&#10;Venice"></textarea></label>
    <label>Transport<select name="mode">${MODES.map((m) => `<option>${m}</option>`).join('')}</select></label>
    <div class="btns"><button type="button" data-act="cancel" class="btn-quiet">Cancel</button><button type="submit" class="btn-primary">Add journeys</button></div>`;
  $form.onclick = (e) => { if (e.target.dataset.act === 'cancel') $dlg.close(); };
  $form.onsubmit = async (e) => {
    e.preventDefault();
    const stops = $form.elements.route.value.split('\n').map((l) => l.split(',').map((x) => x.trim())).filter((x) => x[0]);
    const mode = $form.elements.mode.value;
    for (let i = 0; i < stops.length - 1; i++) {
      const date = /^\d{4}-\d{2}-\d{2}$/.test(stops[i][1] || '') ? stops[i][1] : '';
      trip.data.legs.push({ id: uid(), mode, from: titleCase(stops[i][0]), to: titleCase(stops[i + 1][0]), date, currency: trip.data.currency });
    }
    $dlg.close();
    await saveTrip();
  };
  $dlg.showModal();
}

// ---------- views ----------
function showLogin() {
  $app.innerHTML = `<form id="login" class="login"><h1>Log in</h1>
    <label>Password<input type="password" name="pw" autocomplete="current-password" autofocus required></label>
    <button class="btn-primary">Log in</button><span id="lerr" class="warn" role="alert"></span></form>`;
  document.getElementById('login').onsubmit = async (e) => {
    e.preventDefault();
    const res = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: e.target.pw.value }) });
    if (res.ok) render(); else document.getElementById('lerr').textContent = 'Wrong password';
  };
}

const fmtShort = (d) => (d ? new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '');
const dateRange = (a, b) => [fmtDate(a), b && fmtDate(b)].filter(Boolean).map(esc).join(' – ');

async function viewTrips() {
  tripsCache = tripsCache || (await api('/api/trips'));
  $app.innerHTML = `<div class="page-head"><h1>Trips</h1><button id="newtrip" class="btn-primary">New trip</button></div>
    <h2>${tripsCache.length} trip${tripsCache.length === 1 ? '' : 's'}</h2>
    ${tripsCache.length ? `<div class="trip-list t-card">${tripsCache.map((t) => `<a class="trip-row" href="#/trip/${t.id}">
      <span><span class="name">${esc(t.name)}</span><br><span class="when">${dateRange(t.start, t.end) || 'No dates yet'}</span></span>
      <span class="muted" aria-hidden="true">→</span></a>`).join('')}</div>`
      : '<p class="empty">No trips yet. Start one with New trip.</p>'}`;
  document.getElementById('newtrip').onclick = () => openForm('New trip', FIELDS.trip, { currency: 'EUR' }, async (v) => {
    const { name, ...data } = v;
    const t = await api('/api/trips', { method: 'POST', body: { name: name || 'Untitled trip', data: { ...data, legs: [], stays: [], activities: [] } } });
    tripsCache = null;
    location.hash = `#/trip/${t.id}`;
  });
}

const itemIcon = (kind, it) => (kind === 'legs' ? it.mode : kind === 'stays' ? 'hotel' : it.kind === 'day trip' ? 'daytrip' : 'pin');
const whenCell = (date, t, t2) => `<div class="when">${date ? `<b>${esc(fmtShort(date))}</b>` : '<b class="none">No date</b>'}${t ? `<span class="t">${esc(t)}</span>` : ''}${t2 ? `<small>arr. ${esc(t2)}</small>` : ''}</div>`;

function itemCard(kind, it, i, list) {
  const d = trip.data;
  let head, sub = [], time = '', time2 = '', date = '';
  if (kind === 'legs') {
    head = legTitle(it); time = it.time; time2 = it.arriveTime; date = it.date;
    sub.push([it.operator, it.number].filter(Boolean).map(esc).join(' '));
    if (it.mode === 'train' && it.reservation) sub.push(`${esc(RES[it.reservation])}${it.resFee ? ': ' + esc(it.resFee) : ''}`);
  } else if (kind === 'stays') {
    head = `${esc(it.name || 'Stay')}${it.city ? ', ' + esc(it.city) : ''}`;
    date = it.checkIn;
    if (it.checkOut) sub.push(`Until ${esc(fmtShort(it.checkOut))}`);
    sub.push(esc(it.address));
  } else {
    head = `${it.kind === 'day trip' ? 'Day trip: ' : ''}${esc(it.title)}${it.city ? ', ' + esc(it.city) : ''}`; time = it.time; date = it.date;
  }
  sub.push(money(it, d.currency), link(it.url, 'Book / info'), it.ref ? 'Ref ' + esc(it.ref) : '');
  const mv = kind === 'legs' ? `<button class="btn-icon" data-mv="${i}|-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">${icon('up')}</button>
    <button class="btn-icon" data-mv="${i}|1" ${i === list.length - 1 ? 'disabled' : ''} aria-label="Move down">${icon('down')}</button>` : '';
  return `<div class="board-row item">${whenCell(date, time, time2)}<span class="ic">${icon(itemIcon(kind, it), itemIcon(kind, it))}</span>
    <div><div class="what">${head}</div><div class="sub">${sub.filter(Boolean).join(' · ')}</div>${it.notes ? `<div class="notes">${esc(it.notes)}</div>` : ''}</div>
    ${statusChip(it)}<div class="acts">${mv}<button class="btn-icon" data-edit="${kind}|${i}" aria-label="Edit">${icon('edit')}</button></div></div>`;
}

const LABEL = { legs: 'Travel', stays: 'Stays', activities: 'Activities & day trips' };
const SINGULAR = { legs: 'journey', stays: 'hotel', activities: 'activity' };
const COLS = { legs: 'Journey', stays: 'Stay', activities: 'Activity' };

function viewList(kind) {
  const list = trip.data[kind];
  const sorted = kind === 'legs' ? list : [...list].sort((a, b) => (a.checkIn || a.date || '').localeCompare(b.checkIn || b.date || ''));
  return `${sorted.length ? `<div class="t-card">${sorted.map((it) => itemCard(kind, it, list.indexOf(it), list)).join('')}</div>`
      : `<p class="empty">Nothing here yet. <button class="btn-sm" data-add="${kind}">Add ${SINGULAR[kind]}</button></p>`}`;
}

function eachDay(a, b, fn) { for (let t = new Date(a + 'T12:00'); t.toISOString().slice(0, 10) <= b; t.setDate(t.getDate() + 1)) fn(t.toISOString().slice(0, 10)); }

function tripDays(d) {
  const dates = new Set();
  d.legs.forEach((l) => l.date && dates.add(l.date));
  d.activities.forEach((a) => a.date && dates.add(a.date));
  d.stays.forEach((s) => s.checkIn && eachDay(s.checkIn, s.checkOut || s.checkIn, (x) => dates.add(x)));
  if (d.start && d.end) eachDay(d.start, d.end, (x) => dates.add(x));
  return [...dates].sort();
}

// everything not booked yet: [what, when/where, booking url]
function toBook(d) {
  const out = [];
  const when = (l) => [legTitle(l), l.date ? esc(fmtShort(l.date)) : 'no date'].join(' · ');
  d.legs.forEach((l) => {
    if (l.booked) return;
    if (l.mode === 'train' && l.reservation === 'required') out.push([`${esc(l.operator || 'Train')} seat`, when(l), l.url]);
    else if (l.mode === 'train' && l.reservation === 'notcovered') out.push([`${esc(l.operator || 'Train')} ticket`, when(l), l.url]);
    else if (!['train', 'walk', 'car'].includes(l.mode)) out.push([esc(l.mode[0].toUpperCase() + l.mode.slice(1)), when(l), l.url]);
  });
  d.stays.forEach((s) => !s.booked && out.push([`Hotel in ${esc(s.city || s.name || '?')}`, s.checkIn ? `${esc(fmtShort(s.checkIn))}${s.checkOut ? ' – ' + esc(fmtShort(s.checkOut)) : ''}` : 'no date', s.url]));
  d.activities.forEach((a) => !a.booked && a.url && out.push([esc(a.title), a.date ? esc(fmtShort(a.date)) : 'no date', a.url]));
  return out;
}

function nextJourney(d) {
  const now = new Date().toISOString().slice(0, 16);
  return d.legs.filter((l) => l.date && `${l.date}T${l.time || '23:59'}` >= now)
    .sort((a, b) => `${a.date}${a.time || ''}`.localeCompare(`${b.date}${b.time || ''}`))[0];
}

function journeyCard(l) {
  const d = trip.data, P = d.places || {};
  const stn = (n) => esc((P[placeKey(n)] || {}).station || '');
  let dur = '';
  if (l.time && l.arriveTime) {
    const m = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
    let x = m(l.arriveTime) - m(l.time); if (x < 0) x += 1440;
    dur = `${Math.floor(x / 60)}h ${String(x % 60).padStart(2, '0')}m`;
  }
  const v = (val, cls) => `<div class="t-field__v${val ? (cls ? ' t-field__v--' + cls : '') : ' t-field__v--muted'}">${val || 'Not yet'}</div>`;
  const needRes = l.mode === 'train' && l.reservation === 'required' && !l.booked;
  const res = l.mode === 'train' ? (l.resFee ? esc(l.resFee.replace(/\s*\(.*\)$/, '')) : l.reservation ? esc(RES[l.reservation].replace('Reservation ', '')) : '') : '';
  return `<article class="t-card t-journey" aria-label="Next journey">
    <div class="t-journey__top"><span class="t-lbl">Next · ${esc(fmtShort(l.date))}</span>${l.booked ? chip('Booked', 'ok') : needRes ? chip('Reserve seat', 'alert-solid') : ''}</div>
    <div class="t-journey__ends">
      <div class="t-journey__end--from"><div class="t-lbl">Depart</div><div class="t-journey__time">${esc(l.time || '--')}</div><div class="t-journey__city">${esc(l.from)}</div><div class="t-journey__stn">${stn(l.from)}</div></div>
      <div class="t-journey__dur">${dur}</div>
      <div class="t-journey__end--to"><div class="t-lbl">Arrive</div><div class="t-journey__time">${esc(l.arriveTime || '--')}</div><div class="t-journey__city">${esc(l.to)}</div><div class="t-journey__stn">${stn(l.to)}</div></div>
    </div>
    <div class="t-track" aria-hidden="true"><span class="t-track__dot" style="left:0"></span><span class="t-track__end" style="right:-4px"></span></div>
    <div class="t-fields">
      <div><div class="t-lbl">Operator</div>${v(esc(l.operator || ''))}</div>
      <div><div class="t-lbl">${l.mode === 'plane' ? 'Flight' : 'Train'}</div>${v(esc(l.number || ''))}</div>
      ${l.mode === 'train' ? `<div><div class="t-lbl">Seat reservation</div>${v(res, needRes ? 'alert' : '')}</div>` : ''}
      <div><div class="t-lbl">Price</div>${v(money(l, d.currency))}</div>
    </div></article>`;
}

function toBookCard(items, limit) {
  const shown = limit ? items.slice(0, limit) : items;
  return `<section class="t-card t-todo"><div class="t-todo__head"><span class="t-lbl">Still to book</span><span class="t-todo__n">${items.length}</span></div>
    ${items.length ? shown.map(([what, when, url]) => `<div class="t-todo__item"><div><div class="t-todo__what">${what}</div><div class="t-todo__when">${when}</div></div>${safeUrl(url) ? `<a class="t-link" href="${esc(url)}" target="_blank" rel="noopener">Book</a>` : ''}</div>`).join('')
      : '<div class="t-todo__item"><div class="t-todo__when">Everything is booked.</div></div>'}
    ${limit && items.length > limit ? `<button class="btn-quiet btn-sm todo-more" data-alltodo>Show all ${items.length}</button>` : ''}</section>`;
}

const tRow = (ic, t1, t2, what, sub, it) => `<div class="t-row"><div class="t-row__time">${t1 ? esc(t1) : ''}${t2 ? `<small>arr. ${esc(t2)}</small>` : ''}</div>
  <span class="t-row__ico${ic === 'daytrip' || ic === 'pin' ? ' t-row__ico--nature' : ''}">${icon(ic, ic)}</span>
  <div><div class="t-row__title">${what}</div>${sub ? `<div class="t-row__meta">${sub}</div>` : ''}</div>${it ? statusChip(it) : '<span></span>'}</div>`;

function viewOverview() {
  const d = trip.data;
  const days = tripDays(d);
  const undated = [
    ...d.legs.filter((l) => !l.date).map((l) => [l.mode, legTitle(l), esc(l.operator || ''), l]),
    ...d.stays.filter((x) => !x.checkIn).map((x) => ['hotel', esc(x.name || 'Stay'), esc(x.city || ''), x]),
    ...d.activities.filter((a) => !a.date).map((a) => [a.kind === 'day trip' ? 'daytrip' : 'pin', esc(a.title), esc(a.city || ''), a]),
  ];
  const today = new Date().toISOString().slice(0, 10);

  const dayHtml = days.map((day, n) => {
    const byTime = (a, b) => (a.time || '').localeCompare(b.time || '');
    const legs = d.legs.filter((l) => l.date === day).sort(byTime);
    const acts = d.activities.filter((a) => a.date === day).sort(byTime);
    const outs = d.stays.filter((s) => s.checkOut === day);
    const night = d.stays.find((s) => s.checkIn && s.checkIn <= day && (!s.checkOut || s.checkOut > day));
    const rows = [
      ...legs.map((l) => tRow(l.mode, l.time, l.arriveTime, legTitle(l), [[l.operator, l.number].filter(Boolean).map(esc).join(' '), l.resFee ? esc(l.resFee) : money(l, d.currency)].filter(Boolean).join(' · '), l)),
      ...acts.map((a) => tRow(a.kind === 'day trip' ? 'daytrip' : 'pin', a.time, '', `${a.kind === 'day trip' ? 'Day trip: ' : ''}${esc(a.title)}`, [esc(a.city), money(a, d.currency)].filter(Boolean).join(' · '), a)),
    ];
    const dt = new Date(day + 'T12:00');
    // every day has a hotel slot: tonight's stay, or an empty slot to fill
    const si = night ? d.stays.indexOf(night) : -1;
    const nights = night && night.checkOut ? Math.round((new Date(night.checkOut) - new Date(night.checkIn)) / 864e5) : 0;
    const nightNo = night ? Math.round((new Date(day) - new Date(night.checkIn)) / 864e5) + 1 : 0;
    const outNote = outs.length ? ` · check out ${esc(outs[0].name)} today` : '';
    const stay = night
      ? `<div class="t-stay"><span class="t-stay__ico">${icon('hotel', 'Hotel')}</span><div><div class="t-lbl">Tonight</div>
          <div class="t-stay__name">${esc(night.name || 'Stay')}${night.city ? `<span>, ${esc(night.city)}</span>` : ''}</div>
          <div class="t-stay__meta">${nights > 1 ? `Night ${nightNo} of ${nights}` : '1 night'}${night.checkIn === day ? ' · check in today' : ''}${outNote}</div></div>
          ${statusChip(night)}<button class="btn-icon" data-edit="stays|${si}" aria-label="Edit hotel">${icon('edit')}</button></div>`
      : `<div class="t-stay t-stay--empty"><span class="t-stay__ico">${icon('hotel')}</span><div><div class="t-lbl">Tonight</div><div class="t-stay__meta">No hotel yet${outNote}</div></div>
          <button data-add="stays" data-day="${day}">${icon('plus')}Add hotel</button></div>`;
    return `<section class="t-card t-day"${day === today ? ' id="today"' : ''}><header class="t-day__head"><div class="t-day__date"><span class="t-day__num">${dt.getDate()}</span>
      <span><div class="t-day__wk${day === today ? ' t-day__today' : ''}">${dt.toLocaleDateString('en-GB', { weekday: 'long' })}${day === today ? ' · today' : ''}</div><div class="t-day__sub">${dt.toLocaleDateString('en-GB', { month: 'long' })} · Day ${n + 1}</div></span></div></header>
      ${rows.join('')}${stay}</section>`;
  }).join('');

  const next = nextJourney(d);
  return `<div class="overview"><div class="days">
    ${dayHtml || '<p class="empty">Add journeys, hotels or activities with dates, or set the trip dates under Details, to see the trip day by day.</p>'}
    ${undated.length ? `<h2>No day set yet</h2><div class="t-card">${undated.map(([ic, a, b, it]) => tRow(ic, '', '', a, b, it)).join('')}</div>` : ''}
    </div><aside class="rail">${next ? journeyCard(next) : ''}<div class="todo-wrap">${toBookCard(toBook(d), window.innerWidth < 900 ? 3 : 0)}</div></aside></div>`;
}

function viewDetails() {
  const d = trip.data;
  return `<div class="table-wrap"><table>
    <tr><th>Dates</th><td>${dateRange(d.start, d.end) || '–'}</td></tr>
    <tr><th>Who</th><td>${esc(d.travellers) || '–'}</td></tr>
    <tr><th>Rail pass</th><td>${esc(d.pass) || '–'}</td></tr>
    <tr><th>Currency</th><td>${esc(d.currency) || '–'}</td></tr>
    <tr><th>Budget so far</th><td>${totals(d) || '–'}</td></tr>
    <tr><th>Notes</th><td style="white-space:pre-line">${esc(d.notes) || '–'}</td></tr></table></div>
    <p class="actions" style="margin-top:var(--s-5)"><button id="edittrip">Edit trip details</button><button id="deltrip" class="btn-danger">Delete trip</button></p>`;
}

async function viewTrip(id, tab) {
  await loadTrip(id);
  const d = trip.data;
  const tabs = [['overview', 'Overview', 'list'], ['map', 'Map', 'map'], ['legs', 'Travel', 'train'], ['stays', 'Stays', 'hotel'], ['activities', 'Activities', 'daytrip'], ['details', 'Details', 'info']];
  document.title = `${trip.name} · Trips`;
  const nTodo = toBook(d).length;
  const navLink = ([k, l, ic]) => `<a href="#/trip/${id}/${k}"${k === tab ? ' aria-current="page"' : ''}>${icon(ic)}<span>${l}</span>${k === 'overview' && nTodo ? `<span class="t-side__badge" aria-label="${nTodo} to book">${nTodo}</span>` : ''}</a>`;
  $app.innerHTML = `<div class="trip-layout">
    <aside class="sidebar">
      <div><div class="t-lbl">Trip</div><button class="trip-name" data-tripmenu>${esc(trip.name)}${icon('chev')}</button></div>
      <button data-add="legs" class="btn-primary btn-lg">${icon('plus')}Add journey</button>
      <nav class="t-side" aria-label="Trip sections">${tabs.map(navLink).join('')}</nav>
      <div class="side-foot"><a href="#/">${icon('back')}All trips</a><a href="#/guide">${icon('book')}Interrail guide</a></div>
    </aside>
    <header class="phone-top"><button class="trip-name" data-tripmenu>${esc(trip.name)}${icon('chev')}</button>
      <button class="btn-primary btn-icon" data-more aria-label="Add">${icon('plus')}</button></header>
    <div class="trip-main">${tab === 'overview' ? viewOverview() : tab === 'map' ? `<p id="mapstatus" class="muted"></p><div id="map"></div>
      <div class="legend"><span><i style="color:${modeColor('train')}"></i>Train</span><span><i style="color:${modeColor('bus')}"></i>Bus</span><span><i class="dash" style="color:${modeColor('plane')}"></i>Plane</span><span><i class="dash" style="color:${modeColor('ferry')}"></i>Ferry</span><span>Filled pins are stops; bigger pins have a stay.</span></div>`
      : tab === 'details' ? viewDetails() : viewList(tab)}</div>
    <nav class="t-bar bottom-bar" aria-label="Trip sections">${tabs.slice(0, 5).map(navLink).join('')}</nav>
  </div>
  <div class="hidden-acts" hidden><button data-add="legs"></button><button data-add="stays"></button><button data-add="activities"></button><button id="quickroute"></button><button id="import"></button><button id="edittrip"></button></div>`;
  if (tab === 'map') drawMap(document.getElementById('map'), document.getElementById('mapstatus'));

  $app.onclick = async (e) => {
    const t = e.target.closest('button, a') || e.target;
    if (t.dataset && 'more' in t.dataset) { openMore(); return; }
    if (t.dataset && 'tripmenu' in t.dataset) { openTripMenu(id); return; }
    if (t.dataset && 'alltodo' in t.dataset) { t.closest('.todo-wrap').innerHTML = toBookCard(toBook(d)); return; }
    if (t.dataset.add) {
      const kind = t.dataset.add;
      const last = d.legs[d.legs.length - 1] || {};
      let defaults = kind === 'legs' ? { mode: last.mode || 'train', from: last.to || '' } : kind === 'stays' ? { city: last.to || '' } : {};
      if (kind === 'stays' && t.dataset.day) {
        // hotel for a given night: check in that day, out the next; city = where the last journey up to that day ends
        const day = t.dataset.day, next = new Date(day + 'T12:00'); next.setDate(next.getDate() + 1);
        const before = d.legs.filter((l) => l.date && l.date <= day).sort((a, b) => `${a.date}${a.time || ''}`.localeCompare(`${b.date}${b.time || ''}`)).pop();
        defaults = { city: (before || last).to || '', checkIn: day, checkOut: next.toISOString().slice(0, 10) };
      }
      openForm(`Add ${SINGULAR[kind]}`, FIELDS[kind], { currency: d.currency, ...defaults }, async (v) => { d[kind].push({ id: uid(), ...v }); await saveTrip(); });
    } else if (t.dataset.edit) {
      const [kind, i] = t.dataset.edit.split('|');
      const it = d[kind][+i];
      openForm(`Edit ${SINGULAR[kind]}`, FIELDS[kind], it,
        async (v) => { Object.assign(it, v); await saveTrip(); },
        async () => { d[kind].splice(+i, 1); await saveTrip(); });
    } else if (t.dataset.mv) {
      const [i, dir] = t.dataset.mv.split('|').map(Number);
      const l = d.legs; [l[i], l[i + dir]] = [l[i + dir], l[i]];
      await saveTrip();
    } else if (t.dataset.fixplace) {
      const name = t.dataset.fixplace;
      const q = prompt(`Which place or station is "${name}"? (e.g. "London St Pancras" or "Paris, France")`, name);
      if (!q) return;
      const p = await geocode(q).catch(() => null);
      if (!p) return alert('Not found, try another spelling.');
      d.places = d.places || {}; d.places[placeKey(name)] = p;
      // re-trace rail lines touching this place
      Object.keys(d.routes || {}).forEach((rk) => rk.split('|').includes(placeKey(name)) && delete d.routes[rk]);
      await saveTrip();
    } else if (t.id === 'import') { openImport();
    } else if (t.id === 'quickroute') { openQuickRoute();
    } else if (t.id === 'edittrip') {
      openForm('Trip details', FIELDS.trip, { ...d, name: trip.name }, async (v) => { const { name, ...rest } = v; trip.name = name || trip.name; Object.assign(d, rest); await saveTrip(); });
    } else if (t.id === 'deltrip' && confirm(`Delete "${trip.name}" and everything in it?`)) {
      await api(`/api/trips?id=${id}`, { method: 'DELETE' });
      trip = null; tripsCache = null; location.hash = '#/';
    }
  };
}

function sheet(title, buttons) {
  $form.innerHTML = `<h2>${esc(title)}</h2><div class="sheet">${buttons.map(([label, ic, go, href]) => href
    ? `<a class="btn sheet-btn" href="${href}">${icon(ic)}${esc(label)}</a>`
    : `<button type="button" class="sheet-btn" data-go="${go}">${icon(ic)}${esc(label)}</button>`).join('')}</div>
    <div class="btns"><button type="button" class="btn-quiet">Close</button></div>`;
  $form.onclick = (e) => {
    const b = e.target.closest('button, a'); if (!b) return;
    $dlg.close();
    if (b.dataset.go) document.querySelector(`#app .hidden-acts ${b.dataset.go}`)?.click();
  };
  $form.onsubmit = (e) => e.preventDefault();
  $dlg.showModal();
}
const openMore = () => sheet('Add', [['Journey', 'train', '[data-add=legs]'], ['Hotel', 'hotel', '[data-add=stays]'], ['Activity or day trip', 'daytrip', '[data-add=activities]'], ['Quick route', 'map', '#quickroute'], ['AI Import', 'plus', '#import']]);
const openTripMenu = (id) => sheet(trip.name, [['Trip details', 'info', '', `#/trip/${id}/details`], ['Edit trip details', 'edit', '#edittrip'], ['All trips', 'back', '', '#/'], ['Interrail guide', 'book', '', '#/guide']]);

function viewGuide() {
  const rows = Object.entries(RAIL.countries).map(([c, info]) => `<tr><td><b>${esc(c)}</b><br>${link(info.url, info.op)}</td>
    <td>${info.types.map((t) => `${esc(t[0])}: <span class="${t[1] === 'required' || t[1] === 'notcovered' ? 'warn' : ''}">${esc(RES[t[1]])}</span>, ${esc(t[2])}`).join('<br>')}</td></tr>`).join('');
  $app.innerHTML = `<div class="prose"><h1>How Interrail works</h1>
  <h2>1. The pass</h2>
  <p>An <b>Interrail Pass</b> is one ticket that lets you ride most trains in 33 European countries. With a
  <b>Global Pass</b> you pick a number of <i>travel days</i> within a period (for example 7 days within 1 month). On a travel day you can take as
  many trains as you like. Days you don't use a train don't count. Over-60s get about 10% off (senior price). Prices start around €200–€250
  for the shortest 2nd-class pass <span class="muted">(estimate; check ${link(RAIL.links.passes, 'interrail.eu')} for current prices)</span>.</p>
  <ul>
    <li>The pass lives in the <b>Rail Planner app</b>. Before each train, add the journey in the app and activate the day. Show the QR code to the conductor.</li>
    <li>In your <b>home country</b> (where you live) the pass only covers one trip out and one trip back, for example London to the Eurostar and home again.</li>
    <li>It does <b>not</b> cover some private trains (for example Italo in Italy, Ouigo in Spain), most mountain railways, buses or city transport.</li>
  </ul>
  <h2>2. Seat reservations (the extra bit)</h2>
  <p>The pass gets you on the train. Some trains <b>also</b> need a <b>seat reservation</b>, a small extra ticket for a specific seat.</p>
  <ul>
    <li><span class="warn">Required</span>: you must book it before boarding. Mostly high-speed trains (France TGV, Italy Frecciarossa, Spain AVE), Eurostar and night trains.</li>
    <li>Recommended or optional: you can just get on, but busy trains (Fridays, Sundays, summer) may be full, so it's worth it for long journeys.</li>
    <li>No reservation: regional and many intercity trains (Germany regional, Netherlands, Switzerland, Belgium). Just hop on.</li>
  </ul>
  <p>Where to book reservations: the train company's own website is usually cheapest (links below), or the
  ${link(RAIL.links.reservations, 'Interrail reservation service')} (adds a small booking fee but covers everything in one place).
  Book early for Eurostar, French TGVs and night trains, because pass-holder seats are limited.
  More detail: ${link(RAIL.links.seat61, 'Seat61 reservations guide')}.</p>
  <h2>3. Plan routes</h2>
  <p>Use the ${link(RAIL.links.planner, 'Interrail journey planner')} or the Rail Planner app to see times and whether a train needs a reservation.</p>
  <h2>Reservation rules by country</h2>
  <p class="muted">Fees are per person for 2nd class, as published by Interrail (checked ${esc(RAIL.checked)}). They change, so confirm when booking.</p>
  </div><div class="table-wrap"><table class="guide-table"><tr><th>Country / where to book</th><th>Trains</th></tr>${rows}</table></div>`;
}

// ---------- router ----------
async function render() {
  const [, page, id, tab] = (location.hash || '#/').split('/');
  document.body.classList.toggle('in-trip', page === 'trip');
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.nav === (page === 'guide' ? 'guide' : '')));
  try {
    if (page === 'trip' && id) await viewTrip(id, tab || 'overview');
    else if (page === 'guide') viewGuide();
    else { document.title = 'Trips'; await viewTrips(); }
  } catch (e) {
    if (e.message !== 'login') $app.innerHTML = `<p class="err">${esc(e.message)}</p>`;
  }
}
window.addEventListener('hashchange', render);
render();
