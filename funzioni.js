'use strict';
/* =========================================================
   Diario — funzioni aggiunte
   Svuotatesta: Dove lo senti? (F6), Smonta il pensiero (F3), Posso farci qualcosa? (F5)
   ========================================================= */

/* ---------- pagina a tutto schermo per i percorsi a passi ---------- */
function apriPagina(classe = '') {
  const p = document.createElement('div');
  p.className = 'fz-pagina ' + classe;
  p.setAttribute('role', 'dialog');
  p.setAttribute('aria-modal', 'true');
  document.body.appendChild(p);
  document.body.classList.add('fz-aperta');
  const chiudi = () => { p.remove(); if (!$('.fz-pagina')) document.body.classList.remove('fz-aperta'); };
  alUscita(chiudi);
  return { p, chiudi };
}
const frasiDi = testo => String(testo || '').replace(/([.!?…])\s+/g, '$1\n').split(/\n+/).map(s => s.trim()).filter(s => s.length > 8).slice(0, 10);

/* =========================================================
   F6 · Dove lo senti?
   ========================================================= */
const ZONE_CORPO = [['testa', 'Testa'], ['gola', 'Gola'], ['spalle', 'Spalle'], ['petto', 'Petto'], ['stomaco', 'Stomaco'], ['braccia', 'Braccia'], ['mani', 'Mani'], ['gambe', 'Gambe'], ['schiena', 'Schiena']];
const nomeZona = k => (ZONE_CORPO.find(z => z[0] === k) || [k, k])[1];
function htmlCorpo(scelte = []) {
  const on = k => scelte.includes(k) ? 'on' : '';
  return `<div class="vetro corpo-box"><h3>Dove la senti nel corpo?</h3><p class="corpo-sub">Tocca i punti in cui senti tensione. Puoi saltare.</p>
    <svg class="corpo" viewBox="0 0 120 222" role="group" aria-label="Sagoma del corpo">
      <circle data-z="testa" class="${on('testa')}" cx="60" cy="24" r="16"><title>Testa</title></circle>
      <rect data-z="gola" class="${on('gola')}" x="53" y="41" width="14" height="11" rx="4"><title>Gola</title></rect>
      <path data-z="spalle" class="${on('spalle')}" d="M26 60Q60 46 94 60L90 71Q60 61 30 71Z"><title>Spalle</title></path>
      <rect data-z="petto" class="${on('petto')}" x="37" y="72" width="46" height="34" rx="11"><title>Petto</title></rect>
      <rect data-z="stomaco" class="${on('stomaco')}" x="39" y="108" width="42" height="30" rx="11"><title>Stomaco</title></rect>
      <path data-z="braccia" class="${on('braccia')}" d="M25 66Q15 102 17 138H27Q27 104 35 75ZM95 66Q105 102 103 138H93Q93 104 85 75Z"><title>Braccia</title></path>
      <g data-z="mani" class="${on('mani')}"><circle cx="22" cy="146" r="7"/><circle cx="98" cy="146" r="7"/><title>Mani</title></g>
      <path data-z="gambe" class="${on('gambe')}" d="M41 141H58L56 214H44ZM62 141H79L76 214H64Z"><title>Gambe</title></path>
    </svg>
    <div class="chips small corpo-chips">${ZONE_CORPO.map(([k, l]) => `<button class="chip ${on(k)}" data-z="${k}">${l}</button>`).join('')}</div></div>`;
}
function collegaCorpo(el, cb) {
  const box = $('.corpo-box', el);
  if (!box) return;
  let scelte = $$('.corpo-chips .chip.on', box).map(c => c.dataset.z);
  box.addEventListener('click', ev => {
    const z = ev.target.closest('[data-z]');
    if (!z) return;
    const k = z.dataset.z;
    scelte = scelte.includes(k) ? scelte.filter(x => x !== k) : [...scelte, k];
    $$(`[data-z="${k}"]`, box).forEach(x => x.classList.toggle('on', scelte.includes(k)));
    cb(scelte);
  });
}

/* =========================================================
   F3 · Smonta il pensiero
   ========================================================= */
const TRAPPOLE = [
  { k: 'catastrofe', l: 'Catastrofizzare', d: 'Immagino subito il peggio', r: /disastr|terribil|catastrof|il peggio|rovinat|finita|non ce la far/i },
  { k: 'mente', l: 'Leggere nel pensiero', d: 'Do per scontato cosa pensano gli altri', r: /pensera|penseranno|pensa che|pensano che|si accorg|mi giudic|crede che|credono che/i },
  { k: 'tutto', l: 'Tutto o niente', d: 'O è perfetto o è un fallimento', r: /perfett|fallimento|completamente|del tutto|niente di|nulla di/i },
  { k: 'sempre', l: 'Generalizzare', d: 'Succede sempre, non cambierà mai', r: /\bsempre\b|\bmai\b|\btutti\b|\bnessuno\b|ogni volta/i },
  { k: 'futuro', l: 'Prevedere il futuro', d: 'So già come andrà a finire', r: /andra male|andrà male|sicuramente|di sicuro|so gia|so già|finira|finirà/i },
  { k: 'dovrei', l: 'I "dovrei"', d: 'Devo, dovrei, non posso sbagliare', r: /dovrei|\bdevo\b|non posso sbagli|avrei dovuto/i },
  { k: 'etichetta', l: 'Etichettarsi', d: 'Sono un fallito, sono inutile', r: /sono (un|una)? ?(fallit|inutil|stupid|incapac|disastro|idiot)|non valgo/i },
  { k: 'filtro', l: 'Vedere solo il negativo', d: 'Noto solo quello che è andato storto', r: /solo cose brutte|tutto storto|niente di buono|va tutto male/i },
];
function suggerisciTrappole(t) { return TRAPPOLE.filter(x => x.r.test(t || '')).map(x => x.k); }

function smontaPensiero(voce, fatto) {
  const { p, chiudi } = apriPagina('zona-calma-p');
  const s = Object.assign({ pensiero: '', trappole: [], pro: '', contro: '', amico: '', equilibrato: '' }, voce.smonta || {});
  const frasi = frasiDi(voce.text);
  let passo = 0;
  const PASSI = 5;
  function disegna() {
    const sugg = suggerisciTrappole(s.pensiero);
    const corpo = [
      () => `<p class="eyebrow">1 · Il pensiero</p><h2 class="display sm">Quale pensiero pesa di più?</h2>
        ${frasi.length ? `<p class="fz-aiuto">Toccane uno, oppure scrivilo con parole tue.</p><div class="fz-frasi">${frasi.map((f, i) => `<button class="fz-frase ${s.pensiero === f ? 'on' : ''}" data-frase="${i}">${esc(f)}</button>`).join('')}</div>` : ''}
        <textarea class="fz-area" data-k="pensiero" rows="3" placeholder="Il pensiero che torna…">${esc(s.pensiero)}</textarea>`,
      () => `<p class="eyebrow">2 · Le trappole del pensiero</p><h2 class="display sm">È una di queste?</h2>
        <p class="fz-aiuto">La mente a volte esagera. Riconoscerlo toglie forza al pensiero.${sugg.length ? ' Quelle con ✨ sembrano esserci.' : ''}</p>
        <div class="fz-trappole">${TRAPPOLE.map(t => `<button class="fz-trappola ${s.trappole.includes(t.k) ? 'on' : ''}" data-trap="${t.k}"><b>${sugg.includes(t.k) ? '✨ ' : ''}${t.l}</b><small>${t.d}</small></button>`).join('')}</div>`,
      () => `<p class="eyebrow">3 · Le prove</p><h2 class="display sm">Cosa dicono i fatti?</h2>
        <blockquote class="fz-cit">${esc(s.pensiero || 'Il tuo pensiero')}</blockquote>
        <label class="fz-lab">Cosa lo fa sembrare vero</label><textarea class="fz-area" data-k="pro" rows="3" placeholder="Fatti, non sensazioni…">${esc(s.pro)}</textarea>
        <label class="fz-lab">Cosa dice il contrario</label><textarea class="fz-area" data-k="contro" rows="3" placeholder="Volte in cui è andata diversamente, cose che non hai considerato…">${esc(s.contro)}</textarea>`,
      () => `<p class="eyebrow">4 · Un amico</p><h2 class="display sm">Cosa diresti a un amico che pensa questo?</h2>
        <p class="fz-aiuto">Spesso con gli altri siamo più gentili e più lucidi che con noi stessi.</p>
        <textarea class="fz-area" data-k="amico" rows="4" placeholder="Gli direi che…">${esc(s.amico)}</textarea>`,
      () => `<p class="eyebrow">5 · Un pensiero nuovo</p><h2 class="display sm">Prova a riscriverlo in modo più giusto</h2>
        <p class="fz-aiuto">Non per forza positivo: più equilibrato, più vicino ai fatti.</p>
        <textarea class="fz-area" data-k="equilibrato" rows="4" placeholder="Anche se…, so che…">${esc(s.equilibrato)}</textarea>`,
    ][passo]();
    p.innerHTML = `<div class="calma-sfondo"></div><div class="fz-dentro">
      <div class="fz-barra"><button class="icon-btn flat" data-az="chiudi" aria-label="Chiudi">${ICON.chiudi}</button><div class="fz-punti">${Array.from({ length: PASSI }, (_, i) => `<i class="${i <= passo ? 'on' : ''}"></i>`).join('')}</div><span style="width:42px"></span></div>
      <div class="fz-corpo">${corpo}</div>
      <div class="fz-nav">${passo ? '<button class="btn glass" data-az="prima">Indietro</button>' : '<span></span>'}<button class="btn white" data-az="dopo">${passo === PASSI - 1 ? 'Salva' : 'Avanti'}</button></div></div>`;
    $$('textarea', p).forEach(t => { autosize(t); t.addEventListener('input', () => { s[t.dataset.k] = t.value; autosize(t); }); });
  }
  p.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-az],[data-frase],[data-trap]');
    if (!b) return;
    if (b.dataset.frase != null) { s.pensiero = frasi[+b.dataset.frase]; s.trappole = [...new Set([...s.trappole, ...suggerisciTrappole(s.pensiero)])]; return disegna(); }
    if (b.dataset.trap) { const k = b.dataset.trap; s.trappole = s.trappole.includes(k) ? s.trappole.filter(x => x !== k) : [...s.trappole, k]; b.classList.toggle('on'); return; }
    const az = b.dataset.az;
    if (az === 'chiudi') return chiudi();
    if (az === 'prima') { passo--; return disegna(); }
    if (az === 'dopo') {
      if (passo === 0 && !s.pensiero.trim()) { toast('Scegli o scrivi il pensiero'); return; }
      if (passo < PASSI - 1) { passo++; return disegna(); }
      voce.smonta = Object.assign(s, { quando: Date.now() });
      await DB.put('dumps', voce);
      chiudi();
      toast('Pensiero smontato e salvato ✓');
      if (fatto) fatto();
    }
  });
  disegna();
}

/* =========================================================
   F5 · Posso farci qualcosa?
   ========================================================= */
function agirePensiero(voce, fatto) {
  const { p, chiudi } = apriPagina('zona-calma-p');
  const a = Object.assign({ preoccupazione: (voce.smonta && voce.smonta.pensiero) || frasiDi(voce.text)[0] || '', puo: null, passo: '', quando: spostaGiorni(oggiISO(), 1), fatto: false }, voce.agire || {});
  let fase = 'chi';
  function disegna() {
    let corpo, nav;
    if (fase === 'chi') {
      corpo = `<p class="eyebrow">La preoccupazione</p><h2 class="display sm">Di cosa sei preoccupato?</h2>
        <textarea class="fz-area" data-k="preoccupazione" rows="3" placeholder="In una frase…">${esc(a.preoccupazione)}</textarea>
        <h2 class="display sm" style="margin-top:26px">Puoi farci qualcosa?</h2>
        <div class="fz-scelte"><button class="fz-scelta" data-puo="si"><b>Sì</b><small>c’è qualcosa che posso fare</small></button><button class="fz-scelta" data-puo="no"><b>No</b><small>non dipende da me</small></button></div>`;
      nav = '<span></span>';
    } else if (fase === 'si') {
      corpo = `<p class="eyebrow">Un passo alla volta</p><h2 class="display sm">Qual è il primo piccolo passo?</h2>
        <p class="fz-aiuto">Piccolo davvero: una telefonata, una mail, dieci minuti su una cosa.</p>
        <textarea class="fz-area" data-k="passo" rows="3" placeholder="Farò…">${esc(a.passo)}</textarea>
        <label class="fz-lab">Quando?</label>
        <div class="fz-quando">${[['Oggi', oggiISO()], ['Domani', spostaGiorni(oggiISO(), 1)], ['Tra 3 giorni', spostaGiorni(oggiISO(), 3)]].map(([l, d]) => `<button class="chip ${a.quando === d ? 'on' : ''}" data-quando="${d}">${l}</button>`).join('')}<input type="date" data-k="quando" value="${a.quando}" min="${oggiISO()}"></div>
        <p class="fz-aiuto">Quel giorno lo ritrovi nella Home.</p>`;
      nav = `<button class="btn glass" data-az="indietro">Indietro</button><button class="btn white" data-az="salva">Salva il passo</button>`;
    } else {
      corpo = `<p class="eyebrow">Lasciala andare</p><h2 class="display sm">Non dipende da te. Puoi posarla.</h2>
        <div class="fz-foglia"><p>Immagina un ruscello con delle foglie che scorrono.</p><p>Metti la preoccupazione su una foglia: <b>${esc(a.preoccupazione || 'questa preoccupazione')}</b>.</p><p>Guardala allontanarsi con la corrente. Se torna, va bene: la rimetti su un’altra foglia.</p></div>
        <button class="btn glass block" data-az="respira">${ICON.respira} Respira un minuto</button>`;
      nav = `<button class="btn glass" data-az="indietro">Indietro</button><button class="btn white" data-az="salva">L’ho lasciata andare</button>`;
    }
    p.innerHTML = `<div class="calma-sfondo"></div><div class="fz-dentro">
      <div class="fz-barra"><button class="icon-btn flat" data-az="chiudi" aria-label="Chiudi">${ICON.chiudi}</button><b class="fz-titolo">Posso farci qualcosa?</b><span style="width:42px"></span></div>
      <div class="fz-corpo">${corpo}</div><div class="fz-nav">${nav}</div></div>`;
    $$('[data-k]', p).forEach(t => {
      if (t.tagName === 'TEXTAREA') autosize(t);
      t.addEventListener('input', () => { a[t.dataset.k] = t.value; if (t.tagName === 'TEXTAREA') autosize(t); if (t.dataset.k === 'quando') $$('[data-quando]', p).forEach(c => c.classList.toggle('on', c.dataset.quando === t.value)); });
    });
  }
  p.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-az],[data-puo],[data-quando]');
    if (!b) return;
    if (b.dataset.puo) { if (!a.preoccupazione.trim()) { toast('Scrivi prima la preoccupazione'); return; } a.puo = b.dataset.puo === 'si'; fase = a.puo ? 'si' : 'no'; return disegna(); }
    if (b.dataset.quando) { a.quando = b.dataset.quando; $('[data-k="quando"]', p).value = a.quando; $$('[data-quando]', p).forEach(c => c.classList.toggle('on', c === b)); return; }
    const az = b.dataset.az;
    if (az === 'chiudi') return chiudi();
    if (az === 'indietro') { fase = 'chi'; return disegna(); }
    if (az === 'respira') return respira();
    if (az === 'salva') {
      if (a.puo && !a.passo.trim()) { toast('Scrivi il primo passo'); return; }
      voce.agire = Object.assign(a, { creato: Date.now() });
      await DB.put('dumps', voce);
      chiudi();
      toast(a.puo ? `Fatto: lo ritrovi ${a.quando === oggiISO() ? 'oggi' : 'il ' + fmtData(a.quando, { giorno: false })} nella Home` : 'Lasciata andare 🍃');
      if (fatto) fatto();
    }
  });
  disegna();
}

/* ---------- promemoria dei passi nella Home (tutti i temi) ---------- */
function passiDaFare() {
  const oggi = oggiISO();
  return S.dumps.filter(d => d.agire && d.agire.puo && !d.agire.fatto && d.agire.quando && d.agire.quando <= oggi).sort((x, y) => x.agire.quando.localeCompare(y.agire.quando));
}
function htmlPromemoriaPassi() {
  const lista = passiDaFare();
  if (!lista.length) return '';
  return `<section class="card promemoria-passi"><small class="t-lab">Un piccolo passo per oggi</small>${lista.slice(0, 3).map(d => `
    <div class="pp-riga"><p>${esc(d.agire.passo)}</p><button class="btn sm primary" data-passo-fatto="${d.id}">Fatto</button></div>`).join('')}</section>`;
}
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-passo-fatto]');
  if (!b) return;
  const d = S.dumps.find(x => x.id === b.dataset.passoFatto);
  if (!d || !d.agire) return;
  d.agire.fatto = true; d.agire.fattoIl = Date.now();
  await DB.put('dumps', d);
  const riga = b.closest('.pp-riga'), box = b.closest('.promemoria-passi');
  if (riga) riga.remove();
  if (box && !$('.pp-riga', box)) box.remove();
  toast('Bravo: un passo fatto 💪');
});

/** Riepilogo di quello che c'è in un pensiero dell'archivio (corpo, pensiero smontato, passo) */
function htmlExtraPensiero(d) {
  const parti = [];
  if (d.corpo && d.corpo.length) parti.push(`<p class="av-extra"><b>Nel corpo:</b> ${d.corpo.map(nomeZona).join(', ').toLowerCase()}</p>`);
  if (d.smonta && d.smonta.pensiero) parti.push(`<div class="av-extra"><b>Pensiero smontato:</b> “${esc(d.smonta.pensiero)}”${d.smonta.trappole && d.smonta.trappole.length ? `<br><small>Trappole: ${d.smonta.trappole.map(k => (TRAPPOLE.find(t => t.k === k) || {}).l).filter(Boolean).join(', ')}</small>` : ''}${d.smonta.equilibrato ? `<br>→ <i>${esc(d.smonta.equilibrato)}</i>` : ''}</div>`);
  if (d.agire) parti.push(`<p class="av-extra"><b>${d.agire.puo ? (d.agire.fatto ? '✓ Passo fatto:' : 'Passo da fare:') : 'Lasciata andare:'}</b> ${esc(d.agire.puo ? d.agire.passo : d.agire.preoccupazione)}</p>`);
  return parti.join('');
}

/* =========================================================
   F8 · Griglia dell'umore: energia (alta/bassa) × piacevole/spiacevole, 100 parole
   ========================================================= */
const SENTIRE = {
  rosso: { l: 'Energia alta · spiacevole', c: '#FF6B6B', p: ['Ansia', 'Rabbia', 'Frustrazione', 'Agitazione', 'Paura', 'Nervosismo', 'Irritazione', 'Pressione', 'Panico', 'Gelosia', 'Preoccupazione', 'Tensione', 'Inquietudine', 'Impazienza', 'Fastidio', 'Stress', 'Allarme', 'Imbarazzo', 'Vergogna', 'Senso di colpa', 'Rancore', 'Disgusto', 'Confusione', 'Insicurezza', 'Sopraffazione'] },
  giallo: { l: 'Energia alta · piacevole', c: '#FFC845', p: ['Entusiasmo', 'Gioia', 'Euforia', 'Eccitazione', 'Allegria', 'Orgoglio', 'Speranza', 'Ispirazione', 'Sorpresa', 'Divertimento', 'Energia', 'Motivazione', 'Fiducia in me', 'Curiosità', 'Passione', 'Felicità', 'Spensieratezza', 'Carica', 'Ottimismo', 'Stupore', 'Meraviglia', 'Soddisfazione', 'Voglia di fare', 'Complicità', 'Leggerezza'] },
  blu: { l: 'Energia bassa · spiacevole', c: '#6C8CFF', p: ['Tristezza', 'Stanchezza', 'Delusione', 'Solitudine', 'Noia', 'Vuoto', 'Malinconia', 'Scoraggiamento', 'Nostalgia', 'Apatia', 'Esaurimento', 'Rassegnazione', 'Abbattimento', 'Sconforto', 'Pesantezza', 'Demotivazione', 'Distacco', 'Amarezza', 'Rimpianto', 'Inadeguatezza', 'Smarrimento', 'Fragilità', 'Svogliatezza', 'Isolamento', 'Tedio'] },
  verde: { l: 'Energia bassa · piacevole', c: '#3FC59B', p: ['Calma', 'Serenità', 'Sollievo', 'Gratitudine', 'Tenerezza', 'Pace', 'Appagamento', 'Fiducia', 'Rilassatezza', 'Sicurezza', 'Contentezza', 'Equilibrio', 'Quiete', 'Accoglienza', 'Affetto', 'Benessere', 'Compassione', 'Riposo', 'Tranquillità', 'Armonia', 'Presenza', 'Dolcezza', 'Comprensione', 'Conforto', 'Distensione'] },
};
function htmlSentire(s) {
  const q = s && s.q;
  return `<section class="sentire"><h3 class="ed-label">Più precisamente? <small>energia e piacevolezza</small></h3>
    <div class="sentire-griglia">${['rosso', 'giallo', 'blu', 'verde'].map(k => `<button class="sq ${k} ${q === k ? 'on' : ''}" data-sq="${k}" style="--sc:${SENTIRE[k].c}"><span>${SENTIRE[k].l}</span>${q === k && s.parola ? `<b>${esc(s.parola)}</b>` : ''}</button>`).join('')}</div>
    <div class="chips small sentire-parole ${q ? '' : 'hidden'}" id="sentire-parole">${q ? SENTIRE[q].p.map(p => `<button class="chip ${s.parola === p ? 'on' : ''}" data-parola="${esc(p)}" style="--cc:${SENTIRE[q].c}">${p}</button>`).join('') : ''}</div></section>`;
}
function htmlSentirePill(e) {
  const s = e.sentire;
  return s && s.parola && SENTIRE[s.q] ? `<span class="sentire-pill" style="--sc:${SENTIRE[s.q].c}">${esc(s.parola)}</span>` : '';
}

/* =========================================================
   F9 · Persone, luoghi, attività
   ========================================================= */
const ATTIVITA_BASE = ['Lavoro', 'Studio', 'Sport', 'Amici', 'Famiglia', 'Amore', 'Natura', 'Mare', 'Lettura', 'Musica', 'Cucina', 'Viaggio', 'Relax', 'Film e serie', 'Uscita', 'Casa'];
function attivitaNote() {
  const viste = new Map();
  for (const e of S.entries) for (const a of (e.attivita || [])) viste.set(a, (viste.get(a) || 0) + 1);
  return [...new Set([...ATTIVITA_BASE, ...[...viste.keys()]])];
}
function personeNote() {
  const viste = new Map();
  for (const e of S.entries) for (const p of (e.persone || [])) viste.set(p, (viste.get(p) || 0) + 1);
  return [...viste.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
function htmlChiCosa(v) {
  const att = v.attivita || [], per = v.persone || [];
  const note = personeNote().filter(p => !per.includes(p)).slice(0, 10);
  return `<section class="chicosa"><h3 class="ed-label">Cosa hai fatto?</h3>
    <div class="chips small" id="ed-att">${attivitaNote().map(a => `<button class="chip ${att.includes(a) ? 'on' : ''}" data-att="${esc(a)}">${esc(a)}</button>`).join('')}<button class="chip" data-att-nuova>+ altra</button></div>
    <h3 class="ed-label" style="margin-top:14px">Con chi?</h3>
    <div class="chips small" id="ed-per">${per.map(p => `<button class="chip on" data-per="${esc(p)}">${esc(p)} ✕</button>`).join('')}${note.map(p => `<button class="chip" data-per="${esc(p)}">+ ${esc(p)}</button>`).join('')}</div>
    <div class="pill-input per-input"><span>👤</span><input id="ed-per-in" placeholder="Aggiungi una persona e premi Invio" maxlength="40"></div></section>`;
}
function htmlTagVoce(e) {
  const t = [...(e.energia ? ['energia ' + ENERGIE[e.energia - 1][1].toLowerCase()] : []), ...(e.persone || []).map(p => 'con ' + p), ...(e.attivita || []).map(a => a.toLowerCase())];
  const pill = htmlSentirePill(e);
  return t.length || pill ? `<div class="tag-voce">${pill}${t.map(x => `<span>${esc(x)}</span>`).join('')}</div>` : '';
}

/* =========================================================
   F11 · Spunti che cambiano (giorno, stagione, quello che hai scritto ieri)
   ========================================================= */
const SPUNTI_GENERALI = ['Cosa ti è rimasto addosso di oggi?', 'Qual è stato il momento più tuo, oggi?', 'Cosa ti ha sorpreso oggi?', 'Una cosa piccola che ti ha fatto bene.', 'Di cosa avevi bisogno oggi, e l’hai avuto?', 'Cosa vorresti ricordare di questa giornata tra un anno?', 'Chi hai incontrato oggi, e cosa ti ha lasciato?', 'Cosa ti ha dato energia, e cosa te l’ha tolta?'];
const SPUNTI_GIORNO = { 1: 'Com’è iniziata la settimana?', 3: 'Metà settimana: come stai davvero?', 5: 'Cosa ti porti via da questa settimana?', 6: 'Cosa hai fatto solo per te, oggi?', 0: 'Cosa vuoi lasciare andare prima di lunedì?' };
const SPUNTI_MESE = { 11: 'Cosa ti scalda, in questi giorni freddi?', 0: 'Cosa vorresti portarti in quest’anno nuovo?', 1: 'Cosa ti tiene compagnia in questo inverno?', 2: 'Cosa sta rinascendo, intorno a te o dentro?', 3: 'Cosa sta sbocciando in questo periodo?', 5: 'Cosa sa di estate, oggi?', 6: 'Che ricordo di quest’estate vuoi tenere?', 7: 'Cosa ti sta riposando, in questi giorni?', 8: 'Come stai ripartendo dopo l’estate?', 9: 'Cosa stai raccogliendo in questo autunno?', 10: 'Cosa ti fa compagnia nelle sere più lunghe?' };
function spuntiEditor(data) {
  const out = [];
  const d = parseDate(data || oggiISO());
  const ieri = vociDelGiorno(spostaGiorni(data || oggiISO(), -1));
  if (ieri.length) {
    const t = ieri.map(testoVoce).join('. ');
    const nomi = _nomiDi(t), temi = _temiDi(t);
    if (nomi.length) out.push(`Ieri parlavi di ${nomi[0]}: come sono andate le cose?`);
    if (temi.length) out.push(`Ieri scrivevi ${temi[0].p}: com’è andata a finire?`);
    const r = fraseGiorno(ieri);
    if (r && r.umore != null && r.umore <= 2.4) out.push('Ieri è stata una giornata pesante. Oggi come va?');
  }
  if (SPUNTI_GIORNO[d.getDay()]) out.push(SPUNTI_GIORNO[d.getDay()]);
  if (SPUNTI_MESE[d.getMonth()]) out.push(SPUNTI_MESE[d.getMonth()]);
  const n = Number((data || oggiISO()).replace(/-/g, ''));
  for (let i = 0; i < 3; i++) out.push(SPUNTI_GENERALI[(n + i) % SPUNTI_GENERALI.length]);
  return [...new Set(out)];
}

/* ---------- collegamento all'editor (chiamato da viewEditor) ---------- */
function htmlEditorExtra(v) { return htmlSentire(v.sentire) + htmlChiCosa(v); }
function collegaEditorExtra(el, v, salvaBozza) {
  v.attivita = v.attivita || []; v.persone = v.persone || [];
  const ridisegna = () => {
    const box = $('.sentire', el); if (box) box.outerHTML = htmlSentire(v.sentire);
    const cc = $('.chicosa', el); if (cc) cc.outerHTML = htmlChiCosa(v);
    collegaPersona();
  };
  const aggiungiPersona = nome => {
    nome = nome.trim().replace(/\s+/g, ' ');
    if (!nome) return;
    nome = nome.charAt(0).toUpperCase() + nome.slice(1);
    if (!v.persone.includes(nome)) v.persone.push(nome);
    salvaBozza(); ridisegna();
    const inp = $('#ed-per-in', el); if (inp) inp.focus();
  };
  function collegaPersona() {
    const inp = $('#ed-per-in', el);
    if (inp) inp.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ',') { ev.preventDefault(); aggiungiPersona(inp.value); } });
    if (inp) inp.addEventListener('blur', () => { if (inp.value.trim()) aggiungiPersona(inp.value); });
  }
  collegaPersona();
  el.addEventListener('click', ev => {
    const b = ev.target.closest('[data-sq],[data-parola],[data-att],[data-att-nuova],[data-per],[data-spunto-altro]');
    if (!b) return;
    if (b.dataset.sq) { const q = b.dataset.sq; v.sentire = v.sentire && v.sentire.q === q ? v.sentire : { q, parola: '' }; salvaBozza(); return ridisegna(); }
    if (b.dataset.parola) { v.sentire = { q: v.sentire.q, parola: v.sentire.parola === b.dataset.parola ? '' : b.dataset.parola }; salvaBozza(); return ridisegna(); }
    if (b.dataset.att) { const a = b.dataset.att; v.attivita = v.attivita.includes(a) ? v.attivita.filter(x => x !== a) : [...v.attivita, a]; b.classList.toggle('on'); salvaBozza(); return; }
    if (b.hasAttribute('data-att-nuova')) {
      const box = $('#ed-att', el);
      if ($('#ed-att-in', el)) return $('#ed-att-in', el).focus();
      b.insertAdjacentHTML('beforebegin', '<input id="ed-att-in" class="chip-input" placeholder="Attività…" maxlength="30">');
      const inp = $('#ed-att-in', el);
      inp.focus();
      const fatto = () => { const a = inp.value.trim(); if (a) { const k = a.charAt(0).toUpperCase() + a.slice(1); if (!v.attivita.includes(k)) v.attivita.push(k); salvaBozza(); } ridisegna(); };
      inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); fatto(); } });
      inp.addEventListener('blur', fatto);
      return;
    }
    if (b.dataset.per) { const p = b.dataset.per; v.persone = v.persone.includes(p) ? v.persone.filter(x => x !== p) : [...v.persone, p]; salvaBozza(); return ridisegna(); }
    if (b.hasAttribute('data-spunto-altro')) {
      const lista = spuntiEditor(v.date);
      const sp = $('#ed-spunto-t', el);
      const i = (lista.indexOf(sp.textContent) + 1) % lista.length;
      sp.textContent = lista[i];
      const ta = $('#ed-testo', el); if (ta && !ta.value) ta.placeholder = lista[i];
    }
  });
}
function htmlSpuntoEditor(v) {
  const s = spuntiEditor(v.date)[0];
  return `<div class="ed-spunto"><span>✨</span><p id="ed-spunto-t">${esc(s)}</p><button class="icon-btn flat" data-spunto-altro aria-label="Un altro spunto">↻</button></div>`;
}

/* =========================================================
   F1 · Diario dei sogni  (#sogni, #sogni/nuovo, #sogni/<id>)
   ========================================================= */
const TIPI_SOGNO = [['incubo', 'Incubo'], ['lucido', 'Lucido'], ['ricorrente', 'Ricorrente']];
/** Dove inizia l'analisi dentro un testo scritto tutto insieme: una riga che comincia con "Analisi", "Interpretazione",
 *  "Significato" (anche "Analisi del sogno"), oppure "Analisi:" / "Interpretazione:" in mezzo a una riga. */
function inizioAnalisi(testo) {
  const t = testo || '';
  const riga = /(^|\n)[ \t]*[-–—*#>•]*[ \t]*(?:l['’][ \t]*)?(analisi|interpretazione|significato)([ \t]+(del|dei)[ \t]+sogn[oi])?[ \t]*(:|[-–—]|\.|(?=\n)|$)/i.exec(t);
  const dentro = /\b(analisi|interpretazione)([ \t]+(del|dei)[ \t]+sogn[oi])?[ \t]*:/i.exec(t);
  const cand = [riga && { i: riga.index + riga[1].length, f: riga.index + riga[0].length }, dentro && { i: dentro.index, f: dentro.index + dentro[0].length }]
    .filter(c => c && c.i > 0 && t.slice(0, c.i).trim()).sort((a, b) => a.i - b.i);
  return cand[0] || analisiSenzaTitolo(t);
}
/* Analisi scritta senza "Analisi:": il punto da cui si inizia a ragionare sul sogno invece di raccontarlo */
const RAGIONA_FORTE = /\b(secondo me|penso che|credo che|mi sa che|significa|significherebbe|simboleggi\w*|rappresent\w*|mi ricorda|mi fa pensare|mi fa venire in mente|potrebbe (essere|significare|rappresentare|voler dire|indicare|riferirsi)|vuol dire|voglia dire|rispecchi\w*|riflett\w*|interpret\w*|legat[oaie] a|collegat[oaie] a|riferit[oaie] a|questo sogno|il sogno (è|e'|mi|parla|rappresenta|nasce|viene)|nella (vita reale|realtà|realta)|nella mia vita|in questo periodo|ultimamente|inconscio|subconscio|simbolo|simbolic\w*)\b/i;
const RAGIONA_DEBOLE = /\b(forse|probabilmente|perch[eé]|quindi|infatti|sicuramente|di sicuro)\b/i;
function analisiSenzaTitolo(t) {
  // 1) a paragrafi: il primo paragrafo racconta, uno dei successivi ragiona
  const par = []; const reP = /[^\n]+(?:\n(?!\s*\n)[^\n]+)*/g; let m;
  while ((m = reP.exec(t))) if (m[0].trim()) par.push({ i: m.index, s: m[0] });
  if (par.length >= 2 && !RAGIONA_FORTE.test(par[0].s)) {
    const k = par.findIndex((p, j) => j > 0 && RAGIONA_FORTE.test(p.s));
    if (k > 0) return { i: par[k].i, f: par[k].i, auto: true };
  }
  // 2) a frasi: da una frase in poi quasi tutto è ragionamento (almeno metà delle frasi rimaste)
  const fr = []; const reF = /[^.!?…\n]+[.!?…]*/g;
  while ((m = reF.exec(t))) if (m[0].trim()) fr.push({ i: m.index + (m[0].length - m[0].trimStart().length), s: m[0] });
  if (fr.length < 2) return null;
  for (let k = 1; k < fr.length; k++) {
    if (!RAGIONA_FORTE.test(fr[k].s)) continue;
    const coda = fr.slice(k), conRag = coda.filter(x => RAGIONA_FORTE.test(x.s) || RAGIONA_DEBOLE.test(x.s)).length;
    if (conRag / coda.length >= .5) return { i: fr[k].i, f: fr[k].i, auto: true };
  }
  return null;
}
/** Separa sogno e analisi nei sogni scritti prima che ci fosse il campo "Analisi" (una volta sola per sogno).
 *  Il testo com'era resta in `testoIntero`: dall'editor si può rimettere insieme con un tocco. */
const ANALISI_V = 2;
async function separaAnalisiSogni() {
  let n = 0;
  for (const s of S.sogni) {
    if (s.analisi || (s.analisiV || 0) >= ANALISI_V) continue;
    const c = inizioAnalisi(s.testo);
    if (!c) { s.analisiV = ANALISI_V; continue; } // niente da separare: non serve riscriverlo
    const nuovo = Object.assign({}, s, { analisiV: ANALISI_V, analisiControllata: true, testoIntero: s.testo, analisi: s.testo.slice(c.f).trim(), testo: s.testo.slice(0, c.i).trim(), updated: Date.now() });
    await DB.put('sogni', nuovo);
    Object.assign(s, nuovo); n++;
  }
  return n;
}
function viewSogni(el, arg) {
  document.body.classList.add('zona-calma');
  if (arg) return sognoEditor(el, arg === 'nuovo' ? null : arg);
  if (S.sogni.some(s => !s.analisi && (s.analisiV || 0) < ANALISI_V && inizioAnalisi(s.testo))) {
    separaAnalisiSogni().then(n => { if (n) toast(`Ho separato l’analisi in ${n} ${n === 1 ? 'sogno' : 'sogni'}: aprili per controllare`); if (location.hash === '#sogni') route(); });
  }
  const lista = [...S.sogni].sort((a, b) => (b.date + (b.created || 0)).localeCompare(a.date + (a.created || 0)));
  const simboli = new Map();
  for (const s of lista) for (const t of (s.tag || [])) simboli.set(t, (simboli.get(t) || 0) + 1);
  const ricorrenti = [...simboli.entries()].filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const incubi = lista.filter(s => (s.tipi || []).includes('incubo')).length;
  const lucidi = lista.filter(s => (s.tipi || []).includes('lucido')).length;
  el.innerHTML = `<div class="calma-sfondo"></div>
  <div class="barra"><a class="icon-btn flat" href="#diario" aria-label="Indietro" style="color:#fff">${ICON.indietro}</a><span class="barra-tit">Diario dei sogni</span><span style="width:42px"></span></div>
  <a class="btn white block" href="#sogni/nuovo">${ICON.piu} Scrivi un sogno</a>
  ${lista.length ? `<div class="sg-numeri"><div><b>${lista.length}</b><small>sogni</small></div><div><b>${incubi}</b><small>incubi</small></div><div><b>${lucidi}</b><small>lucidi</small></div></div>` : ''}
  ${ricorrenti.length ? `<div class="vetro sg-simboli"><small>Cosa torna nei tuoi sogni</small><div class="chips small">${ricorrenti.map(([t, n]) => `<span class="chip">${esc(t)} · ${n}</span>`).join('')}</div></div>` : ''}
  <div class="sg-lista">${lista.length ? lista.map(s => {
    const m = s.risveglio ? umoreDi(s.risveglio) : null;
    return `<a class="vetro sg-card" href="#sogni/${s.id}"><div class="sg-testa"><span>${esc(cap(fmtData(s.date)))}</span>${m ? `<span class="sg-ris">${iconaUmore(m, '')}</span>` : ''}</div>
      ${s.titolo ? `<b>${esc(s.titolo)}</b>` : ''}<p>${esc((s.testo || '').slice(0, 160))}</p>
      <div class="sg-badge">${(s.tipi || []).map(t => `<span>${(TIPI_SOGNO.find(x => x[0] === t) || [t, t])[1]}</span>`).join('')}${s.nitidezza ? `<span>nitidezza ${s.nitidezza}/5</span>` : ''}${s.analisi ? '<span>con analisi</span>' : ''}</div></a>`;
  }).join('') : `<div class="empty"><div class="big">🌙</div><h3>Nessun sogno, per ora</h3><p>Scrivili appena sveglio, prima che svaniscano: col tempo vedrai cosa ritorna.</p></div>`}</div>`;
}
function sognoEditor(el, id) {
  const es = id ? S.sogni.find(s => s.id === id) : null;
  if (id && !es) { location.replace('#sogni'); return; }
  const s = es ? clona(es) : { id: 'g' + uid(), date: oggiISO(), titolo: '', testo: '', analisi: '', tipi: [], nitidezza: 0, risveglio: 0, tag: [], analisiControllata: true, analisiV: ANALISI_V };
  // un sogno scritto tutto insieme che non è ancora stato separato: proponi già la divisione nei due campi
  if (es && !s.analisi && (s.analisiV || 0) < ANALISI_V) { const c = inizioAnalisi(s.testo); if (c) { s.testoIntero = s.testo; s.analisi = s.testo.slice(c.f).trim(); s.testo = s.testo.slice(0, c.i).trim(); } }
  el.innerHTML = `<div class="calma-sfondo"></div>
  <div class="barra"><a class="icon-btn flat" href="#sogni" aria-label="Indietro" style="color:#fff">${ICON.indietro}</a><span class="barra-tit">${es ? 'Il sogno' : 'Nuovo sogno'}</span><button class="btn white sm" data-az="salva">Salva</button></div>
  <div class="sg-editor">
    <label class="pill-input sg-data">📅 <input type="date" id="sg-data" max="${oggiISO()}" value="${s.date}"></label>
    <input class="sg-titolo" id="sg-titolo" placeholder="Un titolo (facoltativo)" maxlength="100" value="${esc(s.titolo)}">
    <h3 class="ed-label">Il sogno</h3>
    <textarea class="sg-testo" id="sg-testo" placeholder="Cosa hai sognato? Scrivi tutto quello che ricordi, anche i pezzi sparsi…">${esc(s.testo)}</textarea>
    <button class="sg-sposta" data-az="sposta" type="button">↓ Sposta nell’analisi la parte selezionata (o da dove hai il cursore in poi)</button>
    ${s.testoIntero && s.analisi ? `<button class="sg-sposta" data-az="rimetti" type="button">↺ L’ho separato io in automatico: se è sbagliato, rimetti tutto nel sogno</button>` : ''}
    <h3 class="ed-label">Analisi del sogno</h3>
    <textarea class="sg-testo sg-analisi" id="sg-analisi" placeholder="Cosa pensi che voglia dire? Cosa ti ricorda della tua vita?">${esc(s.analisi || '')}</textarea>
    <h3 class="ed-label">Che sogno era?</h3>
    <div class="chips small">${TIPI_SOGNO.map(([k, l]) => `<button class="chip ${s.tipi.includes(k) ? 'on' : ''}" data-tipo="${k}">${l}</button>`).join('')}</div>
    <h3 class="ed-label">Quanto era nitido?</h3>
    <div class="sg-nit">${[1, 2, 3, 4, 5].map(n => `<button class="${s.nitidezza >= n ? 'on' : ''}" data-nit="${n}" aria-label="${n} su 5"></button>`).join('')}</div>
    <h3 class="ed-label">Al risveglio, come stavi?</h3>
    <div class="umori">${UMORI.map(u => `<button class="umore-btn ${s.risveglio === u.v ? 'on' : ''}" data-ris="${u.v}" style="--mc:${u.c}"><span>${iconaUmore(u)}</span><small>${u.l}</small></button>`).join('')}</div>
    <h3 class="ed-label">Persone, luoghi, simboli</h3>
    <input class="sg-tag" id="sg-tag" placeholder="es. mare, nonna, casa vecchia, volare" value="${esc(s.tag.join(', '))}">
    ${es ? `<button class="btn glass block" data-az="elimina">${ICON.cestino} Elimina il sogno</button>` : ''}
  </div>`;
  const t = $('#sg-testo', el); autosize(t); t.addEventListener('input', () => autosize(t));
  const an = $('#sg-analisi', el); autosize(an); an.addEventListener('input', () => autosize(an));
  if (!es) setTimeout(() => t.focus(), 200);
  // ricordo la selezione: toccando il pulsante il campo perde il fuoco
  let sel = null;
  const ricorda = () => { sel = [t.selectionStart, t.selectionEnd]; };
  ['select', 'keyup', 'mouseup', 'touchend', 'blur'].forEach(e => t.addEventListener(e, ricorda));
  el.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-tipo],[data-nit],[data-ris],[data-az]');
    if (!b) return;
    if (b.dataset.az === 'rimetti') {
      t.value = s.testoIntero; an.value = ''; s.testoIntero = ''; autosize(t); autosize(an); b.remove();
      toast('Rimesso tutto nel sogno: tocca Salva per tenerlo così'); return;
    }
    if (b.dataset.az === 'sposta') {
      const [i, f] = sel || [t.value.length, t.value.length];
      const pezzo = (i === f ? t.value.slice(i) : t.value.slice(i, f)).trim();
      if (!pezzo) { toast('Seleziona la parte da spostare, o metti il cursore dove inizia l’analisi'); return; }
      t.value = (i === f ? t.value.slice(0, i) : t.value.slice(0, i) + t.value.slice(f)).trim();
      an.value = (pezzo.replace(/^(?:l['’]\s*)?(analisi|interpretazione)(\s+del\s+sogno)?\s*[:\-–—]?\s*/i, '') + (an.value.trim() ? '\n\n' + an.value.trim() : '')).trim();
      autosize(t); autosize(an); sel = null;
      toast('Spostato nell’analisi'); return;
    }
    if (b.dataset.tipo) { const k = b.dataset.tipo; s.tipi = s.tipi.includes(k) ? s.tipi.filter(x => x !== k) : [...s.tipi, k]; b.classList.toggle('on'); return; }
    if (b.dataset.nit) { s.nitidezza = s.nitidezza === +b.dataset.nit ? 0 : +b.dataset.nit; $$('[data-nit]', el).forEach(x => x.classList.toggle('on', +x.dataset.nit <= s.nitidezza)); return; }
    if (b.dataset.ris) { s.risveglio = s.risveglio === +b.dataset.ris ? 0 : +b.dataset.ris; $$('[data-ris]', el).forEach(x => x.classList.toggle('on', +x.dataset.ris === s.risveglio)); return; }
    if (b.dataset.az === 'elimina') {
      if (!(await chiedi({ titolo: 'Eliminare questo sogno?', ok: 'Elimina', pericolo: true }))) return;
      await DB.del('sogni', s.id); S.sogni = S.sogni.filter(x => x.id !== s.id);
      toast('Sogno eliminato'); location.replace('#sogni'); return;
    }
    if (b.dataset.az === 'salva') {
      s.date = $('#sg-data', el).value || oggiISO(); s.titolo = $('#sg-titolo', el).value.trim(); s.testo = t.value.trim(); s.analisi = an.value.trim(); s.analisiControllata = true; s.analisiV = ANALISI_V;
      s.tag = $('#sg-tag', el).value.split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
      if (!s.testo && !s.titolo) { toast('Scrivi almeno qualcosa del sogno'); return; }
      s.created = s.created || Date.now(); s.updated = Date.now();
      await DB.put('sogni', s);
      const i = S.sogni.findIndex(x => x.id === s.id); if (i >= 0) S.sogni[i] = s; else S.sogni.push(s);
      toast('Sogno salvato 🌙'); location.replace('#sogni');
    }
  });
}

/* =========================================================
   F2 · Lettere al futuro  (#lettere, #lettere/nuova, #lettere/<id>)
   ========================================================= */
const letteraAperta = l => l.apri <= oggiISO();
function viewLettere(el, arg) {
  if (arg === 'nuova') return letteraEditor(el);
  if (arg) {
    const l = S.lettere.find(x => x.id === arg);
    if (!l) { location.replace('#lettere'); return; }
    if (!letteraAperta(l)) { location.replace('#lettere'); toast(`Si apre il ${fmtData(l.apri, { anno: 'sempre' })}`); return; }
    if (!l.letta) { l.letta = Date.now(); DB.put('lettere', l); }
    el.innerHTML = `<div class="barra"><a class="icon-btn" href="#lettere" aria-label="Indietro">${ICON.indietro}</a><span class="barra-tit">Lettera</span><button class="icon-btn" data-az="elimina" aria-label="Elimina">${ICON.cestino}</button></div>
      <article class="card lettera-aperta"><p class="eyebrow">Scritta ${fmtData(isoDate(new Date(l.scritta)), { anno: 'sempre' })} · per il ${fmtData(l.apri, { anno: 'sempre' })}</p>
      ${l.titolo ? `<h1 class="display sm">${esc(l.titolo)}</h1>` : ''}<p class="lettera-testo">${esc(l.testo)}</p></article>`;
    el.addEventListener('click', async ev => {
      if (!ev.target.closest('[data-az="elimina"]')) return;
      if (!(await chiedi({ titolo: 'Eliminare questa lettera?', ok: 'Elimina', pericolo: true }))) return;
      await DB.del('lettere', l.id); S.lettere = S.lettere.filter(x => x.id !== l.id); location.replace('#lettere');
    });
    return;
  }
  const lista = [...S.lettere].sort((a, b) => a.apri.localeCompare(b.apri));
  const pronte = lista.filter(letteraAperta), chiuse = lista.filter(l => !letteraAperta(l));
  const giorni = d => Math.round((parseDate(d) - parseDate(oggiISO())) / 864e5);
  el.innerHTML = `<div class="barra"><a class="icon-btn" href="#oggi" aria-label="Indietro">${ICON.indietro}</a><span class="barra-tit">Lettere al futuro</span><span style="width:42px"></span></div>
  <a class="btn primary block" href="#lettere/nuova">✉️ Scrivi una lettera al futuro</a>
  ${pronte.length ? `<h2 class="sec-title">Da leggere</h2>${pronte.map(l => `<a class="card lettera ${l.letta ? '' : 'nuova'}" href="#lettere/${l.id}"><span class="lt-ico">${l.letta ? '📖' : '💌'}</span><div><b>${esc(l.titolo || 'Una lettera da te')}</b><small>Scritta ${fmtData(isoDate(new Date(l.scritta)), { anno: 'sempre' })}${l.letta ? '' : ' · ancora da aprire'}</small></div></a>`).join('')}` : ''}
  ${chiuse.length ? `<h2 class="sec-title">Sigillate</h2>${chiuse.map(l => `<div class="card lettera chiusa"><span class="lt-ico">🔒</span><div><b>${esc(l.titolo || 'Lettera sigillata')}</b><small>Si apre il ${fmtData(l.apri, { anno: 'sempre' })} · tra ${giorni(l.apri)} giorni</small></div></div>`).join('')}` : ''}
  ${!lista.length ? `<div class="empty"><div class="big">✉️</div><h3>Scrivi a te stesso tra un po’</h3><p>Una lettera resta sigillata fino al giorno che scegli. Poi la ritrovi in Home.</p></div>` : ''}`;
}
function letteraEditor(el) {
  const opz = [['Tra un mese', 1], ['Tra sei mesi', 6], ['Tra un anno', 12], ['Tra cinque anni', 60]];
  const tra = n => { const d = new Date(); d.setMonth(d.getMonth() + n); return isoDate(d); };
  let apri = tra(12);
  el.innerHTML = `<div class="barra"><a class="icon-btn" href="#lettere" aria-label="Indietro">${ICON.indietro}</a><span class="barra-tit">Nuova lettera</span><span style="width:42px"></span></div>
  <div class="editor">
    <input class="ed-titolo" id="lt-titolo" placeholder="A chi scrivi? (es. A me, tra un anno)" maxlength="100">
    <textarea class="ed-testo" id="lt-testo" placeholder="Come stai adesso, cosa speri, cosa vuoi ricordarti…"></textarea>
    <h3 class="ed-label">Quando aprirla?</h3>
    <div class="chips small" id="lt-quando">${opz.map(([l, n]) => `<button class="chip ${n === 12 ? 'on' : ''}" data-mesi="${n}">${l}</button>`).join('')}</div>
    <label class="pill-input" style="margin-top:10px">📅 <input type="date" id="lt-data" min="${spostaGiorni(oggiISO(), 1)}" value="${apri}"></label>
    <p class="muted" style="font-size:13px">Fino a quel giorno non potrai rileggerla.</p>
    <button class="btn primary block" data-az="sigilla">Sigilla la lettera</button>
  </div>`;
  const t = $('#lt-testo', el); t.addEventListener('input', () => autosize(t)); setTimeout(() => t.focus(), 200);
  const data = $('#lt-data', el);
  data.addEventListener('change', () => { apri = data.value; $$('[data-mesi]', el).forEach(c => c.classList.remove('on')); });
  el.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-mesi],[data-az]');
    if (!b) return;
    if (b.dataset.mesi) { apri = tra(+b.dataset.mesi); data.value = apri; $$('[data-mesi]', el).forEach(c => c.classList.toggle('on', c === b)); return; }
    if (!t.value.trim()) { toast('Scrivi la lettera'); return; }
    if (!apri || apri <= oggiISO()) { toast('Scegli un giorno nel futuro'); return; }
    if (!(await chiedi({ titolo: 'Sigillare la lettera?', testo: `Si aprirà il ${fmtData(apri, { anno: 'sempre' })}. Fino ad allora non potrai leggerla.`, ok: 'Sigilla' }))) return;
    const l = { id: 'l' + uid(), titolo: $('#lt-titolo', el).value.trim(), testo: t.value.trim(), apri, scritta: Date.now(), created: Date.now() };
    await DB.put('lettere', l); S.lettere.push(l);
    toast('Lettera sigillata ✉️'); location.replace('#lettere');
  });
}

/* ---------- in Home: lettere da aprire e collegamenti a Sogni / Lettere ---------- */
function htmlExtraHome() {
  const nuove = S.lettere.filter(l => letteraAperta(l) && !l.letta);
  return `${nuove.length ? `<a class="card lettera nuova banner-lettera" href="#lettere/${nuove[0].id}">${variante() === 'classico' ? '<span class="lt-ico">💌</span>' : `<span class="lt-ico lu-ic c-lettere">${luIcone().lettere}<i class="lu-ok"></i></span>`}<div><b>Hai una lettera da aprire</b><small>L’hai scritta ${fmtData(isoDate(new Date(nuove[0].scritta)), { anno: 'sempre' })}</small></div></a>` : ''}
  <nav class="extra-link"><a class="card" href="#sogni">${variante() === 'classico' ? '<span>🌙</span>' : `<span class="lu-ic c-sogni">${luIcone().sogni}</span>`}<b>Diario dei sogni</b></a><a class="card" href="#lettere">${variante() === 'classico' ? '<span>✉️</span>' : `<span class="lu-ic c-lettere">${luIcone().lettere}</span>`}<b>Lettere al futuro</b></a></nav>`;
}

/* =========================================================
   Check-in veloce: solo umore (e, se vuoi, energia) senza scrivere
   ========================================================= */
const ENERGIE = [[1, 'Scarica'], [2, 'Bassa'], [3, 'Media'], [4, 'Buona'], [5, 'Piena']];
const checkinDiOggi = () => S.entries.find(e => e.date === oggiISO() && e.rapida);
function htmlCheckin() {
  const q = checkinDiOggi();
  return `<section class="card checkin"><div class="ck-testa"><small class="t-lab">${q ? 'Il tuo umore di oggi' : 'Come stai adesso?'}</small>${q && q.energia ? `<small class="ck-en">energia: ${ENERGIE[q.energia - 1][1].toLowerCase()}</small>` : ''}</div>
    <div class="ck-umori">${UMORI.map(u => `<button data-ck="${u.v}" class="${q && q.mood === u.v ? 'on' : ''}" aria-label="${u.l}">${iconaUmore(u)}<small>${u.l}</small></button>`).join('')}</div></section>`;
}
function chiediEnergia() {
  return new Promise(res => {
    const root = $('#sheet-root');
    root.innerHTML = `<div class="sheet-bg"><div class="sheet" role="dialog" aria-modal="true"><h3>E l’energia?</h3>
      <div class="ck-energie">${ENERGIE.map(([v, l]) => `<button class="btn ghost" data-en="${v}"><span class="ck-barre">${'▮'.repeat(v)}${'▯'.repeat(5 - v)}</span>${l}</button>`).join('')}</div>
      <div class="sheet-btns"><button class="btn ghost" data-en="0">Salta</button></div></div></div>`;
    root.firstChild.addEventListener('click', ev => {
      const b = ev.target.closest('[data-en]');
      if (b || ev.target.classList.contains('sheet-bg')) { root.innerHTML = ''; res(b ? +b.dataset.en : 0); }
    });
  });
}
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-ck]');
  if (!b) return;
  const mood = +b.dataset.ck;
  const energia = await chiediEnergia();
  const ora = Date.now();
  let e = checkinDiOggi();
  if (e) { e = Object.assign(clona(e), { mood, energia: energia || e.energia || 0, updated: ora, time: oraAdesso() }); }
  else e = { id: 'v' + uid(), date: oggiISO(), time: oraAdesso(), title: '', text: '', mood, energia, emotions: [], highlights: { bello: '', brutto: '' }, place: '', photos: [], fav: false, rapida: true, created: ora, updated: ora };
  await DB.put('entries', e);
  const i = S.entries.findIndex(x => x.id === e.id);
  if (i >= 0) S.entries[i] = e; else S.entries.push(e);
  toast('Segnato: ' + UMORI[mood - 1].l.toLowerCase() + (energia ? ', energia ' + ENERGIE[energia - 1][1].toLowerCase() : ''));
  route();
});

/* =========================================================
   Lettura di Claude (Statistiche): analisi del diario scritta da Claude nelle sessioni in cui l'utente gli dà accesso.
   Store `letture` (sincronizzato): { id, data (quando è stata scritta), da, a (periodo letto), pagine, sogni,
   sezioni: [{ titolo, testo }] }. Si mostra l'ultima; le precedenti restano in uno storico.
   ========================================================= */
function htmlLettura() {
  const lista = [...(S.letture || [])].sort((a, b) => (b.data || '').localeCompare(a.data || ''));
  if (!lista.length) return '';
  const fmt = d => d ? fmtData(d, { giorno: false, anno: 'auto' }) : '';
  const paragrafi = t => esc(t || '').split(/\n+/).filter(x => x.trim()).map(x => `<p>${x}</p>`).join('');
  const corpo = l => (l.sezioni || []).map(s => `<div class="lc-sez"><h4>${esc(s.titolo || '')}</h4>${paragrafi(s.testo)}</div>`).join('');
  const u = lista[0];
  return `<section class="card lettura-claude">
    <div class="lc-testa"><h2>🔎 Lettura di Claude</h2>
      <small>Aggiornata ${esc(fmt(u.data))} · periodo letto: ${esc(fmt(u.da))} – ${esc(fmt(u.a))}${u.pagine ? ` · ${u.pagine} pagine` : ''}${u.sogni ? ` · ${u.sogni} sogni` : ''}</small></div>
    ${corpo({ sezioni: (u.sezioni || []).slice(0, 1) })}
    ${(u.sezioni || []).length > 1 ? `<details class="lc-tutto"><summary>Leggi tutta la lettura (${u.sezioni.length - 1} parti)</summary>${corpo({ sezioni: u.sezioni.slice(1) })}</details>` : ''}
    ${lista.length > 1 ? `<details class="lc-storico"><summary>Letture precedenti (${lista.length - 1})</summary>${lista.slice(1).map(l => `<details class="lc-vecchia"><summary>${esc(fmt(l.data))} · ${esc(fmt(l.da))} – ${esc(fmt(l.a))}</summary>${corpo(l)}</details>`).join('')}</details>` : ''}
    <p class="lc-nota">La scrive Claude quando gli chiedi di rileggere il diario: la prossima volta riparte da qui.</p>
  </section>`;
}
