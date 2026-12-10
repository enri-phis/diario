'use strict';
/* =========================================================
   Diario — analisi degli stati d'animo
   Tutto avviene sul dispositivo: nessun testo esce dal PC o dal telefono.
   ========================================================= */

const EMOZIONI = [
  { k: 'felicita',    l: 'Felicità',    e: '😊', c: '#FFB547', pos: true,  g: 'f' },
  { k: 'serenita',    l: 'Serenità',    e: '😌', c: '#3FC59B', pos: true,  g: 'f' },
  { k: 'gratitudine', l: 'Gratitudine', e: '🙏', c: '#F59E6B', pos: true,  g: 'f' },
  { k: 'amore',       l: 'Amore',       e: '🥰', c: '#FF6F91', pos: true,  g: 'm' },
  { k: 'entusiasmo',  l: 'Entusiasmo',  e: '🤩', c: '#FF8A3D', pos: true,  g: 'm' },
  { k: 'orgoglio',    l: 'Orgoglio',    e: '💪', c: '#D9A930', pos: true,  g: 'm' },
  { k: 'malinconia',  l: 'Malinconia',  e: '🌧️', c: '#7F8FD6', pos: false, g: 'f' },
  { k: 'tristezza',   l: 'Tristezza',   e: '😢', c: '#4F6BD8', pos: false, g: 'f' },
  { k: 'ansia',       l: 'Ansia',       e: '😰', c: '#A779E0', pos: false, g: 'f' },
  { k: 'stress',      l: 'Stress',      e: '🤯', c: '#D9668F', pos: false, g: 'm' },
  { k: 'rabbia',      l: 'Rabbia',      e: '😠', c: '#E5534B', pos: false, g: 'f' },
  { k: 'stanchezza',  l: 'Stanchezza',  e: '😴', c: '#94A0B8', pos: false, g: 'f' },
  { k: 'solitudine',  l: 'Solitudine',  e: '🍂', c: '#B08968', pos: false, g: 'f' },
  // emozioni piu' fini, assegnate da Claude quando legge il diario (campo emoClaude); niente emoji: pallino colorato. pos: null = ne' positiva ne' negativa
  { k: 'divertimento',   l: 'Divertimento',   e: '', c: '#FF9F43', pos: true,  g: 'm' },
  { k: 'connessione',    l: 'Connessione',    e: '', c: '#2EC4B6', pos: true,  g: 'f' },
  { k: 'tenerezza',      l: 'Tenerezza',      e: '', c: '#FF8FB1', pos: true,  g: 'f' },
  { k: 'meraviglia',     l: 'Meraviglia',     e: '', c: '#4DA3FF', pos: true,  g: 'f' },
  { k: 'curiosita',      l: 'Curiosità',      e: '', c: '#8BC34A', pos: true,  g: 'f' },
  { k: 'sollievo',       l: 'Sollievo',       e: '', c: '#6CCBA5', pos: true,  g: 'm' },
  { k: 'desiderio',      l: 'Desiderio',      e: '', c: '#E0457B', pos: null,  g: 'm' },
  { k: 'nostalgia',      l: 'Nostalgia',      e: '', c: '#9C8FD6', pos: false, g: 'f' },
  { k: 'preoccupazione', l: 'Preoccupazione', e: '', c: '#B07CE8', pos: false, g: 'f' },
  { k: 'insicurezza',    l: 'Insicurezza',    e: '', c: '#7C8DB5', pos: false, g: 'f' },
  { k: 'disagio',        l: 'Disagio',        e: '', c: '#C98A6B', pos: false, g: 'm' },
  { k: 'delusione',      l: 'Delusione',      e: '', c: '#7D8896', pos: false, g: 'f' },
  { k: 'spavento',       l: 'Spavento',       e: '', c: '#E8745B', pos: false, g: 'm' },
];
const EMO_MAP = Object.fromEntries(EMOZIONI.map(e => [e.k, e]));
/** Simbolo di un'emozione: l'emoji se c'e', altrimenti un pallino del suo colore */
const iconaEmo = em => em.e || `<i class="emo-p" style="--c:${em.c}"></i>`;

/* Lessico: radice = la parola inizia così; "parola$" = parola esatta;
   con uno spazio = frase (cercata nel testo normalizzato). */
const LESSICO = {
  felicita: ['felic', 'contento$', 'contenta$', 'contenti$', 'contente$', 'allegr', 'gioia$', 'gioios', 'sorris', 'sorrid',
    'risate', 'ridere$', 'bellissim', 'fantastic', 'stupend', 'meravigli', 'splendid', 'divertit', 'divertent',
    'spensierat', 'evviva$', 'che bello', 'che bella', 'giornata bella', 'bella giornata', 'abbiamo riso', 'ho riso',
    'riso tantissimo', 'riso un sacco', 'mi sono divertit', 'bella serata', 'serata bella', 'andata bene', 'andato bene', 'sto bene'],
  serenita: ['seren', 'tranquill', 'rilassat', 'rilassant', 'relax', 'calma$', 'calmo$', 'pace$', 'leggerezz',
    'leggero$', 'leggera$', 'riposat', 'quiete$', 'armonia$', 'equilibri', 'in pace', 'con calma', 'lentezza'],
  gratitudine: ['grato$', 'grata$', 'grati$', 'grate$', 'gratitudin', 'grazie$', 'ringrazi', 'riconoscent', 'fortunat',
    'che fortuna', 'apprezz'],
  amore: ['amore$', 'amo$', 'innamor', 'abbracc', 'bacio$', 'baci$', 'baciat', 'coccol', 'tenerezz', 'affett',
    'ti voglio bene', 'vi voglio bene', 'le voglio bene', 'gli voglio bene', 'ti amo', 'mi ama'],
  entusiasmo: ['entusias', 'gasat', 'carichissim', 'eccitat', 'emozionat', 'figata$', 'adrenalin', 'euforic', 'motivat',
    'non vedo l ora', 'che figata', 'carico a mille', 'carica a mille'],
  orgoglio: ['orgogli', 'fiero$', 'fiera$', 'fieri$', 'soddisfatt', 'soddisfazion', 'traguard', 'successo$', 'vittori',
    'ce l ho fatta', 'ce l abbiamo fatta', 'ci sono riuscit', 'sono riuscit', 'promoss', 'superato l esame'],
  malinconia: ['malincon', 'nostalgi', 'rimpiant', 'rimpiang', 'vuoto$', 'grigio$', 'grigia$', 'mi manc', 'mi mancan',
    'mi e mancat', 'ci manc', 'senso di vuoto', 'vuoto dentro', 'come una volta', 'non c e piu', 'pensieros'],
  tristezza: ['trist', 'piang', 'pianto$', 'lacrim', 'infelic', 'delus', 'abbattut', 'depress', 'dolore$', 'soffr',
    'sofferen', 'scoraggi', 'pesant', 'giu di morale', 'mi sento giu', 'sono giu', 'a terra', 'cuore spezzato', 'avvilit',
    'inutil', 'andata male', 'andato male', 'giornata no', 'un disastro'],
  ansia: ['ansia$', 'ansie$', 'ansios', 'agitat', 'agitazion', 'preoccup', 'paura$', 'paure$', 'panico$', 'teso$', 'tesa$',
    'tension', 'nervos', 'insicur', 'angosci', 'timore$', 'rimugin', 'inquiet', 'ossession', 'attacco di panico',
    'mi frulla', 'cuore a mille', 'non riesco a smettere di pensare', 'nodo allo stomaco', 'nodo in gola'],
  stress: ['stress', 'pressione$', 'scadenz', 'sovraccaric', 'oberat', 'caos$', 'caotic', 'frenetic', 'sommers',
    'sotto pressione', 'troppe cose', 'troppo lavoro', 'non ce la faccio', 'di corsa', 'mille cose'],
  rabbia: ['arrabbi', 'rabbia$', 'incazz', 'furios', 'furia$', 'irritat', 'fastidio$', 'odio$', 'odiato$', 'litig',
    'frustra', 'insopportabil', 'mi da fastidio', 'che palle', 'mi ha fatto girare'],
  stanchezza: ['stanc', 'esaust', 'sfinit', 'sonno$', 'assonnat', 'spossat', 'distrutt', 'insonnia', 'fiacc',
    'a pezzi', 'senza energie', 'senza forze', 'non ho dormito', 'dormito male', 'zero energie'],
  solitudine: ['solitud', 'isolat', 'abbandon', 'emarginat', 'escluso$', 'esclusa$', 'mi sento sol', 'sentirmi sol',
    'nessuno mi', 'nessuno con cui', 'da solo tutto', 'da sola tutto', 'mi sono sentit sol'],
};

const NEGAZIONI = new Set(['non', 'mai', 'niente', 'nessun', 'nessuna', 'nessuno', 'senza', 'nemmeno', 'neanche', 'neppure']);

const STOP = new Set(`a ad al allo ai agli all alla alle con col coi da dal dallo dai dagli dall dalla dalle di del dello dei
degli dell della delle in nel nello nei negli nell nella nelle su sul sullo sui sugli sull sulla sulle per tra fra il lo la i
gli le l un uno una e ed o ma se perche anche come dove quando che chi cui non piu meno molto molta molti molte poco tanto
tanta tanti troppo tutto tutti tutta tutte questo questa questi queste quello quella quelli quelle io tu lui lei noi voi loro
mi ti si ci vi me te mio mia miei mie tuo tua tuoi tue suo sua suoi sue nostro nostra nostri nostre vostro vostra sono sei
siamo siete era ero eri erano eravamo stato stata stati state essere ho hai ha abbiamo avete hanno avuto avere aveva avevo
avevamo fatto fatta fatti fare faccio fai fa facciamo poi gia ancora oggi ieri domani sempre mai pero quindi allora cosi qui
qua li dopo prima ora adesso sto stai sta stiamo stanno stare po cosa cose solo ne va vado vai andato andata andati andate
andare bene male giorno giorni giornata volta volte dire detto detta alcuni alcune qualche ogni altro altra altri altre stesso
stessa proprio davvero forse invece mentre sembra tipo comunque insomma pure circa fino verso sopra sotto dentro fuori quale
quali quanto quanta quanti qualcosa niente nulla nessuno sia siano fosse sarebbe sara saro avrei vorrei voglio posso puo
possiamo devo deve dobbiamo dovrei potrei anno anni mese mesi settimana sera mattina pomeriggio notte stamattina stasera
stanotte oggi perche quel quei degli dalle sulle nelle tutta tutto bello bella brutto brutta momento momenti ancora sempre
abbastanza veramente tantissimo pochissimo parecchio dire cioe ecco okay ciao essere stati stata dato data dati preso presa
messo messa visto vista venuto venuta uscito uscita tornato tornata arrivato arrivata trovato trovata casa senza fine tutte tutti dopo prima dove quando`.split(/\s+/).filter(Boolean));

function normalizza(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, ' ');
}
function tokens(t) { return normalizza(t).split(/[^a-z0-9]+/).filter(Boolean); }

/* Lessico pre-elaborato */
const _LESSICO = Object.entries(LESSICO).map(([k, lista]) => ({
  k,
  radici: lista.filter(w => !w.includes(' ') && !w.endsWith('$')),
  esatte: new Set(lista.filter(w => w.endsWith('$')).map(w => w.slice(0, -1))),
  frasi: lista.filter(w => w.includes(' ')),
}));

/** Conta le parole emotive nel testo: { malinconia: 2, stanchezza: 1, ... } */
function analizzaTesto(testo) {
  const out = {};
  if (!testo || !testo.trim()) return out;
  const tk = tokens(testo);
  const piatto = ' ' + tk.join(' ') + ' ';
  for (const L of _LESSICO) {
    let n = 0;
    for (const f of L.frasi) {
      let i = piatto.indexOf(' ' + f);
      while (i !== -1) { n++; i = piatto.indexOf(' ' + f, i + f.length); }
    }
    for (let i = 0; i < tk.length; i++) {
      const t = tk[i];
      if (L.esatte.has(t) || L.radici.some(r => t.startsWith(r))) {
        const negata = NEGAZIONI.has(tk[i - 1]) || NEGAZIONI.has(tk[i - 2]);
        if (!negata) n++;
      }
    }
    if (n) out[L.k] = n;
  }
  return out;
}

function eParolaEmotiva(t) {
  return _LESSICO.some(L => L.esatte.has(t) || L.radici.some(r => t.startsWith(r)));
}

function testoVoce(e) {
  return [e.title, e.text, e.highlights && e.highlights.bello, e.highlights && e.highlights.brutto].filter(Boolean).join('. ');
}

const _memoProfilo = new Map();
/** Profilo emotivo di una voce: emozioni scelte (peso 2) + riconosciute nel testo (peso 1, max 3 per emozione) */
function profiloVoce(e) {
  const chiave = e.id + ':' + (e.updated || e.created || 0);
  const m = _memoProfilo.get(e.id);
  if (m && m.chiave === chiave) return m.p;
  const p = {};
  for (const k of (e.emotions || [])) p[k] = (p[k] || 0) + 2;
  if (e.emoClaude && typeof e.emoClaude === 'object') {
    // letta da Claude: intensita' 1-5 per emozione (sostituisce il riconoscimento a parole)
    for (const k in e.emoClaude) if (EMO_MAP[k]) p[k] = (p[k] || 0) + 0.6 * Math.max(0, Math.min(5, +e.emoClaude[k] || 0));
  } else {
    const t = analizzaTesto(testoVoce(e));
    for (const k in t) p[k] = (p[k] || 0) + Math.min(t[k], 3);
  }
  _memoProfilo.set(e.id, { chiave, p });
  return p;
}

/** Umore 1–5: quello scelto, altrimenti stimato dal testo (null se non si capisce) */
function umoreVoce(e) {
  if (e.mood) return e.mood;
  const p = profiloVoce(e);
  let pos = 0, neg = 0;
  for (const k in p) { const em = EMO_MAP[k]; if (!em) continue; if (em.pos) pos += p[k]; else if (em.pos === false) neg += p[k]; }
  if (pos + neg === 0) return null;
  return Math.max(1, Math.min(5, 3 + 2 * (pos - neg) / (pos + neg + 1)));
}

/** Emozioni da suggerire mentre si scrive (le 3 più forti non ancora scelte) */
function suggerisciEmozioni(testo, scelte) {
  const t = analizzaTesto(testo);
  return Object.entries(t).filter(([k]) => !scelte.includes(k)).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
}

function paroleChiave(testo) {
  return [...new Set(tokens(testo).filter(t => t.length >= 4 && !STOP.has(t) && !/^\d+$/.test(t) && !eParolaEmotiva(t)))];
}

/** Parole che tornano nei giorni belli (umore ≥4) e in quelli difficili (≤2) */
function paroleGiorni(voci) {
  const buoni = new Map(), duri = new Map();
  let nb = 0, nd = 0;
  for (const e of voci) {
    const u = umoreVoce(e);
    if (u == null) continue;
    let dest = null;
    if (u >= 4) { dest = buoni; nb++; } else if (u <= 2) { dest = duri; nd++; }
    if (!dest) continue;
    for (const w of paroleChiave(testoVoce(e))) dest.set(w, (dest.get(w) || 0) + 1);
  }
  const top = (a, b, na, nb2) => [...a].filter(([w, c]) => c >= 2 && c / (na || 1) > ((b.get(w) || 0) / (nb2 || 1)) * 1.3)
    .sort((x, y) => y[1] - x[1]).slice(0, 10);
  return { buoni: top(buoni, duri, nb, nd), duri: top(duri, buoni, nd, nb), nb, nd };
}

/* ---------- "Cosa ho notato" ---------- */
const _MESI_A = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const _GIORNI_A = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];

function _meseLabel(ym, conAnno) {
  const [y, m] = ym.split('-').map(Number);
  return _MESI_A[m - 1] + (conAnno ? ' ' + y : '');
}
function _meseDopo(ym) {
  let [y, m] = ym.split('-').map(Number);
  m++; if (m > 12) { m = 1; y++; }
  return y + '-' + String(m).padStart(2, '0');
}
const _media = a => a.reduce((s, x) => s + x, 0) / a.length;
const _num = (x, d = 1) => x.toFixed(d).replace('.', ',');

function cosaHoNotato(voci) {
  const out = [];
  if (voci.length < 5) {
    return [{ ico: '🌱', t: `Ho bisogno di qualche voce in più per capire come stai (ne hai scritte ${voci.length}). Continua a scrivere: più racconti, più ti so dire.` }];
  }
  const annoCorrente = new Date().getFullYear();

  // 1) Mesi in cui un'emozione è molto sopra la media del periodo
  const perMese = new Map();
  for (const e of voci) {
    const ym = e.date.slice(0, 7);
    if (!perMese.has(ym)) perMese.set(ym, []);
    perMese.get(ym).push(e);
  }
  const tot = {}; let totW = 0;
  for (const e of voci) { const p = profiloVoce(e); for (const k in p) { tot[k] = (tot[k] || 0) + p[k]; totW += p[k]; } }
  const mesi = [...perMese.keys()].sort();
  const anniDiversi = new Set(mesi.map(m => m.slice(0, 4))).size > 1 || (mesi.length && +mesi[0].slice(0, 4) !== annoCorrente);
  const segnalati = [];
  if (totW > 0 && mesi.length >= 2) {
    for (const ym of mesi) {
      const lista = perMese.get(ym);
      if (lista.length < 3) continue;
      const pm = {}; let w = 0;
      for (const e of lista) { const p = profiloVoce(e); for (const k in p) { pm[k] = (pm[k] || 0) + p[k]; w += p[k]; } }
      if (!w) continue;
      let best = null;
      for (const k in pm) {
        const quota = pm[k] / w, base = tot[k] / totW;
        const lift = quota / base;
        if (pm[k] >= 3 && quota - base >= 0.07 && lift >= 1.45 && (!best || lift > best.lift)) best = { ym, k, lift, quota };
      }
      if (best) segnalati.push(best);
    }
    // unisci mesi consecutivi con la stessa emozione
    const gruppi = [];
    for (const s of segnalati) {
      const g = gruppi[gruppi.length - 1];
      if (g && g.k === s.k && _meseDopo(g.fine) === s.ym) { g.fine = s.ym; g.lift = Math.max(g.lift, s.lift); }
      else gruppi.push({ k: s.k, inizio: s.ym, fine: s.ym, lift: s.lift });
    }
    gruppi.sort((a, b) => b.lift - a.lift).slice(0, 4).sort((a, b) => a.inizio.localeCompare(b.inizio)).forEach(g => {
      const em = EMO_MAP[g.k];
      const conAnno = anniDiversi;
      const quando = g.inizio === g.fine
        ? `A ${_meseLabel(g.inizio, conAnno)}`
        : `Tra ${_meseLabel(g.inizio, conAnno && g.inizio.slice(0, 4) !== g.fine.slice(0, 4))} e ${_meseLabel(g.fine, conAnno)}`;
      const verbo = em.g === 'm' ? 'c’è stato più' : 'c’è stata più';
      out.push({ ico: iconaEmo(em), t: `${quando} ${verbo} <b>${em.l.toLowerCase()}</b> del solito.`, c: em.c });
    });
  }

  // 2) Mese più luminoso / più pesante
  const umMese = mesi.map(ym => {
    const u = perMese.get(ym).map(umoreVoce).filter(x => x != null);
    return { ym, n: u.length, m: u.length ? _media(u) : null };
  }).filter(x => x.n >= 3);
  if (umMese.length >= 3) {
    const ord = [...umMese].sort((a, b) => b.m - a.m);
    const top = ord[0], giu = ord[ord.length - 1];
    if (top.m - giu.m >= 0.4) {
      out.push({ ico: '☀️', t: `Il mese più luminoso è stato <b>${_meseLabel(top.ym, anniDiversi)}</b> (umore medio ${_num(top.m)} su 5).`, c: '#FFC857' });
      out.push({ ico: '🌙', t: `Il mese più pesante è stato <b>${_meseLabel(giu.ym, anniDiversi)}</b> (umore medio ${_num(giu.m)}).`, c: '#7F8FD6' });
    }
  }

  // 3) Giorno della settimana
  const perGiorno = Array.from({ length: 7 }, () => []);
  for (const e of voci) { const u = umoreVoce(e); if (u != null) perGiorno[new Date(e.date + 'T12:00').getDay()].push(u); }
  const gm = perGiorno.map((a, i) => ({ i, n: a.length, m: a.length ? _media(a) : null })).filter(x => x.n >= 3);
  if (gm.length >= 4) {
    const ord = [...gm].sort((a, b) => b.m - a.m);
    if (ord[0].m - ord[ord.length - 1].m >= 0.5) {
      out.push({ ico: '📅', t: `Di solito stai meglio di <b>${_GIORNI_A[ord[0].i]}</b> e un po’ peggio di <b>${_GIORNI_A[ord[ord.length - 1].i]}</b>.`, c: '#FF8FAB' });
    }
  }

  // 4) Tendenza: ultimi 30 giorni contro i 30 precedenti
  const oggi = new Date(); oggi.setHours(12, 0, 0, 0);
  const g30 = new Date(oggi); g30.setDate(g30.getDate() - 30);
  const g60 = new Date(oggi); g60.setDate(g60.getDate() - 60);
  const rec = [], prec = [];
  for (const e of voci) {
    const d = new Date(e.date + 'T12:00'), u = umoreVoce(e);
    if (u == null) continue;
    if (d > g30) rec.push(u); else if (d > g60) prec.push(u);
  }
  if (rec.length >= 4 && prec.length >= 4) {
    const diff = _media(rec) - _media(prec);
    if (diff >= 0.35) out.push({ ico: '📈', t: `Nell’ultimo mese l’umore è <b>migliorato</b> rispetto al mese prima (da ${_num(_media(prec))} a ${_num(_media(rec))}).`, c: '#3FC59B' });
    else if (diff <= -0.35) out.push({ ico: '📉', t: `Nell’ultimo mese l’umore è stato <b>più basso</b> del mese prima (da ${_num(_media(prec))} a ${_num(_media(rec))}). Trattati con gentilezza.`, c: '#7F8FD6' });
  }

  // 5) Emozione che ti accompagna di più
  const ordTot = Object.entries(tot).sort((a, b) => b[1] - a[1]);
  if (ordTot.length) {
    const em = EMO_MAP[ordTot[0][0]];
    out.push({ ico: iconaEmo(em), t: `In questo periodo l’emozione che torna più spesso è <b>${em.l.toLowerCase()}</b>.`, c: em.c });
  }

  return out.length ? out : [{ ico: '🌿', t: 'Per ora il tuo umore è stato abbastanza stabile: nessun periodo si distingue dagli altri.' }];
}

/* =========================================================
   La giornata in una frase (tutto sul dispositivo, nessun servizio esterno)
   Divide il testo in pezzi (frasi e "però / poi / alla fine…"), guarda se ogni pezzo è
   positivo o negativo, di cosa parla (lavoro, amici, famiglia…) e con chi, poi compone una frase.
   ========================================================= */
const TEMI_FRASE = [
  { k: 'lavoro', p: 'al lavoro', r: ['lavor', 'ufficio', 'riunion', 'collegh', 'capo$', 'client', 'progett', 'presentazion', 'call$', 'meeting', 'turno$', 'trasfert'] },
  { k: 'studio', p: 'con lo studio', r: ['studi', 'esam', 'universit', 'lezion', 'tesi$', 'professor'] },
  { k: 'amici', p: 'con gli amici', r: ['amic', 'aperitiv', 'festa$', 'compleann', 'serata con', 'sono uscit', 'siamo uscit'] },
  { k: 'famiglia', p: 'in famiglia', r: ['mamma', 'papa$', 'genitor', 'fratell', 'sorell', 'nonn', 'famiglia', 'cugin', 'zia$', 'zio$'] },
  { k: 'amore', p: 'in amore', r: ['fidanzat', 'appuntament', 'innamor', 'bacio$', 'baciat', 'la mia ragazza', 'il mio ragazzo'] },
  { k: 'salute', p: 'con la salute', r: ['medic', 'mal di', 'febbre', 'ospedal', 'visita$', 'influenz', 'raffreddor'] },
  { k: 'sport', p: 'con lo sport', r: ['palestr', 'corsa$', 'correre', 'allenament', 'calcio', 'nuot', 'bici$', 'yoga', 'partita$'] },
  { k: 'fuori', p: 'all’aria aperta', r: ['mare$', 'montagn', 'lago$', 'passeggiat', 'parco$', 'camminat', 'spiaggia', 'natura$'] },
  { k: 'viaggio', p: 'in viaggio', r: ['viaggi', 'treno', 'aereo', 'vacanz', 'aeroporto'] },
  { k: 'casa', p: 'a casa', r: ['a casa', 'in casa', 'pulizi', 'trasloc', 'divano', 'cucinat'] },
];
const _NON_NOMI = new Set(['Però', 'Poi', 'Oggi', 'Ieri', 'Domani', 'Stasera', 'Stamattina', 'Dio', 'Madonna', 'Natale', 'Pasqua', 'Ma', 'E', 'Che', 'Non', 'Mi', 'Ho', 'Sono', 'La', 'Il', 'Lo', 'Le', 'Gli', 'Un', 'Una', 'In', 'Alla', 'Al', 'Per', 'Con', 'Quando', 'Anche', 'Comunque', 'Insomma', 'Alla']);
const _CONNETTIVI = /\s(?=(?:però|ma|poi|invece|alla fine|per fortuna|fortunatamente|dopo|nel pomeriggio|la sera|stasera)\s)/i;

function _temiDi(testo) {
  const tk = tokens(testo), piatto = ' ' + tk.join(' ') + ' ';
  const out = [];
  for (const T of TEMI_FRASE) {
    const ok = T.r.some(r => r.includes(' ') ? piatto.includes(' ' + r) : r.endsWith('$') ? tk.includes(r.slice(0, -1)) : tk.some(t => t.startsWith(r)));
    if (ok) out.push(T);
  }
  return out;
}
function _nomiDi(testo) {
  const nomi = [];
  for (const frase of String(testo).split(/[.!?\n]+/)) {
    const parole = frase.trim().split(/[\s,;:()"“”]+/);
    parole.forEach((p, i) => {
      if (i === 0 || !/^[A-ZÀ-Ý][a-zà-ÿ]{2,}$/.test(p) || _NON_NOMI.has(p)) return;
      if (_MESI_A.includes(p.toLowerCase()) || _GIORNI_A.includes(p.toLowerCase())) return;
      if (!nomi.includes(p)) nomi.push(p);
    });
  }
  return nomi.slice(0, 3);
}
function _valenza(testo) {
  const a = analizzaTesto(testo);
  let pos = 0, neg = 0, top = null, topN = 0;
  for (const k in a) {
    const em = EMO_MAP[k]; if (!em) continue;
    if (em.pos) pos += a[k]; else if (em.pos === false) neg += a[k];
    if (a[k] > topN) { top = k; topN = a[k]; }
  }
  return { v: pos - neg, pos, neg, a, top };
}
const _APERTURA_POS = { felicita: 'Una bella giornata', serenita: 'Una giornata serena', gratitudine: 'Una giornata piena di gratitudine', amore: 'Una giornata piena d’affetto', entusiasmo: 'Una giornata piena di entusiasmo', orgoglio: 'Una giornata di soddisfazioni' };
const _APERTURA_NEG = { tristezza: 'Una giornata pesante', malinconia: 'Una giornata malinconica', ansia: 'Una giornata piena di pensieri', stress: 'Una giornata di corsa', rabbia: 'Una giornata nervosa', stanchezza: 'Una giornata stancante', solitudine: 'Una giornata un po’ solitaria' };
const _CODA = { malinconia: 'un po’ di malinconia', tristezza: 'un velo di tristezza', ansia: 'qualche pensiero', stress: 'un po’ di stress', rabbia: 'un po’ di nervoso', stanchezza: 'tanta stanchezza', solitudine: 'un po’ di solitudine' };
const _conChi = nomi => nomi.length ? 'con ' + (nomi.length === 1 ? nomi[0] : nomi.slice(0, -1).join(', ') + ' e ' + nomi[nomi.length - 1]) : '';

/** voci: le pagine di un giorno. Ritorna { frase, umore (1-5 o null), emozioni: [chiavi più presenti] } */
function fraseGiorno(voci) {
  voci = (voci || []).filter(Boolean);
  if (!voci.length) return null;
  const testo = voci.map(testoVoce).filter(Boolean).join('. ');
  const pezzi = testo.split(/[.!?\n;]+/).flatMap(f => f.split(_CONNETTIVI)).map(s => s.trim()).filter(s => s.length > 2);
  const val = pezzi.map(p => ({ p, ...(_valenza(p)) }));
  const tot = _valenza(testo);
  const umoriDati = voci.map(v => v.mood).filter(Boolean);
  const umore = umoriDati.length ? umoriDati.reduce((s, x) => s + x, 0) / umoriDati.length : (typeof umoreVoce === 'function' ? (voci.map(umoreVoce).filter(x => x != null)[0] ?? null) : null);
  const emozioni = Object.entries(tot.a).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  for (const v of voci) for (const k of (v.emotions || [])) if (!emozioni.includes(k)) emozioni.push(k);

  let segnati = val.filter(x => x.v !== 0);
  // un'ultima riga negativa dopo una parte positiva è una "coda" (es. "mi manca un po' casa"): non cambia l'andamento
  let coda = null;
  if (segnati.length >= 3 && segnati[segnati.length - 1].v < 0 && segnati[segnati.length - 2].v > 0 && segnati.slice(0, -2).some(x => x.v < 0)) {
    coda = segnati[segnati.length - 1];
    segnati = segnati.slice(0, -1);
  }
  const primo = segnati[0], ultimo = segnati[segnati.length - 1];
  // persone e temi cercati in tutte le parti dello stesso segno (positive o negative)
  const dettaglio = (x, preferisciNomi) => {
    if (!x) return '';
    const testoSegno = segnati.filter(y => Math.sign(y.v) === Math.sign(x.v)).map(y => y.p).join('. ') || x.p;
    const nomi = _nomiDi(testoSegno), temi = _temiDi(testoSegno);
    if (preferisciNomi && nomi.length) return ' ' + _conChi(nomi);
    if (temi.length) return ' ' + temi[0].p;
    if (nomi.length) return ' ' + _conChi(nomi);
    return '';
  };
  let frase;
  if (primo && ultimo && primo !== ultimo && primo.v < 0 && ultimo.v > 0) {
    frase = `Partita in salita${dettaglio(primo)}, poi più leggera${dettaglio(ultimo, true)}`;
  } else if (primo && ultimo && primo !== ultimo && primo.v > 0 && ultimo.v < 0) {
    frase = `Iniziata bene${dettaglio(primo, true)}, poi si è fatta pesante${dettaglio(ultimo)}`;
  } else if (tot.v > 0 || (!segnati.length && umore >= 3.6)) {
    const posTop = emozioni.find(k => EMO_MAP[k] && EMO_MAP[k].pos);
    const best = segnati.slice().sort((a, b) => b.v - a.v)[0];
    frase = (_APERTURA_POS[posTop] || 'Una bella giornata') + (best ? dettaglio(best, true).replace(/^ (con|al|in|a|all)/, ', soprattutto $1') : '');
  } else if (tot.v < 0 || (!segnati.length && umore != null && umore <= 2.4)) {
    const negTop = emozioni.find(k => EMO_MAP[k] && EMO_MAP[k].pos === false);
    const worst = segnati.slice().sort((a, b) => a.v - b.v)[0];
    frase = (_APERTURA_NEG[negTop] || 'Una giornata pesante') + (worst ? dettaglio(worst).replace(/^ (con|al|in|a|all)/, ', soprattutto $1') : '');
  } else {
    const temi = _temiDi(testo);
    frase = temi.length >= 2 ? `Una giornata tranquilla, tra ${temi[0].k} e ${temi[1].k}` : temi.length ? `Una giornata tranquilla ${temi[0].p}` : '';
    if (!frase) {
      const prima = (voci[0].title || testo.split(/[.!?\n]+/)[0] || '').trim();
      frase = prima ? prima.charAt(0).toUpperCase() + prima.slice(1, 90) + (prima.length > 90 ? '…' : '') : 'Una giornata da ricordare';
    }
  }
  // coda: un'emozione negativa che resta alla fine di una giornata finita bene
  if (coda && coda.top && _CODA[coda.top]) frase += `; resta ${_CODA[coda.top]}`;
  else if (ultimo && ultimo.v < 0 && ultimo !== primo && tot.v > 0 && ultimo.top && _CODA[ultimo.top]) frase += `; resta ${_CODA[ultimo.top]}`;
  return { frase: frase.replace(/\s+/g, ' ').trim() + '.', umore, emozioni: emozioni.slice(0, 5) };
}
/** Etichetta breve per l'umore: "Serenità, un po' di stanchezza" */
function etichettaUmore(voci) {
  const r = fraseGiorno(voci);
  if (!r || !r.emozioni.length) return r && r.umore ? null : null;
  const pos = r.emozioni.find(k => EMO_MAP[k] && EMO_MAP[k].pos), neg = r.emozioni.find(k => EMO_MAP[k] && EMO_MAP[k].pos === false);
  const nome = k => EMO_MAP[k].l.toLowerCase();
  if (pos && neg) return `${EMO_MAP[pos].l}, un po’ di ${nome(neg)}`;
  return EMO_MAP[pos || neg].l;
}

/** La frase di una singola pagina (ricalcolata solo se la pagina cambia) */
const _memoFrase = new Map();
function fraseVoce(e) {
  const k = (e.updated || e.created || 0) + ':' + (e.text || '').length + ':' + (e.title || '');
  const m = _memoFrase.get(e.id);
  if (m && m.k === k) return m.r;
  const r = fraseGiorno([e]) || { frase: '', umore: null, emozioni: [] };
  _memoFrase.set(e.id, { k, r });
  return r;
}
