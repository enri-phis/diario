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
