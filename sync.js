'use strict';
/* =========================================================
   Diario — sincronizzazione tra dispositivi con un repository GitHub PRIVATO
   - I dati restano in IndexedDB: l'app funziona anche offline.
   - Ogni modifica locale finisce nella "coda" (store 'coda'), le cancellazioni lasciano una
     "lapide" (store 'lapidi') così non tornano in vita dagli altri dispositivi.
   - sincronizza(): 1) scarica i file cambiati e li unisce voce per voce (vince la modifica più
     recente, campo _t); 2) carica le modifiche locali con un solo commit. Se nel frattempo un
     altro dispositivo ha scritto, ripete (riscarica, riunisce, ricarica).
   - File nel repository: voci/x.json, svuota/x.json, cinque/x.json, settimane/x.json (raggruppati
     per un hash dell'id), foto/<id> (miniatura + foto), impostazioni.json, chiave.json.
   - Cifratura opzionale: AES-GCM 256 con chiave derivata dalla frase segreta (PBKDF2-SHA256).
     La frase non viene mai salvata; sul dispositivo resta solo la chiave, non esportabile.
   ========================================================= */
const SYNC = {
  cfg: null, chiave: null, stato: { head: null, albero: null, blobs: {} },
  inCorso: false, ancora: false, ultimo: 0, errore: '', fase: 'spento', timer: null, intervallo: null,
  serveGestoBackup: false,
};
const SHARD = { entries: ['voci', 16, 'id'], dumps: ['svuota', 4, 'id'], journal: ['cinque', 8, 'date'], settimane: ['settimane', 2, 'id'], sogni: ['sogni', 4, 'id'], lettere: ['lettere', 2, 'id'], letture: ['letture', 1, 'id'] };
const PREFISSO_CIFRATO = 'DIARIO1:';
const API_GITHUB = 'https://api.github.com';

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function pathDi(store, key) {
  if (store === 'photos') return 'foto/' + key;
  const [dir, n] = SHARD[store];
  return `${dir}/${(hashStr(String(key)) % n).toString(16)}.json`;
}
function storeDiPath(p) {
  if (p.startsWith('foto/')) return 'photos';
  for (const s in SHARD) if (p.startsWith(SHARD[s][0] + '/')) return s;
  return null;
}
const chiaveDi = (store, v) => (store === 'journal' ? v.date : v.id);
/** usata da DB.scrivi: questa modifica va tracciata per la sincronizzazione? */
function syncTraccia(store) { return !!SYNC.cfg && (store in SHARD || store === 'photos'); }

/* ---------- byte / base64 ---------- */
const utf8 = s => new TextEncoder().encode(s);
const daUtf8 = b => new TextDecoder().decode(b);
function byteAB64(b) { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
function b64AByte(t) { const s = atob(t.replace(/\s/g, '')); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }

/* ---------- meta: configurazione, chiave, stato ---------- */
const meta = {
  async get(k) { const r = await DB.get('meta', k); return r ? r.v : null; },
  set(k, v) { return DB.put('meta', { k, v }); },
  del(k) { return DB.del('meta', k); },
};

/* ---------- cifratura ---------- */
async function derivaChiave(frase, saleB64) {
  const base = await crypto.subtle.importKey('raw', utf8(frase.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64AByte(saleB64), iterations: 310000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function cifra(byte) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, SYNC.chiave, byte));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
  return out;
}
async function decifra(byte) {
  if (!SYNC.chiave) throw new Error('Manca la chiave di cifratura: ricollega il dispositivo.');
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: byte.slice(0, 12) }, SYNC.chiave, byte.slice(12)));
}
async function codificaTesto(json) {
  return SYNC.cfg.cifra ? PREFISSO_CIFRATO + byteAB64(await cifra(utf8(json))) : json;
}
async function decodificaTesto(byte) {
  const t = daUtf8(byte);
  return t.startsWith(PREFISSO_CIFRATO) ? daUtf8(await decifra(b64AByte(t.slice(PREFISSO_CIFRATO.length)))) : t;
}
async function impacchettaFoto(p) {
  const thumb = new Uint8Array(await (p.thumb || p.blob).arrayBuffer());
  const full = new Uint8Array(await p.blob.arrayBuffer());
  const testa = utf8(JSON.stringify({ t: thumb.length, w: p.w, h: p.h, c: p.created, _t: p._t || 0 }));
  const out = new Uint8Array(4 + testa.length + thumb.length + full.length);
  new DataView(out.buffer).setUint32(0, testa.length);
  out.set(testa, 4); out.set(thumb, 4 + testa.length); out.set(full, 4 + testa.length + thumb.length);
  return SYNC.cfg.cifra ? cifra(out) : out;
}
async function spacchettaFoto(id, byte) {
  const b = SYNC.cfg.cifra ? await decifra(byte) : byte;
  const n = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(0);
  const testa = JSON.parse(daUtf8(b.subarray(4, 4 + n)));
  const thumb = b.slice(4 + n, 4 + n + testa.t), full = b.slice(4 + n + testa.t);
  return { id, blob: new Blob([full], { type: 'image/jpeg' }), thumb: new Blob([thumb], { type: 'image/jpeg' }), w: testa.w, h: testa.h, created: testa.c, _t: testa._t };
}

/* ---------- API GitHub ---------- */
const GH = {
  async req(metodo, url, corpo, grezzo) {
    const c = SYNC.cfg;
    let r;
    try {
      r = await fetch(`${c.api || API_GITHUB}/repos/${c.repo}${url}`, {
        method: metodo, cache: 'no-store',
        headers: Object.assign({
          Authorization: 'Bearer ' + c.token,
          Accept: grezzo ? 'application/vnd.github.raw' : 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        }, corpo ? { 'Content-Type': 'application/json' } : {}),
        body: corpo ? JSON.stringify(corpo) : undefined,
      });
    } catch (e) { const er = new Error('Nessuna connessione con GitHub'); er.rete = true; throw er; }
    if (!r.ok) {
      const er = new Error('GitHub ' + r.status); er.status = r.status;
      try { er.dettaglio = (await r.json()).message; } catch { }
      throw er;
    }
    if (grezzo) return new Uint8Array(await r.arrayBuffer());
    return r.status === 204 ? null : r.json();
  },
  info() { return this.req('GET', ''); },
  async ramo() { return (await this.req('GET', `/git/ref/heads/${SYNC.cfg.ramo}`)).object.sha; },
  commit(sha) { return this.req('GET', `/git/commits/${sha}`); },
  async albero(sha) {
    const a = await this.req('GET', `/git/trees/${sha}?recursive=1`);
    const m = {};
    for (const t of a.tree) if (t.type === 'blob') m[t.path] = t.sha;
    return m;
  },
  blob(sha) { return this.req('GET', `/git/blobs/${sha}`, null, true); },
  creaBlob(byte) { return this.req('POST', '/git/blobs', { content: byteAB64(byte), encoding: 'base64' }); },
  creaAlbero(base, voci) { return this.req('POST', '/git/trees', { base_tree: base, tree: voci }); },
  creaCommit(msg, albero, genitori) { return this.req('POST', '/git/commits', { message: msg, tree: albero, parents: genitori }); },
  sposta(sha) { return this.req('PATCH', `/git/refs/heads/${SYNC.cfg.ramo}`, { sha, force: false }); },
};
function messaggioErrore(e) {
  if (e.rete || !navigator.onLine) return 'Sei offline: allineo appena torna la connessione.';
  if (e.status === 401) return 'La chiave di GitHub non è valida o è scaduta: creane una nuova e ricollega.';
  if (e.status === 403) return 'GitHub rifiuta l’accesso: la chiave deve avere “Contents: Read and write” su questo repository (o hai fatto troppe richieste: riprovo tra poco).';
  if (e.status === 404) return 'Repository non trovato: controlla il nome e che la chiave abbia accesso.';
  if (e.name === 'OperationError') return 'Non riesco a decifrare i dati: la frase segreta non corrisponde.';
  return (e.message || 'Errore sconosciuto') + (e.dettaglio ? ' (' + e.dettaglio + ')' : '');
}

/* ---------- stato visibile ---------- */
const TESTI_SYNC = { ok: '☁️ Allineato', 'in-attesa': '☁️ Da allineare', 'in-corso': '☁️ Allineo…', offline: '☁️ Offline', errore: '⚠️ Non allineato', spento: '' };
function statoSync(fase) {
  SYNC.fase = fase;
  document.documentElement.dataset.sync = fase;
  $$('[data-sync-stato]').forEach(x => { x.textContent = TESTI_SYNC[fase] || ''; x.dataset.fase = fase; });
  $$('[data-sync-punto]').forEach(x => { x.dataset.fase = fase; x.title = (TESTI_SYNC[fase] || '').replace(/^.. /, '') || 'Sincronizzazione'; });
  $$('[data-sync-dettaglio]').forEach(x => { x.textContent = dettaglioSync(); });
}
function dettaglioSync() {
  if (!SYNC.cfg) return '';
  if (SYNC.fase === 'errore') return SYNC.errore;
  if (SYNC.fase === 'in-corso') return SYNC.progresso || 'Allineamento in corso…';
  if (SYNC.fase === 'offline') return 'Sei offline: le modifiche partono appena torna la rete.';
  if (!SYNC.ultimo) return 'Non ancora allineato';
  const min = Math.round((Date.now() - SYNC.ultimo) / 60000);
  return `${SYNC.cfg.cifra ? '🔒 Cifrato · ' : ''}Allineato ${min < 1 ? 'adesso' : min === 1 ? '1 minuto fa' : min < 60 ? min + ' minuti fa' : 'alle ' + new Date(SYNC.ultimo).toTimeString().slice(0, 5)}`;
}
function syncProgramma(ritardo = 5000) {
  if (!SYNC.cfg) return;
  clearTimeout(SYNC.timer);
  SYNC.timer = setTimeout(() => sincronizza(), ritardo);
  if (!SYNC.inCorso) statoSync('in-attesa');
}

/* ---------- applicare i dati arrivati ---------- */
async function applicaBundle(store, dati) {
  const k = SHARD[store][2];
  const locali = new Map((await DB.tutti(store)).map(v => [String(v[k]), v]));
  const lapidi = new Map((await DB.tutti('lapidi')).filter(l => l.store === store).map(l => [String(l.id), l]));
  const metti = [], togli = [], nuoveLapidi = [];
  for (const it of dati.items || []) {
    const id = String(it[k]), tr = it._t || 0, loc = locali.get(id), lap = lapidi.get(id);
    if (lap && lap.t >= tr) continue;
    if (!loc || tr > (loc._t || 0)) metti.push(it);
  }
  for (const [id, t] of Object.entries(dati.lapidi || {})) {
    const loc = locali.get(id);
    const rimessa = metti.some(it => String(it[k]) === id && (it._t || 0) > t);
    if (loc && (loc._t || 0) <= t && !rimessa) togli.push(id);
    const lap = lapidi.get(id);
    if (!lap || lap.t < t) nuoveLapidi.push({ k: store + ':' + id, store, id, t });
  }
  if (metti.length || togli.length) await DB.scrivi(store, metti, togli, true);
  if (nuoveLapidi.length) await DB.putMolti('lapidi', nuoveLapidi, true);
  return metti.length + togli.length;
}
async function applicaImpostazioni(r) {
  if ((r._t || 0) <= (imp._ti || 0)) return 0;
  if (typeof r.nome === 'string') imp.nome = r.nome;
  if (Array.isArray(r.abitudini) && r.abitudini.length) imp.abitudini = r.abitudini;
  if (r.luoghi && typeof r.luoghi === 'object') imp.luoghi = Object.assign({}, imp.luoghi || {}, r.luoghi);
  imp._ti = r._t;
  salvaImp();
  return 1;
}
function syncSegnaImpostazioni() {
  imp._ti = Date.now();
  salvaImp();
  if (SYNC.cfg) DB.put('coda', { path: 'impostazioni.json', t: imp._ti }).then(() => syncProgramma());
}

async function aPiuMani(lista, mani, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(mani, lista.length) }, async () => {
    while (i < lista.length) { const x = lista[i++]; await fn(x); }
  }));
}

/* ---------- 1) scaricare ---------- */
/** c'è un archivio vuoto qui ma con file su GitHub? (es. 'letture' già "visto" da una versione vecchia dell'app): va riscaricato */
async function archiviMancanti() {
  const noti = Object.keys(SYNC.stato.blobs || {});
  for (const s of Object.keys(SHARD)) if (noti.some(p => storeDiPath(p) === s) && !(await DB.tutti(s)).length) return true;
  return false;
}
async function scaricaCambiamenti(head, avanza) {
  const commit = await GH.commit(head);
  const remoti = await GH.albero(commit.tree.sha);
  const noti = SYNC.stato.blobs || {};
  // un archivio ancora vuoto qui (es. 'letture', arrivato con una versione nuova dell'app) va riscaricato anche se il file era già "visto" da una versione vecchia
  const vuoti = new Set(); for (const s of Object.keys(SHARD)) if (!(await DB.tutti(s)).length) vuoti.add(s);
  const daScaricare = Object.keys(remoti).filter(p => (remoti[p] !== noti[p] || vuoti.has(storeDiPath(p))) && (storeDiPath(p) || p === 'impostazioni.json'));
  let cambi = 0, fatti = 0;
  await aPiuMani(daScaricare, 4, async p => {
    const byte = await GH.blob(remoti[p]);
    if (p === 'impostazioni.json') cambi += await applicaImpostazioni(JSON.parse(await decodificaTesto(byte)));
    else if (p.startsWith('foto/')) {
      const id = p.slice(5);
      if (!(await DB.get('photos', id))) { await DB.put('photos', await spacchettaFoto(id, byte), true); cambi++; }
    } else cambi += await applicaBundle(storeDiPath(p), JSON.parse(await decodificaTesto(byte)));
    fatti++;
    if (avanza && daScaricare.length > 3) avanza(`Scarico i tuoi ricordi… ${fatti}/${daScaricare.length}`);
  });
  // foto tolte da un altro dispositivo
  const coda = new Set((await DB.tutti('coda')).map(c => c.path));
  for (const p of Object.keys(noti)) {
    if (p.startsWith('foto/') && !(p in remoti) && !coda.has(p)) { await DB.del('photos', p.slice(5), true); cacheFoto.delete(p.slice(5)); cambi++; }
  }
  SYNC.stato = { head, albero: commit.tree.sha, blobs: remoti };
  await meta.set('stato', SYNC.stato);
  return cambi;
}

/* ---------- 2) caricare ---------- */
async function costruisciBundle(path, cache) {
  const store = storeDiPath(path), k = SHARD[store][2];
  if (!cache[store]) cache[store] = await DB.tutti(store);
  if (!cache.lapidi) cache.lapidi = await DB.tutti('lapidi');
  const items = cache[store].filter(v => pathDi(store, v[k]) === path);
  const lapidi = {};
  for (const l of cache.lapidi) if (l.store === store && pathDi(store, l.id) === path) lapidi[l.id] = l.t;
  return codificaTesto(JSON.stringify({ v: 1, items, lapidi }));
}
async function inviaModifiche(head, avanza, fotoCaricate) {
  const coda = await DB.tutti('coda');
  if (!coda.length) return 'nulla';
  const voci = [], cache = {};
  const foto = coda.filter(c => c.path.startsWith('foto/'));
  let nf = 0;
  for (const c of coda) {
    if (c.path === 'impostazioni.json') {
      voci.push({ path: c.path, mode: '100644', type: 'blob', content: await codificaTesto(JSON.stringify({ nome: imp.nome || '', abitudini: imp.abitudini || null, luoghi: imp.luoghi || null, _t: imp._ti || 0 })) });
    } else if (c.path.startsWith('foto/')) {
      const p = await DB.get('photos', c.path.slice(5));
      if (p) {
        let sha = fotoCaricate.get(c.path);
        if (!sha) {
          if (foto.length > 20 && nf) await new Promise(r => setTimeout(r, 700)); // GitHub limita le creazioni al minuto
          sha = (await GH.creaBlob(await impacchettaFoto(p))).sha;
          fotoCaricate.set(c.path, sha);
        }
        nf++;
        if (avanza && foto.length > 2) avanza(`Carico le foto… ${nf}/${foto.length}`);
        voci.push({ path: c.path, mode: '100644', type: 'blob', sha });
      } else if (SYNC.stato.blobs[c.path]) voci.push({ path: c.path, mode: '100644', type: 'blob', sha: null });
    } else if (storeDiPath(c.path)) {
      voci.push({ path: c.path, mode: '100644', type: 'blob', content: await costruisciBundle(c.path, cache) });
    }
  }
  if (voci.length) {
    if (avanza) avanza('Salvo su GitHub…');
    const albero = await GH.creaAlbero(SYNC.stato.albero, voci);
    const commit = await GH.creaCommit(`Diario · ${new Date().toLocaleString('it-IT')} · ${nomeDispositivo()}`, albero.sha, [head]);
    try { await GH.sposta(commit.sha); }
    catch (e) { if (e.status === 422 || e.status === 409) return 'conflitto'; throw e; }
    SYNC.stato = { head: commit.sha, albero: albero.sha, blobs: await GH.albero(albero.sha) };
    await meta.set('stato', SYNC.stato);
  }
  // togli dalla coda solo ciò che non è stato modificato di nuovo nel frattempo
  const adesso = new Map((await DB.tutti('coda')).map(c => [c.path, c.t]));
  const finiti = coda.filter(c => adesso.get(c.path) === c.t).map(c => c.path);
  if (finiti.length) await DB.scrivi('coda', [], finiti, true);
  return 'ok';
}
function nomeDispositivo() {
  const ua = navigator.userAgent;
  return /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'PC' : /Mac/.test(ua) ? 'Mac' : 'dispositivo';
}

/* ---------- il giro completo ---------- */
async function sincronizza(opz = {}) {
  if (!SYNC.cfg) return false;
  if (SYNC.inCorso) { SYNC.ancora = true; return false; }
  clearTimeout(SYNC.timer);
  if (!navigator.onLine) { statoSync('offline'); return false; }
  SYNC.inCorso = true; SYNC.progresso = '';
  statoSync('in-corso');
  const avanza = t => { SYNC.progresso = t; if (opz.avanzamento) opz.avanzamento(t); $$('[data-sync-dettaglio]').forEach(x => { x.textContent = t; }); };
  let cambi = 0, riuscito = false;
  try {
    const fotoCaricate = new Map();
    for (let tentativo = 0; tentativo < 5; tentativo++) {
      const head = await GH.ramo();
      if (head !== SYNC.stato.head || (!SYNC.vuotiControllati && (SYNC.vuotiControllati = true) && await archiviMancanti())) cambi += await scaricaCambiamenti(head, avanza);
      const esito = await inviaModifiche(head, avanza, fotoCaricate);
      if (esito !== 'conflitto') break;
      if (tentativo === 4) throw new Error('Troppi salvataggi contemporanei: riprovo tra poco.');
    }
    SYNC.ultimo = Date.now(); SYNC.errore = '';
    ls.set('diario.syncUltimo', SYNC.ultimo);
    riuscito = true;
  } catch (e) {
    console.warn('sync', e);
    SYNC.errore = messaggioErrore(e);
  } finally {
    SYNC.inCorso = false; SYNC.progresso = '';
    if (cambi) { await caricaTutto(); dopoAggiornamento(); }
    const restano = (await DB.tutti('coda')).length;
    statoSync(!riuscito ? (navigator.onLine ? 'errore' : 'offline') : restano ? 'in-attesa' : 'ok');
    if (SYNC.ancora || (riuscito && restano)) { SYNC.ancora = false; syncProgramma(1500); }
  }
  return riuscito;
}
/** dopo aver ricevuto novità: ridisegna la schermata se non stai scrivendo */
function dopoAggiornamento() {
  const nome = (location.hash.slice(1) || 'oggi').split('/')[0];
  const el = document.activeElement;
  const scrivendo = el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
  if (['oggi', 'diario', 'voce', 'stats', 'cinque', 'impostazioni'].includes(nome) && !scrivendo && !$('#sheet-root').children.length) {
    const y = window.scrollY;
    route();
    window.scrollTo(0, y);
  }
}

/* ---------- collegare / scollegare ---------- */
async function accodaTutto() {
  const recs = new Map(), ora = Date.now();
  for (const s of [...Object.keys(SHARD), 'photos']) {
    for (const v of await DB.tutti(s)) recs.set(pathDi(s, s === 'photos' ? v.id : chiaveDi(s, v)), ora);
  }
  for (const l of await DB.tutti('lapidi')) if (l.store in SHARD) recs.set(pathDi(l.store, l.id), ora);
  if (imp.nome || imp.abitudini) { if (!imp._ti) { imp._ti = 1; salvaImp(); } recs.set('impostazioni.json', ora); }
  await DB.putMolti('coda', [...recs].map(([path, t]) => ({ path, t })), true);
}
async function collegaGitHub(dati, avanza = () => { }) {
  if (SYNC.inCorso) throw new Error('Attendi un momento e riprova.');
  const repo = String(dati.repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Scrivi il repository nella forma utente/nome (es. mario/diario-dati).');
  const token = String(dati.token || '').trim();
  if (!token) throw new Error('Incolla la chiave (token) di GitHub.');
  const prima = { cfg: SYNC.cfg, chiave: SYNC.chiave };
  SYNC.inCorso = true;
  try {
    SYNC.cfg = { repo, token, api: dati.api || API_GITHUB, ramo: 'main', cifra: false };
    avanza('Controllo il repository…');
    let info;
    try { info = await GH.info(); } catch (e) {
      throw new Error(e.status === 401 ? 'La chiave (token) non è valida o è scaduta.' : e.status === 404 ? 'Repository non trovato: controlla il nome e che la chiave abbia accesso proprio a questo repository.' : messaggioErrore(e));
    }
    if (!info.private) throw new Error('Questo repository è PUBBLICO: i tuoi dati sarebbero visibili a tutti. Rendilo privato (Settings → Danger Zone → Change visibility) e riprova.');
    SYNC.cfg.ramo = info.default_branch || 'main';
    let head;
    try { head = await GH.ramo(); } catch (e) {
      if (e.status !== 409 && e.status !== 404) throw e;
      avanza('Preparo il repository vuoto…');
      await GH.req('PUT', '/contents/LEGGIMI.md', { message: 'Diario: inizio', content: byteAB64(utf8('Dati del Diario. Non modificare questi file a mano.\n')) });
      head = await GH.ramo();
    }
    const commit = await GH.commit(head);
    const remoti = await GH.albero(commit.tree.sha);
    let cifraRemota;
    if (remoti['chiave.json']) {
      const c = JSON.parse(daUtf8(await GH.blob(remoti['chiave.json'])));
      cifraRemota = !!c.cifra;
      if (cifraRemota) {
        if (!dati.frase) throw new Error('Il diario su GitHub è cifrato: scrivi la tua frase segreta.');
        avanza('Controllo la frase segreta…');
        SYNC.chiave = await derivaChiave(dati.frase, c.sale);
        let ok = false;
        try { ok = daUtf8(await decifra(b64AByte(c.verifica))) === 'diario-ok'; } catch { }
        if (!ok) throw new Error('Frase segreta sbagliata: deve essere la stessa usata sull’altro dispositivo.');
      } else SYNC.chiave = null;
    } else {
      cifraRemota = !!dati.cifra;
      const c = { v: 1, cifra: cifraRemota };
      if (cifraRemota) {
        if (!dati.frase || dati.frase.length < 8) throw new Error('La frase segreta deve avere almeno 8 caratteri.');
        if (dati.ripeti !== undefined && dati.ripeti !== dati.frase) throw new Error('Le due frasi segrete non coincidono.');
        avanza('Preparo la cifratura…');
        const sale = byteAB64(crypto.getRandomValues(new Uint8Array(16)));
        SYNC.chiave = await derivaChiave(dati.frase, sale);
        c.sale = sale;
        c.verifica = byteAB64(await cifra(utf8('diario-ok')));
      } else SYNC.chiave = null;
      const albero = await GH.creaAlbero(commit.tree.sha, [{ path: 'chiave.json', mode: '100644', type: 'blob', content: JSON.stringify(c, null, 1) }]);
      const nc = await GH.creaCommit('Diario: impostazioni di sicurezza', albero.sha, [head]);
      await GH.sposta(nc.sha);
    }
    SYNC.cfg.cifra = cifraRemota;
    await meta.set('config', SYNC.cfg);
    await meta.set('chiave', SYNC.chiave);
    SYNC.stato = { head: null, albero: null, blobs: {} };
    await meta.set('stato', SYNC.stato);
    await accodaTutto();
  } catch (e) {
    SYNC.cfg = prima.cfg; SYNC.chiave = prima.chiave;
    throw e;
  } finally { SYNC.inCorso = false; }
  avviaTimerSync();
  const ok = await sincronizza({ avanzamento: avanza });
  if (!ok) throw new Error(SYNC.errore || 'Prima sincronizzazione non riuscita');
  return { cifrato: SYNC.cfg.cifra, voluto: !!dati.cifra };
}
async function scollegaSync() {
  clearTimeout(SYNC.timer); clearInterval(SYNC.intervallo);
  SYNC.cfg = null; SYNC.chiave = null; SYNC.stato = { head: null, albero: null, blobs: {} }; SYNC.ultimo = 0;
  await meta.del('config'); await meta.del('chiave'); await meta.del('stato');
  await DB.svuota('coda');
  statoSync('spento');
}
function avviaTimerSync() {
  clearInterval(SYNC.intervallo);
  SYNC.intervallo = setInterval(() => { if (!document.hidden) sincronizza(); }, 60000);
}
/** legge il collegamento salvato: va chiamata prima di disegnare la prima schermata */
async function caricaSync() {
  try {
    SYNC.cfg = await meta.get('config');
    SYNC.chiave = await meta.get('chiave');
    SYNC.stato = (await meta.get('stato')) || { head: null, albero: null, blobs: {} };
    SYNC.ultimo = ls.get('diario.syncUltimo', 0);
    if (SYNC.cfg) statoSync((await DB.tutti('coda')).length ? 'in-attesa' : 'ok');
  } catch (e) { console.warn(e); }
}
async function avviaSync() {
  document.addEventListener('visibilitychange', () => { if (!document.hidden && SYNC.cfg) sincronizza(); });
  window.addEventListener('online', () => { if (SYNC.cfg) sincronizza(); });
  window.addEventListener('offline', () => { if (SYNC.cfg) statoSync('offline'); });
  if (!SYNC.cfg) { statoSync('spento'); return; }
  avviaTimerSync();
  await sincronizza();
}

/* =========================================================
   Backup automatico in una cartella (es. iCloud Drive sul PC)
   File System Access API: Edge/Chrome sul computer. Sull'iPhone non esiste.
   ========================================================= */
const cartellaSupportata = () => typeof window.showDirectoryPicker === 'function';
async function scegliCartellaBackup() {
  const h = await window.showDirectoryPicker({ id: 'diario-backup', mode: 'readwrite' });
  await meta.set('cartella', h);
  ls.del('diario.backupCartella');
  return backupInCartella(true);
}
async function backupInCartella(conGesto) {
  const h = await meta.get('cartella');
  if (!h) return 'nessuna';
  let p = await h.queryPermission({ mode: 'readwrite' });
  if (p !== 'granted' && conGesto) p = await h.requestPermission({ mode: 'readwrite' });
  if (p !== 'granted') { SYNC.serveGestoBackup = true; return 'permesso'; }
  const blob = await creaBackupBlob();
  for (const nome of ['Diario-backup-ultimo.json', `Diario-backup-${oggiISO().slice(0, 7)}.json`]) {
    const f = await h.getFileHandle(nome, { create: true });
    const w = await f.createWritable();
    await w.write(blob);
    await w.close();
  }
  SYNC.serveGestoBackup = false;
  ls.set('diario.backupCartella', Date.now());
  return 'ok';
}
async function backupQuotidiano() {
  if (!cartellaSupportata()) return;
  const ultimo = ls.get('diario.backupCartella', 0);
  if (ultimo && isoDate(new Date(ultimo)) === oggiISO()) return;
  try {
    const r = await backupInCartella(false);
    if (r === 'permesso' && (location.hash.slice(1) || 'oggi') === 'oggi') route();
  } catch (e) { console.warn('backup cartella', e); }
}
