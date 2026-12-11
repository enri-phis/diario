'use strict';
/* =========================================================
   Diario — app
   Dati: IndexedDB "diario" (entries, dumps, journal, photos), tutto in locale.
   ========================================================= */

/* ---------- utilità ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = n => String(n).padStart(2, '0');
const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const oggiISO = () => isoDate(new Date());
const spostaGiorni = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return isoDate(d); };
const oraAdesso = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const media = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const num = (x, d = 1) => x.toFixed(d).replace('.', ',');
const clona = o => JSON.parse(JSON.stringify(o));

function fmtData(s, { giorno = true, anno = 'auto' } = {}) {
  const d = parseDate(s);
  let out = (giorno ? GIORNI[d.getDay()] + ' ' : '') + d.getDate() + ' ' + MESI[d.getMonth()];
  if (anno === 'sempre' || (anno === 'auto' && d.getFullYear() !== new Date().getFullYear())) out += ' ' + d.getFullYear();
  return out;
}
function debounce(fn, ms) {
  let t = null, args = null;
  const f = (...a) => { args = a; clearTimeout(t); t = setTimeout(() => { t = null; fn(...args); }, ms); };
  f.flush = () => { if (t) { clearTimeout(t); t = null; fn(...args); } };
  return f;
}
/* ?db=nome usa un archivio separato (serve solo per le prove: due "dispositivi" nello stesso browser) */
const NOME_DB = (new URLSearchParams(location.search).get('db') || '').replace(/[^\w-]/g, '');
const chiaveLs = k => (NOME_DB ? NOME_DB + ':' + k : k);
const ls = {
  get(k, def) { try { const v = localStorage.getItem(chiaveLs(k)); return v == null ? def : JSON.parse(v); } catch { return def; } },
  set(k, v) { try { localStorage.setItem(chiaveLs(k), JSON.stringify(v)); } catch { } },
  del(k) { try { localStorage.removeItem(chiaveLs(k)); } catch { } },
};
function autosize(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }

/* ---------- icone ---------- */
const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = {
  oggi: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>'),
  diario: svg('<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/><path d="M9 7.5h6"/>'),
  svuota: svg('<path d="M3 8h10.5a2.5 2.5 0 1 0-2.5-2.5"/><path d="M3 12h15.5a2.5 2.5 0 1 1-2.5 2.5"/><path d="M3 16h8"/>'),
  cinque: svg('<path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7.5V12l3 2"/><path d="M18 2.5l.9 1.8 1.8.9-1.8.9L18 8l-.9-1.9-1.8-.9 1.8-.9z"/>'),
  stats: svg('<path d="M3 20.5h18"/><path d="M6.5 16.5v-4"/><path d="M11 16.5v-9"/><path d="M15.5 16.5v-6"/><path d="M20 16.5V5"/>'),
  impostazioni: svg('<path d="M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1"/><circle cx="15" cy="6.5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17.5" r="2"/>'),
  cerca: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
  feed: svg('<rect x="4" y="3" width="16" height="12" rx="2.5"/><path d="M4 18.5h16M4 21.5h10"/>'),
  griglia: svg('<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>'),
  cuore: svg('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>'),
  foto: svg('<path d="M3 8.5a2 2 0 0 1 2-2h2.2l1.6-2.2h6.4l1.6 2.2H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.8"/>'),
  indietro: svg('<path d="M15 18l-6-6 6-6"/>'),
  avanti: svg('<path d="M9 18l6-6-6-6"/>'),
  chiudi: svg('<path d="M18 6L6 18M6 6l12 12"/>'),
  modifica: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  cestino: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/>'),
  multi: svg('<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>'),
  piu: svg('<path d="M12 5v14M5 12h14"/>'),
  respira: svg('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.5" opacity=".6"/><circle cx="12" cy="12" r="10" opacity=".3"/>'),
  archivio: svg('<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9"/><path d="M10 13h4"/>'),
  sole: svg('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>'),
  luna: svg('<path d="M20.4 14.6A8.6 8.6 0 0 1 9.4 3.6a8.6 8.6 0 1 0 11 11z"/>'),
  sogni: svg('<path d="M19 14.8A7.6 7.6 0 0 1 9.2 5a7.6 7.6 0 1 0 9.8 9.8z"/><path d="M17.5 2.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z"/>'),
  calendario: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="8.5" cy="14.5" r="1" fill="currentColor"/><circle cx="12" cy="14.5" r="1" fill="currentColor"/><circle cx="15.5" cy="14.5" r="1" fill="currentColor"/>'),
};

const UMORI = [
  { v: 1, e: '😞', l: 'Male', c: '#4C5FD5' },
  { v: 2, e: '😕', l: 'Giù', c: '#8A7FE0' },
  { v: 3, e: '😐', l: 'Così così', c: '#C9A7EB' },
  { v: 4, e: '🙂', l: 'Bene', c: '#FF8FAB' },
  { v: 5, e: '😄', l: 'Benissimo', c: '#FFC857' },
];
const umoreDi = u => u ? UMORI[Math.max(1, Math.min(5, Math.round(u))) - 1] : null;

/* ---------- temi: cambiano aspetto, disposizione e faccine; i dati restano gli stessi ---------- */
/* 10/12/2026: resta un solo tema, Luce (richiesta dell'utente). Il codice degli altri temi in temi.js/temi.css non è più usato. */
/** Numero di versione mostrato in fondo alle Impostazioni: aumentarlo insieme a CACHE in sw.js */
const VERSIONE_APP = 31;
const STILI = [
  { k: 'luce', l: 'Luce', d: 'Il cielo che cambia con l’ora', sw: ['#FFB38A', '#8DB6FF', '#2D3A8F'], icone: 'luc' },
];
/** Il tema in uso: sempre Luce */
function stileAttivo() { return 'luce'; }
/** Fase del cielo di Luce: quella fissata in Impostazioni, oppure dall'ora */
/** Due temi: "classico" (come prima: alba, giorno, tramonto, notte, simbolo al centro) e "menta" (nuovo: giorno e notte, sfondo menta e acqua, icone colorate). Default: menta. */
const variante = () => { try { return imp.variante === 'classico' ? 'classico' : 'menta'; } catch { return 'menta'; } };
/** Sfondi del giorno del tema Menta (scelta in Impostazioni → Colore del giorno). g = gradiente, b = colore della barra di stato del telefono */
const SFONDI = [
  { k: 'menta', l: 'Menta e acqua', b: '#C4EEE8', g: 'radial-gradient(circle at 8% 4%, #62D2C0 0, transparent 54%), radial-gradient(circle at 100% 32%, #8FD6F2 0, transparent 52%), radial-gradient(circle at 18% 100%, #BDEFD8 0, transparent 56%), #DDF5F0' },
  { k: 'azzurro', l: 'Azzurro e pesca', b: '#A9D0FF', g: 'radial-gradient(circle at 8% 4%, #7DBBFF 0, transparent 54%), radial-gradient(circle at 100% 32%, #BFE3FF 0, transparent 52%), radial-gradient(circle at 18% 100%, #FFD9B3 0, transparent 56%), #E4EFFF' },
  { k: 'crema', l: 'Crema calda', b: '#FBEBD6', g: 'radial-gradient(circle at 85% 0%, #FFD9A8 0, transparent 54%), radial-gradient(circle at 5% 100%, #F9C9B6 0, transparent 56%), radial-gradient(circle at 100% 80%, #FFF0CF 0, transparent 50%), #FBF1E4' },
  { k: 'salvia', l: 'Verde salvia', b: '#D3E8D3', g: 'radial-gradient(circle at 8% 4%, #9FD3A7 0, transparent 54%), radial-gradient(circle at 100% 85%, #EADFA2 0, transparent 54%), radial-gradient(circle at 20% 100%, #CBE7D2 0, transparent 52%), #E8F2E4' },
  { k: 'lavanda', l: 'Lavanda e rosa', b: '#DDD3FA', g: 'radial-gradient(circle at 8% 4%, #B7A8F5 0, transparent 54%), radial-gradient(circle at 100% 90%, #F6B0CF 0, transparent 54%), radial-gradient(circle at 80% 30%, #D9CEFA 0, transparent 50%), #EEE9FC' },
  { k: 'perla', l: 'Bianco perla', b: '#EEF0F8', g: 'radial-gradient(circle at 50% -10%, #FFFFFF 0, transparent 62%), radial-gradient(circle at 100% 100%, #D8DEF0 0, transparent 55%), #F2F4FA' },
  { k: 'corallo', l: 'Pesca e corallo', b: '#FFD8C6', g: 'radial-gradient(circle at 90% 2%, #FFAE8A 0, transparent 54%), radial-gradient(circle at 5% 98%, #FFD58F 0, transparent 54%), radial-gradient(circle at 0% 40%, #FFC4B4 0, transparent 46%), #FFEADB' },
  { k: 'velato', l: 'Cielo velato', b: '#D6DCF3', g: 'linear-gradient(180deg, #B8D3F4 0%, #E0DAF3 55%, #FAD8CE 100%)' }
];
const sfondoAttivo = () => SFONDI.find(s => s.k === (imp.sfondo || 'menta')) || SFONDI[0];
function faseFissa() { try { const f = imp.luceFase; return f === 'giorno' || f === 'notte' || (variante() === 'classico' && (f === 'alba' || f === 'tramonto')) ? f : null; } catch { return null; } }
const faseOra = (h) => h == null && faseFissa() ? faseFissa() : faseDaOra(h == null ? new Date().getHours() : h);
const faseDaOra = h => variante() === 'classico' ? (h < 6 ? 'notte' : h < 9 ? 'alba' : h < 17 ? 'giorno' : h < 20 ? 'tramonto' : 'notte') : (h >= 7 && h < 19 ? 'giorno' : 'notte');
const attrStile = st => st === 'luce' ? 'vetro' : st; // Luce usa l'aspetto di Vetro più il cielo dell'ora
const notteLuce = () => stileAttivo() === 'luce' && faseOra() === 'notte';
const setIcone = () => (STILI.find(s => s.k === stileAttivo()) || {}).icone;
/** La faccina dell'umore nel tema attivo (emoji nel tema Attuale, disegno negli altri) */
function iconaUmore(m, vuoto = '📝') {
  if (!m) return vuoto;
  const set = setIcone();
  if (!set) return m.e;
  const alone = set === 'luc' ? ` luc" style="--gl:${['', '#5257CF', '#7590BE', '#D4AE5E', '#F07B61', '#FF8A4C'][m.v]}` : '';
  return `<svg class="ic-u${alone}" viewBox="0 0 40 40" role="img" aria-label="${m.l}"><use href="#${set}-${m.v}"/></svg>`;
}

/* ---------- database ---------- */
const DB = {
  db: null,
  apri() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(NOME_DB ? 'diario-' + NOME_DB : 'diario', 5);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const [n, k] of [['entries', 'id'], ['dumps', 'id'], ['journal', 'date'], ['photos', 'id'], ['settimane', 'id'],
          ['coda', 'path'], ['lapidi', 'k'], ['meta', 'k'], ['sogni', 'id'], ['lettere', 'id'], ['letture', 'id']])
          if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: k });
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('Il diario è aperto in un’altra finestra con una versione diversa.'));
    });
  },
  _tx(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode);
      const r = fn(t.objectStore(store));
      t.oncomplete = () => res(r && 'result' in r ? r.result : undefined);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('Operazione annullata'));
    });
  },
  tutti(s) { return this._tx(s, 'readonly', st => st.getAll()); },
  get(s, k) { return this._tx(s, 'readonly', st => st.get(k)); },
  put(s, v, remoto) { return this.scrivi(s, [v], [], remoto); },
  putMolti(s, arr, remoto) { return this.scrivi(s, arr, [], remoto); },
  del(s, k, remoto) { return this.scrivi(s, [], [k], remoto); },
  svuota(s) { return this._tx(s, 'readwrite', st => st.clear()); },
  /** scrittura unica: se la sincronizzazione è attiva, nella stessa transazione segna la modifica
      in 'coda' (e una 'lapide' per le cancellazioni). remoto=true: dati arrivati dalla sync, non si tracciano */
  scrivi(s, metti, togli, remoto) {
    const traccia = !remoto && typeof syncTraccia === 'function' && syncTraccia(s);
    return new Promise((res, rej) => {
      const t = this.db.transaction(traccia ? [s, 'coda', 'lapidi'] : [s], 'readwrite');
      const st = t.objectStore(s), ora = Date.now();
      for (const v of metti) {
        if (traccia) {
          v._t = ora;
          const k = s === 'photos' ? v.id : chiaveDi(s, v);
          t.objectStore('coda').put({ path: pathDi(s, k), t: ora });
          t.objectStore('lapidi').delete(s + ':' + k);
        }
        st.put(v);
      }
      for (const k of togli) {
        st.delete(k);
        if (traccia) {
          t.objectStore('coda').put({ path: pathDi(s, k), t: ora });
          t.objectStore('lapidi').put({ k: s + ':' + k, store: s, id: k, t: ora });
        }
      }
      t.oncomplete = () => { res(); if (traccia) syncProgramma(); };
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('Operazione annullata'));
    });
  },
};

const S = { entries: [], dumps: [], journal: new Map(), settimane: new Map(), sogni: [], lettere: [], letture: [] };
async function caricaTutto() {
  S.entries = await DB.tutti('entries');
  S.dumps = await DB.tutti('dumps');
  S.journal = new Map((await DB.tutti('journal')).map(j => [j.date, j]));
  S.settimane = new Map((await DB.tutti('settimane')).map(w => [w.id, w]));
  S.sogni = await DB.tutti('sogni');
  S.lettere = await DB.tutti('lettere');
  S.letture = await DB.tutti('letture'); // letture del diario scritte da Claude (Statistiche)
}

let imp = Object.assign({ nome: '', tema: 'auto', palette: 'tramonto', pin: null, stile: 'attuale', stileSera: '' }, ls.get('diario.impostazioni', {}));
function salvaImp() { ls.set('diario.impostazioni', imp); }
const PALETTE = [
  { k: 'tramonto', l: 'Tramonto', g: 'linear-gradient(135deg,#FFB86B,#FF6F91 40%,#C06CF0 75%,#6E7BF2)' },
  { k: 'lavanda', l: 'Lavanda', g: 'linear-gradient(135deg,#F7B2E6,#C08CF5 40%,#8A7CF4 75%,#5E9CF5)' },
  { k: 'oceano', l: 'Oceano', g: 'linear-gradient(135deg,#8BEBD6,#3FC1D9 40%,#3C83E6 75%,#4D4DBE)' },
  { k: 'salvia', l: 'Salvia', g: 'linear-gradient(135deg,#F0D98E,#A9D18C 40%,#57B08F 75%,#2D7F80)' },
];
const scuroDiSistema = () => !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
const temaEffettivo = () => (stileAttivo() === 'aurora' || notteLuce() ? 'dark' : imp.tema === 'auto' ? (scuroDiSistema() ? 'dark' : 'light') : imp.tema);
function applicaTema() {
  const r = document.documentElement;
  const st = stileAttivo();
  r.setAttribute('data-stile', attrStile(st));
  r.setAttribute('data-variante', variante());
  if (variante() === 'menta') { r.style.setProperty('--sfondo-giorno', sfondoAttivo().g); r.setAttribute('data-sfondo', sfondoAttivo().k); } else { r.style.removeProperty('--sfondo-giorno'); r.removeAttribute('data-sfondo'); }
  if (st === 'luce') r.setAttribute('data-luce', faseOra()); else r.removeAttribute('data-luce');
  if (st === 'aurora' || notteLuce()) r.setAttribute('data-theme', 'dark');
  else if (imp.tema === 'auto') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', imp.tema);
  r.setAttribute('data-palette', imp.palette || 'tramonto');
  // colore della barra in alto (ora, Wi-Fi, batteria): quello del cielo di Luce o dello sfondo del tema
  const CIELO_BARRA = { alba: '#FDC8B0', giorno: variante() === 'classico' ? '#A9D0FF' : sfondoAttivo().b, tramonto: '#FBA57F', notte: '#14205A' };
  const sfondo = (getComputedStyle(r).getPropertyValue('--bg') || '').trim();
  const col = st === 'luce' ? CIELO_BARRA[faseOra()] : sfondo || (temaEffettivo() === 'dark' ? '#0B0A12' : '#FBF7F3');
  $$('meta[name="theme-color"]').forEach(m => { m.setAttribute('content', col); m.removeAttribute('media'); });
  r.style.backgroundColor = ''; // NON colorare <html>: lo sfondo del body smetterebbe di passare alla tela e coprirebbe il cielo sfumato (.atmosfera)
  $$('.btn-tema').forEach(b => { b.outerHTML = btnTema(b.classList.contains('glass')); });
}
function btnTema(vetro) {
  const scuro = temaEffettivo() === 'dark';
  return `<button class="icon-btn btn-tema ${vetro ? 'glass' : ''}" data-tema-rapido aria-label="${scuro ? 'Passa al tema chiaro' : 'Passa al tema scuro'}" title="${scuro ? 'Tema chiaro' : 'Tema scuro'}">${scuro ? ICON.sole : ICON.luna}</button>`;
}
function cambiaTema(nuovo) {
  const fai = () => { imp.tema = nuovo; salvaImp(); applicaTema(); };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(fai); else fai();
}
document.addEventListener('click', ev => {
  if (!ev.target.closest('[data-tema-rapido]')) return;
  const nuovo = temaEffettivo() === 'dark' ? 'light' : 'dark';
  cambiaTema(nuovo);
  toast(nuovo === 'dark' ? 'Tema scuro 🌙' : 'Tema chiaro ☀️');
  $$('[data-tema]').forEach(x => x.classList.toggle('on', x.dataset.tema === nuovo));
});
function chiediPersistenza() {
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { }); } catch { }
}

/* ---------- foto ---------- */
async function apriImmagine(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { }
  try { return await createImageBitmap(file); } catch { }
  return await new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { res(img); setTimeout(() => URL.revokeObjectURL(u), 1000); };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('formato non supportato')); };
    img.src = u;
  });
}
function ridimensiona(src, max, q) {
  const w = src.width, h = src.height, s = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('conversione fallita')), 'image/jpeg', q));
}
async function salvaFoto(file) {
  const img = await apriImmagine(file);
  const blob = await ridimensiona(img, 1800, .86);
  const thumb = await ridimensiona(img, 480, .8);
  const id = 'f' + uid();
  await DB.put('photos', { id, blob, thumb, w: img.width, h: img.height, created: Date.now() });
  return id;
}
const cacheFoto = new Map();
function urlFoto(id, tipo) {
  if (!cacheFoto.has(id)) {
    cacheFoto.set(id, DB.get('photos', id).then(p => p ? { full: URL.createObjectURL(p.blob), thumb: URL.createObjectURL(p.thumb || p.blob) } : null));
  }
  return cacheFoto.get(id).then(c => c ? (tipo === 'full' ? c.full : c.thumb) : '');
}
function idrataFoto(root) {
  $$('img[data-foto]', root).forEach(img => {
    urlFoto(img.dataset.foto, img.dataset.tipo).then(u => { if (u) img.src = u; });
  });
}
async function eliminaFoto(id) {
  const c = cacheFoto.get(id);
  cacheFoto.delete(id);
  if (c) c.then(x => { if (x) { URL.revokeObjectURL(x.full); URL.revokeObjectURL(x.thumb); } });
  await DB.del('photos', id);
}

/* ---------- UI comune ---------- */
let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
}
function chiedi({ titolo, testo = '', ok = 'Conferma', annulla = 'Annulla', pericolo = false }) {
  return new Promise(res => {
    const root = $('#sheet-root');
    root.innerHTML = `<div class="sheet-bg"><div class="sheet" role="dialog" aria-modal="true">
      <h3>${titolo}</h3>${testo ? `<p>${testo}</p>` : ''}
      <div class="sheet-btns"><button class="btn ghost" data-r="0">${annulla}</button><button class="btn ${pericolo ? 'danger' : 'primary'}" data-r="1">${ok}</button></div>
    </div></div>`;
    root.firstChild.addEventListener('click', ev => {
      const b = ev.target.closest('[data-r]');
      if (b || ev.target.classList.contains('sheet-bg')) { root.innerHTML = ''; res(b ? b.dataset.r === '1' : false); }
    });
  });
}
function chiediPin(titolo, testo) {
  return new Promise(res => {
    const root = $('#sheet-root');
    root.innerHTML = `<div class="sheet-bg"><div class="sheet" role="dialog" aria-modal="true">
      <h3>${titolo}</h3>${testo ? `<p>${testo}</p>` : ''}
      <input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" id="pin-in" placeholder="••••">
      <div class="sheet-btns"><button class="btn ghost" data-r="0">Annulla</button><button class="btn primary" data-r="1">Continua</button></div>
    </div></div>`;
    const inp = $('#pin-in', root);
    setTimeout(() => inp.focus(), 50);
    const fine = v => { root.innerHTML = ''; res(v); };
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 4); });
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') fine(inp.value); });
    root.firstChild.addEventListener('click', ev => {
      const b = ev.target.closest('[data-r]');
      if (b) fine(b.dataset.r === '1' ? inp.value : null);
      else if (ev.target.classList.contains('sheet-bg')) fine(null);
    });
  });
}
function apriLightbox(src) {
  const lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.innerHTML = `<img src="${src}" alt=""><button class="icon-btn" aria-label="Chiudi">${ICON.chiudi}</button>`;
  lb.addEventListener('click', () => lb.remove());
  document.body.appendChild(lb);
  alUscita(() => lb.remove());
}
function cuoreBurst(box) {
  const c = document.createElement('div');
  c.className = 'cuore-burst'; c.innerHTML = ICON.cuore;
  box.appendChild(c);
  setTimeout(() => c.remove(), 950);
}

/* ---------- router ---------- */
let pulizia = [];
let navigazioni = 0;
function alUscita(fn) { pulizia.push(fn); }
const TAB_DI = { nuova: 'diario', modifica: 'diario', voce: 'diario', impostazioni: 'oggi', sogni: 'diario', lettere: 'oggi' };
const TABS = [['oggi', 'Oggi', 'oggi'], ['diario', 'Diario', 'diario'], ['svuota', 'Svuota', 'svuota'], ['cinque', '5 minuti', 'cinque'], ['stats', 'Statistiche', 'stats']];
function disegnaTabbar() {
  $('#tabbar').innerHTML = TABS.map(([k, l, i]) => `<a class="tab" href="#${k}" data-tab="${k}" aria-label="${l}">${ICON[i]}<span>${l}</span></a>`).join('');
}
function route() {
  for (const f of pulizia) { try { f(); } catch (e) { console.error(e); } }
  pulizia = [];
  { const r = document.documentElement, st = stileAttivo(); if (r.getAttribute('data-stile') !== attrStile(st) || (r.getAttribute('data-luce') || '') !== (st === 'luce' ? faseOra() : '')) applicaTema(); } // es. è scattata l'ora del tema della sera
  const [nome, ...resto] = (location.hash.slice(1) || 'oggi').split('/');
  const arg = resto.join('/');
  const fn = ROUTES[nome] || ROUTES.oggi;
  // contenitore nuovo a ogni schermata: così i gestori di eventi della schermata precedente spariscono
  const main = document.createElement('main');
  main.id = 'view';
  main.className = 'view view-' + (ROUTES[nome] ? nome : 'oggi');
  $('#view').replaceWith(main);
  document.body.classList.remove('zona-calma');
  const tab = TAB_DI[nome] || nome;
  $$('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === tab));
  fn(main, arg ? decodeURIComponent(arg) : undefined);
  window.scrollTo(0, 0);
}
function indietro(fallback) {
  if (navigazioni > 0) history.back(); else location.hash = fallback;
}

/* ---------- dati derivati ---------- */
/** Check-in veloce senza testo né foto: conta per l'umore del giorno, ma non è una pagina del Diario */
const soloUmore = e => !!e.rapida && !(e.text || '').trim() && !(e.title || '').trim() && !(e.photos && e.photos.length);
const pagine = () => S.entries.filter(e => !soloUmore(e));
function vociOrdinate(tutte = false) {
  return (tutte ? [...S.entries] : pagine()).sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')) || (b.created || 0) - (a.created || 0));
}
/** L'umore di un giorno: quello del check-in veloce se c'è, altrimenti la media delle pagine */
function umoreDelGiorno(voci) {
  const ck = voci.find(e => e.rapida && e.mood);
  if (ck) return umoreDi(ck.mood);
  const u = media(voci.map(umoreVoce).filter(x => x != null));
  return u != null ? umoreDi(u) : null;
}
function vociDelGiorno(d) {
  return S.entries.filter(e => e.date === d).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
}
function statoCinque(j) {
  if (!j) return { mattina: false, sera: false };
  const qualcosa = a => a.some(x => x && String(x).trim());
  const m = j.mattina || {}, s = j.sera || {};
  return {
    mattina: qualcosa([...(m.grazie || []), ...(m.fantastico || []), m.affermazione, m.priorita, m.ostacolo]) || m.energia > 0 || m.sonno > 0,
    sera: qualcosa([...(s.belle || []), s.meglio, s.imparato, s.gentilezza, s.domani]) || s.umore > 0 || !!s.foto,
  };
}
const cinqueFatto = d => { const s = statoCinque(S.journal.get(d)); return s.mattina || s.sera; };
function serieCinque() {
  let d = oggiISO();
  if (!cinqueFatto(d)) d = spostaGiorni(d, -1);
  let n = 0;
  while (cinqueFatto(d)) { n++; d = spostaGiorni(d, -1); }
  return n;
}
function recordCinque() {
  const date = [...S.journal.keys()].filter(cinqueFatto).sort();
  let best = 0, cur = 0, prev = null;
  for (const d of date) { cur = prev && spostaGiorni(prev, 1) === d ? cur + 1 : 1; best = Math.max(best, cur); prev = d; }
  return best;
}
function ricordiDi(data) {
  const out = [], d = parseDate(data);
  const per = new Map();
  for (const e of pagine()) { if (!per.has(e.date)) per.set(e.date, []); per.get(e.date).push(e); }
  for (let y = 1; y <= 20; y++) {
    const t = new Date(d); t.setFullYear(d.getFullYear() - y);
    const k = isoDate(t);
    if (per.has(k)) out.push({ etichetta: y === 1 ? '1 anno fa' : `${y} anni fa`, data: k, voci: per.get(k), anni: y });
  }
  const altri = [['6 mesi fa', t => t.setMonth(t.getMonth() - 6)], ['1 mese fa', t => t.setMonth(t.getMonth() - 1)], ['1 settimana fa', t => t.setDate(t.getDate() - 7)]];
  for (const [et, f] of altri) {
    const t = new Date(d); f(t);
    const k = isoDate(t);
    if (per.has(k)) out.push({ etichetta: et, data: k, voci: per.get(k) });
  }
  return out;
}

/* ---------- pezzi riutilizzabili ---------- */
function htmlStorie(ricordi) {
  return `<div class="storie">${ricordi.map(r => {
    const e = r.voci.find(v => v.photos && v.photos.length) || r.voci[0];
    const m = umoreDi(umoreVoce(e)) || UMORI[2]; // umore scritto, o stimato dal testo
    return `<a class="storia" href="#voce/${e.id}" style="--mc:${m.c}"><div class="anello"><div>${e.photos && e.photos.length ? `<img data-foto="${e.photos[0]}" alt="">` : iconaUmore(m, '📖')}</div></div><span class="storia-et">${r.etichetta}</span></a>`;
  }).join('')}</div>`;
}
function htmlCarosello(ids, tipo = 'full') {
  return `<div class="carosello"><div class="track">${ids.map(id => `<img data-foto="${id}" data-tipo="${tipo}" alt="" draggable="false">`).join('')}</div>${ids.length > 1
    ? `<span class="conta">1/${ids.length}</span><div class="puntini">${ids.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div><button class="car-nav prec" aria-label="Foto precedente">${ICON.indietro}</button><button class="car-nav succ" aria-label="Foto successiva">${ICON.avanti}</button>`
    : ''}</div>`;
}
function attivaCaroselli(root) {
  $$('.carosello', root).forEach(c => {
    const track = $('.track', c), n = track.children.length;
    if (n < 2) return;
    const conta = $('.conta', c), punti = $$('.puntini i', c);
    track.addEventListener('scroll', () => {
      const i = Math.round(track.scrollLeft / track.clientWidth);
      conta.textContent = `${i + 1}/${n}`;
      punti.forEach((p, j) => p.classList.toggle('on', j === i));
    }, { passive: true });
    $$('.car-nav', c).forEach(b => b.addEventListener('click', ev => {
      ev.stopPropagation();
      track.scrollBy({ left: (b.classList.contains('succ') ? 1 : -1) * track.clientWidth, behavior: 'smooth' });
    }));
  });
}
function htmlMomenti(e) {
  const h = e.highlights || {};
  if (!h.bello && !h.brutto) return '';
  return `<div class="momenti">${h.bello ? `<div class="momento bello"><span>☀️</span><div>${esc(h.bello)}</div></div>` : ''}${h.brutto ? `<div class="momento brutto"><span>🌧️</span><div>${esc(h.brutto)}</div></div>` : ''}</div>`;
}
function htmlChipsEmo(keys) {
  const emos = keys.map(k => EMO_MAP[k]).filter(Boolean);
  return emos.length ? `<div class="chips small">${emos.map(em => `<span class="chip on" style="--cc:${em.c}">${iconaEmo(em)} ${em.l}</span>`).join('')}</div>` : '';
}
function htmlPost(e) {
  const m = umoreDi(e.mood);
  const foto = e.photos || [];
  const meta = [e.time, e.place && '📍 ' + e.place].filter(Boolean).map(esc).join(' · ');
  return `<article class="post ${foto.length ? '' : 'no-foto'}" data-id="${e.id}" style="--mc:${m ? m.c : '#C9A7EB'}">
    <header class="post-head"><div class="mood-ring"><span>${iconaUmore(m)}</span></div>
      <div class="post-meta"><b>${esc(cap(fmtData(e.date)))}</b><small>${meta || (m ? m.l : '')}</small></div>
      <button class="icon-btn flat fav ${e.fav ? 'on' : ''}" data-az="fav" aria-label="Preferito">${ICON.cuore}</button></header>
    ${foto.length ? htmlCarosello(foto, 'full') : ''}
    <div class="post-body">${e.title ? `<h3 class="post-title">${esc(e.title)}</h3>` : ''}${(e.riassunto || '').trim() ? `<p class="post-frase">${esc(e.riassunto.trim())}</p>` : ''}${e.text ? `<p class="post-text clamp">${esc(e.text)}</p>` : ''}${htmlMomenti(e)}${htmlChipsEmo(e.emotions || [])}${typeof htmlTagVoce === 'function' ? htmlTagVoce(e) : ''}</div>
  </article>`;
}
function htmlTile(e) {
  const m = umoreDi(e.mood);
  const foto = e.photos || [];
  // senza foto: l'inizio di quello che hai scritto (anteprima della pagina), non il titolo
  const testo = (e.text || '').trim() || (e.highlights && (e.highlights.bello || e.highlights.brutto)) || e.title || '';
  return `<a class="tile" href="#voce/${e.id}" style="--mc:${m ? m.c : '#C9A7EB'}">${foto.length
    ? `<img data-foto="${foto[0]}" alt="">${foto.length > 1 ? `<span class="tile-multi">${ICON.multi}</span>` : ''}`
    : `<div class="tile-txt tile-pagina"><span>${iconaUmore(m)}</span><p>${esc(testo.slice(0, 260))}</p></div>`}</a>`;
}
async function toggleFav(id, forza) {
  const e = S.entries.find(x => x.id === id);
  if (!e) return;
  e.fav = forza ?? !e.fav;
  await DB.put('entries', e);
  $$(`[data-id="${id}"] .fav, .fav[data-fav="${id}"]`).forEach(b => b.classList.toggle('on', e.fav));
}
let tapTimer = null;
function clickPost(ev) {
  const post = ev.target.closest('.post');
  if (!post) return false;
  const id = post.dataset.id;
  if (ev.target.closest('[data-az="fav"]')) { toggleFav(id); return true; }
  const car = ev.target.closest('.carosello');
  if (car) {
    if (tapTimer) { clearTimeout(tapTimer); tapTimer = null; cuoreBurst(car); toggleFav(id, true); }
    else tapTimer = setTimeout(() => { tapTimer = null; location.hash = '#voce/' + id; }, 280);
    return true;
  }
  location.hash = '#voce/' + id;
  return true;
}

/* =========================================================
   OGGI
   ========================================================= */
function htmlSettimana(oggi) {
  let h = '<div class="settimana">';
  for (let i = 6; i >= 0; i--) {
    const d = spostaGiorni(oggi, -i), dt = parseDate(d);
    const voci = vociDelGiorno(d);
    const cls = ['sg', voci.length ? 'scritto' : '', cinqueFatto(d) ? 'cinque' : '', i === 0 ? 'oggi' : ''].join(' ');
    const href = voci.length ? `#voce/${voci[0].id}` : `#cinque/${d}`;
    h += `<a class="${cls}" href="${href}">${GIORNI[dt.getDay()].slice(0, 3)}<span class="cerchio">${voci.length ? `<b>${dt.getDate()}</b>` : dt.getDate()}</span><i class="punto"></i></a>`;
  }
  return h + '</div>';
}
function htmlRicordoCard(ricordi) {
  const r = ricordi.find(x => x.anni);
  let e, etichetta;
  if (r) {
    e = r.voci.find(v => v.photos && v.photos.length) || r.voci[0];
    etichetta = r.anni === 1 ? 'Un anno fa, oggi' : `${r.anni} anni fa, oggi`;
  } else {
    const limite = spostaGiorni(oggiISO(), -45);
    const vecchie = S.entries.filter(x => x.date <= limite).sort((a, b) => a.id.localeCompare(b.id));
    if (!vecchie.length) return '';
    e = vecchie[Number(oggiISO().replace(/-/g, '')) % vecchie.length];
    etichetta = cap(fmtData(e.date, { giorno: false, anno: 'sempre' }));
  }
  const m = umoreDi(e.mood);
  const foto = e.photos && e.photos.length;
  return `<h2 class="sec-title">${r ? '🕰️ Ricordi' : '✨ Riscopri'}</h2>
  <a class="card ricordo-card" href="#voce/${e.id}">
    <div class="rc-foto ${foto ? '' : 'ricordo-vuoto'}" style="--mc:${m ? m.c : '#C9A7EB'}">${foto ? `<img data-foto="${e.photos[0]}" data-tipo="full" alt="">` : iconaUmore(m, '📖')}<span class="rc-badge">${etichetta}</span></div>
    <div class="rc-txt"><h3>${esc(e.title || cap(fmtData(e.date)))}</h3>${e.text ? `<p>${esc(e.text)}</p>` : ''}</div>
  </a>`;
}
/** Quanto si è riempito il mese: un puntino per giorno, colorato con l'umore */
function htmlRiempimentoMese(oggi) {
  const [y, m] = oggi.split('-').map(Number);
  const nGiorni = new Date(y, m, 0).getDate();
  const perGiorno = new Map();
  for (const e of S.entries) {
    if (!e.date.startsWith(`${y}-${pad(m)}`)) continue;
    if (!perGiorno.has(e.date)) perGiorno.set(e.date, []);
    const u = umoreVoce(e);
    if (u != null) perGiorno.get(e.date).push(u);
  }
  const conVoci = new Set(perGiorno.keys());
  let punti = '';
  for (let g = 1; g <= nGiorni; g++) {
    const k = `${y}-${pad(m)}-${pad(g)}`;
    const u = perGiorno.get(k);
    const col = u ? (u.length ? umoreDi(media(u)).c : '#C9A7EB') : '';
    punti += `<i class="${col ? 'si' : ''} ${k > oggi ? 'futuro' : ''} ${k === oggi ? 'oggi' : ''}" ${col ? `style="--pc:${col}"` : ''} title="${g} ${MESI[m - 1]}"></i>`;
  }
  const n = conVoci.size;
  return `<a class="riempimento" href="#diario" data-vai-cal><p><b>${cap(MESI[m - 1])}</b>: ${n === 0 ? 'ancora nessuna pagina scritta' : `${n} ${n === 1 ? 'giorno raccontato' : 'giorni raccontati'} su ${+oggi.slice(8)}`}</p>
    <div class="puntini-mese" style="--n:${nGiorni}">${punti}</div></a>`;
}
function htmlUltimePagine() {
  const ultime = vociOrdinate().slice(0, 10);
  return `<div class="pagine">
    <a class="pagina nuova" href="#nuova"><span>＋</span><b>Scrivi la pagina di oggi</b></a>
    ${ultime.length ? ultime.map(e => {
      const m = umoreDi(e.mood), d = parseDate(e.date);
      const foto = e.photos && e.photos[0];
      const testo = e.title || e.text || (e.highlights && e.highlights.bello) || '';
      return `<a class="pagina" href="#voce/${e.id}" style="--mc:${m ? m.c : '#C9A7EB'}">
        ${foto ? `<img data-foto="${foto}" alt="">` : `<span class="pg-emo">${iconaUmore(m)}</span><p class="pg-txt">${esc((e.text || testo).slice(0, 140))}</p>`}
        <div class="pg-info"><small>${d.getDate()} ${MESI[d.getMonth()].slice(0, 3)}</small><b>${esc(foto ? testo : (e.title || (m ? m.l : '')))}</b></div></a>`;
    }).join('') : `<p class="pagine-vuote">Qui vedrai le tue pagine, una accanto all’altra, man mano che scrivi.</p>`}
  </div>`;
}
function htmlPolaroid() {
  const conFoto = vociOrdinate().filter(e => e.photos && e.photos.length).slice(0, 3);
  const ultime = conFoto.length ? conFoto : vociOrdinate().slice(0, 3);
  const carte = [0, 1, 2].map(i => ultime[2 - i] ? ultime[2 - i] : null);
  return `<div class="polaroid-stack" aria-hidden="true">${carte.map((e, i) => {
    if (!e) return `<div class="polaroid"><div class="vuota" style="--mc:${['#FFC857', '#FF8FAB', '#C9A7EB'][i]}">${['☀️', '🌸', '✍️'][i]}</div><small>${['oggi', 'domani', 'sempre'][i]}</small></div>`;
    const d = parseDate(e.date), m = umoreDi(e.mood);
    return `<div class="polaroid">${e.photos && e.photos.length ? `<img data-foto="${e.photos[0]}" alt="">` : `<div class="vuota" style="--mc:${m ? m.c : '#C9A7EB'}">${iconaUmore(m)}</div>`}<small>${d.getDate()} ${MESI[d.getMonth()].slice(0, 3)}</small></div>`;
  }).join('')}</div>`;
}
function viewOggi(el) {
  const stileOra = stileAttivo();
  if (stileOra !== 'attuale' && typeof homeTema === 'function') return homeTema(el, stileOra);
  const oggi = oggiISO(), now = new Date(), h = now.getHours();
  const saluto = h < 5 ? 'Buonanotte' : h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
  const nome = imp.nome ? `, <em>${esc(imp.nome)}</em>` : '';
  const cielo = h < 5 ? 'notte' : h < 9 ? 'alba' : h < 17 ? 'giorno' : h < 20 ? 'tramonto' : 'notte';
  const vociOggi = vociDelGiorno(oggi);
  const sera = h >= 17 || h < 4;
  const st = statoCinque(S.journal.get(oggi));
  const serie = serieCinque();
  const ricordi = ricordiDi(oggi);
  const ultimoBk = ls.get('diario.ultimoBackup', 0);
  const serveBk = S.entries.length >= 5 && Date.now() - ultimoBk > 30 * 864e5;
  const voceSett = S.entries.filter(e => e.date > spostaGiorni(oggi, -7)).length;
  el.innerHTML = `
  <section class="hero ${cielo}">
    <div class="cielo"></div>${cielo === 'notte' ? '<div class="stelle"></div>' : ''}<div class="astro"></div>
    <svg class="colline" viewBox="0 0 400 86" preserveAspectRatio="none" aria-hidden="true"><path class="c1" d="M0 46 C70 14 130 18 196 42 C262 66 330 24 400 34 V86 H0Z"/><path class="c2" d="M0 66 C80 44 150 58 226 60 C300 62 344 46 400 56 V86 H0Z"/></svg>
    <div class="hero-top"><span class="giorno-sett">${GIORNI[now.getDay()]}</span>
      <div class="top-actions">${btnTema(true)}<a class="icon-btn glass" href="#impostazioni" aria-label="Impostazioni">${ICON.impostazioni}</a></div></div>
    <div class="hero-data"><span class="hero-num">${now.getDate()}</span><span class="hero-mese">${MESI[now.getMonth()]}<br><small>${now.getFullYear()}</small></span></div>
    <h1 class="hero-saluto">${saluto}${nome}</h1>
    <div class="hero-chips">${serie ? `<span>🔥 ${serie} ${serie === 1 ? 'giorno' : 'giorni'} di 5 minuti</span>` : ''}<span>✍️ ${voceSett} ${voceSett === 1 ? 'pagina' : 'pagine'} questa settimana</span>${SYNC.cfg ? `<a href="#impostazioni" class="chip-sync" data-sync-stato data-fase="${SYNC.fase}">${TESTI_SYNC[SYNC.fase] || ''}</a>` : ''}</div>
  </section>
  ${SYNC.serveGestoBackup ? `<button class="banner banner-btn" data-backup-gesto><span style="font-size:22px">☁️</span><div><b>Aggiorna il backup su iCloud</b>Il computer chiede il permesso di scrivere nella cartella: tocca qui.</div></button>` : ''}
  ${serveBk && !SYNC.cfg ? `<div class="banner"><span style="font-size:22px">💾</span><div><b>Fai un backup</b>${ultimoBk ? 'L’ultimo è di più di un mese fa.' : 'Il diario vive solo su questo dispositivo.'}</div><a class="btn dark sm" href="#impostazioni">Vai</a></div>` : ''}
  ${typeof htmlPromemoriaPassi === 'function' ? htmlPromemoriaPassi() : ''}
  ${typeof htmlCheckin === 'function' ? htmlCheckin() : ''}
  ${htmlSettimana(oggi)}
  ${ricordi.length ? htmlStorie(ricordi) : ''}
  <section class="bento">
    <a href="#nuova" class="w w-diario">
      <div class="w-testo"><small>Diario</small><h2>${vociOggi.length ? 'Un altro momento?' : 'Com’è andata oggi?'}</h2>
        <p>${vociOggi.length ? `Oggi hai già scritto ${vociOggi.length === 1 ? 'una pagina' : vociOggi.length + ' pagine'}.` : 'Momenti belli, momenti difficili, foto.'}</p>
        <span class="w-cta">${ICON.piu.replace('<svg', '<svg width="14" height="14"')} Scrivi</span></div>
      ${htmlPolaroid()}
    </a>
    <a href="#svuota" class="w w-svuota"><div class="stelle-w"></div><div class="orb"></div>
      <svg class="onde" viewBox="0 0 200 70" preserveAspectRatio="none" aria-hidden="true"><path d="M0 30 Q25 18 50 30 T100 30 T150 30 T200 30" fill="none" stroke="#8FE3D2" stroke-width="1.5"/><path d="M0 44 Q25 32 50 44 T100 44 T150 44 T200 44" fill="none" stroke="#8FB4F0" stroke-width="1.5" opacity=".8"/><path d="M0 58 Q25 46 50 58 T100 58 T150 58 T200 58" fill="none" stroke="#B9A7F5" stroke-width="1.5" opacity=".6"/></svg>
      <small>Svuotatesta</small><h2>Svuota la testa</h2><p>Respira, scrivi, lascia andare.</p></a>
    <a href="#cinque" class="w w-cinque ${sera ? 'sera' : 'mattina'}">
      <div class="anello-w"><svg viewBox="0 0 64 64" aria-hidden="true"><circle class="tr" cx="32" cy="32" r="26"/><path class="arc m ${st.mattina ? 'on' : ''}" d="M32 6 A26 26 0 0 1 32 58"/><path class="arc s ${st.sera ? 'on' : ''}" d="M32 58 A26 26 0 0 1 32 6"/></svg><span>${serie ? '🔥' + serie : (sera ? '🌙' : '☀️')}</span></div>
      <small>5 minuti</small><h2>${sera ? 'La sera' : 'Il mattino'}</h2>
      <div class="stato-w"><span>☀️ ${st.mattina ? '✓' : '·'}</span><span>🌙 ${st.sera ? '✓' : '·'}</span></div></a>
  </section>
  ${typeof htmlExtraHome === 'function' ? htmlExtraHome() : ''}
  <div class="sez-testa"><h2 class="sec-title">📖 Le ultime pagine</h2><a href="#diario">Vedi tutto</a></div>
  ${htmlRiempimentoMese(oggi)}
  ${htmlUltimePagine()}
  ${htmlRicordoCard(ricordi)}`;
  idrataFoto(el);
  el.addEventListener('click', async ev => {
    if (ev.target.closest('[data-vai-cal]')) { diarioStato.vista = 'calendario'; diarioStato.vistaForzata = true; diarioStato.mese = oggi.slice(0, 7); ls.set(chiaveVista(), 'calendario'); }
    const bk = ev.target.closest('[data-backup-gesto]');
    if (bk) { const r = await backupInCartella(true); toast(r === 'ok' ? 'Backup salvato su iCloud ✓' : 'Permesso non concesso'); if (r === 'ok') bk.remove(); }
  });
}

/* =========================================================
   DIARIO (feed / griglia)
   ========================================================= */
const diarioStato = { vista: ls.get('diario.vista', 'feed'), q: '', emo: '', cerca: false, quante: 20, mese: oggiISO().slice(0, 7) };
function htmlCalendario() {
  const oggi = oggiISO();
  const [y, m] = diarioStato.mese.split('-').map(Number);
  const nGiorni = new Date(y, m, 0).getDate();
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const pref = `${y}-${pad(m)}`;
  const voci = filtraVoci().filter(e => e.date.startsWith(pref));
  const perGiorno = new Map();
  for (const e of voci) { if (!perGiorno.has(e.date)) perGiorno.set(e.date, []); perGiorno.get(e.date).push(e); }
  const passati = pref < oggi.slice(0, 7) ? nGiorni : pref === oggi.slice(0, 7) ? +oggi.slice(8) : 0;
  const n = perGiorno.size;
  const prec = m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
  const succ = m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`;
  const primo = S.entries.reduce((a, e) => (e.date < a ? e.date : a), oggi).slice(0, 7);
  let celle = ['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(g => `<span class="cal-h">${g}</span>`).join('');
  for (let i = 0; i < offset; i++) celle += '<span class="cal-g vuoto"></span>';
  for (let g = 1; g <= nGiorni; g++) {
    const k = `${pref}-${pad(g)}`;
    const lista = (perGiorno.get(k) || []).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    const futuro = k > oggi;
    if (!lista.length) { celle += `<a class="cal-g libero ${futuro ? 'futuro' : ''} ${k === oggi ? 'oggi' : ''}" href="#nuova/${k}" aria-label="Scrivi il ${g} ${MESI[m - 1]}"><b>${g}</b></a>`; continue; }
    const conFoto = lista.find(e => e.photos && e.photos.length);
    const u = umoreDelGiorno(lista);
    const scritte = lista.filter(e => !soloUmore(e));
    celle += `<a class="cal-g pieno ${conFoto ? 'foto' : ''} ${k === oggi ? 'oggi' : ''}" href="${scritte.length ? '#voce/' + (conFoto || scritte[0]).id : '#nuova/' + k}" style="--mc:${u ? u.c : '#C9A7EB'}" title="${esc(lista[0].title || cap(fmtData(k)))}">
      ${conFoto ? `<img data-foto="${conFoto.photos[0]}" alt="">` : ''}<b>${g}</b>${lista.length > 1 ? `<span class="cal-n">${lista.length}</span>` : ''}${u ? `<span class="cal-emo">${iconaUmore(u)}</span>` : ''}</a>`;
  }
  return `<div class="cal-testa"><button class="icon-btn" data-mese="${prec}" ${prec < primo ? 'disabled' : ''} aria-label="Mese prima">${ICON.indietro}</button>
      <b>${cap(MESI[m - 1])} ${y}</b>
      <button class="icon-btn" data-mese="${succ}" ${succ > oggi.slice(0, 7) ? 'disabled' : ''} aria-label="Mese dopo">${ICON.avanti}</button></div>
    <div class="cal-prog"><p>${passati ? `<b>${n}</b> ${n === 1 ? 'giorno raccontato' : 'giorni raccontati'} su ${passati}` : 'Mese ancora da vivere'}</p><div class="cal-barra"><i style="width:${passati ? (n / passati * 100).toFixed(1) : 0}%"></i></div></div>
    <div class="cal">${celle}</div>
    <div class="cal-legenda">Tocca un giorno vuoto per scriverlo</div>`;
}
function filtraVoci() {
  let v = vociOrdinate();
  const q = normalizza(diarioStato.q.trim());
  if (q) v = v.filter(e => normalizza(testoVoce(e) + ' ' + (e.place || '')).includes(q));
  if (diarioStato.emo) v = v.filter(e => profiloVoce(e)[diarioStato.emo]);
  return v;
}
function disegnaLista() {
  const box = $('#lista');
  if (!box) return;
  if (!pagine().length && diarioStato.vista !== 'calendario') {
    box.innerHTML = `<div class="empty"><div class="big">📖</div><h3>Il tuo diario è ancora bianco</h3><p>Racconta com’è andata oggi: un momento bello, uno difficile, una foto. Le pagine compariranno qui, e nel calendario vedrai il mese riempirsi.</p><a class="btn primary" href="#nuova" style="margin-top:14px">Scrivi la prima pagina</a></div>`;
    return;
  }
  if (diarioStato.vista === 'calendario') { box.innerHTML = htmlCalendario(); idrataFoto(box); return; }
  const voci = filtraVoci();
  if (!voci.length) { box.innerHTML = `<div class="empty"><div class="big">🔎</div><h3>Nessun ricordo trovato</h3><p>Prova con un’altra parola o togli il filtro.</p></div>`; return; }
  const mostra = voci.slice(0, diarioStato.quante);
  if (diarioStato.vista === 'griglia') {
    box.innerHTML = `<div class="griglia">${mostra.map(htmlTile).join('')}</div>`;
  } else {
    const linea = stileAttivo() === 'cielo' && typeof htmlLineaTempo === 'function'; // Cielo: il feed è una linea del tempo
    let h = '', mese = '';
    for (const e of mostra) {
      const m = e.date.slice(0, 7);
      if (m !== mese) { mese = m; h += `<div class="mese-sep">${cap(MESI[+m.slice(5) - 1])} ${m.slice(0, 4)}</div>`; }
      h += linea ? htmlLineaTempo(e) : htmlPost(e);
    }
    box.innerHTML = linea ? `<div class="linea-tempo">${h}</div>` : h;
  }
  if (voci.length > mostra.length) box.insertAdjacentHTML('beforeend', `<div class="altre"><button class="btn ghost sm" data-az="altre">Mostra altre (${voci.length - mostra.length})</button></div>`);
  idrataFoto(box);
  attivaCaroselli(box);
}
/** la vista del Diario si ricorda per tema: Cielo e Vetro partono dalla griglia, come Instagram */
const chiaveVista = () => 'diario.vista' + (stileAttivo() === 'attuale' ? '' : '.' + stileAttivo());
const vistaIniziale = () => ls.get(chiaveVista(), ['cielo', 'vetro', 'luce'].includes(stileAttivo()) ? 'griglia' : 'feed');
function viewDiario(el) {
  if (!diarioStato.vistaForzata) diarioStato.vista = vistaIniziale();
  diarioStato.vistaForzata = false;
  const voci = pagine();
  const nFoto = voci.reduce((s, e) => s + (e.photos ? e.photos.length : 0), 0);
  const nGiorni = new Set(voci.map(e => e.date)).size;
  // tema classico: accanto a voci/foto/giorni c'e' il cerchio con l'umore di oggi (o dell'ultimo giorno scritto); tema menta: niente
  const classico = variante() === 'classico';
  const iniz = ((imp.nome || 'D').trim()[0] || 'D').toUpperCase();
  const umAvOggi = classico && setIcone() ? umoreDelGiorno(vociDelGiorno(oggiISO())) : null;
  const umAv = !classico || !setIcone() ? null : umAvOggi || (voci.length ? umoreDelGiorno(vociDelGiorno(vociOrdinate()[0].date)) : null);
  const ricordi = ricordiDi(oggiISO());
  diarioStato.quante = 20;
  el.innerHTML = `
  <header class="top"><div><p class="eyebrow">Il mio</p><h1 class="display">Diario</h1></div>
    <div class="top-actions"><button class="icon-btn" data-az="cerca" aria-label="Cerca">${ICON.cerca}</button><a class="icon-btn" href="#sogni" aria-label="Diario dei sogni">${ICON.sogni}</a>${btnTema()}<a class="icon-btn" href="#impostazioni" aria-label="Impostazioni">${ICON.impostazioni}</a></div></header>
  <section class="profilo">${classico ? `<div class="avatar ${umAv ? 'avatar-umore' : ''}" ${umAv ? `style="--mc:${umAv.c}" title="Il tuo umore di ${umAvOggi ? 'oggi' : 'l’ultimo giorno scritto'}"` : ''}><span>${umAv ? iconaUmore(umAv) : esc(iniz)}</span></div>` : ''}
    <div class="profilo-num"><div><b>${voci.length}</b><span>voci</span></div><div><b>${nFoto}</b><span>foto</span></div><div><b>${nGiorni}</b><span>giorni</span></div></div></section>
  <div class="cerca ${diarioStato.cerca ? '' : 'hidden'}"><input type="search" id="q" placeholder="Cerca tra i tuoi ricordi…" value="${esc(diarioStato.q)}">
    <div class="chips small">${EMOZIONI.map(em => `<button class="chip ${diarioStato.emo === em.k ? 'on' : ''}" data-emo="${em.k}" style="--cc:${em.c}">${iconaEmo(em)} ${em.l}</button>`).join('')}</div></div>
  ${ricordi.length ? htmlStorie(ricordi) : ''}
  <div class="seg"><button data-vista="feed" class="${diarioStato.vista === 'feed' ? 'on' : ''}" aria-label="Feed">${ICON.feed}</button><button data-vista="griglia" class="${diarioStato.vista === 'griglia' ? 'on' : ''}" aria-label="Griglia">${ICON.griglia}</button><button data-vista="calendario" class="${diarioStato.vista === 'calendario' ? 'on' : ''}" aria-label="Calendario">${ICON.calendario}</button></div>
  <div id="lista"></div>
  <a href="#nuova" class="fab" aria-label="Nuova voce">${ICON.piu}</a>`;
  idrataFoto($('.storie', el) || el.firstElementChild);
  disegnaLista();
  const q = $('#q', el);
  q.addEventListener('input', debounce(() => { diarioStato.q = q.value; diarioStato.quante = 20; disegnaLista(); }, 250));
  el.addEventListener('click', ev => {
    const b = ev.target.closest('[data-az],[data-vista],[data-emo],[data-mese]');
    if (b && b.dataset.mese) { diarioStato.mese = b.dataset.mese; disegnaLista(); return; }
    if (b && b.dataset.az === 'cerca') {
      diarioStato.cerca = !diarioStato.cerca;
      $('.cerca', el).classList.toggle('hidden', !diarioStato.cerca);
      if (diarioStato.cerca) q.focus(); else { diarioStato.q = ''; diarioStato.emo = ''; q.value = ''; $$('[data-emo]', el).forEach(c => c.classList.remove('on')); disegnaLista(); }
      return;
    }
    if (b && b.dataset.vista) {
      diarioStato.vista = b.dataset.vista; ls.set(chiaveVista(), diarioStato.vista);
      $$('[data-vista]', el).forEach(x => x.classList.toggle('on', x === b));
      disegnaLista(); return;
    }
    if (b && b.dataset.emo) {
      diarioStato.emo = diarioStato.emo === b.dataset.emo ? '' : b.dataset.emo;
      $$('[data-emo]', el).forEach(x => x.classList.toggle('on', x.dataset.emo === diarioStato.emo));
      diarioStato.quante = 20; disegnaLista(); return;
    }
    if (b && b.dataset.az === 'altre') { diarioStato.quante += 20; disegnaLista(); return; }
    clickPost(ev);
  });
}

/* =========================================================
   DETTAGLIO VOCE
   ========================================================= */
function viewVoce(el, id) {
  const e = S.entries.find(x => x.id === id);
  if (!e) { el.innerHTML = `<div class="empty"><div class="big">🍃</div><h3>Questa voce non c’è più</h3><a class="btn ghost" href="#diario" style="margin-top:14px">Torna al diario</a></div>`; return; }
  if (typeof vuoleStoria === 'function' && vuoleStoria(id)) return voceStoria(el, e); // Aurora: la pagina come una storia
  const m = umoreDi(e.mood);
  const fr = (e.riassunto || '').trim() ? { frase: e.riassunto.trim() } : null; // frase scritta da Claude, non più automatica
  const foto = e.photos || [];
  const scelte = e.emotions || [];
  const rilevate = Object.entries(analizzaTesto(testoVoce(e))).filter(([k]) => !scelte.includes(k)).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const md = e.date.slice(5);
  const passati = S.entries.filter(x => x.id !== e.id && x.date.slice(5) === md && x.date < e.date).sort((a, b) => b.date.localeCompare(a.date));
  const stessoGiorno = S.entries.filter(x => x.id !== e.id && x.date === e.date);
  el.innerHTML = `
  <div class="barra"><button class="icon-btn" data-az="indietro" aria-label="Indietro">${ICON.indietro}</button><span class="barra-tit"></span>
    <div class="barra-az"><button class="icon-btn fav ${e.fav ? 'on' : ''}" data-az="fav" data-fav="${e.id}" aria-label="Preferito">${ICON.cuore}</button><a class="icon-btn" href="#modifica/${e.id}" aria-label="Modifica">${ICON.modifica}</a><button class="icon-btn" data-az="elimina" aria-label="Elimina">${ICON.cestino}</button></div></div>
  <article class="card dettaglio" style="--mc:${m ? m.c : '#C9A7EB'}">
    ${foto.length ? htmlCarosello(foto, 'full') : ''}
    <div class="det-testa"><div class="mood-big">${iconaUmore(m)}</div>
      <div><p class="eyebrow">${esc(fmtData(e.date, { anno: 'sempre' }))}${e.time ? ' · ' + esc(e.time) : ''}</p>
      <h1 class="display">${esc(e.title || (m ? 'Una giornata: ' + m.l.toLowerCase() : 'Senza titolo'))}</h1>
      ${e.place ? `<p class="muted" style="margin:4px 0 0">📍 ${esc(e.place)}</p>` : ''}</div></div>
    <div class="det-corpo">
      ${fr ? `<div class="frase-box"><small>In una frase</small><p>${esc(fr.frase)}</p></div>` : ''}
      ${e.text ? `<p class="testo">${esc(e.text)}</p>` : ''}
      ${htmlMomenti(e)}
      ${scelte.length ? `<div style="margin-top:16px">${htmlChipsEmo(scelte)}</div>` : ''}
      ${typeof htmlTagVoce === 'function' ? htmlTagVoce(e) : ''}
      ${rilevate.length ? `<div class="rilevate"><span>✨ Nel testo ho sentito anche</span>${htmlChipsEmo(rilevate)}</div>` : ''}
    </div>
  </article>
  ${stessoGiorno.length ? `<h2 class="sec-title">📎 Lo stesso giorno</h2><div class="passati">${stessoGiorno.map(htmlPost).join('')}</div>` : ''}
  ${passati.length ? `<h2 class="sec-title">🕰️ Negli anni passati</h2><div class="passati">${passati.map(htmlPost).join('')}</div>` : ''}`;
  idrataFoto(el);
  attivaCaroselli(el);
  let tap = null;
  el.addEventListener('click', async ev => {
    const az = ev.target.closest('[data-az]');
    if (az && az.dataset.az === 'indietro') return indietro('#diario');
    if (az && az.dataset.az === 'fav' && az.dataset.fav) return toggleFav(e.id);
    if (az && az.dataset.az === 'elimina') {
      if (!(await chiedi({ titolo: 'Eliminare questa voce?', testo: 'Testo e foto verranno cancellati per sempre.', ok: 'Elimina', pericolo: true }))) return;
      for (const f of (e.photos || [])) await eliminaFoto(f);
      await DB.del('entries', e.id);
      S.entries = S.entries.filter(x => x.id !== e.id);
      toast('Voce eliminata');
      location.replace('#diario');
      return;
    }
    const car = ev.target.closest('.dettaglio .carosello');
    if (car && ev.target.tagName === 'IMG') {
      if (tap) { clearTimeout(tap); tap = null; cuoreBurst(car); toggleFav(e.id, true); }
      else { const src = ev.target.src; tap = setTimeout(() => { tap = null; apriLightbox(src); }, 280); }
      return;
    }
    clickPost(ev);
  });
}

/* =========================================================
   EDITOR
   ========================================================= */
const BOZZA = 'diario.bozza';
function viewEditor(el, id, dataScelta) {
  const esistente = id ? S.entries.find(e => e.id === id) : null;
  if (id && !esistente) { location.replace('#diario'); return; }
  const nuovo = () => ({ id: 'v' + uid(), date: oggiISO(), time: oraAdesso(), title: '', text: '', mood: 0, emotions: [], highlights: { bello: '', brutto: '' }, place: '', photos: [], fav: false });
  const bozza = esistente ? null : ls.get(BOZZA, null);
  const v = esistente ? clona(esistente) : (bozza || nuovo());
  if (!esistente && dataScelta && /^\d{4}-\d{2}-\d{2}$/.test(dataScelta) && dataScelta <= oggiISO() && dataScelta !== v.date) {
    v.date = dataScelta; v.time = '';
  }
  v.highlights = v.highlights || { bello: '', brutto: '' };
  v.photos = v.photos || []; v.emotions = v.emotions || [];
  const fotoNuove = new Set(esistente ? [] : v.photos);
  const fotoTolte = [];
  let chiuso = false;
  const salvaBozza = debounce(() => { if (!esistente && !chiuso) ls.set(BOZZA, v); }, 400);
  if (bozza && (bozza.text || bozza.title || bozza.photos.length)) setTimeout(() => toast('Ho ripreso la bozza che avevi lasciato'), 300);

  el.innerHTML = `
  <div class="barra"><button class="text-btn" data-az="annulla">Annulla</button><span class="barra-tit">${esistente ? 'Modifica' : 'Nuova voce'}</span><button class="btn primary sm" data-az="salva">Salva</button></div>
  <div class="editor">
    <div class="ed-quando">
      <label class="pill-input">📅 <input type="date" id="ed-data" max="${oggiISO()}"></label>
      <label class="pill-input">🕐 <input type="time" id="ed-ora"></label>
    </div>
    <section><h3 class="ed-label">Come stai?</h3>
      <div class="umori">${UMORI.map(u => `<button class="umore-btn" data-mood="${u.v}" style="--mc:${u.c}"><span>${iconaUmore(u)}</span><small>${u.l}</small></button>`).join('')}</div></section>
    <section><h3 class="ed-label">Cosa senti?</h3>
      <div class="sugg-box hidden" id="ed-sugg"></div>
      <div class="chips" id="ed-emo">${EMOZIONI.map(em => `<button class="chip" data-emo="${em.k}" style="--cc:${em.c}">${iconaEmo(em)} ${em.l}</button>`).join('')}</div></section>
    ${typeof htmlEditorExtra === 'function' ? htmlEditorExtra(v) : ''}
    <section><h3 class="ed-label">Foto</h3><div class="foto-strip" id="ed-foto"></div></section>
    <input class="ed-titolo" id="ed-titolo" placeholder="Un titolo per oggi (facoltativo)" maxlength="120">
    ${typeof htmlSpuntoEditor === 'function' ? htmlSpuntoEditor(v) : ''}
    <textarea class="ed-testo" id="ed-testo" placeholder="Com’è andata? Racconta, senza fretta…"></textarea>
    <div class="ed-riga bello"><span>☀️</span><textarea id="ed-bello" rows="1" placeholder="Il momento più bello"></textarea></div>
    <div class="ed-riga brutto"><span>🌧️</span><textarea id="ed-brutto" rows="1" placeholder="Il momento più difficile"></textarea></div>
    <div class="ed-riga"><span>📍</span><input id="ed-luogo" placeholder="Dove ti trovavi?" maxlength="80"></div>
    <button class="btn primary block" data-az="salva">Salva nel diario</button>
  </div>`;

  const campi = { data: $('#ed-data', el), ora: $('#ed-ora', el), titolo: $('#ed-titolo', el), testo: $('#ed-testo', el), bello: $('#ed-bello', el), brutto: $('#ed-brutto', el), luogo: $('#ed-luogo', el) };
  campi.data.value = v.date; campi.ora.value = v.time || '';
  campi.titolo.value = v.title; campi.testo.value = v.text;
  campi.bello.value = v.highlights.bello; campi.brutto.value = v.highlights.brutto;
  campi.luogo.value = v.place || '';
  [campi.testo, campi.bello, campi.brutto].forEach(t => setTimeout(() => autosize(t), 0));

  const disegnaUmore = () => $$('[data-mood]', el).forEach(b => b.classList.toggle('on', +b.dataset.mood === v.mood));
  const disegnaEmo = () => $$('#ed-emo [data-emo]', el).forEach(b => b.classList.toggle('on', v.emotions.includes(b.dataset.emo)));
  const disegnaSugg = () => {
    const s = suggerisciEmozioni(testoVoce(v), v.emotions);
    const box = $('#ed-sugg', el);
    box.innerHTML = s.length ? `<span>✨ Nel testo sento</span>${s.map(k => { const em = EMO_MAP[k]; return `<button class="chip sugg" data-sugg="${k}" style="--cc:${em.c}">${iconaEmo(em)} ${em.l} +</button>`; }).join('')}` : '';
    box.classList.toggle('hidden', !s.length);
  };
  const aggiornaSugg = debounce(disegnaSugg, 450);
  disegnaUmore(); disegnaEmo(); disegnaSugg();
  if (typeof collegaEditorExtra === 'function') collegaEditorExtra(el, v, salvaBozza);

  const strip = $('#ed-foto', el);
  function disegnaFoto() {
    strip.innerHTML = v.photos.map(f => `<div class="foto-th"><img data-foto="${f}" alt=""><button data-tolgo="${f}" aria-label="Rimuovi foto">${ICON.chiudi}</button></div>`).join('')
      + `<label class="foto-add">${ICON.foto}<span>Aggiungi</span><input type="file" accept="image/*" multiple hidden></label>`;
    idrataFoto(strip);
    $('input', strip).addEventListener('change', ev => aggiungiFoto([...ev.target.files]));
  }
  async function aggiungiFoto(files) {
    for (const f of files) {
      const tmp = document.createElement('div');
      tmp.className = 'foto-th carica'; tmp.innerHTML = '<div class="spinner"></div>';
      strip.insertBefore(tmp, $('.foto-add', strip));
      try {
        const fid = await salvaFoto(f);
        if (chiuso) { await eliminaFoto(fid); return; }
        v.photos.push(fid); fotoNuove.add(fid); salvaBozza();
      } catch (err) {
        console.warn(err);
        toast('Non riesco ad aprire questa foto');
      }
      tmp.remove();
      disegnaFoto();
    }
  }
  disegnaFoto();

  const leggi = () => {
    v.date = campi.data.value || oggiISO(); v.time = campi.ora.value;
    v.title = campi.titolo.value; v.text = campi.testo.value;
    v.highlights.bello = campi.bello.value; v.highlights.brutto = campi.brutto.value;
    v.place = campi.luogo.value;
  };
  el.addEventListener('input', ev => {
    leggi();
    if (ev.target.tagName === 'TEXTAREA') autosize(ev.target);
    if ([campi.testo, campi.titolo, campi.bello, campi.brutto].includes(ev.target)) aggiornaSugg();
    salvaBozza();
  });

  async function salva() {
    leggi();
    const vuota = !v.text.trim() && !v.title.trim() && !v.photos.length && !v.mood && !v.highlights.bello.trim() && !v.highlights.brutto.trim();
    if (vuota) { toast('Scrivi qualcosa o scegli come stai'); return; }
    const ora = Date.now();
    v.created = v.created || ora; v.updated = ora;
    v.title = v.title.trim(); v.text = v.text.trim(); v.place = v.place.trim();
    v.highlights.bello = v.highlights.bello.trim(); v.highlights.brutto = v.highlights.brutto.trim();
    await DB.put('entries', v);
    const i = S.entries.findIndex(e => e.id === v.id);
    if (i >= 0) S.entries[i] = v; else S.entries.push(v);
    for (const f of fotoTolte) await eliminaFoto(f);
    chiuso = true;
    if (!esistente) ls.del(BOZZA);
    chiediPersistenza();
    toast(esistente ? 'Modifiche salvate' : 'Salvato nel diario ✨');
    location.replace('#voce/' + v.id);
  }
  async function annulla() {
    leggi();
    if (esistente) {
      chiuso = true;
      for (const f of fotoNuove) await eliminaFoto(f);
      indietro('#voce/' + esistente.id);
      return;
    }
    const vuota = !v.text.trim() && !v.title.trim() && !v.photos.length && !v.mood;
    if (!vuota && !(await chiedi({ titolo: 'Scartare questa voce?', testo: 'Il testo e le foto che hai aggiunto andranno persi.', ok: 'Scarta', pericolo: true }))) return;
    chiuso = true;
    ls.del(BOZZA);
    for (const f of fotoNuove) await eliminaFoto(f);
    indietro('#diario');
  }

  el.addEventListener('click', ev => {
    const t = ev.target.closest('[data-az],[data-mood],[data-emo],[data-sugg],[data-tolgo]');
    if (!t) return;
    if (t.dataset.az === 'salva') return salva();
    if (t.dataset.az === 'annulla') return annulla();
    if (t.dataset.mood) { v.mood = v.mood === +t.dataset.mood ? 0 : +t.dataset.mood; disegnaUmore(); salvaBozza(); return; }
    if (t.dataset.emo) {
      const k = t.dataset.emo;
      v.emotions = v.emotions.includes(k) ? v.emotions.filter(x => x !== k) : [...v.emotions, k];
      disegnaEmo(); disegnaSugg(); salvaBozza(); return;
    }
    if (t.dataset.sugg) { v.emotions.push(t.dataset.sugg); disegnaEmo(); disegnaSugg(); salvaBozza(); return; }
    if (t.dataset.tolgo) {
      const f = t.dataset.tolgo;
      v.photos = v.photos.filter(x => x !== f);
      if (fotoNuove.has(f)) { fotoNuove.delete(f); eliminaFoto(f); } else fotoTolte.push(f);
      disegnaFoto(); salvaBozza();
    }
  });
  alUscita(() => {
    if (!chiuso && !esistente) { leggi(); salvaBozza.flush(); }
    if (!chiuso && esistente) fotoNuove.forEach(f => eliminaFoto(f));
    chiuso = true;
  });
  if (!esistente && !bozza) setTimeout(() => campi.testo.focus({ preventScroll: true }), 350);
}

/* =========================================================
   SVUOTATESTA
   ========================================================= */
const SV_BOZZA = 'diario.svuota.bozza';
const SPUNTI_SV = [
  'Cosa ti sta girando in testa adesso?',
  'Scrivi il pensiero che torna più spesso, così com’è.',
  'Non serve scrivere bene. Serve solo scrivere.',
  'Di cosa hai paura che succeda?',
  'Cosa dipende da te, e cosa no?',
  'Se lo raccontassi a un amico, cosa gli diresti?',
  'Cosa ti servirebbe in questo momento?',
  'C’è qualcosa che non hai ancora detto a nessuno?',
  'Scrivi anche le cose piccole: contano anche loro.',
  'Quando hai finito, il pensiero resta qui. Non devi tenerlo tu.',
];
function descrTensione(n) {
  return n <= 2 ? 'Calma' : n <= 4 ? 'Un po’ di tensione' : n <= 6 ? 'Tensione' : n <= 8 ? 'Molta agitazione' : 'Tempesta dentro';
}
function htmlTensione(titolo, val) {
  return `<div class="vetro tensione"><h3>${titolo}</h3><div class="valore" id="tv">${val}</div><div class="descr" id="td">${descrTensione(val)}</div>
    <input type="range" class="slider" min="1" max="10" step="1" value="${val}" id="tr" aria-label="${titolo}">
    <div class="slider-ends"><span>Calma</span><span>Tempesta</span></div></div>`;
}
function collegaTensione(el, cb) {
  const r = $('#tr', el);
  r.addEventListener('input', () => { const n = +r.value; $('#tv', el).textContent = n; $('#td', el).textContent = descrTensione(n); cb(n); });
  if (typeof decoraTensione === 'function') decoraTensione(el);
}
function respira() {
  const ov = document.createElement('div');
  ov.className = 'respira';
  ov.innerHTML = `<button class="icon-btn chiudi" aria-label="Chiudi">${ICON.chiudi}</button><div class="cerchio-r"><span class="fase">Respira con me</span></div><div class="giro">Segui il cerchio</div>`;
  document.body.appendChild(ov);
  const cerchio = $('.cerchio-r', ov), fase = $('.fase', ov), giro = $('.giro', ov);
  const FASI = [['Inspira', 4000, 1], ['Trattieni', 2000, 1], ['Espira', 6000, .55]];
  const GIRI = 5;
  let g = 0, i = 0, t;
  function passo() {
    if (i === 0) g++;
    if (g > GIRI) {
      fase.textContent = 'Bene così'; giro.textContent = 'Puoi tornare qui quando vuoi';
      cerchio.style.setProperty('--d', '2s'); cerchio.style.setProperty('--s', '.75');
      t = setTimeout(chiudi, 2400); return;
    }
    const [nome, ms, s] = FASI[i];
    fase.textContent = nome; giro.textContent = `Respiro ${g} di ${GIRI}`;
    cerchio.style.setProperty('--d', ms + 'ms'); cerchio.style.setProperty('--s', s);
    i = (i + 1) % FASI.length;
    t = setTimeout(passo, ms);
  }
  function chiudi() { clearTimeout(t); ov.remove(); }
  $('.chiudi', ov).addEventListener('click', chiudi);
  t = setTimeout(passo, 1200);
  alUscita(chiudi);
}
function paroleCheVolano(testo) {
  const parole = testo.split(/\s+/).filter(Boolean).slice(0, 70);
  const box = document.createElement('div');
  box.className = 'volo';
  const W = innerWidth, H = innerHeight;
  box.innerHTML = parole.map(p => {
    const x = W * (.08 + Math.random() * .7), y = H * (.25 + Math.random() * .45);
    const dx = (Math.random() - .5) * 260, dy = -(H * .35 + Math.random() * H * .4), rt = (Math.random() - .5) * 50;
    return `<span style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;--dx:${dx.toFixed(0)}px;--dy:${dy.toFixed(0)}px;--rt:${rt.toFixed(0)}deg;animation-delay:${(Math.random() * .9).toFixed(2)}s">${esc(p)}</span>`;
  }).join('');
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3600);
}
function viewSvuota(el, arg) {
  document.body.classList.add('zona-calma');
  if (arg === 'archivio') return svuotaArchivio(el);
  let st = ls.get(SV_BOZZA, null);
  let fase = st && st.text && st.text.trim() ? 'scrivi' : 'inizio';
  if (!st) st = { text: '', prima: 5, inizio: Date.now() };
  let timer = null, spuntoT = null;
  let salvata = null;
  const fermaTimer = () => { clearInterval(timer); clearInterval(spuntoT); timer = spuntoT = null; };
  alUscita(fermaTimer);
  const salvaB = debounce(() => { if (st.text.trim()) ls.set(SV_BOZZA, st); }, 400);
  alUscita(() => salvaB.flush());

  function disegna() {
    fermaTimer();
    window.scrollTo(0, 0);
    if (fase === 'inizio') {
      const n = S.dumps.length;
      const conDopo = S.dumps.filter(d => d.dopo != null);
      const delta = conDopo.length ? media(conDopo.map(d => d.prima - d.dopo)) : null;
      el.innerHTML = `<div class="calma-sfondo"></div>
      <div class="sv-intro"><p class="eyebrow">Svuotatesta</p><h1 class="display">Lascia fuori<br><em>i pensieri</em></h1>
        <p>Scrivi tutto, senza filtri e senza rileggere. Quello che scrivi qui resta qui, lontano dal diario.</p></div>
      <div class="sfera"></div>
      ${htmlTensione('Quanta tensione senti adesso?', st.prima)}
      <div class="sv-azioni"><button class="btn white block" data-az="inizia">Inizia a scrivere</button>
        <button class="btn glass block" data-az="respira">${ICON.respira} Prima respira un minuto</button></div>
      <a class="vetro sv-link" href="#svuota/archivio">${ICON.archivio}<div><b>Archivio</b><small>${n ? `${n} ${n === 1 ? 'pensiero messo qui' : 'pensieri messi qui'}${delta != null && delta > 0 ? ` · tensione −${num(delta)} in media` : ''}` : 'Ancora vuoto'}</small></div><span class="vai">${ICON.avanti}</span></a>`;
      collegaTensione(el, n => { st.prima = n; });
    } else if (fase === 'scrivi') {
      el.innerHTML = `<div class="calma-sfondo"></div>
      <div class="sv-scrivi">
        <div class="barra"><button class="icon-btn flat" data-az="esci" aria-label="Esci" style="color:#fff">${ICON.indietro}</button><span class="barra-tit" style="color:var(--muted)">Svuotatesta</span><button class="icon-btn flat" data-az="respira" aria-label="Respira" style="color:#fff">${ICON.respira}</button></div>
        <p class="sv-spunto" id="spunto">${SPUNTI_SV[0]}</p>
        <textarea class="sv-area" id="sv-testo" placeholder="Scrivi qui. Nessuno lo leggerà."></textarea>
        <div class="sv-piede"><span class="info" id="sv-info"></span><button class="btn white sm" data-az="finito">Ho finito</button></div>
      </div>`;
      const ta = $('#sv-testo', el), info = $('#sv-info', el), spunto = $('#spunto', el);
      ta.value = st.text;
      const aggiornaInfo = () => {
        const parole = st.text.trim() ? st.text.trim().split(/\s+/).length : 0;
        const min = Math.floor((Date.now() - st.inizio) / 60000);
        info.textContent = `${parole} ${parole === 1 ? 'parola' : 'parole'} · ${min < 1 ? 'meno di un minuto' : min + ' min'}`;
      };
      aggiornaInfo();
      ta.addEventListener('input', () => { st.text = ta.value; aggiornaInfo(); salvaB(); });
      timer = setInterval(aggiornaInfo, 15000);
      let si = Math.floor(Math.random() * SPUNTI_SV.length);
      spunto.textContent = SPUNTI_SV[si];
      spuntoT = setInterval(() => {
        spunto.style.opacity = 0;
        setTimeout(() => { si = (si + 1) % SPUNTI_SV.length; spunto.textContent = SPUNTI_SV[si]; spunto.style.opacity = 1; }, 600);
      }, 14000);
      setTimeout(() => ta.focus({ preventScroll: true }), 200);
    } else if (fase === 'dopo') {
      if (st.dopo == null) st.dopo = st.prima;
      el.innerHTML = `<div class="calma-sfondo"></div>
      <div class="sv-intro" style="padding-top:30px"><p class="eyebrow">Ultimo passo</p><h1 class="display">E adesso?</h1>
        <p>Fai un respiro lento. Quanta tensione senti dopo aver scritto?</p></div>
      <div style="height:26px"></div>
      ${htmlTensione('Quanta tensione senti adesso?', st.dopo)}
      <div class="sv-azioni"><button class="btn white block" data-az="conserva">Fuori dalla testa ✓</button>
        <button class="btn glass block" data-az="torna">Voglio scrivere ancora</button></div>
      <p class="mini-calma-nota" style="margin-top:16px">Il testo va nell’archivio dello svuotatesta, separato dal diario.</p>`;
      collegaTensione(el, n => { st.dopo = n; });
    } else if (fase === 'fine') {
      const d = st.prima - st.dopo;
      const msg = d > 0 ? `La tensione è scesa di ${d} ${d === 1 ? 'punto' : 'punti'}. Ben fatto.`
        : d === 0 ? 'Va bene anche così: intanto è nero su bianco, non più solo nella tua testa.'
          : 'A volte scrivere smuove le cose. Prova a respirare un minuto con me.';
      el.innerHTML = `<div class="calma-sfondo"></div>
      <div class="sv-fine"><div class="sfera" style="width:110px;height:110px;margin-top:0"></div>
        <h1 class="display">Fatto. <em>È fuori.</em></h1><p>${msg}</p>
        <div class="delta"><div><b>${st.prima}</b><small>prima</small></div><span class="freccia">→</span><div><b>${st.dopo}</b><small>dopo</small></div></div>
        <div class="sv-azioni">${d < 0 ? `<button class="btn white block" data-az="respira">${ICON.respira} Respira un minuto</button>` : ''}
          <a class="btn ${d < 0 ? 'glass' : 'white'} block" href="#oggi">Torna a oggi</a>
          <button class="btn glass block" data-az="ancora">Scrivi ancora</button></div>
        ${typeof agirePensiero === 'function' ? `<button class="sv-link-piccolo" data-az="agire">🌱 Posso farci qualcosa?</button>` : ''}</div>`;
    }
  }

  el.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-az]');
    if (!b) return;
    const az = b.dataset.az;
    if (az === 'smonta' && salvata) return smontaPensiero(salvata);
    if (az === 'agire' && salvata) return agirePensiero(salvata);
    if (az === 'respira') return respira();
    if (az === 'inizia') { st.inizio = Date.now(); fase = 'scrivi'; return disegna(); }
    if (az === 'esci') { salvaB.flush(); if (st.text.trim()) toast('Ho tenuto da parte quello che hai scritto'); location.hash = '#oggi'; return; }
    if (az === 'finito') {
      if (!st.text.trim()) { toast('Scrivi almeno qualche parola'); return; }
      salvaB.flush(); fase = 'dopo'; return disegna();
    }
    if (az === 'torna') { fase = 'scrivi'; return disegna(); }
    if (az === 'conserva') {
      const testo = st.text.trim();
      const voce = { id: 's' + uid(), created: st.inizio || Date.now(), finito: Date.now(), text: testo, prima: st.prima, dopo: st.dopo, parole: testo.split(/\s+/).length, corpo: st.corpo || [] };
      salvata = voce;
      await DB.put('dumps', voce);
      S.dumps.push(voce);
      ls.del(SV_BOZZA);
      chiediPersistenza();
      paroleCheVolano(testo);
      fase = 'fine';
      setTimeout(disegna, 500);
      return;
    }
    if (az === 'ancora') { st = { text: '', prima: st.dopo ?? 5, inizio: Date.now() }; fase = 'scrivi'; return disegna(); }
  });
  disegna();
}
function svuotaArchivio(el) {
  const lista = [...S.dumps].sort((a, b) => b.created - a.created);
  el.innerHTML = `<div class="calma-sfondo"></div>
  <div class="barra"><a class="icon-btn flat" href="#svuota" aria-label="Indietro" style="color:#fff">${ICON.indietro}</a><span class="barra-tit">Archivio</span><span style="width:42px"></span></div>
  ${lista.length ? `<p class="muted" style="text-align:center;margin:-4px 0 18px;font-size:14px">I testi restano sfocati: toccane uno per leggerlo.</p>` : ''}
  <div id="arch">${lista.length ? lista.map(d => {
    const dt = new Date(d.created);
    return `<article class="vetro archivio-voce chiusa" data-id="${d.id}">
      <div class="av-testa"><span>${cap(fmtData(isoDate(dt), { anno: 'auto' }))} · ${pad(dt.getHours())}:${pad(dt.getMinutes())}</span><span class="t">${d.prima} → ${d.dopo ?? '–'}</span></div>
      <p>${esc(d.text || '')}</p>${typeof htmlExtraPensiero === 'function' ? htmlExtraPensiero(d) : ''}
      <div class="av-az">${typeof agirePensiero === 'function' ? `<button class="btn glass sm" data-az="agire">🌱 Posso farci qualcosa?</button>` : ''}<button class="btn glass sm" data-az="elimina">${ICON.cestino} Elimina</button></div></article>`;
  }).join('') : `<div class="empty"><div class="big">🌙</div><h3>Niente qui, per ora</h3><p>Quando svuoti la testa, quello che scrivi finisce qui.</p></div>`}</div>`;
  $$('.av-az svg', el).forEach(s => { s.style.width = '16px'; s.style.height = '16px'; });
  el.addEventListener('click', async ev => {
    const art = ev.target.closest('.archivio-voce');
    if (!art) return;
    const dd = S.dumps.find(x => x.id === art.dataset.id);
    if (dd && ev.target.closest('[data-az="smonta"]')) return smontaPensiero(dd, () => route());
    if (dd && ev.target.closest('[data-az="agire"]')) return agirePensiero(dd, () => route());
    if (ev.target.closest('[data-az="elimina"]')) {
      if (!(await chiedi({ titolo: 'Eliminare questo pensiero?', testo: 'Verrà cancellato per sempre (anche dalle statistiche).', ok: 'Elimina', pericolo: true }))) return;
      await DB.del('dumps', art.dataset.id);
      S.dumps = S.dumps.filter(d => d.id !== art.dataset.id);
      art.remove(); toast('Eliminato');
      return;
    }
    art.classList.toggle('chiusa');
  });
}

/* =========================================================
   5 MINUTI
   Ispirato al Five Minute Journal (mattina: gratitudine, giornata fantastica,
   affermazione; sera: cose belle, cosa migliorare; citazione + sfida settimanale)
   arricchito con: energia e sonno, priorità n.1, intenzioni da spuntare la sera,
   foto del giorno, cosa ho imparato, gesto gentile, "domani voglio", abitudini,
   domanda del giorno, ricordi, revisione settimanale, archivio.
   ========================================================= */
const SPUNTI = [
  'Non devi fare tutto oggi. Solo il prossimo passo.',
  'Le giornate piccole costruiscono le vite grandi.',
  'Nota una cosa bella che di solito dai per scontata.',
  'Gentilezza: anche verso di te, anche oggi.',
  'Quello che annaffi, cresce.',
  'Rallenta. Le cose importanti non scappano.',
  'Un buon giorno non deve essere perfetto.',
  'Fai una cosa per la persona che sarai stasera.',
  'Ogni mattina è una pagina nuova, non una prova d’esame.',
  'Ascolta di più, rispondi più piano.',
  'Il riposo fa parte del lavoro.',
  'Chiediti: cosa renderebbe questa giornata più leggera?',
  'Sorridi a qualcuno senza un motivo.',
  'Puoi ricominciare in qualsiasi momento della giornata.',
  'Scegli una cosa sola da fare bene.',
  'Quello che senti è valido, anche se non lo capisci ancora.',
  'Esci a prendere un po’ di luce.',
  'Scrivi a qualcuno a cui pensi da un po’.',
  'Le abitudini sono voti che dai alla persona che vuoi diventare.',
  'Lascia spazio a qualcosa di inaspettato.',
  'Ringraziare cambia il modo in cui guardi le cose.',
  'Fai pace con una piccola imperfezione.',
  'Bevi un bicchiere d’acqua e fai tre respiri lunghi.',
  'Una cosa alla volta è comunque una cosa.',
  'Nota come parli a te stesso oggi.',
  'C’è sempre qualcosa che sta andando bene.',
  'Prenditi cinque minuti senza schermi.',
  'Il progresso conta più della perfezione.',
  'Oggi basta esserci.',
  'Le cose si sistemano anche mentre dormi.',
];
const SFIDE = [
  { t: 'Un complimento al giorno', d: 'Ogni giorno fai un complimento sincero a una persona diversa.' },
  { t: 'A letto mezz’ora prima', d: 'Anticipa di 30 minuti l’ora in cui spegni la luce.' },
  { t: 'Passeggiata senza telefono', d: 'Venti minuti a piedi, con il telefono in tasca o lasciato a casa.' },
  { t: 'Grazie a voce', d: 'Ringrazia qualcuno ogni giorno, spiegando il perché.' },
  { t: 'Niente social dopo cena', d: 'Dalla cena in poi, solo vita offline.' },
  { t: 'Acqua al risveglio', d: 'Un bicchiere d’acqua appena ti alzi, prima del caffè e del telefono.' },
  { t: 'Un pezzetto di ciò che rimandi', d: 'Dedica 10 minuti al giorno a quella cosa che rimandi da tempo.' },
  { t: 'Un pasto senza schermi', d: 'Almeno un pasto al giorno con calma, senza telefono né TV.' },
  { t: 'Occhi aperti', d: 'Nota tre cose belle durante i tuoi spostamenti.' },
  { t: 'Stretching del mattino', d: 'Cinque minuti di allungamento appena ti alzi.' },
  { t: 'Chiama invece di scrivere', d: 'Una telefonata vera al giorno a qualcuno a cui tieni.' },
  { t: 'Un angolo in ordine', d: 'Riordina ogni giorno una piccola zona di casa.' },
  { t: 'Un’ora di silenzio digitale', d: 'Notifiche spente per un’ora al giorno.' },
  { t: 'Dieci pagine', d: 'Leggi almeno dieci pagine al giorno.' },
  { t: 'Ascolto vero', d: 'Nelle conversazioni, ascolta fino in fondo senza interrompere.' },
  { t: 'Gentilezza anonima', d: 'Una piccola gentilezza al giorno, senza farlo sapere.' },
  { t: 'Luce del mattino', d: 'Esci all’aperto qualche minuto entro un’ora dal risveglio.' },
  { t: 'Una cosa nuova', d: 'Ogni giorno prova qualcosa di nuovo: un piatto, una strada, una canzone.' },
  { t: 'Niente lamentele', d: 'Trasforma ogni lamentela in una proposta.' },
  { t: 'Tre respiri', d: 'Prima di ogni pasto fai tre respiri lenti.' },
  { t: 'Scrivi a mano', d: 'Scrivi un biglietto o una lettera a qualcuno.' },
  { t: 'Movimento quotidiano', d: 'Trenta minuti di movimento al giorno, di qualsiasi tipo.' },
  { t: 'Cena presto', d: 'Finisci di mangiare almeno due ore prima di dormire.' },
  { t: 'Il tuo quarto d’ora', d: 'Ritagliati 15 minuti al giorno solo per te.' },
  { t: 'Un no gentile', d: 'Rifiuta con gentilezza almeno una cosa che non vuoi fare.' },
  { t: 'Sorrisi', d: 'Sorridi alle persone che incontri, anche agli sconosciuti.' },
];
const DOMANDE = [
  'Verso cosa sto costruendo, in questo periodo?',
  'Cosa mi sta togliendo energia?',
  'Cosa sto rimandando, e cosa mi frena?',
  'Cosa do per scontato che invece è prezioso?',
  'Cosa ho imparato di recente su di me?',
  'Cosa conta davvero per me, adesso?',
  'Quale intenzione voglio portare nei prossimi giorni?',
  'Chi mi fa stare bene, e quando l’ho visto l’ultima volta?',
  'Cosa farei oggi se non avessi paura di sbagliare?',
  'Qual è un piccolo passo verso un sogno che ho?',
  'Cosa mi ha fatto ridere di recente?',
  'Che consiglio darei a me di un anno fa?',
  'Dove mi sento più a casa?',
  'Quale abitudine vorrei lasciare andare?',
  'Quale abitudine vorrei coltivare?',
  'Quali sono tre qualità che apprezzo in me?',
  'Quando ho fatto qualcosa per la prima volta, l’ultima volta?',
  'Cosa mi dà pace?',
  'Cosa mi preoccupa, e quanto di questo dipende da me?',
  'Quale ricordo mi scalda il cuore?',
  'A quale persona sono riconoscente, e gliel’ho mai detto?',
  'Cosa vorrei che gli altri sapessero di me?',
  'Cosa mi manca in questo periodo?',
  'Cosa mi riesce meglio rispetto a un anno fa?',
  'Che cosa sto imparando ad accettare?',
  'Come vorrei sentirmi stasera?',
  'Qual è la cosa più gentile che qualcuno ha fatto per me?',
  'Cosa posso semplificare nella mia vita?',
  'Quale posto vorrei vedere, e perché?',
  'Cosa mi ispira in questo momento?',
  'Che cosa mi fa perdere la nozione del tempo?',
  'A cosa posso dire di no questa settimana?',
  'Cosa mi dà energia?',
  'Qual è una paura che ho superato?',
  'Cosa direi a un amico che si sente come me oggi?',
  'Cosa vorrei ricordare di questo periodo, tra dieci anni?',
  'Quale piccolo piacere posso concedermi oggi?',
  'Cosa sto aspettando con entusiasmo?',
  'Che cosa ho fatto bene questa settimana?',
  'Chi posso aiutare, anche con poco?',
  'Come definirei una buona giornata?',
  'Cosa voglio smettere di rimandare?',
];
const PH_GRAZIE = ['Una persona che mi vuole bene', 'Qualcosa di piccolo che di solito non noto', 'Un luogo in cui sto bene',
  'Qualcosa che il mio corpo mi permette di fare', 'Un’opportunità che ho adesso', 'Un ricordo che mi fa sorridere',
  'Una cosa che oggi funziona', 'Qualcuno che mi ha aiutato di recente', 'Un cibo che adoro', 'Una qualità che apprezzo in me',
  'Il caffè caldo di stamattina', 'Una canzone che mi mette di buon umore', 'Il tetto sopra la mia testa', 'Un amico su cui posso contare'];
const PH = {
  fantastico: ['Una passeggiata all’aria aperta', 'Finire quella cosa che rimando', 'Chiamare qualcuno a cui tengo'],
  belle: ['Un momento in cui ho riso', 'Qualcosa che è andato meglio del previsto', 'Un dettaglio che mi ha fatto stare bene'],
};
const AFFERMAZIONI = ['Posso fare una cosa alla volta.', 'Oggi scelgo la calma.', 'Merito riposo e gentilezza.',
  'Sono capace di affrontare questa giornata.', 'Il mio valore non dipende da quanto produco.', 'Imparo anche dagli errori.',
  'Ho già superato giornate difficili.', 'Faccio del mio meglio, e basta così.', 'Mi concedo di rallentare.',
  'Sono in costruzione, e va bene.', 'Scelgo di vedere il bello.', 'Ho tutto ciò che serve per iniziare.'];
/** Pallino colorato (al posto delle emoji) */
const pallino = c => `<i class="emo-p" style="--c:${c}"></i>`;
const ENERGIA = [
  { v: 1, e: pallino('#94A0B8'), l: 'Scarica' }, { v: 2, e: pallino('#7FA7D6'), l: 'Bassa' }, { v: 3, e: pallino('#4FC3B0'), l: 'Media' }, { v: 4, e: pallino('#F2B544'), l: 'Buona' }, { v: 5, e: pallino('#FF8A3D'), l: 'Piena' },
];
const SONNO = [{ v: 1, e: pallino('#94A0B8'), l: 'Male' }, { v: 2, e: pallino('#7FA7D6'), l: 'Così così' }, { v: 3, e: pallino('#4FC3B0'), l: 'Bene' }, { v: 4, e: pallino('#8B7CF0'), l: 'Benissimo' }];
const ABITUDINI_BASE = [
  { id: 'acqua', e: '💧', l: 'Acqua' }, { id: 'movimento', e: '🏃', l: 'Movimento' }, { id: 'lettura', e: '📖', l: 'Lettura' },
  { id: 'respiro', e: '🧘', l: 'Respiro' }, { id: 'notelefono', e: '📵', l: 'Niente telefono a letto' }, { id: 'cibo', e: '🥗', l: 'Mangiato bene' },
];
const abitudini = () => (imp.abitudini && imp.abitudini.length ? imp.abitudini : ABITUDINI_BASE);
/** Le abitudini non si usano piu': nascoste da Statistiche e revisione della settimana (i dati restano). Rimetti true per rivederle. */
const ABITUDINI_ATTIVE = false;

function giornoAnno(s) { const d = parseDate(s); return Math.floor((d - new Date(d.getFullYear(), 0, 1, 12)) / 864e5); }
function lunediDi(s) { return spostaGiorni(s, -((parseDate(s).getDay() + 6) % 7)); }
function sfidaDi(lun) { return SFIDE[Math.floor(parseDate(lun).getTime() / (7 * 864e5)) % SFIDE.length]; }
const tre = a => { const x = Array.isArray(a) ? a.slice(0, 3) : []; while (x.length < 3) x.push(''); return x; };
function giornoVuoto(data) {
  return {
    date: data,
    mattina: { grazie: ['', '', ''], fantastico: ['', '', ''], affermazione: '', priorita: '', ostacolo: '', energia: 0, sonno: 0 },
    sera: { belle: ['', '', ''], meglio: '', imparato: '', gentilezza: '', domani: '', umore: 0, fatti: [false, false, false], prioritaFatta: false, foto: null },
    abitudini: {}, sfida: false, domanda: '',
  };
}
function normalizzaGiorno(x, data) {
  const v = giornoVuoto(data);
  if (!x) return v;
  Object.assign(v.mattina, x.mattina || {});
  Object.assign(v.sera, x.sera || {});
  v.mattina.grazie = tre(v.mattina.grazie); v.mattina.fantastico = tre(v.mattina.fantastico);
  v.sera.belle = tre(v.sera.belle);
  v.sera.fatti = [0, 1, 2].map(i => !!(v.sera.fatti || [])[i]);
  v.abitudini = Object.assign({}, x.abitudini || {});
  v.sfida = !!x.sfida; v.domanda = x.domanda || ''; v.updated = x.updated;
  return v;
}
const pieno = s => !!(s && String(s).trim());
function progressoCinque(j) {
  const m = j.mattina, s = j.sera;
  const pm = [m.energia > 0, m.sonno > 0, ...m.grazie.map(pieno), ...m.fantastico.map(pieno), pieno(m.priorita), pieno(m.affermazione)];
  const ps = [s.umore > 0, ...s.belle.map(pieno), !!s.foto, pieno(s.imparato), pieno(s.meglio)];
  const conta = a => a.filter(Boolean).length;
  return { m: [conta(pm), pm.length], s: [conta(ps), ps.length] };
}
function giornoSenzaNiente(j) {
  const st = statoCinque(j);
  return !st.mattina && !st.sera && !Object.values(j.abitudini).some(Boolean) && !j.sfida && !pieno(j.domanda);
}
const leggiPath = (o, k) => k.split('.').reduce((a, p) => (a == null ? a : a[/^\d+$/.test(p) ? +p : p]), o);
function scriviPath(o, k, v) {
  const p = k.split('.'); let x = o;
  for (let i = 0; i < p.length - 1; i++) x = x[/^\d+$/.test(p[i]) ? +p[i] : p[i]];
  const u = p[p.length - 1]; x[/^\d+$/.test(u) ? +u : u] = v;
}
function testaCinque(attiva) {
  const serie = serieCinque();
  return `<header class="top"><div><p class="eyebrow">Ogni giorno, o quando riesci</p><h1 class="display">5 minuti</h1></div>
    <div class="top-actions">${btnTema()}<span class="serie" id="serie" title="${serie} ${serie === 1 ? 'giorno' : 'giorni'} di fila">🔥 ${serie}</span></div></header>
  <nav class="seg-cinque">${[['giorno', '', 'Giorno'], ['settimana', '/settimana', 'Settimana'], ['archivio', '/archivio', 'Archivio']]
    .map(([k, h, l]) => `<a href="#cinque${h}" class="${attiva === k ? 'on' : ''}">${l}</a>`).join('')}</nav>`;
}
function gestisciAbitudini() {
  return new Promise(res => {
    const root = $('#sheet-root');
    const lista = clona(abitudini());
    const disegna = () => {
      root.innerHTML = `<div class="sheet-bg"><div class="sheet" role="dialog" aria-modal="true"><h3>Le tue abitudini</h3><p>Quelle che vuoi spuntare ogni giorno.</p>
        <div class="ab-lista">${lista.map((a, i) => `<div class="ab-riga"><span>${esc(a.e)}</span><b>${esc(a.l)}</b><button class="icon-btn flat" data-tolgo="${i}" aria-label="Togli">${ICON.chiudi}</button></div>`).join('') || '<p class="muted">Nessuna abitudine.</p>'}</div>
        <div class="ab-nuova"><input id="ab-e" maxlength="4" placeholder="🌱" aria-label="Emoji"><input id="ab-l" maxlength="30" placeholder="Nuova abitudine" aria-label="Nome"><button class="btn primary sm" data-az="aggiungi">Aggiungi</button></div>
        <div class="sheet-btns"><button class="btn ghost" data-r="0">Annulla</button><button class="btn primary" data-r="1">Salva</button></div></div></div>`;
    };
    const chiudi = v => { root.removeEventListener('click', onClick); root.innerHTML = ''; res(v); };
    function onClick(ev) {
      if (ev.target.classList.contains('sheet-bg')) return chiudi(null);
      const b = ev.target.closest('[data-r],[data-tolgo],[data-az]');
      if (!b) return;
      if (b.dataset.r) return chiudi(b.dataset.r === '1' ? lista : null);
      if (b.dataset.tolgo) { lista.splice(+b.dataset.tolgo, 1); disegna(); return; }
      if (b.dataset.az === 'aggiungi') {
        const l = $('#ab-l', root).value.trim();
        if (!l) return;
        lista.push({ id: 'a' + uid(), e: $('#ab-e', root).value.trim() || '✨', l });
        disegna();
      }
    }
    root.addEventListener('click', onClick);
    disegna();
  });
}
function viewCinque(el, arg) {
  const parti = (arg || '').split('/');
  if (parti[0] === 'settimana') return cinqueSettimana(el, parti[1]);
  if (parti[0] === 'archivio') return cinqueArchivio(el);
  return cinqueGiorno(el, parti[0]);
}

/* ---------- giorno ---------- */
function cinqueGiorno(el, arg) {
  const oggi = oggiISO();
  const data = arg && /^\d{4}-\d{2}-\d{2}$/.test(arg) && arg <= oggi ? arg : oggi;
  const j = normalizzaGiorno(S.journal.get(data), data);
  const ieri = S.journal.get(spostaGiorni(data, -1));
  const daIeri = ieri && ieri.sera && pieno(ieri.sera.domani) ? ieri.sera.domani.trim() : '';
  const h = new Date().getHours();
  const seraPrima = data === oggi ? (h >= 17 || h < 4) : true;
  const dt = parseDate(data);
  const lun = lunediDi(data);
  const settimana = Array.from({ length: 7 }, (_, i) => spostaGiorni(lun, i));
  const doy = giornoAnno(data);
  const sfida = sfidaDi(lun);
  let abit = abitudini();
  const rel = data === oggi ? 'Oggi' : data === spostaGiorni(oggi, -1) ? 'Ieri' : cap(GIORNI[dt.getDay()]);
  const phG = [0, 1, 2].map(i => PH_GRAZIE[(doy * 3 + i) % PH_GRAZIE.length]);
  const affSugg = [0, 1, 2].map(i => AFFERMAZIONI[(doy + i * 4) % AFFERMAZIONI.length]);
  const domanda = DOMANDE[doy % DOMANDE.length];
  const righe = (path, ph) => [0, 1, 2].map(i => `<div class="riga-num"><i>${i + 1}</i><input data-k="${path}.${i}" placeholder="${esc(ph[i])}" maxlength="200"></div>`).join('');
  const scala = (path, voci, conColore) => `<div class="scala" data-scala="${path}">${voci.map(x => `<button data-v="${x.v}" ${conColore ? `style="--mc:${x.c}"` : ''}><span>${voci === UMORI ? iconaUmore(x) : x.e}</span><small>${x.l}</small></button>`).join('')}</div>`;

  // ricordo: un anno / un mese / una settimana fa
  let ricordo = '';
  for (const [etichetta, d] of [['Un anno fa', isoDate(new Date(dt.getFullYear() - 1, dt.getMonth(), dt.getDate(), 12))], ['Un mese fa', isoDate(new Date(dt.getFullYear(), dt.getMonth() - 1, dt.getDate(), 12))], ['Una settimana fa', spostaGiorni(data, -7)]]) {
    const x = S.journal.get(d);
    if (!x) continue;
    const g = normalizzaGiorno(x, d);
    const cose = [...new Set([...g.mattina.grazie, ...g.sera.belle].filter(pieno).map(c => c.trim()))];
    if (!cose.length) continue;
    ricordo = `<a class="card ricordo5" href="#cinque/${d}"><small class="eyebrow">🕰️ ${etichetta}, ${fmtData(d, { giorno: false, anno: 'auto' })}</small>
      <p>Provavi gratitudine per:</p><ul>${cose.slice(0, 4).map(c => `<li>${esc(c)}</li>`).join('')}</ul></a>`;
    break;
  }

  const cardM = `<section class="cinque-card mattina">
    <div class="cc-testa"><span class="cc-ico">☀️</span><div><h2>Mattina</h2><small>Per partire con il piede giusto</small></div><span class="cc-prog" id="prog-m"></span></div>
    <div class="cc-barra"><i id="barra-m"></i></div>
    <div class="cc-corpo">
      ${daIeri ? `<div class="da-ieri"><span>🌙</span><div><small>Ieri sera hai scritto: domani voglio…</small><b>${esc(daIeri)}</b></div></div>` : ''}
      <div class="domanda"><label>Come ti svegli? <em>energia</em></label>${scala('mattina.energia', ENERGIA)}
        <label class="sotto">Come hai dormito?</label>${scala('mattina.sonno', SONNO)}</div>
      <div class="domanda"><label>Tre cose per cui provo gratitudine</label>${righe('mattina.grazie', phG)}</div>
      <div class="domanda"><label>Cosa renderebbe fantastica la giornata?</label>${righe('mattina.fantastico', PH.fantastico)}</div>
      <div class="domanda"><label>La cosa più importante di oggi</label><div class="riga-num"><i>★</i><input data-k="mattina.priorita" placeholder="Se faccio solo questo, la giornata è riuscita" maxlength="200"></div></div>
      <div class="domanda"><label>Affermazione del giorno</label><textarea rows="1" data-k="mattina.affermazione" placeholder="Io sono… / Oggi scelgo di…"></textarea>
        <div class="chips small sugg-aff">${affSugg.map(a => `<button class="chip" data-aff="${esc(a)}">${esc(a)}</button>`).join('')}</div></div>
      <details class="approfondisci" ${pieno(j.mattina.ostacolo) ? 'open' : ''}><summary>Approfondisci</summary>
        <div class="domanda"><label>Cosa potrebbe mettersi di traverso, e come reagirò?</label><textarea rows="1" data-k="mattina.ostacolo" placeholder="Se succede…, allora io…"></textarea></div>
      </details>
    </div></section>`;
  const cardS = `<section class="cinque-card sera">
    <div class="cc-testa"><span class="cc-ico">🌙</span><div><h2>Sera</h2><small>Per chiudere la giornata con calma</small></div><span class="cc-prog" id="prog-s"></span></div>
    <div class="cc-barra"><i id="barra-s"></i></div>
    <div class="cc-corpo">
      <div class="domanda"><label>Com’è andata la giornata?</label>${scala('sera.umore', UMORI, true)}</div>
      <div class="domanda hidden" id="intenzioni"></div>
      <div class="domanda"><label>Tre cose belle successe oggi</label>${righe('sera.belle', PH.belle)}</div>
      <div class="domanda"><label>La foto del giorno</label><div id="foto-giorno"></div></div>
      <div class="domanda"><label>Cosa ho imparato oggi?</label><textarea rows="1" data-k="sera.imparato" placeholder="Una cosa nuova, su qualcosa o su di me"></textarea></div>
      <div class="domanda"><label>Come avrei potuto rendere la giornata ancora migliore?</label><textarea rows="1" data-k="sera.meglio" placeholder="Senza giudicarti: la prossima volta posso…"></textarea></div>
      <details class="approfondisci" ${pieno(j.sera.gentilezza) || pieno(j.sera.domani) ? 'open' : ''}><summary>Approfondisci</summary>
        <div class="domanda"><label>Un gesto gentile, fatto o ricevuto</label><textarea rows="1" data-k="sera.gentilezza" placeholder="Anche piccolo"></textarea></div>
        <div class="domanda"><label>Domani voglio…</label><textarea rows="1" data-k="sera.domani" placeholder="Lo ritroverai domattina"></textarea></div>
      </details>
    </div></section>`;
  const cardAbit = `<section class="card mini-card hidden">
    <div class="mc-testa"><h3>✅ Abitudini</h3><span class="muted" id="ab-conta"></span><button class="text-btn" data-az="gestisci-ab">Modifica</button></div>
    <div class="abitudini" id="abitudini"></div></section>`;
  const cardSfida = `<section class="sfida"><small>Sfida della settimana</small><h3>${esc(sfida.t)}</h3><p>${esc(sfida.d)}</p>
    <div class="sfida-piede"><div class="sfida-giorni" id="sfida-giorni"></div><button class="btn sm" id="btn-sfida" data-az="sfida"></button></div></section>`;
  const cardDomanda = `<section class="card domanda-giorno"><small class="eyebrow">Domanda del giorno</small><h3>${esc(domanda)}</h3>
    <textarea rows="2" data-k="domanda" placeholder="Rispondi con calma, anche solo una riga…"></textarea></section>`;

  el.innerHTML = `${testaCinque('giorno')}
  <div class="data-nav">
    <a class="icon-btn" href="#cinque/${spostaGiorni(data, -1)}" aria-label="Giorno prima">${ICON.indietro}</a>
    <div class="dn-tit"><b>${rel}</b><small>${fmtData(data, { giorno: false })}</small></div>
    <a class="icon-btn" href="#cinque/${spostaGiorni(data, 1)}" aria-label="Giorno dopo" ${data >= oggi ? 'disabled' : ''}>${ICON.avanti}</a>
  </div>
  <div class="sett5" id="sett5"></div>
  <div class="spunto"><small>Pensiero del giorno</small><p>${SPUNTI[doy % SPUNTI.length]}</p></div>
  ${seraPrima ? cardS : cardM}
  ${cardSfida}
  ${cardAbit}
  ${cardDomanda}
  ${seraPrima ? cardM : cardS}
  ${ricordo}
  <div class="salvato" id="salvato"></div>`;

  let eraCompleta = (() => { const s = statoCinque(j); return s.mattina && s.sera; })();
  function disegnaStato() {
    const p = progressoCinque(j);
    $('#prog-m', el).textContent = `${p.m[0]}/${p.m[1]}`;
    $('#prog-s', el).textContent = `${p.s[0]}/${p.s[1]}`;
    $('#barra-m', el).style.width = (p.m[0] / p.m[1] * 100) + '%';
    $('#barra-s', el).style.width = (p.s[0] / p.s[1] * 100) + '%';
    const s = statoCinque(j);
    const serie = serieCinque();
    $('#serie', el).textContent = `🔥 ${serie}`;
    $('#sett5', el).innerHTML = settimana.map(d => {
      const x = d === data ? s : statoCinque(S.journal.get(d));
      const stile = `${x.mattina ? '--m:#FFB547;' : ''}${x.sera ? '--s:#6B5BE0;' : ''}`;
      return `<a class="g5 ${d === data ? 'sel' : ''} ${d > oggi ? 'futuro' : ''}" href="#cinque/${d}">${GIORNI[parseDate(d).getDay()].slice(0, 3)}<span class="anello5" style="${stile}"><b>${parseDate(d).getDate()}</b></span></a>`;
    }).join('');
    $$('[data-scala]', el).forEach(sc => {
      const v = leggiPath(j, sc.dataset.scala);
      $$('button', sc).forEach(b => b.classList.toggle('on', +b.dataset.v === v));
    });
    const fatte = abit.filter(a => j.abitudini[a.id]).length;
    $('#ab-conta', el).textContent = `${fatte}/${abit.length}`;
    $('#abitudini', el).innerHTML = abit.map(a => `<button class="abit ${j.abitudini[a.id] ? 'on' : ''}" data-ab="${a.id}"><span>${esc(a.e)}</span><small>${esc(a.l)}</small></button>`).join('');
    $('#sfida-giorni', el).innerHTML = settimana.map(d => {
      const ok = d === data ? j.sfida : !!(S.journal.get(d) && S.journal.get(d).sfida);
      return `<i class="${ok ? 'on' : ''} ${d === data ? 'oggi' : ''}" title="${fmtData(d, { anno: 'auto' })}">${GIORNI[parseDate(d).getDay()][0].toUpperCase()}</i>`;
    }).join('');
    const bs = $('#btn-sfida', el);
    bs.textContent = j.sfida ? 'Fatta ✓' : 'Fatta oggi?';
    bs.className = 'btn sm ' + (j.sfida ? 'white' : 'glass');
  }
  function disegnaIntenzioni() {
    const box = $('#intenzioni', el);
    const voci = j.mattina.fantastico.map((t, i) => ({ t, i })).filter(x => pieno(x.t));
    const pr = j.mattina.priorita.trim();
    if (!voci.length && !pr) { box.innerHTML = ''; box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    box.innerHTML = `<label>Le intenzioni di stamattina</label><div class="check-lista">${pr ? `<button class="check ${j.sera.prioritaFatta ? 'on' : ''}" data-check="p"><i>✓</i><span><b>★</b> ${esc(pr)}</span></button>` : ''}${voci.map(x => `<button class="check ${j.sera.fatti[x.i] ? 'on' : ''}" data-check="${x.i}"><i>✓</i><span>${esc(x.t)}</span></button>`).join('')}</div>`;
  }
  function disegnaFotoGiorno() {
    const box = $('#foto-giorno', el);
    if (j.sera.foto) {
      box.innerHTML = `<div class="foto-giorno"><img data-foto="${j.sera.foto}" data-tipo="full" alt="La foto del giorno"><button data-az="togli-foto" aria-label="Togli la foto">${ICON.chiudi}</button></div>`;
      idrataFoto(box);
      return;
    }
    box.innerHTML = `<label class="foto-add larga">${ICON.foto}<span>Aggiungi la foto di oggi</span><input type="file" accept="image/*" hidden></label>`;
    $('input', box).addEventListener('change', async ev => {
      const f = ev.target.files[0];
      if (!f) return;
      box.innerHTML = '<div class="foto-giorno carica"><div class="spinner"></div></div>';
      try { j.sera.foto = await salvaFoto(f); salva(); } catch { toast('Non riesco ad aprire questa foto'); }
      disegnaFotoGiorno();
    });
  }
  $$('[data-k]', el).forEach(inp => {
    inp.value = leggiPath(j, inp.dataset.k) || '';
    if (inp.tagName === 'TEXTAREA') setTimeout(() => autosize(inp), 0);
  });
  disegnaStato(); disegnaIntenzioni(); disegnaFotoGiorno();
  if (typeof decoraCinque === 'function') decoraCinque(el, data, seraPrima);

  const salvato = $('#salvato', el);
  const salva = debounce(async () => {
    j.updated = Date.now();
    if (giornoSenzaNiente(j)) { await DB.del('journal', data); S.journal.delete(data); }
    else { await DB.put('journal', clona(j)); S.journal.set(data, clona(j)); }
    disegnaStato();
    const s = statoCinque(j), completa = s.mattina && s.sera;
    if (completa && !eraCompleta) toast(`Giornata completa ✨ 🔥 ${serieCinque()}`);
    else { salvato.textContent = 'Salvato ✓'; salvato.style.opacity = 1; setTimeout(() => { salvato.style.opacity = 0; }, 1500); }
    eraCompleta = completa;
  }, 500);
  alUscita(() => salva.flush());
  const ridisegnaInt = debounce(disegnaIntenzioni, 400);

  el.addEventListener('input', ev => {
    const k = ev.target.dataset.k;
    if (!k) return;
    scriviPath(j, k, ev.target.value);
    if (ev.target.tagName === 'TEXTAREA') autosize(ev.target);
    if (k.startsWith('mattina.fantastico') || k === 'mattina.priorita') ridisegnaInt();
    salva();
  });
  el.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && ev.target.tagName === 'INPUT' && ev.target.dataset.k) {
      ev.preventDefault();
      const tutti = $$('[data-k]', el), i = tutti.indexOf(ev.target);
      if (tutti[i + 1]) tutti[i + 1].focus();
    }
  });
  el.addEventListener('click', async ev => {
    const t = ev.target.closest('[data-scala] button,[data-aff],[data-ab],[data-check],[data-az]');
    if (!t) return;
    if (t.dataset.v) {
      const path = t.parentElement.dataset.scala, v = +t.dataset.v;
      scriviPath(j, path, leggiPath(j, path) === v ? 0 : v);
      disegnaStato(); salva(); return;
    }
    if (t.dataset.aff) {
      j.mattina.affermazione = t.dataset.aff;
      const ta = $('[data-k="mattina.affermazione"]', el); ta.value = t.dataset.aff; autosize(ta);
      salva(); return;
    }
    if (t.dataset.ab) { j.abitudini[t.dataset.ab] = !j.abitudini[t.dataset.ab]; disegnaStato(); salva(); return; }
    if (t.dataset.check) {
      if (t.dataset.check === 'p') j.sera.prioritaFatta = !j.sera.prioritaFatta;
      else j.sera.fatti[+t.dataset.check] = !j.sera.fatti[+t.dataset.check];
      t.classList.toggle('on'); salva(); return;
    }
    const az = t.dataset.az;
    if (az === 'sfida') { j.sfida = !j.sfida; disegnaStato(); salva(); if (j.sfida) toast('Sfida di oggi fatta 💪'); return; }
    if (az === 'togli-foto') { const f = j.sera.foto; j.sera.foto = null; disegnaFotoGiorno(); salva(); if (f) eliminaFoto(f); return; }
    if (az === 'gestisci-ab') {
      const lista = await gestisciAbitudini();
      if (lista) { imp.abitudini = lista; syncSegnaImpostazioni(); abit = abitudini(); disegnaStato(); }
    }
  });
}

/* ---------- settimana ---------- */
function cinqueSettimana(el, arg) {
  const oggi = oggiISO();
  const lun = lunediDi(arg && /^\d{4}-\d{2}-\d{2}$/.test(arg) ? arg : oggi);
  const giorni = Array.from({ length: 7 }, (_, i) => spostaGiorni(lun, i));
  const js = giorni.map(d => (S.journal.get(d) ? normalizzaGiorno(S.journal.get(d), d) : null));
  const abit = abitudini();
  const fatti = giorni.filter(cinqueFatto).length;
  let intTot = 0, intOk = 0;
  for (const x of js) {
    if (!x) continue;
    x.mattina.fantastico.forEach((t, i) => { if (pieno(t)) { intTot++; if (x.sera.fatti[i]) intOk++; } });
    if (pieno(x.mattina.priorita)) { intTot++; if (x.sera.prioritaFatta) intOk++; }
  }
  const energia = media(js.filter(x => x && x.mattina.energia).map(x => x.mattina.energia));
  const umore = media(js.filter(x => x && x.sera.umore).map(x => x.sera.umore));
  const sfida = sfidaDi(lun);
  const sfidaN = js.filter(x => x && x.sfida).length;
  const belle = [];
  js.forEach((x, i) => { if (x) x.sera.belle.filter(pieno).forEach(t => belle.push({ t, d: giorni[i] })); });
  const imparato = js.map((x, i) => x && pieno(x.sera.imparato) ? { t: x.sera.imparato, d: giorni[i] } : null).filter(Boolean);
  const foto = js.map(x => x && x.sera.foto).filter(Boolean);
  const rev = Object.assign({ id: lun, migliore: '', imparato: '', lascio: '', prossima: '' }, S.settimane.get(lun) || {});
  const fineSett = parseDate(giorni[6]);
  const titolo = `${parseDate(lun).getDate()} ${MESI[parseDate(lun).getMonth()].slice(0, 3)} – ${fineSett.getDate()} ${MESI[fineSett.getMonth()].slice(0, 3)}`;
  const etichettaG = d => GIORNI[parseDate(d).getDay()].slice(0, 3);

  el.innerHTML = `${testaCinque('settimana')}
  <div class="data-nav">
    <a class="icon-btn" href="#cinque/settimana/${spostaGiorni(lun, -7)}" aria-label="Settimana prima">${ICON.indietro}</a>
    <div class="dn-tit"><b>${lun === lunediDi(oggi) ? 'Questa settimana' : 'Settimana'}</b><small>${titolo}</small></div>
    <a class="icon-btn" href="#cinque/settimana/${spostaGiorni(lun, 7)}" aria-label="Settimana dopo" ${spostaGiorni(lun, 7) > oggi ? 'disabled' : ''}>${ICON.avanti}</a>
  </div>
  <div class="tiles">
    <div class="tile-stat"><small>Giorni compilati</small><b>${fatti}<span style="font-size:18px">/7</span></b></div>
    <div class="tile-stat"><small>Intenzioni realizzate</small><b>${intTot ? Math.round(intOk / intTot * 100) + '%' : '–'}</b><span>${intOk} su ${intTot}</span></div>
    <div class="tile-stat"><small>Energia al mattino</small><b>${energia ? ENERGIA[Math.round(energia) - 1].e + ' ' + num(energia) : '–'}</b></div>
    <div class="tile-stat"><small>Umore la sera</small><b>${umore ? iconaUmore(umoreDi(umore)) + ' ' + num(umore) : '–'}</b></div>
  </div>
  <h2 class="sec-title">📊 Giorno per giorno</h2>
  <div class="card settimana-barre">${giorni.map((d, i) => {
    const x = js[i];
    const u = x && x.sera.umore, en = x && x.mattina.energia;
    return `<a class="sb-col ${d > oggi ? 'futuro' : ''}" href="#cinque/${d}">
      <div class="sb-barre"><i class="sb-u" style="height:${u ? u * 20 : 4}%;${u ? `background:${UMORI[u - 1].c}` : ''}"></i><i class="sb-e" style="height:${en ? en * 20 : 4}%"></i></div>
      <span class="sb-emo">${u ? iconaUmore(UMORI[u - 1]) : '·'}</span><small>${etichettaG(d)}</small></a>`;
  }).join('')}<div class="legenda" style="grid-column:1/-1"><span><i style="background:var(--grad)"></i>Umore la sera</span><span><i style="background:#2EC4B6"></i>Energia al mattino</span></div></div>
  ${ABITUDINI_ATTIVE ? `<h2 class="sec-title">✅ Abitudini</h2>
  <div class="card ab-griglia">
    <div class="abg-riga abg-testa"><span></span>${giorni.map(d => `<small>${etichettaG(d)[0].toUpperCase()}</small>`).join('')}<small></small></div>
    ${abit.map(a => { const n = js.filter(x => x && x.abitudini[a.id]).length; return `<div class="abg-riga"><span>${esc(a.e)} ${esc(a.l)}</span>${js.map(x => `<i class="${x && x.abitudini[a.id] ? 'on' : ''}"></i>`).join('')}<b>${n}</b></div>`; }).join('')}
  </div>` : ''}
  <section class="sfida" style="margin-top:14px"><small>Sfida della settimana</small><h3>${esc(sfida.t)}</h3><p>${esc(sfida.d)}</p><p style="margin-top:8px"><b>${sfidaN === 0 ? 'Non ancora iniziata' : `Fatta ${sfidaN} ${sfidaN === 1 ? 'giorno' : 'giorni'} su 7`}</b></p></section>
  ${foto.length ? `<h2 class="sec-title">📸 Le foto della settimana</h2><div class="foto-sett">${foto.map(f => `<img data-foto="${f}" alt="">`).join('')}</div>` : ''}
  <h2 class="sec-title">✨ Le cose belle</h2>
  <div class="card pad">${belle.length ? `<ul class="lista-belle">${belle.map(b => `<li><small>${etichettaG(b.d)}</small>${esc(b.t)}</li>`).join('')}</ul>` : '<p class="muted" style="margin:0">Questa settimana non hai ancora segnato cose belle.</p>'}</div>
  ${imparato.length ? `<h2 class="sec-title">💡 Cosa hai imparato</h2><div class="card pad"><ul class="lista-belle">${imparato.map(b => `<li><small>${etichettaG(b.d)}</small>${esc(b.t)}</li>`).join('')}</ul></div>` : ''}
  <h2 class="sec-title">📝 Revisione della settimana</h2>
  <section class="card pad revisione">
    <div class="domanda"><label>Il momento migliore della settimana</label><textarea rows="1" data-rk="migliore" placeholder="Quello che vorrei ricordare"></textarea></div>
    <div class="domanda"><label>La lezione della settimana</label><textarea rows="1" data-rk="imparato" placeholder="Cosa mi porto via"></textarea></div>
    <div class="domanda"><label>Cosa lascio andare</label><textarea rows="1" data-rk="lascio" placeholder="Un pensiero, un’abitudine, un peso"></textarea></div>
    <div class="domanda"><label>La mia intenzione per la prossima settimana</label><textarea rows="1" data-rk="prossima" placeholder="Una parola o una frase"></textarea></div>
  </section>
  <div class="salvato" id="salvato"></div>`;
  idrataFoto(el);
  $$('[data-rk]', el).forEach(t => { t.value = rev[t.dataset.rk] || ''; setTimeout(() => autosize(t), 0); });
  const salvato = $('#salvato', el);
  const salva = debounce(async () => {
    rev.updated = Date.now();
    const vuota = !['migliore', 'imparato', 'lascio', 'prossima'].some(k => pieno(rev[k]));
    if (vuota) { await DB.del('settimane', lun); S.settimane.delete(lun); }
    else { await DB.put('settimane', clona(rev)); S.settimane.set(lun, clona(rev)); }
    salvato.textContent = 'Salvato ✓'; salvato.style.opacity = 1; setTimeout(() => { salvato.style.opacity = 0; }, 1500);
  }, 500);
  alUscita(() => salva.flush());
  el.addEventListener('input', ev => {
    const k = ev.target.dataset.rk;
    if (!k) return;
    rev[k] = ev.target.value; autosize(ev.target); salva();
  });
}

/* ---------- archivio ---------- */
function cinqueArchivio(el) {
  const tutti = [...S.journal.values()].map(x => normalizzaGiorno(x, x.date)).filter(x => !giornoSenzaNiente(x)).sort((a, b) => b.date.localeCompare(a.date));
  let quanti = 20, q = '';
  el.innerHTML = `${testaCinque('archivio')}
  <div class="cerca"><input type="search" id="q5" placeholder="Cerca tra gratitudini, cose belle, lezioni…"></div>
  <div id="arch5"></div>`;
  const testo = x => [...x.mattina.grazie, ...x.mattina.fantastico, x.mattina.affermazione, x.mattina.priorita, ...x.sera.belle, x.sera.imparato, x.sera.meglio, x.sera.gentilezza, x.domanda].join(' ');
  function disegna() {
    const box = $('#arch5', el);
    const lista = q ? tutti.filter(x => normalizza(testo(x)).includes(normalizza(q))) : tutti;
    if (!tutti.length) { box.innerHTML = `<div class="empty"><div class="big">☀️</div><h3>Ancora nessun giorno</h3><p>Quando compili i 5 minuti, qui trovi tutto, giorno per giorno.</p></div>`; return; }
    if (!lista.length) { box.innerHTML = `<div class="empty"><div class="big">🔎</div><h3>Niente trovato</h3></div>`; return; }
    box.innerHTML = lista.slice(0, quanti).map(x => {
      const u = x.sera.umore ? UMORI[x.sera.umore - 1] : null, en = x.mattina.energia ? ENERGIA[x.mattina.energia - 1] : null;
      const grazie = x.mattina.grazie.filter(pieno), belle = x.sera.belle.filter(pieno);
      return `<a class="card arch5" href="#cinque/${x.date}">
        <div class="a5-testa"><b>${esc(cap(fmtData(x.date)))}</b><span>${en ? `<small>energia</small> ${en.e}` : ''}${u ? ` <small>umore</small> ${iconaUmore(u)}` : ''}</span></div>
        <div class="a5-corpo"><div>
          ${grazie.length ? `<p class="a5-tit">🙏 Gratitudine</p><ul>${grazie.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
          ${belle.length ? `<p class="a5-tit">✨ Cose belle</p><ul>${belle.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
          ${pieno(x.sera.imparato) ? `<p class="a5-tit">💡 Ho imparato</p><p>${esc(x.sera.imparato)}</p>` : ''}
          ${pieno(x.mattina.affermazione) ? `<p class="a5-aff">“${esc(x.mattina.affermazione)}”</p>` : ''}
        </div>${x.sera.foto ? `<img data-foto="${x.sera.foto}" alt="">` : ''}</div></a>`;
    }).join('') + (lista.length > quanti ? `<div class="altre"><button class="btn ghost sm" data-az="altre">Mostra altri (${lista.length - quanti})</button></div>` : '');
    idrataFoto(box);
  }
  disegna();
  $('#q5', el).addEventListener('input', debounce(ev => { q = ev.target.value.trim(); quanti = 20; disegna(); }, 250));
  el.addEventListener('click', ev => { if (ev.target.closest('[data-az="altre"]')) { quanti += 20; disegna(); } });
}

/* =========================================================
   STATISTICHE
   ========================================================= */
const statsStato = { periodo: ls.get('diario.periodo', '365'), anno: new Date().getFullYear() };
function inizioPeriodo() {
  return statsStato.periodo === 'tutto' ? '0000-00-00' : spostaGiorni(oggiISO(), -(+statsStato.periodo - 1));
}
/** Umore per giorno: dalle voci del diario; se quel giorno non ce ne sono, dall'umore serale dei 5 minuti */
function umoriPerGiorno(da, a) {
  const per = new Map();
  for (const e of S.entries) {
    if (e.date < da || e.date > a) continue;
    const u = umoreVoce(e);
    if (u == null) continue;
    if (!per.has(e.date)) per.set(e.date, { u: [], id: e.id });
    per.get(e.date).u.push(u);
  }
  for (const [d, j] of S.journal) {
    if (d < da || d > a || per.has(d)) continue;
    const u = j.sera && j.sera.umore;
    if (u) per.set(d, { u: [u], cinque: true });
  }
  return per;
}
function graficoUmore(perG) {
  let pts = [...perG].map(([d, x]) => ({ t: parseDate(d).getTime(), y: media(x.u) })).sort((a, b) => a.t - b.t);
  if (pts.length < 2) return `<div class="vuoto-mini">Servono almeno due giorni con l’umore per disegnare l’andamento.</div>`;
  let settimanale = false;
  if (pts[pts.length - 1].t - pts[0].t > 100 * 864e5 || pts.length > 70) {
    const sett = new Map();
    for (const p of pts) {
      const k = spostaGiorni(isoDate(new Date(p.t)), -((new Date(p.t).getDay() + 6) % 7));
      if (!sett.has(k)) sett.set(k, []);
      sett.get(k).push(p.y);
    }
    pts = [...sett].map(([k, a]) => ({ t: parseDate(k).getTime() + 3 * 864e5, y: media(a) })).sort((a, b) => a.t - b.t);
    settimanale = true;
    if (pts.length < 2) return `<div class="vuoto-mini">Servono almeno due settimane con l’umore per disegnare l’andamento.</div>`;
  }
  const W = 600, H = 220, L = 40, R = 12, T = 14, B = 28;
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t, sp = t1 - t0 || 1;
  const X = t => L + (t - t0) / sp * (W - L - R), Y = y => T + (5 - y) / 4 * (H - T - B);
  const P = pts.map(p => [X(p.t), Y(p.y)]);
  const f = n => n.toFixed(1), cy = y => Math.max(Y(5), Math.min(Y(1), y));
  let d = `M${f(P[0][0])},${f(P[0][1])}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, cy(p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, cy(p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
  }
  const area = `${d} L${f(P[P.length - 1][0])},${H - B} L${f(P[0][0])},${H - B} Z`;
  const gid = 'g' + uid();
  let griglia = '';
  for (let v = 1; v <= 5; v++) {
    griglia += `<line x1="${L}" x2="${W - R}" y1="${f(Y(v))}" y2="${f(Y(v))}" style="stroke:var(--line)" stroke-dasharray="${v === 3 ? '0' : '3 5'}"/>`;
    griglia += setIcone()
      ? `<use href="#${setIcone()}-${v}" x="${L - 30}" y="${f(Y(v) - 12)}" width="24" height="24"/>`
      : `<text x="${L - 8}" y="${f(Y(v) + 7)}" text-anchor="end" style="font-size:19px">${UMORI[v - 1].e}</text>`;
  }
  // etichette asse x
  let ex = '';
  const giorniSpan = sp / 864e5;
  if (giorniSpan <= 45) {
    const passo = Math.max(1, Math.round(giorniSpan / 6));
    for (let t = t0; t <= t1 + 1; t += passo * 864e5) {
      const dd = new Date(t);
      ex += `<text x="${f(X(t))}" y="${H - 6}" text-anchor="middle">${dd.getDate()} ${MESI[dd.getMonth()].slice(0, 3)}</text>`;
    }
  } else {
    const mesi = [];
    const c = new Date(t0); c.setDate(1); c.setMonth(c.getMonth() + 1); c.setHours(12);
    while (c.getTime() <= t1) { mesi.push(new Date(c)); c.setMonth(c.getMonth() + 1); }
    const passo = Math.max(1, Math.ceil(mesi.length / 7));
    mesi.forEach((m, i) => {
      if (i % passo) return;
      ex += `<text x="${f(X(m.getTime()))}" y="${H - 6}" text-anchor="middle">${MESI[m.getMonth()].slice(0, 3)}${m.getMonth() === 0 ? ' ' + String(m.getFullYear()).slice(2) : ''}</text>`;
    });
  }
  const punti = P.length <= 45 ? P.map((p, i) => `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="4" fill="${umoreDi(pts[i].y).c}" style="stroke:var(--surface-solid)" stroke-width="2"/>`).join('') : '';
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Andamento dell'umore">
    <defs>
      <linearGradient id="${gid}" x1="0" y1="${f(Y(5))}" x2="0" y2="${f(Y(1))}" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#FFC857"/><stop offset=".25" stop-color="#FF8FAB"/><stop offset=".5" stop-color="#C9A7EB"/><stop offset=".75" stop-color="#8A7FE0"/><stop offset="1" stop-color="#4C5FD5"/></linearGradient>
      <linearGradient id="${gid}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF8FAB" stop-opacity=".30"/><stop offset="1" stop-color="#C9A7EB" stop-opacity="0"/></linearGradient>
    </defs>
    ${griglia}
    <path d="${area}" fill="url(#${gid}a)"/>
    <path d="${d}" fill="none" stroke="url(#${gid})" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
    ${punti}${ex}
  </svg><div class="legenda" style="margin-top:6px">${settimanale ? 'Media settimanale' : 'Media del giorno'} · conta anche l’umore serale dei 5 minuti; le voci senza faccina usano l’umore riconosciuto nel testo</div>`;
}
function barreEmozioni(voci) {
  const tot = {}; let somma = 0;
  for (const e of voci) { const p = profiloVoce(e); for (const k in p) { tot[k] = (tot[k] || 0) + p[k]; somma += p[k]; } }
  if (!somma) return `<div class="vuoto-mini">Scegli le emozioni quando scrivi, o racconta come ti senti: qui vedrai quali tornano più spesso.</div>`;
  const ord = Object.entries(tot).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const max = ord[0][1];
  return `<div class="barre">${ord.map(([k, n]) => {
    const em = EMO_MAP[k];
    return `<div class="barra-emo"><span class="be-ico">${iconaEmo(em)}</span><div><div class="be-nome">${em.l}</div><div class="be-bar"><i style="width:${(n / max * 100).toFixed(1)}%;--bc:${em.c}"></i></div></div><span class="be-val">${Math.round(n / somma * 100)}%</span></div>`;
  }).join('')}</div>`;
}
function htmlPixel(anno) {
  const per = umoriPerGiorno(`${anno}-01-01`, `${anno}-12-31`);
  const anni = S.entries.map(e => +e.date.slice(0, 4));
  const min = Math.min(anno, ...anni), max = Math.max(new Date().getFullYear(), ...anni);
  const oggi = oggiISO();
  let h = `<div class="pixel-testa"><button class="icon-btn" data-anno="${anno - 1}" ${anno <= min ? 'disabled' : ''} aria-label="Anno prima">${ICON.indietro}</button><b>${anno}</b><button class="icon-btn" data-anno="${anno + 1}" ${anno >= max ? 'disabled' : ''} aria-label="Anno dopo">${ICON.avanti}</button></div><div class="pixel"><span></span>`;
  h += MESI.map(m => `<span class="px-h">${m[0]}</span>`).join('');
  for (let g = 1; g <= 31; g++) {
    h += `<span class="px-n">${g === 1 || g % 5 === 0 ? g : ''}</span>`;
    for (let m = 1; m <= 12; m++) {
      if (g > new Date(anno, m, 0).getDate()) { h += '<span class="px no"></span>'; continue; }
      const k = `${anno}-${pad(m)}-${pad(g)}`;
      const x = per.get(k);
      const u = x ? umoreDi(media(x.u)) : null;
      h += `<span class="px ${x ? 'si' : ''} ${k === oggi ? 'oggi' : ''}" ${x ? `style="--pc:${u.c}" ${x.id ? `data-voce="${x.id}"` : `data-g5="${k}"`}` : ''} title="${g} ${MESI[m - 1]}${u ? ' · ' + u.l : ''}"></span>`;
    }
  }
  h += `</div><div class="legenda">${UMORI.map(u => `<span><i style="background:${u.c}"></i>${u.l}</span>`).join('')}</div>`;
  return h;
}
function disegnaStats() {
  const box = $('#stats-corpo');
  if (!box) return;
  if (!S.entries.length && !S.dumps.length && !S.journal.size) {
    box.innerHTML = `<div class="empty"><div class="big">📊</div><h3>Ancora niente da mostrare</h3><p>Scrivi nel diario per qualche giorno: qui vedrai come stai, quali emozioni tornano e come cambiano nel tempo.</p></div>`;
    return;
  }
  const da = inizioPeriodo(), oggi = oggiISO();
  const voci = S.entries.filter(e => e.date >= da && e.date <= oggi);
  const umori = voci.map(umoreVoce).filter(x => x != null);
  const um = media(umori);
  const dumps = S.dumps.filter(d => isoDate(new Date(d.created)) >= da);
  const giorni5 = [...S.journal.keys()].filter(k => k >= da && k <= oggi && cinqueFatto(k)).length;
  const nGiorni = new Set(voci.map(e => e.date)).size;
  const serie = serieCinque(), record = recordCinque();

  // parole
  const pg = paroleGiorni(voci);
  const htmlParole = (pg.buoni.length || pg.duri.length) ? `<h2 class="sec-title">💬 Le parole dei tuoi giorni</h2>
    <div class="parole"><div class="card buone"><h4>☀️ Nei giorni belli</h4>${pg.buoni.length ? pg.buoni.map(([w]) => `<span class="parola">${esc(w)}</span>`).join('') : '<span class="muted">Ancora poche voci</span>'}</div>
    <div class="card dure"><h4>🌧️ Nei giorni difficili</h4>${pg.duri.length ? pg.duri.map(([w]) => `<span class="parola">${esc(w)}</span>`).join('') : '<span class="muted">Per fortuna pochi, finora</span>'}</div></div>` : '';

  // svuotatesta
  let htmlSv = '';
  if (dumps.length) {
    const cd = dumps.filter(d => d.dopo != null);
    const p = media(cd.map(d => d.prima)), q = media(cd.map(d => d.dopo));
    const fasce = { mattina: 0, pomeriggio: 0, sera: 0, notte: 0 };
    for (const d of dumps) { const hh = new Date(d.created).getHours(); fasce[hh < 6 ? 'notte' : hh < 13 ? 'mattina' : hh < 19 ? 'pomeriggio' : 'sera']++; }
    const fascia = Object.entries(fasce).sort((a, b) => b[1] - a[1])[0];
    const nota = [];
    if (p != null && p - q >= 0.3) nota.push(`Scrivere ti aiuta: in media la tensione scende di ${num(p - q)} punti.`);
    else if (p != null) nota.push('In media la tensione resta simile: prova ad aggiungere un minuto di respiro.');
    if (dumps.length >= 4) nota.push(`Lo usi soprattutto ${fascia[0] === 'notte' ? 'di notte' : 'di ' + fascia[0]}.`);
    htmlSv = `<h2 class="sec-title">🌬️ Svuotatesta<small>${dumps.length} ${dumps.length === 1 ? 'volta' : 'volte'}</small></h2>
      <div class="card">${p != null ? `<div class="mini-calma"><div><b>${num(p)}</b><small>tensione prima</small></div><span class="fr">→</span><div><b>${num(q)}</b><small>dopo aver scritto</small></div></div>` : ''}
      <p class="mini-calma-nota">${nota.join(' ')}</p></div>`;
  }

  // 5 minuti
  const gj = [...S.journal.values()].filter(x => x.date >= da && x.date <= oggi).map(x => normalizzaGiorno(x, x.date));
  const frasi = gj.flatMap(x => [...x.mattina.grazie, ...x.sera.belle]);
  const freq = new Map();
  for (const t of frasi) for (const w of paroleChiave(t || '')) freq.set(w, (freq.get(w) || 0) + 1);
  const topGrazie = [...freq].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const energia = media(gj.filter(x => x.mattina.energia).map(x => x.mattina.energia));
  const sonno = media(gj.filter(x => x.mattina.sonno).map(x => x.mattina.sonno));
  let intTot = 0, intOk = 0;
  for (const x of gj) {
    x.mattina.fantastico.forEach((t, i) => { if (pieno(t)) { intTot++; if (x.sera.fatti[i]) intOk++; } });
    if (pieno(x.mattina.priorita)) { intTot++; if (x.sera.prioritaFatta) intOk++; }
  }
  const abit = ABITUDINI_ATTIVE ? abitudini() : [];
  const conAbit = ABITUDINI_ATTIVE ? gj.filter(x => Object.values(x.abitudini).some(Boolean)) : [];
  const scoperte = [];
  for (const a of abit) {
    const si = conAbit.filter(x => x.abitudini[a.id] && x.sera.umore).map(x => x.sera.umore);
    const no = conAbit.filter(x => !x.abitudini[a.id] && x.sera.umore).map(x => x.sera.umore);
    if (si.length >= 6 && no.length >= 6) {
      const dd = media(si) - media(no);
      if (dd >= 0.5) scoperte.push({ ico: a.e, t: `Nei giorni con <b>${esc(a.l.toLowerCase())}</b>, la sera l’umore è più alto (+${num(dd)}).` });
      else if (dd <= -0.5) scoperte.push({ ico: a.e, t: `Nei giorni con <b>${esc(a.l.toLowerCase())}</b>, la sera l’umore è un po’ più basso (${num(dd)}).` });
    }
  }
  const enBene = gj.filter(x => x.mattina.sonno >= 3 && x.mattina.energia).map(x => x.mattina.energia);
  const enMale = gj.filter(x => x.mattina.sonno && x.mattina.sonno <= 2 && x.mattina.energia).map(x => x.mattina.energia);
  if (enBene.length >= 6 && enMale.length >= 6 && media(enBene) - media(enMale) >= 0.5)
    scoperte.push({ ico: '😴', t: `Quando dormi bene, al mattino hai più energia (${num(media(enBene))} contro ${num(media(enMale))}).` });
  const htmlAbit = conAbit.length ? `<div class="card barre" style="margin-top:12px"><h4 style="margin:0;font-size:14px">✅ Abitudini <span class="muted" style="font-weight:500">· sui ${conAbit.length} giorni in cui le hai segnate</span></h4>${abit.map(a => ({ a, n: conAbit.filter(x => x.abitudini[a.id]).length })).filter(x => x.n > 0).sort((u, v) => v.n - u.n).slice(0, 6).map(({ a, n }) => {
    const p = n / conAbit.length;
    return `<div class="barra-emo"><span class="be-ico">${esc(a.e)}</span><div><div class="be-nome">${esc(a.l)}</div><div class="be-bar"><i style="width:${(p * 100).toFixed(1)}%;--bc:#3FC59B"></i></div></div><span class="be-val">${Math.round(p * 100)}%</span></div>`;
  }).join('')}</div>` : '';
  const html5 = (S.journal.size) ? `<h2 class="sec-title">☀️ 5 minuti</h2>
    <div class="tiles tiles-3">
      <div class="tile-stat"><small>Serie attuale</small><b>🔥 ${serie}</b></div>
      <div class="tile-stat"><small>Record</small><b>${record}</b><span>giorni di fila</span></div>
      <div class="tile-stat"><small>Nel periodo</small><b>${giorni5}</b><span>giorni</span></div>
      <div class="tile-stat"><small>Energia al mattino</small><b>${energia ? ENERGIA[Math.round(energia) - 1].e + ' ' + num(energia) : '–'}</b><span>su 5</span></div>
      <div class="tile-stat"><small>Sonno</small><b>${sonno ? SONNO[Math.round(sonno) - 1].e : '–'}</b><span>${sonno ? SONNO[Math.round(sonno) - 1].l.toLowerCase() + ' in media' : 'non segnato'}</span></div>
      <div class="tile-stat"><small>Intenzioni realizzate</small><b>${intTot ? Math.round(intOk / intTot * 100) + '%' : '–'}</b><span>${intOk} su ${intTot}</span></div></div>
    ${scoperte.length ? `<div class="notato" style="margin-top:12px">${scoperte.map(n => `<div class="nota" style="--nc:#3FC59B"><span class="n-ico">${n.ico}</span><p>${n.t}</p></div>`).join('')}</div>` : ''}
    ${htmlAbit}
    ${topGrazie.length ? `<div class="card pad" style="margin-top:12px"><h4 style="margin:0 0 10px;font-size:14px">🙏 Ciò che torna nella tua gratitudine</h4>${topGrazie.map(([w]) => `<span class="parola" style="background:color-mix(in srgb,#FFB547 22%,var(--surface))">${esc(w)}</span>`).join('')}</div>` : ''}` : '';

  // schermata leggera: in vista solo Cosa ho notato, Andamento ed Emozioni; il resto si apre toccando
  const piega = (h) => h ? h.replace(/<h2 class="sec-title">([\s\S]*?)<\/h2>/, (m, t) => `<details class="stat-sez"><summary>${t}</summary><div class="stat-sez-corpo">`) + '</div></details>' : '';
  const note = cosaHoNotato(voci);
  box.innerHTML = `
  <div class="tiles">
    <div class="tile-stat"><small>Voci scritte</small><b>${voci.length}</b><span>${nGiorni} ${nGiorni === 1 ? 'giorno raccontato' : 'giorni raccontati'}</span></div>
    <div class="tile-stat"><small>Umore medio</small><b>${um != null ? iconaUmore(umoreDi(um)) + ' ' + num(um) : '–'}</b><span>su 5</span></div>
  </div>
  <h2 class="sec-title">💡 Cosa ho notato</h2>
  <div class="notato">${note.slice(0, 3).map(n => `<div class="nota" style="--nc:${n.c || '#FFC857'}"><span class="n-ico">${n.ico}</span><p>${n.t}</p></div>`).join('')}</div>
  ${note.length > 3 ? `<details class="stat-piu"><summary>Altre ${note.length - 3} cose notate</summary><div class="notato">${note.slice(3).map(n => `<div class="nota" style="--nc:${n.c || '#FFC857'}"><span class="n-ico">${n.ico}</span><p>${n.t}</p></div>`).join('')}</div></details>` : ''}
  <h2 class="sec-title">〰️ Andamento dell’umore</h2>
  <div class="card grafico">${graficoUmore(umoriPerGiorno(da, oggi))}</div>
  <h2 class="sec-title">🎨 Emozioni<small>lette nelle tue pagine</small></h2>
  <div class="card">${barreEmozioni(voci)}</div>
  ${piega(`<h2 class="sec-title">🟪 Anno in pixel</h2><div class="card pixel-box" id="pixel">${htmlPixel(statsStato.anno)}</div>`)}
  ${piega(htmlParole)}${piega(htmlSv)}${piega(html5)}`;
}
function viewStats(el) {
  el.innerHTML = `<header class="top"><div><p class="eyebrow">Come stai, davvero</p><h1 class="display">Statistiche</h1></div><div class="top-actions">${btnTema()}</div></header>
  ${typeof htmlLettura === 'function' ? htmlLettura() : ''}
  <div class="periodi">${[['30', '30 giorni'], ['90', '3 mesi'], ['365', '12 mesi'], ['tutto', 'Sempre']].map(([k, l]) => `<button class="chip ${statsStato.periodo === k ? 'on' : ''}" data-per="${k}">${l}</button>`).join('')}</div>
  <div id="stats-corpo"></div>`;
  disegnaStats();
  el.addEventListener('click', ev => {
    const p = ev.target.closest('[data-per]');
    if (p) {
      statsStato.periodo = p.dataset.per; ls.set('diario.periodo', statsStato.periodo);
      $$('[data-per]', el).forEach(x => x.classList.toggle('on', x === p));
      disegnaStats(); return;
    }
    const a = ev.target.closest('[data-anno]');
    if (a) { statsStato.anno = +a.dataset.anno; $('#pixel', el).innerHTML = htmlPixel(statsStato.anno); return; }
    const px = ev.target.closest('[data-voce],[data-g5]');
    if (px) location.hash = px.dataset.voce ? '#voce/' + px.dataset.voce : '#cinque/' + px.dataset.g5;
  });
}

/* =========================================================
   IMPOSTAZIONI, BACKUP, PIN
   ========================================================= */
function blobToDataURL(b) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
}
function dataURLtoBlob(u) {
  const [testa, dati] = u.split(',');
  const tipo = (testa.match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
  const bin = atob(dati), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: tipo });
}
async function creaBackupBlob() {
  const foto = await DB.tutti('photos');
  const fotoOut = [];
  for (const p of foto) fotoOut.push({ id: p.id, w: p.w, h: p.h, created: p.created, _t: p._t, blob: await blobToDataURL(p.blob), thumb: p.thumb ? await blobToDataURL(p.thumb) : null });
  const dati = {
    app: 'diario', versione: 1, esportato: new Date().toISOString(),
    impostazioni: { nome: imp.nome, tema: imp.tema, abitudini: imp.abitudini || null },
    entries: await DB.tutti('entries'), dumps: await DB.tutti('dumps'), journal: await DB.tutti('journal'), settimane: await DB.tutti('settimane'), sogni: await DB.tutti('sogni'), lettere: await DB.tutti('lettere'), letture: await DB.tutti('letture'), photos: fotoOut,
  };
  return new Blob([JSON.stringify(dati)], { type: 'application/json' });
}
async function esportaBackup() {
  toast('Preparo il backup…');
  const blob = await creaBackupBlob();
  const nome = `diario-backup-${oggiISO()}.json`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
  ls.set('diario.ultimoBackup', Date.now());
  toast('Backup salvato nei Download ✓');
}
async function importaBackup(file) {
  let dati;
  try { dati = JSON.parse(await file.text()); } catch { toast('Il file non è un backup valido'); return; }
  if (!dati || dati.app !== 'diario') { toast('Questo file non è un backup del Diario'); return; }
  const n = (dati.entries || []).length, nf = (dati.photos || []).length, nd = (dati.dumps || []).length, nj = (dati.journal || []).length;
  if (!(await chiedi({ titolo: 'Ripristinare il backup?', testo: `Contiene ${n} voci, ${nf} foto, ${nd} pensieri dello svuotatesta e ${nj} giorni di 5 minuti. Verranno uniti a quello che c’è già (le voci uguali vengono sostituite).`, ok: 'Ripristina' }))) return;
  toast('Ripristino in corso…');
  try {
    const foto = (dati.photos || []).map(p => ({ id: p.id, w: p.w, h: p.h, created: p.created, blob: dataURLtoBlob(p.blob), thumb: p.thumb ? dataURLtoBlob(p.thumb) : null }));
    for (let i = 0; i < foto.length; i += 20) await DB.putMolti('photos', foto.slice(i, i + 20));
    await DB.putMolti('entries', dati.entries || []);
    await DB.putMolti('dumps', dati.dumps || []);
    await DB.putMolti('journal', dati.journal || []);
    await DB.putMolti('settimane', dati.settimane || []);
    await DB.putMolti('sogni', dati.sogni || []);
    await DB.putMolti('lettere', dati.lettere || []);
    await DB.putMolti('letture', dati.letture || []);
    let impCambiate = false;
    if (dati.impostazioni && dati.impostazioni.abitudini && !imp.abitudini) { imp.abitudini = dati.impostazioni.abitudini; impCambiate = true; }
    if (dati.impostazioni && dati.impostazioni.nome && !imp.nome) { imp.nome = dati.impostazioni.nome; impCambiate = true; }
    if (impCambiate) syncSegnaImpostazioni();
    cacheFoto.clear();
    await caricaTutto();
    chiediPersistenza();
    toast('Backup ripristinato ✓');
    route();
  } catch (err) {
    console.error(err);
    toast('Qualcosa è andato storto durante il ripristino');
  }
}
async function hashPin(pin, sale) {
  const dati = new TextEncoder().encode(sale + ':' + pin);
  if (window.crypto && crypto.subtle) {
    const b = await crypto.subtle.digest('SHA-256', dati);
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  let h = 5381;
  for (const c of dati) h = ((h << 5) + h + c) >>> 0;
  return 'd' + h.toString(16);
}
async function impostaPin() {
  const a = await chiediPin('Scegli un PIN', 'Quattro cifre. Ti verrà chiesto ogni volta che apri il diario.');
  if (a == null) return;
  if (!/^\d{4}$/.test(a)) { toast('Il PIN deve avere 4 cifre'); return; }
  const b = await chiediPin('Ripeti il PIN', 'Per essere sicuri.');
  if (b == null) return;
  if (a !== b) { toast('I due PIN non coincidono'); return; }
  const sale = uid();
  imp.pin = { sale, hash: await hashPin(a, sale) };
  salvaImp();
  toast('PIN attivato 🔒');
  route();
}
let bloccato = false;
function schermataBlocco() {
  if (bloccato || !imp.pin) return Promise.resolve();
  bloccato = true;
  return new Promise(res => {
    const ov = document.createElement('div');
    ov.className = 'blocco';
    ov.innerHTML = `<div class="logo">d</div><h2>Ciao${imp.nome ? ', ' + esc(imp.nome) : ''}</h2><p>Inserisci il PIN per aprire il diario</p>
      <div class="pin-punti">${'<i></i>'.repeat(4)}</div>
      <div class="tastierino">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button class="vuoto" tabindex="-1"></button><button data-n="0">0</button><button class="canc" data-n="x">Cancella</button></div>`;
    document.body.appendChild(ov);
    const punti = $('.pin-punti', ov);
    let pin = '', occupato = false;
    const aggiorna = () => $$('i', punti).forEach((p, i) => p.classList.toggle('on', i < pin.length));
    async function premi(n) {
      if (occupato) return;
      if (n === 'x') pin = pin.slice(0, -1); else if (pin.length < 4) pin += n;
      aggiorna();
      if (pin.length === 4) {
        occupato = true;
        if (await hashPin(pin, imp.pin.sale) === imp.pin.hash) {
          document.removeEventListener('keydown', tasti);
          ov.remove(); bloccato = false; res();
        } else {
          punti.classList.add('errore');
          setTimeout(() => { punti.classList.remove('errore'); pin = ''; aggiorna(); occupato = false; }, 450);
        }
      }
    }
    function tasti(ev) {
      if (/^\d$/.test(ev.key)) premi(ev.key);
      else if (ev.key === 'Backspace') premi('x');
    }
    document.addEventListener('keydown', tasti);
    ov.addEventListener('click', ev => { const b = ev.target.closest('[data-n]'); if (b) premi(b.dataset.n); });
  });
}
function disegnaBoxSync(el) {
  const box = $('#box-sync', el);
  if (!box) return;
  if (!SYNC.cfg) {
    box.innerHTML = `<button class="voce-imp" data-az="collega"><span class="vi-ico">☁️</span><span class="vi-txt"><b>Collega a GitHub</b><small>Per avere lo stesso diario su iPhone e PC</small></span>${ICON.avanti}</button>`;
  } else {
    box.innerHTML = `<div class="voce-imp"><span class="vi-ico">☁️</span><span class="vi-txt"><b>${esc(SYNC.cfg.repo)}</b><small data-sync-dettaglio>${esc(dettaglioSync())}</small></span><span class="sync-pill" data-sync-stato data-fase="${SYNC.fase}">${TESTI_SYNC[SYNC.fase] || ''}</span></div>
      <button class="voce-imp" data-az="sync-ora"><span class="vi-ico">🔄</span><span class="vi-txt"><b>Allinea adesso</b><small>Di solito non serve: avviene da solo</small></span>${ICON.avanti}</button>
      <button class="voce-imp danger" data-az="scollega"><span class="vi-ico">⛓️‍💥</span><span class="vi-txt"><b>Scollega questo dispositivo</b><small>I dati restano qui e su GitHub</small></span></button>`;
  }
  $$('.voce-imp > svg', box).forEach(s => { s.style.width = '18px'; s.style.height = '18px'; s.style.color = 'var(--faint)'; s.style.flex = 'none'; });
}
function disegnaBoxCartella(el) {
  const box = $('#box-cartella', el);
  if (!box) return;
  if (!cartellaSupportata()) {
    box.innerHTML = `<div class="voce-imp"><span class="vi-ico">🗂️</span><span class="vi-txt"><b>Disponibile sul PC</b><small>Il backup automatico in iCloud Drive lo fa il Diario sul computer.</small></span></div>`;
    return;
  }
  meta.get('cartella').then(h => {
    const ultimo = ls.get('diario.backupCartella', 0);
    box.innerHTML = h
      ? `<div class="voce-imp"><span class="vi-ico">🗂️</span><span class="vi-txt"><b>Cartella: ${esc(h.name)}</b><small>${ultimo ? 'Ultimo backup: ' + cap(fmtData(isoDate(new Date(ultimo)), { anno: 'auto' })) + ' alle ' + new Date(ultimo).toTimeString().slice(0, 5) : 'Nessun backup ancora'} · uno al giorno, automatico</small></span></div>
        <button class="voce-imp" data-az="backup-ora"><span class="vi-ico">💾</span><span class="vi-txt"><b>Salva adesso</b><small>Diario-backup-ultimo.json + uno per mese</small></span>${ICON.avanti}</button>
        <button class="voce-imp" data-az="cartella"><span class="vi-ico">📁</span><span class="vi-txt"><b>Cambia cartella</b></span>${ICON.avanti}</button>
        <button class="voce-imp danger" data-az="togli-cartella"><span class="vi-ico">✖️</span><span class="vi-txt"><b>Smetti di salvare qui</b></span></button>`
      : `<button class="voce-imp" data-az="cartella"><span class="vi-ico">🗂️</span><span class="vi-txt"><b>Scegli la cartella (iCloud Drive)</b><small>Ogni giorno il Diario ci salva una copia completa. Prima installa “iCloud per Windows” dal Microsoft Store: comparirà la cartella iCloud Drive.</small></span>${ICON.avanti}</button>`;
    $$('.voce-imp > svg', box).forEach(s => { s.style.width = '18px'; s.style.height = '18px'; s.style.color = 'var(--faint)'; s.style.flex = 'none'; });
  });
}
function formCollega(el) {
  const root = $('#sheet-root');
  const utente = /\.github\.io$/i.test(location.hostname) ? location.hostname.split('.')[0] : '';
  root.innerHTML = `<div class="sheet-bg"><div class="sheet form-sync" role="dialog" aria-modal="true">
    <h3>Collega a GitHub</h3>
    <p>Serve un repository <b>privato</b> e una chiave (token) con il permesso <b>Contents: Read and write</b> solo su quel repository.</p>
    <label>Repository<input id="s-repo" placeholder="utente/diario-dati" value="${utente ? esc(utente + '/diario-dati') : ''}" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
    <label>Chiave (token)<input id="s-token" type="password" placeholder="github_pat_…" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <label class="riga-check"><input type="checkbox" id="s-cifra" checked> Cifra tutto con una frase segreta</label>
    <div id="s-frasi"><label>Frase segreta<input id="s-frase" type="password" placeholder="almeno 8 caratteri" autocomplete="new-password"></label>
    <label>Ripetila<input id="s-ripeti" type="password" autocomplete="new-password"></label>
    <p class="nota-sync">Sugli altri dispositivi usa la stessa frase. <b>Se la dimentichi, i dati su GitHub non si possono più aprire</b>: scrivila in un posto sicuro.</p></div>
    <p class="errore-sync" id="s-err"></p>
    <div class="sheet-btns"><button class="btn ghost" data-r="0">Annulla</button><button class="btn primary" data-r="1" id="s-ok">Collega</button></div>
  </div></div>`;
  const chiudi = () => { root.innerHTML = ''; };
  $('#s-cifra', root).addEventListener('change', ev => { $('#s-frasi', root).classList.toggle('hidden', !ev.target.checked); });
  root.firstChild.addEventListener('click', async ev => {
    if (ev.target.classList.contains('sheet-bg')) return chiudi();
    const b = ev.target.closest('[data-r]');
    if (!b) return;
    if (b.dataset.r === '0') return chiudi();
    const err = $('#s-err', root), ok = $('#s-ok', root);
    err.textContent = ''; ok.disabled = true;
    try {
      const cifraScelta = $('#s-cifra', root).checked;
      const r = await collegaGitHub({
        repo: $('#s-repo', root).value, token: $('#s-token', root).value, cifra: cifraScelta,
        frase: cifraScelta ? $('#s-frase', root).value : '', ripeti: cifraScelta ? $('#s-ripeti', root).value : undefined,
      }, t => { ok.textContent = t.length > 28 ? t.slice(0, 26) + '…' : t; });
      chiudi();
      toast(r.cifrato ? 'Collegato ✓ 🔒 dati cifrati' : 'Collegato ✓');
      if (r.cifrato !== r.voluto) setTimeout(() => toast(r.cifrato ? 'Il diario su GitHub era già cifrato: uso la sua cifratura' : 'Il diario su GitHub non è cifrato: lascio com’è'), 2800);
      route();
    } catch (e) {
      err.textContent = e.message || String(e);
      ok.disabled = false; ok.textContent = 'Collega';
    }
  });
}
function viewImpostazioni(el) {
  const ultimo = ls.get('diario.ultimoBackup', 0);
  el.innerHTML = `
  <div class="barra"><button class="icon-btn" data-az="indietro" aria-label="Indietro">${ICON.indietro}</button><span class="barra-tit">Impostazioni</span><span style="width:42px"></span></div>
  <div class="gruppo"><h3>Aspetto</h3><div class="card">
    <label class="voce-imp"><span class="vi-ico">🎨</span><span class="vi-txt"><b>Tema</b><small>Classico = come prima · Menta = nuovo</small></span>
      <select id="imp-variante">${[['menta', 'Menta'], ['classico', 'Classico']].map(([k, l]) => `<option value="${k}" ${variante() === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${variante() === 'classico' ? '' : `<div class="voce-imp voce-sfondi"><span class="vi-ico">🖌️</span><span class="vi-txt"><b>Colore del giorno</b><small id="sfondo-nome">${esc(sfondoAttivo().l)} · si vede di giorno</small></span></div>
    <div class="sfondi">${SFONDI.map(s => `<button type="button" class="sfondo-c ${sfondoAttivo().k === s.k ? 'on' : ''}" data-sfondo-scelta="${s.k}" aria-label="${esc(s.l)}" title="${esc(s.l)}" style="background:${s.g}"></button>`).join('')}</div>`}
    <label class="voce-imp"><span class="vi-ico">🌅</span><span class="vi-txt"><b>Cielo</b><small>Automatico cambia con l’ora; puoi anche fissarlo (o tocca l’ora nella Home)</small></span>
      <select id="imp-luce-fase">${(variante() === 'classico' ? [['auto', 'Automatico'], ['alba', 'Alba'], ['giorno', 'Giorno'], ['tramonto', 'Tramonto'], ['notte', 'Notte']] : [['auto', 'Automatico'], ['giorno', 'Giorno'], ['notte', 'Notte']]).map(([k, l]) => `<option value="${k}" ${(imp.luceFase || 'auto') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${variante() === 'classico' ? '' : `<label class="voce-imp"><span class="vi-ico">🏠</span><span class="vi-txt"><b>Home</b><small>Pulita = solo saluto e pulsanti · Con simbolo = al centro il simbolo grande del tuo umore, che si muove</small></span>
      <select id="imp-home">${[['', 'Pulita'], ['1', 'Con simbolo']].map(([k, l]) => `<option value="${k}" ${(imp.homeSimbolo ? '1' : '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`}
    <div class="voce-imp" style="border-bottom:0"><span class="vi-ico">🌗</span><span class="vi-txt"><b>Chiaro o scuro</b><small>Auto = come il sistema · di notte è sempre scuro</small></span><div class="seg-mini">${[['auto', 'Auto'], ['light', 'Chiaro'], ['dark', 'Scuro']].map(([k, l]) => `<button data-tema="${k}" class="${imp.tema === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
  </div></div>
  <div class="gruppo"><h3>Tu</h3><div class="card">
    <label class="voce-imp"><span class="vi-ico">👋</span><span class="vi-txt"><b>Nome</b><small>Per salutarti</small></span><input type="text" id="imp-nome" placeholder="Il tuo nome" maxlength="30" value="${esc(imp.nome)}"></label>
  </div></div>
  <div class="gruppo"><h3>Privacy</h3><div class="card">
    <button class="voce-imp" data-az="pin"><span class="vi-ico">🔒</span><span class="vi-txt"><b>${imp.pin ? 'Cambia PIN' : 'Proteggi con un PIN'}</b><small>${imp.pin ? 'Il diario chiede il PIN all’apertura' : 'Ora il diario si apre senza codice'}</small></span>${ICON.avanti}</button>
    ${imp.pin ? `<button class="voce-imp danger" data-az="togli-pin"><span class="vi-ico">🔓</span><span class="vi-txt"><b>Togli il PIN</b></span></button>` : ''}
  </div><p class="muted" style="font-size:12.5px;margin:8px 6px 0">Il PIN tiene lontani gli occhi curiosi, ma non cifra i dati sul dispositivo.</p></div>
  <div class="gruppo"><h3>I tuoi dati</h3><div class="card">
    <button class="voce-imp" data-az="esporta"><span class="vi-ico">💾</span><span class="vi-txt"><b>Fai un backup</b><small>${ultimo ? 'Ultimo: ' + fmtData(isoDate(new Date(ultimo)), { giorno: false, anno: 'sempre' }) : 'Mai fatto'} · voci, foto, svuotatesta, 5 minuti</small></span>${ICON.avanti}</button>
    <label class="voce-imp" style="cursor:pointer"><span class="vi-ico">📥</span><span class="vi-txt"><b>Ripristina da un backup</b><small>Unisce un file di backup al diario</small></span>${ICON.avanti}<input type="file" accept=".json,application/json" id="imp-file" hidden></label>
    <div class="voce-imp"><span class="vi-ico">📦</span><span class="vi-txt"><b>Spazio usato</b><small id="imp-spazio">${S.entries.length} voci · ${S.dumps.length} pensieri · ${S.journal.size} giorni di 5 minuti</small></span></div>
  </div></div>
  <div class="gruppo"><h3>Sincronizzazione</h3><div class="card" id="box-sync"></div>
    <p class="muted" style="font-size:12.5px;margin:8px 6px 0">Stesso diario su iPhone e PC: i dati vanno in un tuo repository GitHub <b>privato</b>, cifrati con la tua frase segreta.</p></div>
  <div class="gruppo"><h3>Backup automatico in una cartella</h3><div class="card" id="box-cartella"></div></div>
  <div class="gruppo"><h3>Sull’iPhone</h3><div class="card guida"><b>Per usare il Diario anche sul telefono</b>
    <ol><li>Sull’iPhone apri con <b>Safari</b> ${/^https:$/.test(location.protocol) ? `<b>${esc(location.origin + location.pathname)}</b>` : 'l’indirizzo del Diario su GitHub Pages'}.</li>
    <li>Tocca <b>Condividi</b> → <b>Aggiungi alla schermata Home</b>: si apre come un’app, anche senza internet.</li>
    <li>Nel Diario sul telefono: Impostazioni → <b>Collega a GitHub</b>, con lo stesso repository, la stessa chiave e la stessa frase segreta. I tuoi ricordi arrivano da soli.</li></ol></div></div>
  <div class="gruppo"><div class="card"><button class="voce-imp danger" data-az="cancella"><span class="vi-ico">🗑️</span><span class="vi-txt"><b>Cancella tutto da questo dispositivo</b><small>${SYNC.cfg ? 'Scollega questo dispositivo e svuota il diario qui. Su GitHub e sugli altri dispositivi resta tutto.' : 'Elimina voci, foto, pensieri e 5 minuti da questo dispositivo'}</small></span></button></div></div>
  <p class="muted" style="text-align:center;font-size:12.5px">Diario · ${SYNC.cfg ? 'sincronizzato con il tuo GitHub privato' : 'tutto resta su questo dispositivo'}<br>Versione ${VERSIONE_APP}</p>`;
  disegnaBoxSync(el);
  disegnaBoxCartella(el);
  $$('.voce-imp > svg', el).forEach(s => { s.style.width = '18px'; s.style.height = '18px'; s.style.color = 'var(--faint)'; s.style.flex = 'none'; });
  if (navigator.storage && navigator.storage.estimate) {
    navigator.storage.estimate().then(s => {
      const mb = (s.usage || 0) / 1048576;
      const x = $('#imp-spazio', el);
      if (x) x.textContent += ` · circa ${mb < 1 ? '<1' : num(mb, 0)} MB`;
    }).catch(() => { });
  }
  const nome = $('#imp-nome', el);
  nome.addEventListener('input', debounce(() => { imp.nome = nome.value.trim(); syncSegnaImpostazioni(); }, 400));
  $('#imp-file', el).addEventListener('change', ev => { const f = ev.target.files[0]; if (f) importaBackup(f); ev.target.value = ''; });
  $('#imp-luce-fase', el).addEventListener('change', ev => { imp.luceFase = ev.target.value; salvaImp(); applicaTema(); });
  $('#imp-variante', el).addEventListener('change', ev => { imp.variante = ev.target.value; if (variante() === 'menta' && (imp.luceFase === 'alba' || imp.luceFase === 'tramonto')) imp.luceFase = 'auto'; salvaImp(); applicaTema(); toast(variante() === 'classico' ? 'Tema classico' : 'Tema menta'); route(); });
  $$('[data-sfondo-scelta]', el).forEach(b => b.addEventListener('click', () => {
    imp.sfondo = b.dataset.sfondoScelta; salvaImp(); applicaTema();
    $$('[data-sfondo-scelta]', el).forEach(x => x.classList.toggle('on', x === b));
    const n = $('#sfondo-nome', el); if (n) n.textContent = sfondoAttivo().l + ' · si vede di giorno';
  }));
  const hm = $('#imp-home', el); if (hm) hm.addEventListener('change', ev => { imp.homeSimbolo = ev.target.value === '1'; salvaImp(); toast(imp.homeSimbolo ? 'Home con il simbolo al centro' : 'Home pulita'); });
  el.addEventListener('click', async ev => {
    const t = ev.target.closest(':is([data-az],[data-tema],[data-palette],[data-stile]):not(html)');
    if (!t) return;
    if (t.dataset.stile) {
      const fai = () => { imp.stile = t.dataset.stile; salvaImp(); applicaTema(); };
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(fai); else fai();
      $$('[data-stile]', el).forEach(x => x.classList.toggle('on', x === t));
      const nomeT = (STILI.find(s => s.k === t.dataset.stile) || {}).l;
      toast(stileAttivo() === t.dataset.stile ? `Tema ${nomeT}` : `Tema ${nomeT}: lo vedrai di giorno (la sera c’è quello della sera)`);
      return;
    }
    if (t.dataset.tema) { cambiaTema(t.dataset.tema); $$('[data-tema]', el).forEach(x => x.classList.toggle('on', x === t)); return; }
    if (t.dataset.palette) {
      const fai = () => { imp.palette = t.dataset.palette; salvaImp(); applicaTema(); };
      if (document.startViewTransition) document.startViewTransition(fai); else fai();
      $$('[data-palette]', el).forEach(x => x.classList.toggle('on', x === t));
      return;
    }
    const az = t.dataset.az;
    if (az === 'indietro') return indietro('#oggi');
    if (az === 'esporta') return esportaBackup();
    if (az === 'collega') return formCollega(el);
    if (az === 'sync-ora') { t.disabled = true; const ok = await sincronizza(); t.disabled = false; toast(ok ? 'Allineato ✓' : SYNC.errore); disegnaBoxSync(el); return; }
    if (az === 'scollega') {
      if (!(await chiedi({ titolo: 'Scollegare questo dispositivo?', testo: 'Il diario resta qui e su GitHub, ma questo dispositivo smette di allinearsi. Per ricollegarlo servono di nuovo chiave e frase segreta.', ok: 'Scollega' }))) return;
      await scollegaSync(); toast('Dispositivo scollegato'); route(); return;
    }
    if (az === 'cartella') {
      try { const r = await scegliCartellaBackup(); toast(r === 'ok' ? 'Backup salvato nella cartella ✓' : 'Serve il permesso per scrivere nella cartella'); }
      catch (e) { if (e.name !== 'AbortError') toast('Non riesco a usare quella cartella'); }
      disegnaBoxCartella(el); return;
    }
    if (az === 'backup-ora') { const r = await backupInCartella(true); toast(r === 'ok' ? 'Backup salvato nella cartella ✓' : 'Serve il permesso per scrivere nella cartella'); disegnaBoxCartella(el); return; }
    if (az === 'togli-cartella') { await meta.del('cartella'); ls.del('diario.backupCartella'); disegnaBoxCartella(el); return; }
    if (az === 'pin') return impostaPin();
    if (az === 'togli-pin') {
      if (!(await chiedi({ titolo: 'Togliere il PIN?', testo: 'Il diario si aprirà senza chiedere il codice.', ok: 'Togli' }))) return;
      imp.pin = null; salvaImp(); toast('PIN tolto'); route(); return;
    }
    if (az === 'cancella') {
      if (!(await chiedi({ titolo: 'Cancellare tutto?', testo: 'Voci, foto, pensieri dello svuotatesta e 5 minuti verranno eliminati da questo dispositivo. Se non hai un backup, non si possono recuperare.', ok: 'Continua', pericolo: true }))) return;
      if (!(await chiedi({ titolo: 'Sei davvero sicuro?', testo: SYNC.cfg ? 'Questo dispositivo verrà scollegato e svuotato. Su GitHub resta tutto.' : 'Ultima conferma: questa operazione non si può annullare.', ok: 'Cancella tutto', pericolo: true }))) return;
      if (SYNC.cfg) await scollegaSync();
      for (const s of ['entries', 'dumps', 'journal', 'photos', 'settimane', 'sogni', 'lettere', 'letture', 'coda', 'lapidi']) await DB.svuota(s);
      ls.del(BOZZA); ls.del(SV_BOZZA);
      cacheFoto.clear();
      await caricaTutto();
      toast('Diario svuotato');
      location.hash = '#oggi';
    }
  });
}

/* ---------- avvio ---------- */
const ROUTES = {
  oggi: viewOggi, diario: viewDiario, voce: viewVoce,
  nuova: (el, arg) => viewEditor(el, null, arg), modifica: viewEditor,
  svuota: viewSvuota, cinque: viewCinque, stats: viewStats, impostazioni: viewImpostazioni,
  sogni: (el, a) => viewSogni(el, a), lettere: (el, a) => viewLettere(el, a),
};
function registraPWA() {
  if (!/^https?:$/.test(location.protocol)) return;
  const l = document.createElement('link');
  l.rel = 'manifest'; l.href = 'manifest.webmanifest';
  document.head.appendChild(l);
  if ('serviceWorker' in navigator) {
    // quando arriva una versione nuova dell'app, ricarica una volta da sola (solo se ce n'era già una attiva)
    const cera = !!navigator.serviceWorker.controller;
    let ricaricata = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (cera && !ricaricata) { ricaricata = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').catch(() => { });
  }
}
let nascostoDa = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) nascostoDa = Date.now();
  else if (imp.pin && nascostoDa && Date.now() - nascostoDa > 5 * 60000) schermataBlocco();
});
async function avvio() {
  applicaTema();
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (imp.tema === 'auto') applicaTema(); }); } catch { }
  disegnaTabbar();
  registraPWA();
  try {
    await DB.apri();
    await caricaTutto();
    await caricaSync();
  } catch (err) {
    console.error(err);
    $('#view').innerHTML = `<div class="empty"><div class="big">⚠️</div><h3>Non riesco ad aprire il diario</h3><p>${esc(err && err.message || err)}</p></div>`;
    return;
  }
  if (imp.pin) await schermataBlocco();
  window.addEventListener('hashchange', () => { navigazioni++; route(); });
  route();
  // sincronizzazione (se collegata) e poi il backup quotidiano nella cartella scelta
  avviaSync().catch(e => console.warn(e)).then(() => setTimeout(backupQuotidiano, 3000));
}
avvio();
