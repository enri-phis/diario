'use strict';
/* =========================================================
   Mappa del Diario: dove hai scritto le tue pagine.
   Il luogo viene dal campo "Dove ti trovavi?" (e.place). Le città note hanno le coordinate qui sotto,
   senza chiedere niente a servizi esterni; per le altre le posizioni tu, una volta, toccando la mappa
   (salvate in imp.luoghi e sincronizzate con le impostazioni). Le tessere della mappa vengono da OpenStreetMap.
   ========================================================= */
const LUOGHI_NOTI = {
  milano: [45.4642, 9.19], genova: [44.4056, 8.9463], bologna: [44.4949, 11.3426], torino: [45.0703, 7.6869], roma: [41.9028, 12.4964],
  napoli: [40.8518, 14.2681], firenze: [43.7696, 11.2558], venezia: [45.4408, 12.3155], verona: [45.4384, 10.9916], padova: [45.4064, 11.8768],
  trieste: [45.6495, 13.7768], trento: [46.0748, 11.1217], bolzano: [46.4983, 11.3548], brescia: [45.5416, 10.2118], bergamo: [45.6983, 9.6773],
  como: [45.8081, 9.0852], monza: [45.5845, 9.2744], pavia: [45.1847, 9.1582], piacenza: [45.0526, 9.693], parma: [44.8015, 10.3279],
  'reggio emilia': [44.6983, 10.6312], modena: [44.6471, 10.9252], ferrara: [44.8381, 11.6198], ravenna: [44.4184, 12.2035], rimini: [44.0678, 12.5695],
  cesena: [44.1391, 12.2431], forli: [44.2227, 12.0407], 'la spezia': [44.1025, 9.8241], savona: [44.3091, 8.4772], imperia: [43.8897, 8.0384],
  sanremo: [43.8159, 7.7761], camogli: [44.3497, 9.1552], recco: [44.3627, 9.1438], rapallo: [44.35, 9.2297], portofino: [44.3036, 9.2097],
  'santa margherita ligure': [44.3349, 9.2112], 'sestri levante': [44.2727, 9.3966], bogliasco: [44.379, 9.0697], nervi: [44.3807, 9.0379],
  'cinque terre': [44.1272, 9.7096], lerici: [44.0762, 9.9113], alassio: [44.0078, 8.173], finale: [44.1694, 8.3436], 'finale ligure': [44.1694, 8.3436],
  pisa: [43.7228, 10.4017], lucca: [43.8429, 10.5027], livorno: [43.5485, 10.3106], siena: [43.3188, 11.3308], arezzo: [43.4633, 11.8796],
  perugia: [43.1107, 12.3908], assisi: [43.0707, 12.6196], orvieto: [42.7185, 12.1107], terni: [42.5636, 12.6427], spoleto: [42.7351, 12.7386],
  bolsena: [42.6449, 11.9851], bagnoregio: [42.627, 12.0907], 'civita di bagnoregio': [42.6276, 12.1137], viterbo: [42.4207, 12.1077],
  ancona: [43.6158, 13.5189], pesaro: [43.9098, 12.9131], urbino: [43.7262, 12.6365], pescara: [42.4618, 14.2161], 'l aquila': [42.3498, 13.3995],
  bari: [41.1171, 16.8719], lecce: [40.3515, 18.175], taranto: [40.4644, 17.247], brindisi: [40.6327, 17.9418], matera: [40.6664, 16.6044],
  salerno: [40.6824, 14.7681], amalfi: [40.634, 14.6027], positano: [40.6281, 14.485], sorrento: [40.6263, 14.3758], capri: [40.5532, 14.2222],
  ischia: [40.7313, 13.9466], 'reggio calabria': [38.1113, 15.6473], cosenza: [39.2983, 16.2538], palermo: [38.1157, 13.3615], catania: [37.5079, 15.083],
  siracusa: [37.0755, 15.2866], messina: [38.1938, 15.554], taormina: [37.8516, 15.2853], agrigento: [37.3111, 13.5765], trapani: [38.0176, 12.5365],
  cagliari: [39.2238, 9.1217], sassari: [40.7259, 8.5557], olbia: [40.9233, 9.4985], alghero: [40.5589, 8.3197], aosta: [45.7376, 7.3172],
  udine: [46.0711, 13.2346], treviso: [45.6669, 12.243], vicenza: [45.5455, 11.5354], mantova: [45.1564, 10.7914], cremona: [45.1332, 10.0227],
  lodi: [45.3097, 9.5037], varese: [45.8206, 8.8251], lecco: [45.8566, 9.3977], novara: [45.4469, 8.6219], alessandria: [44.9133, 8.6151],
  asti: [44.9003, 8.2064], cuneo: [44.3845, 7.5427], assago: [45.4084, 9.125], rho: [45.5309, 9.0402], sesto: [45.5355, 9.2312],
  'sesto san giovanni': [45.5355, 9.2312], 'cologno monzese': [45.5287, 9.2779], segrate: [45.4911, 9.2963], 'san donato milanese': [45.4185, 9.2668],
  courmayeur: [45.7964, 6.9728], cortina: [46.5405, 12.1357], 'cortina d ampezzo': [46.5405, 12.1357], 'madonna di campiglio': [46.2297, 10.8268],
  'lago di garda': [45.6, 10.65], garda: [45.5765, 10.7086], sirmione: [45.4973, 10.6066], 'lago di como': [45.99, 9.26], bellagio: [45.9875, 9.2617],
  londra: [51.5072, -0.1276], parigi: [48.8566, 2.3522], berlino: [52.52, 13.405], barcellona: [41.3874, 2.1686], madrid: [40.4168, -3.7038],
  lisbona: [38.7223, -9.1393], amsterdam: [52.3676, 4.9041], bruxelles: [50.8503, 4.3517], vienna: [48.2082, 16.3738], praga: [50.0755, 14.4378],
  copenaghen: [55.6761, 12.5683], copenhagen: [55.6761, 12.5683], stoccolma: [59.3293, 18.0686], oslo: [59.9139, 10.7522], monaco: [48.1351, 11.582],
  zurigo: [47.3769, 8.5417], ginevra: [46.2044, 6.1432], nizza: [43.7102, 7.262], marsiglia: [43.2965, 5.3698], atene: [37.9838, 23.7275],
  dublino: [53.3498, -6.2603], edimburgo: [55.9533, -3.1883], budapest: [47.4979, 19.0402], valencia: [39.4699, -0.3763], 'new york': [40.7128, -74.006],
};
const normLuogo = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`.]/g, ' ').replace(/\s+/g, ' ').trim();
/** "Orvieto/Genova", "Bolsena - Bagnoregio" → ['orvieto', 'genova'] */
const partiLuogo = s => normLuogo(s).split(/\s*(?:\/|,|;|\+| - | e )\s*/).map(x => x.trim()).filter(Boolean);
function coordLuogo(n) {
  const mie = imp.luoghi || {};
  if (mie[n]) return mie[n];
  if (LUOGHI_NOTI[n]) return LUOGHI_NOTI[n];
  return null;
}
/** Le pagine raggruppate per luogo: { nome, coord, voci[] } */
function luoghiDelDiario() {
  const per = new Map();
  for (const e of pagine()) {
    if (!pieno(e.place)) continue;
    for (const n of partiLuogo(e.place)) {
      if (!per.has(n)) per.set(n, { nome: n, etichetta: '', voci: [] });
      const g = per.get(n);
      g.voci.push(e);
      if (!g.etichetta) g.etichetta = e.place.split(/\/|,|;/).map(x => x.trim()).find(x => normLuogo(x) === n) || n;
    }
  }
  return [...per.values()].map(g => ({ ...g, coord: coordLuogo(g.nome) })).sort((a, b) => b.voci.length - a.voci.length);
}

let _leaflet = null;
function caricaLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (_leaflet) return _leaflet;
  _leaflet = new Promise((res, rej) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(css);
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    s.onload = () => res(window.L); s.onerror = () => { _leaflet = null; rej(new Error('mappa')); };
    document.head.appendChild(s);
  });
  return _leaflet;
}

/** Disegna la vista "Mappa" dentro il box della lista del Diario */
async function disegnaMappa(box) {
  const luoghi = luoghiDelDiario();
  const noti = luoghi.filter(l => l.coord), ignoti = luoghi.filter(l => !l.coord);
  box.innerHTML = `<div class="mappa-box"><div id="mappa" class="mappa"><div class="mappa-carica">Carico la mappa…</div></div>
    <p class="mappa-nota">${noti.length ? `${noti.length} ${noti.length === 1 ? 'luogo' : 'luoghi'} · ${noti.reduce((s, l) => s + l.voci.length, 0)} pagine` : 'Quando scrivi, compila “Dove ti trovavi?”: le pagine compariranno qui.'}</p>
    ${ignoti.length ? `<div class="card mappa-ignoti"><b>Luoghi da posizionare</b><small>Tocca un nome, poi tocca la mappa nel punto giusto.</small>
      <div class="chips small">${ignoti.map(l => `<button class="chip" data-posiziona="${esc(l.nome)}">${esc(l.etichetta)} · ${l.voci.length}</button>`).join('')}</div></div>` : ''}
    <div class="mappa-elenco">${luoghi.map(l => `<button class="mappa-riga" data-luogo="${esc(l.nome)}"><span>${esc(cap(l.etichetta))}</span><small>${l.voci.length} ${l.voci.length === 1 ? 'pagina' : 'pagine'}</small></button>`).join('')}</div></div>`;
  let L;
  try { L = await caricaLeaflet(); } catch { $('#mappa', box).innerHTML = '<div class="mappa-carica">Per vedere la mappa serve la connessione.</div>'; return; }
  const div = $('#mappa', box);
  if (!div || !div.isConnected) return;
  div.innerHTML = '';
  const m = L.map(div, { zoomControl: false, attributionControl: true }).setView([42.5, 12.5], 5);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(m);
  L.control.zoom({ position: 'bottomright' }).addTo(m);
  const segni = new Map();
  const icona = n => L.divIcon({ className: 'pin-diario', html: `<span>${n}</span>`, iconSize: [34, 34], iconAnchor: [17, 17] });
  for (const l of noti) {
    const pop = `<b>${esc(cap(l.etichetta))}</b><div class="pin-lista">${l.voci.slice(0, 12).map(e => `<a href="#voce/${e.id}">${esc(cap(fmtData(e.date, { anno: 'auto' })))}${e.title ? ` · ${esc(e.title)}` : ''}</a>`).join('')}${l.voci.length > 12 ? `<small>e altre ${l.voci.length - 12}</small>` : ''}</div>`;
    segni.set(l.nome, L.marker(l.coord, { icon: icona(l.voci.length) }).addTo(m).bindPopup(pop));
  }
  if (noti.length) m.fitBounds(L.latLngBounds(noti.map(l => l.coord)).pad(0.3), { maxZoom: 9 });
  setTimeout(() => m.invalidateSize(), 50);

  let daPosizionare = '';
  m.on('click', ev => {
    if (!daPosizionare) return;
    imp.luoghi = Object.assign({}, imp.luoghi || {}, { [daPosizionare]: [+ev.latlng.lat.toFixed(4), +ev.latlng.lng.toFixed(4)] });
    salvaImp();
    if (typeof syncSegnaImpostazioni === 'function') syncSegnaImpostazioni();
    toast('Luogo salvato sulla mappa');
    daPosizionare = '';
    disegnaMappa(box);
  });
  box.onclick = ev => {
    const p = ev.target.closest('[data-posiziona]');
    if (p) { daPosizionare = p.dataset.posiziona; $$('[data-posiziona]', box).forEach(x => x.classList.toggle('on', x === p)); toast('Ora tocca la mappa nel punto giusto'); return; }
    const r = ev.target.closest('[data-luogo]');
    if (r) {
      const s = segni.get(r.dataset.luogo);
      if (s) { m.setView(s.getLatLng(), 11); s.openPopup(); div.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      else { daPosizionare = r.dataset.luogo; toast('Questo luogo non è ancora sulla mappa: toccala nel punto giusto'); }
    }
  };
}
