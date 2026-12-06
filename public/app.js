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
  return trip;
}

// ---------- field definitions ----------
const MODES = ['train', 'plane', 'bus', 'car', 'ferry', 'taxi', 'walk', 'other'];
const MODE_ICON = { train: '🚆', plane: '✈️', bus: '🚌', car: '🚗', ferry: '⛴️', taxi: '🚕', walk: '🚶', other: '➡️' };
const RES = { required: 'Reservation required', recommended: 'Reservation recommended', optional: 'Reservation optional', none: 'No reservation needed', notcovered: 'Not covered by pass' };

const FIELDS = {
  legs: [
    ['mode', 'Transport', 'select', MODES],
    ['from', 'From'], ['to', 'To'],
    ['depart', 'Departs', 'datetime-local'], ['arrive', 'Arrives', 'datetime-local'],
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
    ['city', 'City'], ['name', 'Hotel / place'],
    ['checkIn', 'Check-in', 'date'], ['checkOut', 'Check-out', 'date'],
    ['address', 'Address'], ['url', 'Link', 'url'],
    ['price', 'Total price (number)', 'number'], ['currency', 'Currency'], ['estimate', 'Price is an estimate', 'checkbox'],
    ['booked', 'Booked', 'checkbox'], ['ref', 'Booking reference'], ['notes', 'Notes', 'textarea'],
  ],
  activities: [
    ['kind', 'Type', 'select', ['activity', 'day trip']],
    ['title', 'What'], ['city', 'City / place'],
    ['date', 'Date', 'date'], ['time', 'Time', 'time'],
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
    const wrapAttr = onlyMode ? ` data-only="${onlyMode}"` : '';
    let input;
    if (type === 'select') input = `<select name="${key}">${options.map((o) => `<option${v[key] === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    else if (type === 'textarea') input = `<textarea name="${key}" rows="3">${esc(v[key])}</textarea>`;
    else if (type === 'checkbox') return `<label${wrapAttr}><input type="checkbox" name="${key}"${v[key] ? ' checked' : ''}> ${esc(label)}</label>`;
    else if (type === 'railpick') input = railPickHtml(v[key]);
    else input = `<input type="${type}" name="${key}" value="${esc(v[key])}"${type === 'number' ? ' step="any"' : ''}>`;
    return `<label${wrapAttr}>${esc(label)}${input}</label>`;
  });
  $form.innerHTML = `<h2>${esc(title)}</h2>${rows.join('')}
    <div class="btns">${onDelete ? '<button type="button" data-act="del" class="warn">Delete</button>' : ''}
    <button type="button" data-act="cancel">Cancel</button><button type="submit">Save</button></div>`;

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

  $form.onclick = async (e) => {
    const act = e.target.dataset.act;
    if (act === 'cancel') $dlg.close();
    if (act === 'del' && confirm('Delete this?')) { $dlg.close(); await onDelete(); }
  };
  $form.onsubmit = async (e) => {
    e.preventDefault();
    const out = {};
    for (const [key, , type] of fields) {
      const el = $form.elements[key];
      if (!el) continue;
      out[key] = type === 'checkbox' ? el.checked : type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value.trim();
    }
    $dlg.close();
    await onSave(out);
  };
  $dlg.showModal();
}

// ---------- helpers ----------
const fmtDate = (d) => (d ? new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '');
const fmtTime = (d) => (d && d.length > 10 ? d.slice(11, 16) : '');
const dayOf = (d) => (d ? d.slice(0, 10) : '');
const money = (it, cur) => (it.price === '' || it.price == null ? '' : `${it.estimate ? '~' : ''}${it.price} ${esc(it.currency || cur)}${it.estimate ? ' (est.)' : ''}`);
const legTitle = (l) => `${MODE_ICON[l.mode] || ''} ${esc(l.from)} → ${esc(l.to)}`;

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

function bookedTag(it) {
  return it.booked ? '<span class="tag ok">booked</span>' : '<span class="tag warn">not booked</span>';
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
const MODE_COLOR = { train: '#c00000', plane: '#1f5fbf', bus: '#e07b00', car: '#555', ferry: '#008a8a', taxi: '#555', walk: '#888', other: '#888' };

function placeNames(d) {
  const names = [];
  d.legs.forEach((l) => names.push(l.from, l.to));
  d.stays.forEach((s) => names.push(s.city));
  d.activities.forEach((a) => names.push(a.city));
  return [...new Set(names.filter((n) => n && n.trim()).map((n) => n.trim()))];
}

// Look up coordinates once per place name (OpenStreetMap Nominatim, max 1 request/second)
// and store them in the trip, so the map never geocodes the same place twice.
async function geocode(q) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`, { headers: { 'Accept-Language': 'en' } });
  const j = await r.json();
  return j[0] ? [Number(j[0].lat), Number(j[0].lon)] : null;
}

async function fillCoords(status) {
  const d = trip.data; d.places = d.places || {};
  const missing = placeNames(d).filter((n) => !(placeKey(n) in d.places));
  if (!missing.length) return;
  for (let i = 0; i < missing.length; i++) {
    status.textContent = `Finding places on the map (${i + 1}/${missing.length})…`;
    if (i) await new Promise((r) => setTimeout(r, 1100));
    try { d.places[placeKey(missing[i])] = await geocode(missing[i]); } catch { /* leave for next time */ }
  }
  status.textContent = '';
  await saveTrip(true);
}

async function drawMap(el, status) {
  try { await loadLeaflet(); } catch (e) { status.textContent = e.message; return; }
  await fillCoords(status);
  const d = trip.data, P = d.places || {};
  const ll = (n) => P[placeKey(n)] || null;
  const map = L.map(el);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
  const bounds = [];

  // route lines
  d.legs.forEach((l) => {
    const a = ll(l.from), b = ll(l.to);
    if (!a || !b) return;
    const dashed = l.mode === 'plane' || l.mode === 'ferry';
    L.polyline([a, b], { color: MODE_COLOR[l.mode] || '#888', weight: 4, opacity: 0.8, dashArray: dashed ? '8 8' : null })
      .bindPopup(`<b>${legTitle(l)}</b><br>${esc(fmtDate(l.depart))} ${esc(fmtTime(l.depart))}<br>${esc(l.operator || '')} ${money(l, d.currency)}${l.url ? '<br>' + link(l.url, 'book / info') : ''}`)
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
    const html = `<b>${esc(name)}</b>${stops.length ? ` <span class="muted">(stop ${stops.join(', ')})</span>` : ''}
      ${stays.map((s) => `<br>🏨 ${esc(s.name)} · ${esc(fmtDate(s.checkIn))} → ${esc(fmtDate(s.checkOut))} ${link(s.url, 'link')}`).join('')}
      ${acts.map((a) => `<br>${a.kind === 'day trip' ? '🗺️' : '📍'} ${esc(a.title)} · ${esc(fmtDate(a.date))} ${link(a.url, 'link')}`).join('')}
      <br><button data-fixplace="${esc(name)}">Wrong spot? Fix</button>`;
    L.circleMarker(p, { radius: stays.length ? 9 : 6, color: '#111', weight: 2, fillColor: stops.length ? '#111' : '#fff', fillOpacity: 0.9 })
      .bindTooltip(esc(name), { permanent: stops.length > 0, direction: 'top', offset: [0, -8] })
      .bindPopup(html).addTo(map);
  });

  if (bounds.length) map.fitBounds(bounds, { padding: [30, 30], maxZoom: 10 }); else map.setView([50, 10], 4);
  const missing = placeNames(d).filter((n) => !ll(n));
  if (missing.length) status.innerHTML = `<span class="warn">Couldn't find: ${missing.map(esc).join(', ')}</span>. Try a fuller name, e.g. "Paris, France".`;
}

// ---------- views ----------
function showLogin() {
  $app.innerHTML = `<h1>Log in</h1><form id="login"><p><input type="password" name="pw" placeholder="Password" autocomplete="current-password" autofocus required></p>
    <button>Log in</button> <span id="lerr" class="warn"></span></form>`;
  document.getElementById('login').onsubmit = async (e) => {
    e.preventDefault();
    const res = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: e.target.pw.value }) });
    if (res.ok) render(); else document.getElementById('lerr').textContent = 'Wrong password';
  };
}

async function viewTrips() {
  tripsCache = tripsCache || (await api('/api/trips'));
  $app.innerHTML = `<h1>Trips</h1><p><button id="newtrip">+ New trip</button></p>
    ${tripsCache.length ? '' : '<p class="muted">No trips yet.</p>'}
    ${tripsCache.map((t) => `<div class="item"><a href="#/trip/${t.id}"><b>${esc(t.name)}</b></a>
      <div class="muted">${esc(fmtDate(t.start))}${t.end ? ' – ' + esc(fmtDate(t.end)) : ''}</div></div>`).join('')}`;
  document.getElementById('newtrip').onclick = () => openForm('New trip', FIELDS.trip, { currency: 'EUR' }, async (v) => {
    const { name, ...data } = v;
    const t = await api('/api/trips', { method: 'POST', body: { name: name || 'Untitled trip', data: { ...data, legs: [], stays: [], activities: [] } } });
    tripsCache = null;
    location.hash = `#/trip/${t.id}`;
  });
}

function itemCard(kind, it, i, list) {
  const d = trip.data;
  let head, sub = [];
  if (kind === 'legs') {
    head = legTitle(it);
    sub.push([fmtDate(it.depart), fmtTime(it.depart) && `${fmtTime(it.depart)}${it.arrive ? '–' + fmtTime(it.arrive) : ''}`].filter(Boolean).join(' '));
    sub.push([it.operator, it.number].filter(Boolean).map(esc).join(' '));
    if (it.mode === 'train' && it.reservation) sub.push(`<span class="${it.reservation === 'required' || it.reservation === 'notcovered' ? 'warn' : ''}">${esc(RES[it.reservation])}${it.resFee ? ': ' + esc(it.resFee) : ''}</span>`);
  } else if (kind === 'stays') {
    head = `🏨 ${esc(it.name || 'Stay')}${it.city ? ', ' + esc(it.city) : ''}`;
    sub.push(`${esc(fmtDate(it.checkIn))} → ${esc(fmtDate(it.checkOut))}`, esc(it.address));
  } else {
    head = `${it.kind === 'day trip' ? '🗺️' : '📍'} ${esc(it.title)}${it.city ? ', ' + esc(it.city) : ''}`;
    sub.push(`${esc(fmtDate(it.date))} ${esc(it.time || '')}`);
  }
  sub.push(money(it, d.currency), link(it.url, 'book / info'), it.ref ? 'Ref: ' + esc(it.ref) : '');
  return `<div class="item"><div class="row"><div><b>${head}</b> ${bookedTag(it)}</div>
    <div class="acts">${kind === 'legs' ? `<button data-mv="${i}|-1" ${i === 0 ? 'disabled' : ''}>↑</button><button data-mv="${i}|1" ${i === list.length - 1 ? 'disabled' : ''}>↓</button>` : ''}
    <button data-edit="${kind}|${i}">Edit</button></div></div>
    <div class="muted">${sub.filter(Boolean).join(' · ')}</div>
    ${it.notes ? `<div>${esc(it.notes).replace(/\n/g, '<br>')}</div>` : ''}</div>`;
}

const LABEL = { legs: 'Travel', stays: 'Stays', activities: 'Activities & day trips' };
const SINGULAR = { legs: 'journey', stays: 'stay', activities: 'activity' };

function viewList(kind) {
  const list = trip.data[kind];
  const sorted = kind === 'legs' ? list : [...list].sort((a, b) => (a.checkIn || a.date || '').localeCompare(b.checkIn || b.date || ''));
  return `<p><button data-add="${kind}">+ Add ${SINGULAR[kind]}</button></p>
    ${kind === 'legs' ? '<p class="muted">Journeys are shown in route order; use ↑↓ to reorder. For trains, the Interrail helper fills in the operator, reservation rules and booking site.</p>' : ''}
    ${sorted.length ? sorted.map((it) => itemCard(kind, it, list.indexOf(it), list)).join('') : '<p class="muted">Nothing yet.</p>'}`;
}

function viewOverview() {
  const d = trip.data;
  // collect all dates
  const dates = new Set();
  d.legs.forEach((l) => l.depart && dates.add(dayOf(l.depart)));
  d.activities.forEach((a) => a.date && dates.add(a.date));
  d.stays.forEach((s) => {
    if (!s.checkIn) return;
    const end = s.checkOut || s.checkIn;
    for (let t = new Date(s.checkIn + 'T12:00'); t.toISOString().slice(0, 10) <= end; t.setDate(t.getDate() + 1)) dates.add(t.toISOString().slice(0, 10));
  });
  if (d.start && d.end) for (let t = new Date(d.start + 'T12:00'); t.toISOString().slice(0, 10) <= d.end; t.setDate(t.getDate() + 1)) dates.add(t.toISOString().slice(0, 10));
  const days = [...dates].sort();

  const todo = [];
  d.legs.forEach((l) => {
    if (!l.booked && l.mode === 'train' && l.reservation === 'required') todo.push(`${legTitle(l)}: seat reservation needed${l.resFee ? ' (' + esc(l.resFee) + ')' : ''} ${link(l.url, 'book')}`);
    else if (!l.booked && l.mode !== 'train' && l.mode !== 'walk' && l.mode !== 'car') todo.push(`${legTitle(l)} ${link(l.url, 'book')}`);
    else if (!l.booked && l.mode === 'train' && l.reservation === 'notcovered') todo.push(`${legTitle(l)}: ticket needed (not covered by pass) ${link(l.url, 'book')}`);
  });
  d.stays.forEach((s) => !s.booked && todo.push(`🏨 ${esc(s.name || 'Stay')} in ${esc(s.city)} ${link(s.url, 'book')}`));
  d.activities.forEach((a) => !a.booked && a.url && todo.push(`${esc(a.title)} ${link(a.url, 'book')}`));

  const dayHtml = days.map((day, n) => {
    const legs = d.legs.filter((l) => dayOf(l.depart) === day).sort((a, b) => (a.depart || '').localeCompare(b.depart || ''));
    const acts = d.activities.filter((a) => a.date === day).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    const ins = d.stays.filter((s) => s.checkIn === day), outs = d.stays.filter((s) => s.checkOut === day);
    const night = d.stays.find((s) => s.checkIn && s.checkIn <= day && (!s.checkOut || s.checkOut > day));
    const lines = [
      ...outs.map((s) => `Check out: ${esc(s.name)}`),
      ...legs.map((l) => `${fmtTime(l.depart) ? '<b>' + fmtTime(l.depart) + '</b> ' : ''}${legTitle(l)}${l.arrive ? ' (arr. ' + esc(fmtTime(l.arrive)) + ')' : ''} ${esc(l.operator || '')}${l.mode === 'train' && l.reservation === 'required' ? ' <span class="warn">· reservation needed</span>' : ''}`),
      ...ins.map((s) => `Check in: ${esc(s.name)}${s.address ? ', ' + esc(s.address) : ''}`),
      ...acts.map((a) => `${a.time ? '<b>' + esc(a.time) + '</b> ' : ''}${a.kind === 'day trip' ? '🗺️ Day trip: ' : '📍 '}${esc(a.title)}${a.city ? ' (' + esc(a.city) + ')' : ''}`),
    ];
    return `<div class="day"><b>Day ${n + 1} · ${esc(fmtDate(day))}</b>${night ? ` <span class="muted">· night in ${esc(night.city || night.name)}</span>` : ''}
      ${lines.length ? `<ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>` : '<div class="muted">Free day</div>'}</div>`;
  }).join('');

  return `${todo.length ? `<h2>Still to book (${todo.length})</h2><ul>${todo.map((t) => `<li>${t}</li>`).join('')}</ul>` : ''}
    <h2>Day by day</h2>${dayHtml || '<p class="muted">Add journeys, stays or activities with dates to see the timeline.</p>'}`;
}

function viewDetails() {
  const d = trip.data;
  return `<table>
    <tr><th>Dates</th><td>${esc(fmtDate(d.start))} – ${esc(fmtDate(d.end))}</td></tr>
    <tr><th>Who</th><td>${esc(d.travellers)}</td></tr>
    <tr><th>Rail pass</th><td>${esc(d.pass)}</td></tr>
    <tr><th>Notes</th><td>${esc(d.notes).replace(/\n/g, '<br>')}</td></tr></table>
    <p><button id="edittrip">Edit trip details</button> <button id="deltrip" class="warn">Delete trip</button></p>`;
}

async function viewTrip(id, tab) {
  await loadTrip(id);
  const d = trip.data;
  const cities = routeCities(d);
  const tabs = [['overview', 'Overview'], ['map', 'Map'], ['legs', 'Travel'], ['stays', 'Stays'], ['activities', 'Activities'], ['details', 'Trip details']];
  const tot = totals(d);
  $app.innerHTML = `<h1>${esc(trip.name)}</h1>
    <div class="muted">${esc(fmtDate(d.start))}${d.end ? ' – ' + esc(fmtDate(d.end)) : ''}${d.travellers ? ' · ' + esc(d.travellers) : ''}</div>
    ${cities.length ? `<p><b>Route:</b> ${cities.map(esc).join(' → ')}</p>` : ''}
    ${tot ? `<p><b>Total so far:</b> ${tot}</p>` : ''}
    <nav class="tabs">${tabs.map(([k, l]) => `<a href="#/trip/${id}/${k}" class="${k === tab ? 'on' : ''}">${l}</a>`).join('')}</nav>
    <section>${tab === 'overview' ? viewOverview() : tab === 'map' ? '<p id="mapstatus" class="muted"></p><div id="map"></div><p class="muted">Solid lines: train, bus, car. Dashed: plane or ferry. Filled pins are stops on the route; bigger pins have a stay.</p>' : tab === 'details' ? viewDetails() : viewList(tab)}</section>`;
  if (tab === 'map') drawMap(document.getElementById('map'), document.getElementById('mapstatus'));

  $app.onclick = async (e) => {
    const t = e.target;
    if (t.dataset.add) {
      const kind = t.dataset.add;
      openForm(`Add ${SINGULAR[kind]}`, FIELDS[kind], { currency: d.currency, mode: 'train' }, async (v) => { d[kind].push({ id: uid(), ...v }); await saveTrip(); });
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
      const q = prompt(`Search for "${name}" as (e.g. add the country):`, name);
      if (!q) return;
      const p = await geocode(q).catch(() => null);
      if (!p) return alert('Not found, try another spelling.');
      d.places = d.places || {}; d.places[placeKey(name)] = p;
      await saveTrip();
    } else if (t.id === 'edittrip') {
      openForm('Trip details', FIELDS.trip, { ...d, name: trip.name }, async (v) => { const { name, ...rest } = v; trip.name = name || trip.name; Object.assign(d, rest); await saveTrip(); });
    } else if (t.id === 'deltrip' && confirm(`Delete "${trip.name}" and everything in it?`)) {
      await api(`/api/trips?id=${id}`, { method: 'DELETE' });
      trip = null; tripsCache = null; location.hash = '#/';
    }
  };
}

function viewGuide() {
  const rows = Object.entries(RAIL.countries).map(([c, info]) => `<tr><td><b>${esc(c)}</b><br>${link(info.url, info.op)}</td>
    <td>${info.types.map((t) => `${esc(t[0])}: <span class="${t[1] === 'required' || t[1] === 'notcovered' ? 'warn' : ''}">${esc(RES[t[1]])}</span>, ${esc(t[2])}`).join('<br>')}</td></tr>`).join('');
  $app.innerHTML = `<h1>How Interrail works</h1>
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
  <table><tr><th>Country / where to book</th><th>Trains</th></tr>${rows}</table>`;
}

// ---------- router ----------
async function render() {
  const [, page, id, tab] = (location.hash || '#/').split('/');
  try {
    if (page === 'trip' && id) await viewTrip(id, tab || 'overview');
    else if (page === 'guide') viewGuide();
    else await viewTrips();
  } catch (e) {
    if (e.message !== 'login') $app.innerHTML = `<p class="err">${esc(e.message)}</p>`;
  }
}
window.addEventListener('hashchange', render);
render();
