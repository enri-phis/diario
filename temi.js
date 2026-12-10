'use strict';
/* =========================================================
   Diario — temi
   Ogni tema ha la sua Home (qui). Diario, Svuotatesta e 5 minuti usano le stesse
   schermate di app.js e cambiano aspetto con temi.css (html[data-stile="…"]).
   ========================================================= */

/** Dati comuni alle Home dei temi */
function datiHome() {
  const oggi = oggiISO(), now = new Date(), h = now.getHours();
  const saluto = h < 5 ? 'Buonanotte' : h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
  const ieri = spostaGiorni(oggi, -1);
  // la frase: ieri, o l'ultimo giorno scritto prima di oggi
  const scritte = d => vociDelGiorno(d).filter(e => !soloUmore(e)); // le pagine vere, senza i check-in veloci
  const giornoFrase = pagine().some(e => e.date === ieri) ? ieri : (vociOrdinate().find(e => e.date < oggi) || {}).date || null;
  const vociF = giornoFrase ? scritte(giornoFrase) : [];
  // la frase della giornata non è più generata in automatico: c'è solo se l'ha scritta Claude (campo `riassunto` della pagina)
  const conR = vociF.find(e => (e.riassunto || '').trim());
  const fr = conR ? { frase: conR.riassunto.trim() } : null;
  const umoreGiorno = umoreDelGiorno;
  const etichettaF = !giornoFrase ? '' : giornoFrase === ieri ? 'Ieri, in una frase' : `${cap(fmtData(giornoFrase))}, in una frase`;
  const sett = [];
  for (let i = 6; i >= 0; i--) {
    const d = spostaGiorni(oggi, -i);
    sett.push({ d, lettera: GIORNI[parseDate(d).getDay()][0].toUpperCase(), u: umoreGiorno(vociDelGiorno(d)), voci: scritte(d), oggi: i === 0 });
  }
  const vociOggi = scritte(oggi);
  const ultima = vociOrdinate()[0] || null;
  const vociUltimo = ultima ? vociDelGiorno(ultima.date) : [];
  const pagMese = pagine().filter(e => e.date.startsWith(oggi.slice(0, 7))).length;
  return {
    oggi, now, h, saluto, sera: h >= 17 || h < 4,
    nome: imp.nome ? `, <em>${esc(imp.nome)}</em>` : '',
    giornoFrase, vociF, fr, umF: umoreGiorno(vociF), etichettaF,
    sett, vociOggi, umOggi: umoreGiorno(vociDelGiorno(oggi)), ultima, vociUltimo, umUltimo: umoreGiorno(vociUltimo),
    st5: statoCinque(S.journal.get(oggi)), serie: serieCinque(), pagMese,
    conFoto: vociOrdinate().filter(e => e.photos && e.photos.length).slice(0, 4),
    nSv: S.dumps.length, ricordi: ricordiDi(oggi),
  };
}
const _hrefGiorno = (voci, d) => voci.length ? `#voce/${voci[0].id}` : `#nuova/${d}`;
function _testo5(D) {
  if (D.st5.mattina && D.st5.sera) return 'mattina e sera fatte';
  if (D.st5.mattina) return D.sera ? 'tocca alla sera' : 'mattina fatta';
  return D.sera ? 'stasera ci sono 5 minuti' : 'tocca alla mattina';
}
function _azioni(conTema = true) {
  return `<div class="top-actions">${SYNC.cfg && variante() !== 'classico' ? `<a href="#impostazioni" class="sync-punto" data-sync-punto data-fase="${SYNC.fase}" aria-label="Sincronizzazione" title="Sincronizzazione"></a>` : ''}${conTema ? btnTema() : ''}<a class="icon-btn" href="#impostazioni" aria-label="Impostazioni">${ICON.impostazioni}</a></div>`;
}
function _avvisi(checkin = true) {
  return `${typeof htmlPromemoriaPassi === 'function' ? htmlPromemoriaPassi() : ''}${checkin && typeof htmlCheckin === 'function' ? htmlCheckin() : ''}
  ${SYNC.cfg && variante() === 'classico' ? `<a href="#impostazioni" class="chip-sync t-sync" data-sync-stato data-fase="${SYNC.fase}">${TESTI_SYNC[SYNC.fase] || ''}</a>` : ''}
  ${SYNC.serveGestoBackup ? `<button class="banner banner-btn" data-backup-gesto><span style="font-size:22px">☁️</span><div><b>Aggiorna il backup su iCloud</b>Il computer chiede il permesso di scrivere nella cartella: tocca qui.</div></button>` : ''}`;
}
function _ricordi(D, titolo = 'Ricordi') {
  return (typeof htmlExtraHome === 'function' ? htmlExtraHome() : '') + (D.ricordi.length ? `<h2 class="sec-title t-sez">${titolo}</h2>${htmlStorie(D.ricordi)}` : '');
}
function _anello5(st) {
  return `<svg class="t-anello" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="17" class="tr"/>
    <path d="M22 5A17 17 0 0 1 22 39" class="arc ${st.mattina ? 'on' : ''}"/><path d="M22 39A17 17 0 0 1 22 5" class="arc s ${st.sera ? 'on' : ''}"/></svg>`;
}

/* ---------- Cielo ---------- */
function homeCielo(el, D) {
  const ieri = D.fr
    ? `<a class="ci-ieri" href="#voce/${D.vociF[0].id}"><span class="ci-grande">${iconaUmore(D.umF, '')}</span><div><small class="t-lab">${D.etichettaF}</small><p>${esc(D.fr.frase)}</p></div></a>`
    : `<a class="ci-ieri" href="#nuova"><span class="ci-grande">${iconaUmore(UMORI[3])}</span><div><small class="t-lab">Benvenuto</small><p>Scrivi la prima pagina: qui comparirà la tua giornata in una frase.</p></div></a>`;
  el.innerHTML = `
  <header class="t-testa"><p class="t-saluto">${D.saluto}${D.nome}</p>${_azioni()}</header>
  ${_avvisi()}
  ${ieri}
  <section class="card ci-sett"><small class="t-lab">La tua settimana</small>
    <div class="ci-giorni">${D.sett.map(g => `<a class="${g.oggi ? 'oggi' : ''}" href="${_hrefGiorno(g.voci, g.d)}">${g.lettera}${g.u ? iconaUmore(g.u) : '<i class="t-vuoto"></i>'}</a>`).join('')}</div></section>
  <section class="card ci-oggi"><p>${D.vociOggi.length ? 'Vuoi aggiungere un altro momento?' : D.sera ? 'Che cielo c’è dentro di te stasera?' : 'Che cielo c’è dentro di te oggi?'}</p><a class="btn primary sm" href="#nuova">${ICON.piu} Scrivi</a></section>
  <div class="ci-mini">
    <a class="card" href="#cinque">${ICON.sole}<b>5 minuti</b><small>${_testo5(D)}${D.serie ? ` · ${D.serie} di fila` : ''}</small></a>
    <a class="card" href="#svuota">${ICON.luna}<b>Svuotatesta</b><small>respira e lascia andare</small></a>
  </div>
  ${_ricordi(D)}`;
}

/* ---------- Vetro ---------- */
function homeVetro(el, D) {
  const mini = [0, 1, 2, 3].map(i => {
    const e = D.conFoto[i];
    return e ? `<i><img data-foto="${e.photos[0]}" alt=""></i>` : `<i class="v${i}"></i>`;
  }).join('');
  el.innerHTML = `
  <header class="t-testa"><div><p class="ve-data">${GIORNI[D.now.getDay()].toUpperCase()} ${D.now.getDate()} ${MESI[D.now.getMonth()].toUpperCase()}</p><h1 class="ve-tit">${D.saluto}${D.nome}</h1></div>${_azioni()}</header>
  ${_avvisi()}
  <section class="ve-wid">
    <a class="ve-g ve-w2" href="${D.fr ? '#voce/' + D.vociF[0].id : '#nuova'}"><small class="t-lab">${D.etichettaF || 'La tua giornata'}</small>
      <div class="ve-riga">${D.fr ? iconaUmore(D.umF, '') : ''}<p>${D.fr ? esc(D.fr.frase) : 'Scrivi com’è andata: qui comparirà la tua giornata in una frase.'}</p></div></a>
    <a class="ve-g ve-sq" href="#nuova"><small class="t-lab">Umore</small>${D.umOggi ? iconaUmore(D.umOggi) : `<span class="ve-piu">${ICON.piu}</span>`}<b>${D.umOggi ? D.umOggi.l : 'Com’è oggi?'}</b></a>
    <a class="ve-g ve-sq" href="#cinque"><small class="t-lab">5 minuti</small>${_anello5(D.st5)}<b>${cap(_testo5(D))}</b></a>
    <a class="ve-g ve-sq" href="#diario"><small class="t-lab">Diario</small><div class="ve-mini">${mini}</div><b>${D.pagMese} ${D.pagMese === 1 ? 'pagina' : 'pagine'} a ${MESI[D.now.getMonth()]}</b></a>
    <a class="ve-g ve-sq ve-scuro" href="#svuota"><small class="t-lab">Svuotatesta</small>${ICON.respira}<b>Respira</b></a>
  </section>
  <section class="ve-g ve-sett"><small class="t-lab">Questa settimana</small>
    <div class="ve-giorni">${D.sett.map(g => `<a class="${g.oggi ? 'oggi' : ''}" href="${_hrefGiorno(g.voci, g.d)}">${g.u ? iconaUmore(g.u) : '<i class="t-vuoto"></i>'}<span>${g.lettera}</span></a>`).join('')}</div></section>
  ${_ricordi(D)}`;
  idrataFoto(el);
}

/* ---------- Aurora ---------- */
const COLORI_AURORA = ['', '#5257CF', '#7590BE', '#D4AE5E', '#F07B61', '#FF8A4C'];
function homeAurora(el, D) {
  const [y, m] = D.oggi.split('-').map(Number);
  const nGiorni = new Date(y, m, 0).getDate();
  let punti = '';
  for (let g = 1; g <= nGiorni; g++) {
    const k = `${y}-${pad(m)}-${pad(g)}`, voci = vociDelGiorno(k);
    const u = media(voci.map(umoreVoce).filter(x => x != null));
    const c = u != null ? COLORI_AURORA[Math.round(u)] : voci.length ? '#B69CFF' : '';
    punti += `<i class="${k === D.oggi ? 'oggi' : ''} ${k > D.oggi ? 'futuro' : ''}" ${c ? `style="--pc:${c}"` : ''}></i>`;
  }
  const u = D.umUltimo;
  const quando = !D.ultima ? '' : D.ultima.date === D.oggi ? `dall’ultima pagina${D.ultima.time ? ', alle ' + esc(D.ultima.time) : ''}` : `dall’ultima pagina, ${fmtData(D.ultima.date)}`;
  el.innerHTML = `
  <header class="t-testa"><span></span>${_azioni(false)}</header>
  ${_avvisi()}
  <p class="au-ciao">${D.saluto}${D.nome}</p>
  <a class="au-orb" href="${D.ultima ? '#voce/' + D.ultima.id : '#nuova'}">${u ? iconaUmore(u) : iconaUmore(UMORI[2])}</a>
  <p class="au-umore">${D.ultima ? esc(etichettaUmore(D.vociUltimo) || (u ? u.l : 'Una pagina scritta')) : 'Come stai stasera?'}</p>
  <p class="au-sub">${quando || 'scrivi la prima pagina'}</p>
  <a class="au-mese" href="#diario" data-vai-cal aria-label="${cap(MESI[m - 1])}: vai al calendario">${punti}</a>
  <nav class="au-riga"><a href="#nuova">${ICON.piu} Scrivi</a><a href="#svuota">Svuota</a><a href="#cinque">5 minuti</a></nav>
  ${D.fr ? `<a class="card au-card" href="#voce/${D.vociF[0].id}"><small class="t-lab">${D.etichettaF}</small><p>${esc(D.fr.frase)}</p></a>` : ''}
  ${_ricordi(D)}`;
}

/** Home del tema attivo (chiamata da viewOggi quando il tema non è "Attuale") */
function homeTema(el, st) {
  const D = datiHome();
  if (st === 'vetro') homeVetro(el, D);
  else if (st === 'luce') homeLuce(el, D);
  else if (st === 'aurora') homeAurora(el, D);
  else if (st === 'essenziale') homeEssenziale(el, D);
  else homeCielo(el, D);
  idrataFoto(el);
  el.addEventListener('click', async ev => {
    if (ev.target.closest('[data-vai-cal]')) { diarioStato.vista = 'calendario'; diarioStato.vistaForzata = true; diarioStato.mese = D.oggi.slice(0, 7); ls.set(chiaveVista(), 'calendario'); }
    const bk = ev.target.closest('[data-backup-gesto]');
    if (bk) { const r = await backupInCartella(true); toast(r === 'ok' ? 'Backup salvato su iCloud ✓' : 'Permesso non concesso'); if (r === 'ok') bk.remove(); }
  });
}

/* =========================================================
   Diario — Cielo: il feed come linea del tempo
   ========================================================= */
function htmlLineaTempo(e) {
  const d = parseDate(e.date), m = umoreDi(umoreVoce(e)), fr = fraseVoce(e);
  const foto = e.photos && e.photos[0];
  const testo = fr && fr.frase ? fr.frase : (e.text || '').slice(0, 140);
  return `<a class="tl-v" href="#voce/${e.id}"><div class="tl-d"><b>${d.getDate()}</b><small>${MESI[d.getMonth()].slice(0, 3)}</small></div>
    <div class="card tl-c">${foto ? `<div class="tl-ft"><img data-foto="${foto}" alt="">${e.photos.length > 1 ? `<span class="tile-multi">${ICON.multi}</span>` : ''}</div>` : ''}
      <div class="tl-t">${iconaUmore(m, '')}<div>${e.title ? `<b>${esc(e.title)}</b>` : ''}<p>${esc(testo)}</p></div></div></div></a>`;
}

/* =========================================================
   Aurora: ogni pagina si apre come una storia a schermo intero
   (tocco a destra = foto dopo / pagina dopo, a sinistra = prima)
   ========================================================= */
const voceClassica = new Set();
const vuoleStoria = id => stileAttivo() === 'aurora' && !voceClassica.has(id);
function voceStoria(el, e) {
  const lista = vociOrdinate(), idx = lista.findIndex(x => x.id === e.id);
  const foto = e.photos || [], n = Math.max(1, foto.length);
  const m = umoreDi(umoreVoce(e)), fr = fraseVoce(e);
  const meta = [e.time, e.place].filter(Boolean).map(esc).join(' · ');
  el.innerHTML = `<div class="st-voce" style="--mc:${COLORI_AURORA[m ? m.v : 3]}">
    ${foto.map((f, k) => `<img class="st-foto ${k ? '' : 'on'}" data-foto="${f}" data-tipo="full" alt="">`).join('')}
    ${foto.length ? '' : `<div class="st-forma">${iconaUmore(m, '')}</div>`}
    <div class="st-ombra"></div>
    <div class="st-su"><div class="st-prog">${Array.from({ length: n }, (_, k) => `<i class="${k === 0 ? 'on' : ''}"></i>`).join('')}</div>
      <div class="st-testa">${iconaUmore(m, '')}<div><b>${esc(cap(fmtData(e.date)))}</b>${meta ? `<small>${meta}</small>` : ''}</div>
        <button class="icon-btn flat" data-az="chiudi" aria-label="Chiudi">${ICON.chiudi}</button></div></div>
    <div class="st-tocchi"><button data-az="prec" aria-label="Indietro"></button><button data-az="succ" aria-label="Avanti"></button></div>
    <div class="st-giu">
      ${fr && fr.frase && (e.text || '').length > 60 ? `<small class="t-lab">In una frase</small><p class="st-frase">${esc(fr.frase)}</p>` : ''}
      ${e.title ? `<h2 class="st-tit">${esc(e.title)}</h2>` : ''}
      ${e.text ? `<p class="st-testo">${esc(e.text)}</p>` : ''}
      ${htmlMomenti(e)}${htmlChipsEmo(e.emotions || [])}${typeof htmlTagVoce === 'function' ? htmlTagVoce(e) : ''}
      <div class="st-azioni"><button class="icon-btn flat fav ${e.fav ? 'on' : ''}" data-az="fav" data-fav="${e.id}" aria-label="Preferito">${ICON.cuore}</button>
        <a class="icon-btn flat" href="#modifica/${e.id}" aria-label="Modifica">${ICON.modifica}</a>
        <button class="st-tutta" data-az="classica">Pagina intera</button></div>
    </div></div>`;
  idrataFoto(el);
  let i = 0;
  const mostra = k => {
    i = k;
    $$('.st-foto', el).forEach((im, j) => im.classList.toggle('on', j === k));
    $$('.st-prog i', el).forEach((p, j) => p.classList.toggle('on', j <= k));
  };
  el.addEventListener('click', ev => {
    const b = ev.target.closest('[data-az]');
    if (!b) return;
    const az = b.dataset.az;
    if (az === 'chiudi') return indietro('#diario');
    if (az === 'fav') return toggleFav(e.id);
    if (az === 'classica') { voceClassica.add(e.id); return route(); }
    if (az === 'succ') {
      if (i < n - 1) return mostra(i + 1);
      const dopo = lista[idx + 1];
      if (dopo) location.replace('#voce/' + dopo.id); else indietro('#diario');
      return;
    }
    if (az === 'prec') {
      if (i > 0) return mostra(i - 1);
      const prima = lista[idx - 1];
      if (prima) location.replace('#voce/' + prima.id);
    }
  });
}

/* =========================================================
   Svuotatesta: la tensione nel tema (Cielo = nuvole) e la sfera che fa respirare
   ========================================================= */
function decoraTensione(el) {
  const st = stileAttivo(), box = $('.tensione', el), r = $('#tr', el);
  if (!box || !r || st === 'attuale') return;
  if (st === 'cielo') {
    const h3 = $('h3', box);
    if (h3 && /tensione senti adesso/i.test(h3.textContent)) h3.textContent = 'Quante nuvole hai in testa?';
    box.insertAdjacentHTML('beforeend', `<div class="t-nuvole" aria-hidden="true">${'<svg viewBox="8 18 24 16"><use href="#nuvola"/></svg>'.repeat(10)}</div>`);
    const aggiorna = () => $$('.t-nuvole svg', box).forEach((s, k) => s.classList.toggle('on', k < +r.value));
    r.addEventListener('input', aggiorna);
    aggiorna();
  }
  if (st === 'luce') tensioneMeteo(box, r);
  const sfera = $('.sfera', el), btnR = $('[data-az="respira"]', el);
  if (sfera && btnR) {
    sfera.setAttribute('role', 'button'); sfera.tabIndex = 0;
    sfera.setAttribute('aria-label', 'Respira un minuto');
    sfera.addEventListener('click', () => btnR.click());
    sfera.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); btnR.click(); } });
  }
}

/* =========================================================
   5 minuti: Cielo = arco del sole, Vetro = schede Mattina / Sera,
   Aurora = una domanda alla volta
   ========================================================= */
function decoraCinque(el, data, seraPrima) {
  const st = stileAttivo();
  const cM = $('.cinque-card.mattina', el), cS = $('.cinque-card.sera', el), spunto = $('.spunto', el);
  if (!cM || !cS || !spunto) return;
  // intestazione: in Cielo e Aurora il saluto al posto di "5 minuti"
  if (st === 'cielo' || st === 'aurora') {
    const h = new Date().getHours(), tit = $('header.top .display', el), eb = $('header.top .eyebrow', el);
    if (tit) tit.textContent = h < 5 ? 'Buonanotte' : h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
    if (eb) eb.textContent = '5 minuti · ' + (seraPrima ? 'sera' : 'mattina');
  }
  if (st === 'cielo') {
    const ora = new Date(), oggi = data === oggiISO();
    const t = oggi ? Math.max(0, Math.min(1, (ora.getHours() + ora.getMinutes() / 60 - 6) / 16)) : 1;
    const x = (1 - t) * (1 - t) * 8 + 2 * (1 - t) * t * 116 + t * t * 224;
    const y = (1 - t) * (1 - t) * 88 + 2 * (1 - t) * t * -28 + t * t * 88;
    const s5 = statoCinque(S.journal.get(data));
    const notte = oggi && (ora.getHours() >= 22 || ora.getHours() < 6);
    spunto.insertAdjacentHTML('beforebegin', `<div class="t-arco" aria-hidden="true"><svg viewBox="0 0 232 96">
      <path d="M8 88Q116 -28 224 88" class="t-arco-via"/><path d="M0 88H232" class="t-arco-orizz"/>
      ${notte ? '' : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="14" fill="#FFD36B" opacity=".3"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="url(#gsole)"/>`}</svg>
      <div><span>Mattina ${s5.mattina ? '✓' : '·'}</span><span>${notte ? 'Notte' : 'Sera'} ${s5.sera ? '✓' : '·'}</span></div></div>`);
  }
  {
    const seg = document.createElement('div');
    seg.className = 't-seg';
    seg.innerHTML = '<button data-parte="mattina">☀️ Mattina</button><button data-parte="sera">🌙 Sera</button>';
    spunto.after(seg);
    const scegli = parte => {
      const on = parte === 'mattina' ? cM : cS, off = parte === 'mattina' ? cS : cM;
      seg.after(on);
      on.classList.remove('t-nascosta'); off.classList.add('t-nascosta');
      $$('[data-parte]', seg).forEach(b => b.classList.toggle('on', b.dataset.parte === parte));
    };
    seg.addEventListener('click', ev => { const b = ev.target.closest('[data-parte]'); if (b) scegli(b.dataset.parte); });
    scegli(seraPrima ? 'sera' : 'mattina');
  }
  if (st === 'aurora') [cM, cS].forEach(aPassi);
}
/** Aurora: le domande di una scheda una alla volta, con Indietro / Avanti */
function aPassi(card) {
  const corpo = $('.cc-corpo', card);
  if (!corpo) return;
  card.classList.add('t-passi');
  const nav = document.createElement('div');
  nav.className = 't-passi-nav';
  nav.innerHTML = '<button data-passo="-1">Indietro</button><div class="t-punti"></div><button data-passo="1">Avanti</button>';
  corpo.after(nav);
  let i = 0;
  const passi = () => [...corpo.children].filter(c => !c.classList.contains('hidden'));
  const mostra = () => {
    const p = passi();
    i = Math.max(0, Math.min(i, p.length - 1));
    p.forEach((c, k) => c.classList.toggle('t-ora', k === i));
    $('.t-punti', nav).innerHTML = p.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
    nav.querySelector('[data-passo="-1"]').disabled = i === 0;
    nav.querySelector('[data-passo="1"]').textContent = i === p.length - 1 ? 'Vedi tutto' : 'Avanti';
  };
  nav.addEventListener('click', ev => {
    const b = ev.target.closest('[data-passo]');
    if (!b) return;
    if (card.classList.contains('t-tutto')) { card.classList.remove('t-tutto'); i = 0; return mostra(); }
    const p = passi();
    if (+b.dataset.passo > 0 && i === p.length - 1) {
      card.classList.add('t-tutto');
      nav.querySelector('[data-passo="1"]').textContent = 'Una alla volta';
      return;
    }
    i += +b.dataset.passo;
    mostra();
    const f = $('.t-ora input, .t-ora textarea', corpo);
    if (f && matchMedia('(hover: hover)').matches) f.focus();
  });
  mostra();
}

/* =========================================================
   Essenziale: sobrio, testo in primo piano, niente emoji nell'interfaccia
   ========================================================= */
function homeEssenziale(el, D) {
  const ultimoSv = S.dumps.reduce((a, d) => Math.max(a, d.created || 0), 0);
  const gSv = ultimoSv ? Math.floor((Date.now() - ultimoSv) / 864e5) : null;
  const [y, m] = D.oggi.split('-').map(Number);
  let punti = '';
  for (let g = 1; g <= new Date(y, m, 0).getDate(); g++) {
    const k = `${y}-${pad(m)}-${pad(g)}`, voci = vociDelGiorno(k);
    const u = media(voci.map(umoreVoce).filter(x => x != null));
    punti += `<i class="${k === D.oggi ? 'oggi' : ''} ${k > D.oggi ? 'futuro' : ''}" ${voci.length ? `style="opacity:${u != null ? (.3 + u / 5 * .7).toFixed(2) : .5}" data-pieno` : ''}></i>`;
  }
  el.innerHTML = `
  <header class="t-testa"><div class="es-data"><b>${D.now.getDate()}</b><span>${MESI[D.now.getMonth()]}<br>${GIORNI[D.now.getDay()]}</span></div>${_azioni()}</header>
  ${_avvisi()}
  ${D.fr ? `<p class="t-lab">${D.etichettaF}</p><a class="es-frase" href="#voce/${D.vociF[0].id}">${esc(D.fr.frase)}</a><a class="es-link" href="#voce/${D.vociF[0].id}">Rileggi la pagina →</a>`
    : `<p class="es-frase">Una pagina al giorno, anche breve.</p>`}
  <nav class="es-righe">
    <a href="#nuova"><div><b>Diario</b><small>${D.vociOggi.length ? `Oggi hai scritto ${D.vociOggi.length === 1 ? 'una pagina' : D.vociOggi.length + ' pagine'}` : 'Oggi non hai ancora scritto'}</small></div><span class="es-btn pieno">Scrivi</span></a>
    <a href="#cinque"><div><b>5 minuti</b><small>${cap(_testo5(D))}</small></div><span class="es-btn">Apri</span></a>
    <a href="#svuota"><div><b>Svuotatesta</b><small>${gSv == null ? 'Quando ne hai bisogno' : gSv === 0 ? 'Usato oggi' : 'L’ultima volta ' + (gSv === 1 ? 'ieri' : gSv + ' giorni fa')}</small></div><span class="es-btn">Apri</span></a>
  </nav>
  <a class="es-mese" href="#diario" data-vai-cal aria-label="Il mese: vai al calendario">${punti}</a>
  ${_ricordi(D)}`;
}
/* toglie le emoji dall'interfaccia (non dai testi scritti) quando il tema è Essenziale */
const _EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]+\s?/gu;
const _TESTI_UTENTE = '.post-text, .post-title, .testo, .st-testo, .sv-area, .archivio-voce p, textarea, input, .lettera-testo, .sg-card p, .sg-card b, .tl-t p, .tl-t b, .frase-box p, .post-frase, .det-testa .display, .es-frase, .fz-frase, .fz-cit';
function togliEmoji(root) {
  if (stileAttivo() !== 'essenziale' || !root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.parentElement && n.parentElement.closest(_TESTI_UTENTE)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const ns = [];
  while (w.nextNode()) ns.push(w.currentNode);
  for (const n of ns) { const v = n.nodeValue.replace(_EMOJI, ''); if (v !== n.nodeValue) n.nodeValue = v; }
}
document.addEventListener('DOMContentLoaded', () => new MutationObserver(ms => {
  if (stileAttivo() !== 'essenziale') return;
  for (const m of ms) for (const n of m.addedNodes) togliEmoji(n.nodeType === 1 ? n : n.parentElement);
}).observe(document.body, { childList: true, subtree: true }));

/* =========================================================
   Luce: Vetro + il cielo che cambia con l'ora, icona viva, Svuotatesta col meteo
   ========================================================= */
const FASI_LUCE = { alba: ['🌅', 'alba'], giorno: ['☀️', 'giorno'], tramonto: ['🌇', 'tramonto'], notte: ['🌙', 'notte'] };
function htmlOrologio() {
  const d = new Date(), f = faseOra();
  const fisso = imp.luceFase && imp.luceFase !== 'auto';
  return `<button class="lu-ora" data-orologio aria-label="Cambia il cielo">${FASI_LUCE[f][0]} ${pad(d.getHours())}:${pad(d.getMinutes())} · ${FASI_LUCE[f][1]}${fisso ? ' · fisso' : ''}</button>`;
}
/** Toccando l'ora: Automatico → Giorno → Notte → Automatico */
const FASI_SCELTA = () => variante() === 'classico' ? ['auto', 'alba', 'giorno', 'tramonto', 'notte'] : ['auto', 'giorno', 'notte'];
function cambiaFaseLuce() {
  const sc = FASI_SCELTA(), i = sc.indexOf(imp.luceFase || 'auto');
  imp.luceFase = sc[(i + 1) % sc.length];
  salvaImp(); applicaTema();
  const o = $('[data-orologio]'); if (o) o.outerHTML = htmlOrologio();
  toast(imp.luceFase === 'auto' ? 'Cielo automatico: cambia con l’ora' : `Cielo fisso: ${imp.luceFase}`);
}
/** Icone dei tre pulsanti della Home: tema Menta: icone semplici e diverse tra loro (più, goccia, scintilla, luna, busta), ognuna col suo colore (.c-*) */
function luIcone() { return {
  scrivi: svg('<path d="M12 5v14M5 12h14"/>'),
  svuota: svg('<path d="M12 3.2c3.4 4.2 6 7.1 6 10.3a6 6 0 0 1-12 0c0-3.2 2.6-6.1 6-10.3z"/>'),
  cinque: svg('<path d="M12 3l2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3z"/>'),
  sogni: svg('<path d="M20 14.2A8.4 8.4 0 0 1 9.8 4a8.4 8.4 0 1 0 10.2 10.2z"/>'),
  lettere: svg('<rect x="3.5" y="6" width="17" height="12" rx="3.2"/><path d="M4.2 8.2L12 13.4l7.8-5.2"/>')
}; }
function homeLuce(el, D) {
  // Tutto al centro: ora piccola in alto, saluto, tre pulsanti. (Il simbolo grande dell’umore è stato tolto il 10/12.)
  // La frase di ieri va in fondo, e solo se ieri hai scritto.
  const classico = variante() === 'classico', sim = classico || !!imp.homeSimbolo, u = D.umOggi || D.umUltimo || UMORI[3]; // Home "con simbolo": icona grande dell'umore di oggi
  const ieri = spostaGiorni(D.oggi, -1);
  el.innerHTML = `
  <header class="t-testa lu-testa">${htmlOrologio()}${_azioni()}</header>
  <section class="lu-bolla${sim ? ' con-simbolo' : ''}">
    ${sim ? `<button class="lu-icona" data-lu-icona aria-label="Il tuo umore: ${u.l}">${iconaUmore(u)}</button>` : ''}
    <p class="ve-data">${GIORNI[D.now.getDay()].toUpperCase()} ${D.now.getDate()} ${MESI[D.now.getMonth()].toUpperCase()}</p>
    <h1 class="ve-tit">${D.saluto}${D.nome}</h1>
  </section>
  <nav class="lu-pills">
    ${classico ? `<a class="ve-g" href="#nuova">${ICON.piu}<b>Scrivi</b></a>
    <a class="ve-g" href="#svuota"><svg class="ic-u lu-sole" viewBox="0 0 40 40"><use href="#cie-5"/></svg><b>Svuota</b></a>
    <a class="ve-g" href="#cinque">${_anello5(D.st5)}<b>5 minuti</b></a>` : `<a class="ve-g" href="#nuova"><span class="lu-ic c-scrivi">${luIcone().scrivi}</span><b>Scrivi</b></a>
    <a class="ve-g" href="#svuota"><span class="lu-ic c-svuota">${luIcone().svuota}</span><b>Svuota</b></a>
    <a class="ve-g" href="#cinque"><span class="lu-ic c-cinque">${luIcone().cinque}${D.st5 && D.st5.mattina && D.st5.sera ? '<i class="lu-ok"></i>' : ''}</span><b>5 minuti</b></a>`}
  </nav>
  ${_avvisi(false)}
  ${_ricordi(D)}
  ${D.fr && D.giornoFrase === ieri ? `<a class="ve-g lu-ieri" href="#voce/${D.vociF[0].id}"><small class="t-lab">Ieri, in una frase</small><div class="ve-riga">${iconaUmore(D.umF, '')}<p>${esc(D.fr.frase)}</p></div></a>` : ''}`;
  idrataFoto(el);
  if (sim) {
  // movimento fatto in JS (Web Animations): funziona anche con "Riduci movimento" attivo sull'iPhone
  const ic = $('.lu-icona svg', el);
  // galleggia: su e giù ben visibile, ondeggia a destra e sinistra e "respira"
  const galla = ic && ic.animate ? ic.animate([
    { transform: 'translateY(0) rotate(0) scale(1)' },
    { transform: 'translateY(-16px) rotate(-7deg) scale(1.04)', offset: .3 },
    { transform: 'translateY(-4px) rotate(2deg) scale(1.01)', offset: .55 },
    { transform: 'translateY(-14px) rotate(7deg) scale(1.04)', offset: .8 },
    { transform: 'translateY(0) rotate(0) scale(1)' }],
    { duration: 4200, iterations: Infinity, easing: 'ease-in-out' }) : null;
  let verso = 1, inGiro = false;
  el.addEventListener('click', ev => {
    if (ev.target.closest('[data-orologio]')) { cambiaFaseLuce(); return; }
    const b = ev.target.closest('[data-lu-icona]');
    if (!b || !ic || !ic.animate || inGiro) return;
    inGiro = true;
    if (galla) galla.cancel();
    // al tocco: si schiaccia, salta girando su se stessa (una volta a destra, una a sinistra), atterra e rimbalza
    const g = 360 * verso; verso = -verso;
    const s = ic.animate([
      { transform: 'translateY(0) rotate(0) scale(1, 1)', easing: 'ease-out' },
      { transform: 'translateY(6px) rotate(0) scale(1.15, .85)', offset: .12, easing: 'cubic-bezier(.2, .8, .4, 1)' },
      { transform: `translateY(-46px) rotate(${g * .55}deg) scale(.95, 1.08)`, offset: .45, easing: 'cubic-bezier(.5, 0, .8, .4)' },
      { transform: `translateY(0) rotate(${g}deg) scale(1.12, .88)`, offset: .72, easing: 'ease-out' },
      { transform: `translateY(-10px) rotate(${g}deg) scale(.97, 1.03)`, offset: .86, easing: 'ease-in' },
      { transform: `translateY(0) rotate(${g}deg) scale(1, 1)` }],
      { duration: 1100 });
    s.onfinish = () => { inGiro = false; if (galla) galla.play(); };
    if (navigator.vibrate) navigator.vibrate(12);
  });
  } else {
    el.addEventListener('click', ev => { if (ev.target.closest('[data-orologio]')) cambiaFaseLuce(); });
  }
  const t = setInterval(() => { const o = $('[data-orologio]', el); if (o) o.outerHTML = htmlOrologio(); if (faseOra() !== document.documentElement.getAttribute('data-luce')) applicaTema(); }, 30000);
  alUscita(() => clearInterval(t));
}
/** Svuotatesta in Luce: da Sereno a Tempesta, con l'icona del cielo accanto al numero */
const meteoTensione = n => n <= 2 ? 5 : n <= 4 ? 4 : n <= 6 ? 3 : n <= 8 ? 2 : 1;
function tensioneMeteo(box, r) {
  const ends = $('.slider-ends', box);
  if (ends) ends.innerHTML = '<span>Sereno</span><span>Tempesta</span>';
  const tv = $('#tv', box);
  if (!tv) return;
  tv.insertAdjacentHTML('beforebegin', '<svg class="ic-u lu-meteo" viewBox="0 0 40 40"><use href="#cie-3"/></svg>');
  const ic = $('.lu-meteo use', box);
  const agg = () => ic.setAttribute('href', '#cie-' + meteoTensione(+r.value));
  r.addEventListener('input', agg); agg();
}
