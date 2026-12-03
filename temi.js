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
  const giornoFrase = S.entries.some(e => e.date === ieri) ? ieri : (vociOrdinate().find(e => e.date < oggi) || {}).date || null;
  const vociF = giornoFrase ? vociDelGiorno(giornoFrase) : [];
  const fr = vociF.length ? fraseGiorno(vociF) : null;
  const umoreGiorno = voci => { const u = media(voci.map(umoreVoce).filter(x => x != null)); return u != null ? umoreDi(u) : null; };
  const etichettaF = !giornoFrase ? '' : giornoFrase === ieri ? 'Ieri, in una frase' : `${cap(fmtData(giornoFrase))}, in una frase`;
  const sett = [];
  for (let i = 6; i >= 0; i--) {
    const d = spostaGiorni(oggi, -i), voci = vociDelGiorno(d);
    sett.push({ d, lettera: GIORNI[parseDate(d).getDay()][0].toUpperCase(), u: umoreGiorno(voci), voci, oggi: i === 0 });
  }
  const vociOggi = vociDelGiorno(oggi);
  const ultima = vociOrdinate()[0] || null;
  const vociUltimo = ultima ? vociDelGiorno(ultima.date) : [];
  const pagMese = S.entries.filter(e => e.date.startsWith(oggi.slice(0, 7))).length;
  return {
    oggi, now, h, saluto, sera: h >= 17 || h < 4,
    nome: imp.nome ? `, <em>${esc(imp.nome)}</em>` : '',
    giornoFrase, vociF, fr, umF: umoreGiorno(vociF), etichettaF,
    sett, vociOggi, umOggi: umoreGiorno(vociOggi), ultima, vociUltimo, umUltimo: umoreGiorno(vociUltimo),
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
  return `<div class="top-actions">${conTema ? btnTema() : ''}<a class="icon-btn" href="#impostazioni" aria-label="Impostazioni">${ICON.impostazioni}</a></div>`;
}
function _avvisi() {
  return `${SYNC.cfg ? `<a href="#impostazioni" class="chip-sync t-sync" data-sync-stato data-fase="${SYNC.fase}">${TESTI_SYNC[SYNC.fase] || ''}</a>` : ''}
  ${SYNC.serveGestoBackup ? `<button class="banner banner-btn" data-backup-gesto><span style="font-size:22px">☁️</span><div><b>Aggiorna il backup su iCloud</b>Il computer chiede il permesso di scrivere nella cartella: tocca qui.</div></button>` : ''}`;
}
function _ricordi(D, titolo = 'Ricordi') {
  return D.ricordi.length ? `<h2 class="sec-title t-sez">${titolo}</h2>${htmlStorie(D.ricordi)}` : '';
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
  else if (st === 'aurora') homeAurora(el, D);
  else homeCielo(el, D);
  idrataFoto(el);
  el.addEventListener('click', async ev => {
    if (ev.target.closest('[data-vai-cal]')) { diarioStato.vista = 'calendario'; diarioStato.mese = D.oggi.slice(0, 7); ls.set('diario.vista', 'calendario'); }
    const bk = ev.target.closest('[data-backup-gesto]');
    if (bk) { const r = await backupInCartella(true); toast(r === 'ok' ? 'Backup salvato su iCloud ✓' : 'Permesso non concesso'); if (r === 'ok') bk.remove(); }
  });
}
