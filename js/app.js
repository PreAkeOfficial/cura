'use strict';
/* ============================================================
   Cura — logica dell'app.
   Tutto resta sul dispositivo: database locale IndexedDB,
   nessun account, nessun server.
   ============================================================ */

/* ---------- Piccole utilità ---------- */

const $ = (sel) => document.querySelector(sel);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2));
const pad = (n) => String(n).padStart(2, '0');

// Orari salvati come minuti da mezzanotte (540 = 9:00): robusto e semplice.
const fmtTime = (m) => `${Math.floor(m / 60)}:${pad(m % 60)}`;
const toTimeValue = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; // per <input type="time">
const fromTimeValue = (v) => { const [h, mm] = v.split(':').map(Number); return h * 60 + mm; };

const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fmtDay = (iso) => cap(new Date(iso + 'T00:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }));
const fmtClock = (d) => d.toLocaleTimeString('it-IT', { hour: 'numeric', minute: '2-digit' });

// Protegge il testo inserito dall'utente quando finisce nell'HTML.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Icone (SVG inline, stile a linea sottile) ---------- */

const I = {
  pillola: '<rect x="3.5" y="8.5" width="17" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/>',
  capsula: '<rect x="4" y="9" width="16" height="6" rx="3"/><path d="M12 9v6"/>',
  sciroppo: '<path d="M9 3h6M10 3v3l-2 3v9a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V9l-2-3V3"/><path d="M8 14h8"/>',
  gocce: '<path d="M12 3s6 7.2 6 11a6 6 0 0 1-12 0c0-3.8 6-11 6-11z"/>',
  altro: '<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"/>',
  sole: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  archivio: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  chevr: '<path d="M9 6l6 6-6 6"/>',
  chevl: '<path d="M15 6l-6 6 6 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  minus: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendario: '<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  camera: '<path d="M5 8h2l2-3h6l2 3h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z"/><circle cx="12" cy="14" r="3.5"/>',
  galleria: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 3 3 4-4 4 4"/>',
  lente: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  ripristina: '<path d="M4 10a8 8 0 1 1 2 6"/><path d="M4 16v-6h6"/>',
  lucchetto: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  campana: '<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  cuore: '<path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/>',
  condividi: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
};
const svg = (name, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${I[name]}</svg>`;

/* ---------- Forme farmaceutiche ---------- */

const FORMS = {
  pillola: 'Pillola',
  capsula: 'Capsula',
  sciroppo: 'Sciroppo',
  gocce: 'Gocce',
  altro: 'Altro',
};

/* Giorni: convenzione JavaScript (0=Dom ... 6=Sab), mostrati all'italiana. */
const WEEK = [
  [1, 'Lu'], [2, 'Ma'], [3, 'Me'], [4, 'Gi'], [5, 'Ve'], [6, 'Sa'], [0, 'Do'],
];
const DAYNAMES = { 0: 'Dom', 1: 'Lun', 2: 'Mar', 3: 'Mer', 4: 'Gio', 5: 'Ven', 6: 'Sab' };

/* ---------- Database locale (IndexedDB) ---------- */

const DB = {
  _db: null,
  open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('cura', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('medicines')) db.createObjectStore('medicines', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('logs')) db.createObjectStore('logs', { keyPath: 'id' });
      };
      req.onsuccess = () => { DB._db = req.result; resolve(); };
      req.onerror = () => reject(req.error);
    });
  },
  _tx(store, mode, fn) {
    return new Promise((resolve, reject) => {
      const tx = DB._db.transaction(store, mode);
      const request = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(request ? request.result : undefined);
      tx.onerror = () => reject(tx.error);
    });
  },
  all(store) { return DB._tx(store, 'readonly', (st) => st.getAll()); },
  put(store, value) { return DB._tx(store, 'readwrite', (st) => st.put(value)); },
  del(store, key) { return DB._tx(store, 'readwrite', (st) => st.delete(key)); },
};

/* ---------- Stato dell'app ---------- */

let medicines = [];
let logs = [];
const state = { tab: 'oggi', view: 'home', detailId: null, editId: null, search: '' };
let draft = null; // bozza del modulo aggiungi/modifica

async function refresh() {
  medicines = await DB.all('medicines');
  logs = await DB.all('logs');
}

// Gli URL delle foto (blob) vanno liberati a ogni ridisegno per non sprecare memoria.
let urlPool = [];
const makeURL = (blob) => { const u = URL.createObjectURL(blob); urlPool.push(u); return u; };
const freeURLs = () => { urlPool.forEach((u) => URL.revokeObjectURL(u)); urlPool = []; };

/* ---------- Motore dosi ---------- */

// Dosi previste in un giorno: medicine attive, già iniziate,
// col giorno della settimana in routine (lista vuota = tutti i giorni).
function dosesOn(date) {
  const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const weekday = date.getDay();
  const out = [];
  for (const m of medicines) {
    if (m.archivedAt) continue;
    if (new Date(m.startDate + 'T00:00:00') > dayStart) continue;
    if (m.weekdays.length && !m.weekdays.includes(weekday)) continue;
    for (const t of m.times) {
      out.push({ med: m, minutes: t, at: new Date(dayStart.getTime() + t * 60000) });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

// Una dose è "presa" se esiste un log con stessa medicina e stesso minuto.
function logFor(medId, at) {
  return logs.find((l) => l.medicineId === medId && Math.abs(new Date(l.scheduledAt) - at) < 60000);
}

/* ---------- Pezzi di interfaccia riusabili ---------- */

function thumb(m) {
  if (m.photos && m.photos.length) {
    return `<img class="thumb" src="${makeURL(m.photos[0])}" alt="">`;
  }
  return `<div class="formbadge">${svg(m.form)}</div>`;
}

function emptyState(icon, title, msg) {
  return `<div class="empty">${svg(icon)}<h2>${title}</h2><p>${msg}</p></div>`;
}

function daysLabel(m) {
  if (!m.weekdays.length || m.weekdays.length === 7) return 'Ogni giorno';
  return WEEK.filter(([d]) => m.weekdays.includes(d)).map(([d]) => DAYNAMES[d]).join(' ');
}
function timesLabel(m) {
  if (!m.times.length) return 'Nessun orario';
  return [...m.times].sort((a, b) => a - b).map(fmtTime).join(' · ');
}

/* ---------- Schermata: Oggi ---------- */

function renderOggi() {
  const doses = dosesOn(new Date());
  const taken = doses.filter((d) => logFor(d.med.id, d.at)).length;
  const dateStr = cap(new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }));

  let html = `<header class="pagehead">
    <h1 class="serif">${dateStr}</h1>
    <button class="iconbtn" onclick="A.info()" aria-label="Informazioni">${svg('info')}</button>
  </header>`;

  if (!doses.length) {
    html += emptyState('sole', 'Nessuna dose oggi', 'Aggiungi una medicina con i suoi orari dalla scheda Medicine.');
  } else {
    const pct = Math.round((taken / doses.length) * 100);
    html += `<p class="muted">${taken} di ${doses.length} dosi prese</p>
      <div class="progress"><div class="progress-fill" style="width:${pct}%"></div></div>`;

    const groups = [
      ['Mattino', doses.filter((d) => d.minutes < 720)],
      ['Pomeriggio', doses.filter((d) => d.minutes >= 720 && d.minutes < 1080)],
      ['Sera', doses.filter((d) => d.minutes >= 1080)],
    ];
    for (const [title, list] of groups) {
      if (!list.length) continue;
      html += `<p class="sectionlabel">${title}</p>`;
      for (const d of list) html += doseCard(d);
    }
  }

  // Suggerimento installazione (solo da browser, sparisce una volta chiuso).
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!standalone && !localStorage.getItem('cura_hint_ok')) {
    html += `<div class="card hint">${svg('condividi')}
      <span>Per avere Cura come app: tocca <b>Condividi</b> in Safari e poi <b>Aggiungi alla schermata Home</b>.
      <button style="color:var(--brass);font-weight:600" onclick="A.hideHint()">Ho capito</button></span></div>`;
  }
  return html;
}

function doseCard(d) {
  const log = logFor(d.med.id, d.at);
  const late = !log && d.at < new Date();
  return `<div class="card rowcard dose ${log ? 'taken' : ''}">
    ${thumb(d.med)}
    <div class="grow">
      <p class="name">${esc(d.med.name)}</p>
      <p class="meta">
        <span class="${late ? 'late' : ''}">${fmtTime(d.minutes)}</span>
        ${d.med.dosage ? `<span> · ${esc(d.med.dosage)}</span>` : ''}
        ${late ? '<span class="late"> · in ritardo</span>' : ''}
        ${log ? `<span class="ok"> · presa alle ${fmtClock(new Date(log.takenAt))}</span>` : ''}
      </p>
    </div>
    <button class="check ${log ? 'on' : ''}" onclick="A.toggle('${d.med.id}',${d.at.getTime()})"
      aria-label="${log ? 'Annulla dose presa' : 'Segna come presa'}">${log ? svg('check') : ''}</button>
  </div>`;
}

/* ---------- Schermata: Le mie medicine ---------- */

function renderMedicine() {
  const active = medicines.filter((m) => !m.archivedAt).sort((a, b) => a.name.localeCompare(b.name));

  let html = `<header class="pagehead">
    <h1 class="serif">Le mie medicine</h1>
    <button class="iconbtn" onclick="A.openForm()" aria-label="Aggiungi medicina">${svg('plus')}</button>
  </header>`;

  if (!active.length) {
    html += emptyState('pillola', 'Nessuna medicina', 'Aggiungi la prima: nome, foto e orari. Al resto pensa Cura.');
    html += `<button class="btn btn-primary" onclick="A.openForm()">Aggiungi la prima medicina</button>`;
    return html;
  }

  for (const m of active) html += medRow(m);
  return html;
}

function medRow(m) {
  return `<button class="card rowcard" onclick="A.openDetail('${m.id}')">
    ${thumb(m)}
    <div class="grow">
      <p class="name">${esc(m.name)}</p>
      <p class="meta">${m.dosage ? esc(m.dosage) + ' · ' : ''}${FORMS[m.form] || 'Altro'}</p>
      <p class="routineline">${daysLabel(m)} · ${timesLabel(m)}</p>
    </div>
    <span class="chev">${svg('chevr')}</span>
  </button>`;
}

/* ---------- Schermata: Archivio ---------- */

function renderArchivio() {
  const archived = medicines.filter((m) => m.archivedAt)
    .sort((a, b) => new Date(b.archivedAt) - new Date(a.archivedAt));

  let html = `<header class="pagehead"><h1 class="serif">Archivio</h1></header>`;

  if (!archived.length) {
    return html + emptyState('archivio', 'Archivio vuoto', 'Quando finisci una terapia, archivia la medicina dalla sua scheda: la ritroverai qui.');
  }

  html += `<div class="searchbar">${svg('lente')}
    <input type="search" placeholder="Cerca per nome, note o dosaggio"
      value="${esc(state.search)}" oninput="A.search(this.value)"></div>
    <div id="archResults">${archResults(archived)}</div>`;
  return html;
}

function archResults(archived) {
  const q = state.search.trim().toLowerCase();
  const list = !q ? archived : archived.filter((m) =>
    m.name.toLowerCase().includes(q) || m.notes.toLowerCase().includes(q) || m.dosage.toLowerCase().includes(q));
  if (!list.length) return emptyState('lente', 'Nessun risultato', `Nessuna medicina archiviata corrisponde a “${esc(state.search)}”.`);
  return list.map((m) => `<button class="card rowcard" onclick="A.openDetail('${m.id}')">
    ${thumb(m)}
    <div class="grow">
      <p class="name">${esc(m.name)}</p>
      <p class="meta">${m.dosage ? esc(m.dosage) + ' · ' : ''}${FORMS[m.form] || 'Altro'}</p>
      <p class="meta">Archiviata il ${fmtDay(m.archivedAt.slice(0, 10))}</p>
    </div>
    <span class="chev">${svg('chevr')}</span>
  </button>`).join('');
}

/* ---------- Schermata: dettaglio medicina ---------- */

function renderDetail() {
  const m = medicines.find((x) => x.id === state.detailId);
  if (!m) { state.view = 'home'; return renderMedicine(); }

  const history = logs.filter((l) => l.medicineId === m.id)
    .sort((a, b) => new Date(b.scheduledAt) - new Date(a.scheduledAt)).slice(0, 30);

  let html = `<div class="backrow">
    <button onclick="A.back()">${svg('chevl')} Indietro</button>
    <button onclick="A.openForm('${m.id}')">Modifica</button>
  </div>`;

  // Foto scorrevoli (o il badge della forma se non ce ne sono).
  if (m.photos && m.photos.length) {
    html += `<div class="pager">${m.photos.map((b) => `<img src="${makeURL(b)}" alt="Foto di ${esc(m.name)}">`).join('')}</div>`;
  } else {
    html += `<div class="pager-solo"><div class="formbadge">${svg(m.form)}</div></div>`;
  }

  html += `<h1 class="serif dtitle">${esc(m.name)}</h1>
    <div class="dsub">
      ${m.dosage ? `<span class="dose-txt">${esc(m.dosage)}</span>` : ''}
      <span class="pill-tag">${FORMS[m.form] || 'Altro'}</span>
    </div>
    <p class="muted">Dal ${fmtDay(m.startDate)}${m.archivedAt ? ` · Archiviata il ${fmtDay(m.archivedAt.slice(0, 10))}` : ''}</p>`;

  html += `<p class="sectionlabel">Routine</p>
    <div class="card">
      <div class="kv">${svg('calendario')} ${daysLabel(m)}</div>
      <div class="kv">${svg('clock')} ${timesLabel(m)}</div>
    </div>`;

  if (m.notes) {
    html += `<p class="sectionlabel">Note</p><div class="card" style="font-size:14.5px">${esc(m.notes)}</div>`;
  }

  html += `<p class="sectionlabel">Storico assunzioni</p><div class="card">`;
  if (!history.length) {
    html += `<p class="muted">Nessuna assunzione registrata.</p>`;
  } else {
    html += history.map((l) => {
      const s = new Date(l.scheduledAt);
      return `<div class="logrow">
        <span>${cap(s.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }))}, ${fmtClock(s)}</span>
        <span class="ok">presa ${fmtClock(new Date(l.takenAt))}</span>
      </div>`;
    }).join('');
  }
  html += `</div>`;

  // Azioni.
  html += `<div style="margin-top:18px;display:flex;flex-direction:column;gap:10px">`;
  if (m.times.length && !m.archivedAt) {
    html += `<button class="btn btn-outline" onclick="A.ics('${m.id}')" style="display:flex;align-items:center;justify-content:center;gap:8px;padding:13px">
      ${svg('campana')} Promemoria sul Calendario iPhone</button>`;
  }
  html += `<button class="btn btn-outline" onclick="A.archiveToggle('${m.id}')" style="display:flex;align-items:center;justify-content:center;gap:8px;padding:13px">
      ${m.archivedAt ? svg('ripristina') + ' Riporta tra le attive' : svg('archivio') + ' Archivia medicina'}</button>
    <button class="btn-ghost-danger" onclick="A.remove('${m.id}')">Elimina definitivamente</button>
  </div>`;
  return html;
}

/* ---------- Schermata: aggiungi / modifica ---------- */

function renderForm() {
  const editing = !!state.editId;
  let html = `<div class="backrow">
    <button onclick="A.cancelForm()">Annulla</button>
    <span class="serif" style="font-weight:600">${editing ? 'Modifica medicina' : 'Nuova medicina'}</span>
    <span style="width:52px"></span>
  </div>`;

  // Foto.
  html += `<p class="sectionlabel">Foto</p><div class="card"><div class="photostrip">`;
  draft.photos.forEach((p, i) => {
    html += `<div class="phototile"><img src="${makeURL(p.blob)}" alt="">
      <button class="removex" onclick="A.removePhoto(${i})" aria-label="Rimuovi foto">${svg('x')}</button></div>`;
  });
  html += `<button class="addtile" onclick="A.pick('inCamera')">${svg('camera')}Scatta</button>
    <button class="addtile" onclick="A.pick('inGallery')">${svg('galleria')}Galleria</button>
  </div></div>`;

  // Informazioni.
  html += `<p class="sectionlabel">Informazioni</p><div class="card">
    <label class="label" for="fName">Nome</label>
    <input class="field serif" id="fName" placeholder="Es. Tachipirina" value="${esc(draft.name)}"
      oninput="draft.name=this.value" style="font-size:18px">
    <hr class="divider">
    <label class="label" for="fDose">Dosaggio</label>
    <input class="field" id="fDose" placeholder="Es. 500 mg, 10 gocce…" value="${esc(draft.dosage)}"
      oninput="draft.dosage=this.value">
    <hr class="divider">
    <span class="label">Forma</span>
    <div class="chips">${Object.entries(FORMS).map(([k, label]) =>
      `<button class="chip ${draft.form === k ? 'on' : ''}" onclick="A.setForm('${k}')">${label}</button>`).join('')}
    </div>
    <hr class="divider">
    <label class="label" for="fNotes">Note</label>
    <textarea class="field" id="fNotes" placeholder="Es. a stomaco pieno"
      oninput="draft.notes=this.value">${esc(draft.notes)}</textarea>
    <hr class="divider">
    <label class="label" for="fStart">Data di inizio</label>
    <input class="field" type="date" id="fStart" value="${draft.startDate}"
      onchange="draft.startDate=this.value">
  </div>`;

  // Routine.
  html += `<p class="sectionlabel">Routine e promemoria</p><div class="card">
    <div class="daychips">${WEEK.map(([d, label]) =>
      `<button class="daychip ${draft.days.has(d) ? 'on' : ''}" onclick="A.toggleDay(${d})">${label}</button>`).join('')}
    </div>
    <p class="hintline">${draft.days.size === 7 ? 'Ogni giorno' : 'Solo nei giorni selezionati'}</p>
    <hr class="divider">`;

  draft.times.forEach((t, i) => {
    html += `<div class="timerow">${svg('clock')}
      <input type="time" value="${toTimeValue(t)}" onchange="draft.times[${i}]=fromTimeValue(this.value)">
      <button class="minus" onclick="A.removeTime(${i})" aria-label="Rimuovi orario">${svg('minus')}</button>
    </div>`;
  });

  html += `<button class="addrow" onclick="A.addTime()">${svg('plus')} Aggiungi orario</button>
    <p class="hintline">${draft.times.length
      ? 'Con "Promemoria sul Calendario" (nella scheda della medicina) gli avvisi arrivano puntuali dal Calendario iPhone.'
      : 'Senza orari la medicina è "al bisogno": non compare in Oggi.'}</p>
  </div>

  <p class="hintline" style="margin:14px 4px">Cura è solo un supporto organizzativo: per dosaggi e terapie rivolgiti sempre a medico o farmacista.</p>

  <button class="btn btn-primary" onclick="A.save()">Salva</button>`;
  return html;
}

/* ---------- Benvenuto / disclaimer ---------- */

function showWelcome() {
  $('#sheet').innerHTML = `
    <div class="wicon">${svg('cuore')}</div>
    <h1 class="serif wtitle">Cura</h1>
    <p class="wsub">Le tue medicine, con ordine e discrezione.</p>
    <div class="wlist">
      <div class="wrow">${svg('lucchetto')}<span>Tutti i dati restano solo su questo dispositivo. Nessun account, nessun cloud.</span></div>
      <div class="wrow">${svg('campana')}<span>Promemoria puntuali tramite il Calendario del tuo iPhone.</span></div>
      <div class="wrow">${svg('info')}<span>Cura è solo un supporto organizzativo: non fornisce consigli medici e non sostituisce medico o farmacista.</span></div>
    </div>
    <button class="btn btn-primary" onclick="A.closeWelcome()">Ho capito, iniziamo</button>`;
  $('#overlay').hidden = false;
  $('#sheet').hidden = false;
}

/* ---------- Render principale ---------- */

function render() {
  freeURLs();
  document.body.dataset.tab = state.tab;
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));

  let html = '';
  if (state.view === 'form') html = renderForm();
  else if (state.view === 'detail') html = renderDetail();
  else if (state.tab === 'oggi') html = renderOggi();
  else if (state.tab === 'medicine') html = renderMedicine();
  else html = renderArchivio();

  $('#view').innerHTML = html;
  window.scrollTo(0, 0);
}

/* ---------- Foto: compressione prima del salvataggio ---------- */

async function compress(file) {
  try {
    const img = await createImageBitmap(file);
    const max = 1200;
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.8));
    return blob || file;
  } catch {
    return file; // se il formato non si può leggere, salva l'originale
  }
}

async function onFiles(e) {
  if (!draft) return;
  for (const f of e.target.files) {
    draft.photos.push({ blob: await compress(f) });
  }
  e.target.value = '';
  render();
}

/* ---------- Promemoria: file per il Calendario iPhone ---------- */

// Genera un calendario (.ics) con un evento ripetuto per ogni orario:
// importato sull'iPhone, gli avvisi arrivano dal Calendario di sistema.
function icsFor(m) {
  const escIcs = (s) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => '\\' + c);
  const dayMap = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cura//IT', 'CALSCALE:GREGORIAN'];
  for (const t of m.times) {
    const dt = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}T${pad(Math.floor(t / 60))}${pad(t % 60)}00`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:cura-${m.id}-${t}@cura.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${dt}`,
      `SUMMARY:${escIcs('Cura · ' + m.name + (m.dosage ? ' — ' + m.dosage : ''))}`,
      m.weekdays.length
        ? `RRULE:FREQ=WEEKLY;BYDAY=${m.weekdays.map((d) => dayMap[d]).join(',')}`
        : 'RRULE:FREQ=DAILY',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:È ora della tua dose',
      'TRIGGER:PT0S',
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/* ---------- Toast ---------- */

let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/* ---------- Azioni (chiamate dall'HTML) ---------- */

const A = {

  setTab(tab) {
    state.tab = tab;
    state.view = 'home';
    state.search = '';
    draft = null;
    render();
  },

  info() { showWelcome(); },

  closeWelcome() {
    localStorage.setItem('cura_welcome', '1');
    $('#overlay').hidden = true;
    $('#sheet').hidden = true;
  },

  hideHint() {
    localStorage.setItem('cura_hint_ok', '1');
    render();
  },

  async toggle(medId, ms) {
    const at = new Date(ms);
    const existing = logFor(medId, at);
    if (existing) {
      await DB.del('logs', existing.id);
    } else {
      await DB.put('logs', { id: uid(), medicineId: medId, scheduledAt: at.toISOString(), takenAt: new Date().toISOString() });
      if (navigator.vibrate) navigator.vibrate(15);
    }
    await refresh();
    render();
  },

  openDetail(id) {
    state.detailId = id;
    state.view = 'detail';
    render();
  },

  back() {
    state.view = 'home';
    state.detailId = null;
    render();
  },

  openForm(id) {
    const m = id ? medicines.find((x) => x.id === id) : null;
    draft = {
      name: m ? m.name : '',
      dosage: m ? m.dosage : '',
      form: m ? m.form : 'pillola',
      notes: m ? m.notes : '',
      startDate: m ? m.startDate : isoDay(new Date()),
      times: m ? [...m.times] : [540],
      days: new Set(m && m.weekdays.length ? m.weekdays : [0, 1, 2, 3, 4, 5, 6]),
      photos: (m && m.photos ? m.photos : []).map((b) => ({ blob: b })),
    };
    state.editId = id || null;
    state.view = 'form';
    if (state.tab === 'oggi') state.tab = 'medicine';
    render();
  },

  cancelForm() {
    draft = null;
    state.view = state.editId ? 'detail' : 'home';
    state.editId = null;
    render();
  },

  setForm(f) { draft.form = f; render(); },

  toggleDay(d) {
    if (draft.days.has(d)) {
      if (draft.days.size > 1) draft.days.delete(d); // almeno un giorno
    } else {
      draft.days.add(d);
    }
    render();
  },

  addTime() { draft.times.push(540); render(); },
  removeTime(i) { draft.times.splice(i, 1); render(); },

  pick(inputId) { $('#' + inputId).click(); },
  removePhoto(i) { draft.photos.splice(i, 1); render(); },

  async save() {
    const name = draft.name.trim();
    if (!name) { toast('Dai un nome alla medicina'); return; }

    const existing = state.editId ? medicines.find((x) => x.id === state.editId) : null;
    const m = existing || { id: uid(), archivedAt: null, createdAt: new Date().toISOString() };
    m.name = name;
    m.dosage = draft.dosage.trim();
    m.form = draft.form;
    m.notes = draft.notes.trim();
    m.startDate = draft.startDate || isoDay(new Date());
    m.times = [...new Set(draft.times)].sort((a, b) => a - b);
    m.weekdays = draft.days.size === 7 ? [] : [...draft.days].sort();
    m.photos = draft.photos.map((p) => p.blob);

    await DB.put('medicines', m);
    await refresh();

    const wasEdit = !!state.editId;
    draft = null;
    state.editId = null;
    if (wasEdit) { state.view = 'detail'; state.detailId = m.id; }
    else { state.view = 'home'; }
    toast('Salvata');
    render();
  },

  async archiveToggle(id) {
    const m = medicines.find((x) => x.id === id);
    m.archivedAt = m.archivedAt ? null : new Date().toISOString();
    await DB.put('medicines', m);
    await refresh();
    toast(m.archivedAt ? 'Archiviata' : 'Ripristinata');
    render();
  },

  async remove(id) {
    const m = medicines.find((x) => x.id === id);
    if (!confirm(`Eliminare "${m.name}" per sempre?\nVerranno eliminati anche foto e storico. Se vuoi solo smettere di prenderla, usa Archivia.`)) return;
    await DB.del('medicines', id);
    for (const l of logs.filter((x) => x.medicineId === id)) await DB.del('logs', l.id);
    await refresh();
    state.view = 'home';
    state.detailId = null;
    toast('Eliminata');
    render();
  },

  search(v) {
    state.search = v;
    const archived = medicines.filter((m) => m.archivedAt)
      .sort((a, b) => new Date(b.archivedAt) - new Date(a.archivedAt));
    const box = $('#archResults');
    if (box) box.innerHTML = archResults(archived);
  },

  async ics(id) {
    const m = medicines.find((x) => x.id === id);
    const content = icsFor(m);
    const file = new File([content], 'cura-promemoria.ics', { type: 'text/calendar' });
    // Su iPhone: foglio di condivisione → "Aggiungi a Calendario".
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Promemoria Cura' }); return; } catch { /* annullato */ }
    }
    const a = document.createElement('a');
    a.href = makeURL(new Blob([content], { type: 'text/calendar' }));
    a.download = 'cura-promemoria.ics';
    a.click();
    toast('File promemoria scaricato');
  },
};
window.A = A;
window.draft = draft; // per gli handler inline
window.fromTimeValue = fromTimeValue;

/* ---------- Avvio ---------- */

(async function init() {
  await DB.open();
  await refresh();
  render();

  if (!localStorage.getItem('cura_welcome')) showWelcome();

  // Offline: il service worker serve solo su https (o localhost in sviluppo).
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  $('#inCamera').addEventListener('change', onFiles);
  $('#inGallery').addEventListener('change', onFiles);

  // Ogni minuto la schermata Oggi si riallinea (stato "in ritardo", cambio giorno).
  setInterval(() => {
    if (state.tab === 'oggi' && state.view === 'home') render();
  }, 60000);
})();
