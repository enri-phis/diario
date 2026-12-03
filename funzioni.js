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
  const t = [...(e.persone || []).map(p => 'con ' + p), ...(e.attivita || []).map(a => a.toLowerCase())];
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
