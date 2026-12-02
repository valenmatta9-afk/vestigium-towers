import { PROJECT, FLOORS, FACHADAS, RENDERS, RECORRIDO, DOCS, ARTE } from './data.js?v=20261202b';
import { createScene } from './scene.js?v=20261202b';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── Contenido desde data.js ─────────────────────────
$('#introText').textContent = PROJECT.intro;

// Lista de pisos (de arriba hacia abajo, como el edificio)
const groups = ['Torre', 'Basamento'];
$('#floorList').innerHTML = groups.map((g) => `
  <div class="floors__group"><span>${g}</span>${FLOORS.filter((f) => f.group === g).slice().reverse()
    .map((f) => `<button data-floor="${f.id}">${esc(f.name)}</button>`).join('')}</div>`).join('');

// Galería de renders
// Visor a pantalla completa: flechas para pasar de render (también teclado y deslizar en el celular)
// y una cruz arriba a la izquierda para salir y seguir recorriendo la página.
// list: [{ src, title }], i: el que se abre primero.
function openFull(list, i = 0) {
  if (!Array.isArray(list)) list = [{ src: list, title: i || '' }], i = 0;
  const d = document.createElement('div');
  d.className = 'gal-full';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  const many = list.length > 1;
  d.innerHTML = `
    <button class="gal-full__x" type="button" aria-label="Cerrar">&times;</button>
    ${many ? '<button class="gal-full__nav gal-full__prev" type="button" aria-label="Anterior">&#8249;</button>' : ''}
    <figure class="gal-full__fig"><img alt=""><figcaption><span class="gal-full__t"></span>${many ? '<span class="gal-full__n"></span>' : ''}</figcaption></figure>
    ${many ? '<button class="gal-full__nav gal-full__next" type="button" aria-label="Siguiente">&#8250;</button>' : ''}`;
  const img = d.querySelector('img');
  const show = (k) => {
    i = (k + list.length) % list.length;
    img.src = list[i].src;
    img.alt = list[i].title;
    d.querySelector('.gal-full__t').textContent = list[i].title;
    if (many) d.querySelector('.gal-full__n').textContent = `${i + 1} / ${list.length}`;
    // precarga el siguiente y el anterior para que pasar sea instantáneo
    if (many) [i + 1, i - 1].forEach((j) => { new Image().src = list[(j + list.length) % list.length].src; });
  };
  const close = () => { d.remove(); document.removeEventListener('keydown', onKey); document.documentElement.classList.remove('is-viewing'); };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    else if (many && e.key === 'ArrowRight') show(i + 1);
    else if (many && e.key === 'ArrowLeft') show(i - 1);
  };
  d.querySelector('.gal-full__x').onclick = close;
  if (many) {
    d.querySelector('.gal-full__prev').onclick = () => show(i - 1);
    d.querySelector('.gal-full__next').onclick = () => show(i + 1);
    // deslizar con el dedo
    let x0 = null;
    d.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    d.addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 45) show(i + (dx < 0 ? 1 : -1));
    });
  }
  // que la rueda o el gesto no muevan la página ni el 3D de atrás
  d.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
  for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'click', 'touchmove']) d.addEventListener(ev, (e) => e.stopPropagation());
  document.addEventListener('keydown', onKey);
  document.documentElement.classList.add('is-viewing');
  document.body.appendChild(d);
  show(i);
  d.querySelector('.gal-full__x').focus();
}
// Galería por piso, de abajo hacia arriba (los deptos tipo van juntos)
const galGroups = [{ id: 'exterior', name: 'Exterior', items: RENDERS.filter((r) => !r.floors.length) }];
const seen = new Set();
for (const f of FLOORS) {
  const all = RENDERS.filter((r) => r.floors[0] === f.id && !seen.has(r));
  if (!all.length) continue;
  all.forEach((r) => seen.add(r));
  const items = all.filter((r) => !r.group);
  const tipo = f.id.startsWith('p') && items.every((r) => r.floors.length > 1);
  if (items.length) galGroups.push({ id: `g-${f.id}`, name: tipo ? 'Departamentos tipo' : f.name, items });
  // subgrupos con nombre propio (por ejemplo, el exterior del café en planta baja)
  for (const name of [...new Set(all.filter((r) => r.group).map((r) => r.group))]) {
    galGroups.push({ id: `g-${f.id}-${name.length}`, name, items: all.filter((r) => r.group === name) });
  }
}
$('#galNav').innerHTML = galGroups.map((g) => `<a href="#${g.id}">${esc(g.name)}</a>`).join('');
$('#gal').innerHTML = galGroups.map((g) => `
  <h3 class="gal__h" id="${g.id}">${esc(g.name)} <small>${g.items.length}</small></h3>
  <div class="gal">${g.items.map((r) => `<figure data-src="${esc(r.src)}" data-t="${esc(r.title)}"><img src="${esc(r.src)}" alt="${esc(r.title)}" loading="lazy"><figcaption>${esc(r.title)}</figcaption></figure>`).join('')}</div>`).join('');
// en la galería, las flechas recorren todos los renders en orden
const galList = $$('#gal figure').map((f) => ({ src: f.dataset.src, title: f.dataset.t }));
$$('#gal figure').forEach((f, k) => { f.onclick = () => openFull(galList, k); });

// Fachadas: un capítulo por fachada (la maqueta gira hacia cada una)
const L = (n) => `assets/planos/paginas/lamina-${String(n).padStart(2, '0')}.jpg`;
$('#fachadas').innerHTML = FACHADAS.map((f, i) => `
  <section class="ch ch--facade" id="${f.id}" data-chapter="${f.id}" data-label="${esc(f.name)}">
    <article class="copy fa">
      <p class="fa__n">Fachadas · ${i + 1} de ${FACHADAS.length + 1}</p>
      <h2>${esc(f.name)}</h2>
      <p>${esc(f.text)}</p>
      <figure class="fa__sheet" data-src="${L(f.sheet)}" data-t="${esc(f.name)} (${f.code})">
        <img src="${L(f.sheet)}" alt="Lámina de la ${esc(f.name.toLowerCase())}" loading="lazy">
        <figcaption>Lámina ${f.code}. Tocala para verla grande.</figcaption>
      </figure>
    </article>
  </section>`).join('');
$$('.fa__sheet').forEach((f) => { f.onclick = () => openFull([{ src: f.dataset.src, title: f.dataset.t }], 0); });
$$('[data-full]').forEach((f) => { f.onclick = () => openFull([{ src: f.dataset.full, title: f.querySelector('img').alt }], 0); });

$('#filmSteps').innerHTML = RECORRIDO.map((s, i) => `
  <li class="step"><span class="step__n">Paso ${i + 1} de ${RECORRIDO.length}</span>
  <h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('');
$('#artGrid').innerHTML = ARTE.map((a) => `
  <figure><div class="frame">${a.img ? `<img src="${esc(a.img)}" alt="${esc(a.title)} — ${esc(a.author)}" loading="lazy">` : '<div class="ph"></div>'}</div>
  <figcaption><strong>${esc(a.title)}</strong>${esc(a.author)}<em>${esc(a.type)}, ${esc(a.tech)}. ${esc(a.place)}.</em></figcaption></figure>`).join('');

// ── Escena 3D ───────────────────────────────────────
const sections = $$('[data-chapter]', $('main'));
const ids = sections.map((s) => s.dataset.chapter);
const scene = createScene($('#gl'), ids, FLOORS);
window.__scene = scene;

// Precarga
const loader = $('#loader');
let count = 0;
const tick = setInterval(() => {
  count = Math.min(100, count + 3 + Math.random() * 9);
  $('#loadCount').textContent = String(Math.floor(count));
  if (count >= 100) { clearInterval(tick); setTimeout(() => { loader.classList.add('is-done'); scene.construct(); }, 250); }
}, 60);
scene.start();

// ── Scroll → capítulo continuo ─────────────────────
const navLinks = $$('.nav a');
let activeId = '';
function onScroll() {
  const vc = window.scrollY + window.innerHeight / 2;
  const centers = sections.map((s) => s.offsetTop + Math.min(s.offsetHeight, window.innerHeight * 1.6) / 2);
  let f = 0;
  if (vc <= centers[0]) f = 0;
  else if (vc >= centers[centers.length - 1]) f = centers.length - 1;
  else for (let i = 0; i < centers.length - 1; i++) if (vc < centers[i + 1]) { f = i + (vc - centers[i]) / (centers[i + 1] - centers[i]); break; }

  // meseta: la cámara se queda quieta en el centro de cada capítulo
  const i = Math.floor(f), frac = f - i;
  const plateau = Math.min(1, Math.max(0, (frac - 0.3) / 0.4));
  scene.setChapter(i + plateau);

  const idx = Math.round(f);
  const id = ids[idx];
  if (id !== activeId) {
    activeId = id;
    document.body.dataset.chapter = id;
    sections.forEach((s, k) => s.classList.toggle('is-active', k === idx));
    navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${id}`));
    $('#railLabel').textContent = sections[idx].dataset.label;
    scene.setSection(id === 'documentacion', +$('#cutRange').value);
    if (id !== 'edificio') { hideTip(); if (current) selectFloor(null); }
  }
  $('#railFill').style.height = `${(f / (ids.length - 1)) * 100}%`;
  updateFilm();
}
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll);

// ── Pisos clicables ────────────────────────────────
const tip = $('#tip');
const card = $('#floorCard');
let current = null;
const floorById = Object.fromEntries(FLOORS.map((f) => [f.id, f]));
function hideTip() { tip.classList.remove('is-on'); scene.clearHover(); document.body.style.cursor = ''; }
function ndc(e) { return [(e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1]; }
const overUI = (e) => e.target.closest('.copy, .top, button, a, .gal-full');

function selectFloor(id) {
  current = id;
  scene.setFloor(id);
  document.body.classList.toggle('has-floor', !!id);
  $$('#floorList button').forEach((b) => b.classList.toggle('is-on', b.dataset.floor === id));
  if (!id) { card.hidden = true; return; }
  const f = floorById[id];
  $('#floorKind').textContent = f.kind;
  $('#floorName').textContent = f.name;
  $('#floorText').textContent = f.text;
  const all = RENDERS.filter((r) => (r.floors || []).includes(id));
  const rs = all.slice(0, 6);
  $('#floorMedia').innerHTML = rs.map((r) => `<img src="${esc(r.src)}" alt="${esc(r.title)}" loading="lazy" title="${esc(r.title)}">`).join('');
  // en el visor se pueden recorrer todos los renders del piso (aunque en la ficha entren 6)
  $$('#floorMedia img').forEach((im, k) => { im.onclick = () => openFull(all, k); });
  $('#floorPlan').hidden = !f.plan;
  card.hidden = false;
}
$$('#floorList button').forEach((b) => b.addEventListener('click', () => selectFloor(current === b.dataset.floor ? null : b.dataset.floor)));
$('#floorClose').addEventListener('click', () => selectFloor(null));
$('#floorPlan').addEventListener('click', () => {
  const f = floorById[current];
  if (!f?.plan) return;
  const k = DOCS.plantas.findIndex((d) => d.src.endsWith(`lamina-${String(f.plan).padStart(2, '0')}.jpg`));
  goTo('documentacion');
  showCat('plantas');
  if (k >= 0) showSheet('plantas', k);
});

window.addEventListener('pointermove', (e) => {
  const [x, y] = ndc(e);
  scene.setPointer(x, y);
  if (activeId !== 'edificio' || overUI(e)) return hideTip();
  const id = scene.pickFloor(x, y);
  if (id) {
    tip.textContent = floorById[id].name;
    tip.style.left = `${e.clientX}px`; tip.style.top = `${e.clientY}px`;
    tip.classList.add('is-on');
    document.body.style.cursor = 'pointer';
  } else hideTip();
});
// Zoom y giro sobre el piso abierto: rueda / pellizco para acercar, arrastrar para girar
let dragFloor = null, dragMoved = false;
const pinch = new Map();
window.addEventListener('wheel', (e) => {
  if (activeId !== 'edificio' || !current || overUI(e)) return;
  e.preventDefault();
  scene.zoomFloor(e.deltaY > 0 ? 1.12 : 1 / 1.12);
}, { passive: false });
window.addEventListener('pointerdown', (e) => {
  if (activeId !== 'edificio' || !current || overUI(e)) return;
  pinch.set(e.pointerId, e.clientX + ',' + e.clientY);
  dragFloor = { x: e.clientX, d: 0 }; dragMoved = false;
});
window.addEventListener('pointermove', (e) => {
  if (!dragFloor || !current) return;
  if (pinch.size === 2 && pinch.has(e.pointerId)) {
    const pts = [...pinch.entries()].map(([id, v]) => (id === e.pointerId ? [e.clientX, e.clientY] : v.split(',').map(Number)));
    const dist = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
    if (dragFloor.d) scene.zoomFloor(dragFloor.d / dist);
    dragFloor.d = dist;
    pinch.set(e.pointerId, e.clientX + ',' + e.clientY);
    dragMoved = true;
    return;
  }
  const dx = e.clientX - dragFloor.x;
  if (Math.abs(dx) > 3) { scene.orbitFloor(-dx * 0.006); dragFloor.x = e.clientX; dragMoved = true; }
});
const endDrag = (e) => { pinch.delete(e.pointerId); if (!pinch.size) dragFloor = null; };
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

window.addEventListener('click', (e) => {
  if (activeId !== 'edificio' || overUI(e)) return;
  if (dragMoved) { dragMoved = false; return; }
  const id = scene.pickFloor(...ndc(e));
  if (id) selectFloor(id === current ? null : id);
});
function goTo(id) {
  const s = document.getElementById(id);
  window.scrollTo({ top: s.offsetTop + Math.min(s.offsetHeight, innerHeight * 1.6) / 2 - innerHeight / 2, behavior: 'smooth' });
}
$$('[data-goto]').forEach((b) => b.addEventListener('click', () => goTo(b.dataset.goto)));
$$('.nav a, .brand, .top .cta').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href').slice(1);
  if (document.getElementById(id)) { e.preventDefault(); goTo(id); }
}));

// ── Recorrido: video controlado por scroll ─────────
const film = $('#recorrido');
const video = $('#filmVideo');
const steps = $$('.step');
const ipad = $('#ipad');
let hasVideo = false;
const soundBtn = $('#filmSound'), replayBtn = $('#filmReplay');
let filmInView = false;

// El video corre solo, con su música. Arranca al entrar en la sección y se pausa al salir.
// Si el navegador no deja reproducir con sonido (todavía no hubo un clic en la página),
// arranca sin sonido y aparece "Activar sonido".
async function playFilm() {
  if (!hasVideo || !video.paused || video.ended) return;
  try { video.muted = false; await video.play(); soundBtn.hidden = true; }
  catch {
    video.muted = true;
    try { await video.play(); } catch { /* sin reproducción automática */ }
    soundBtn.hidden = false;
  }
}
soundBtn.addEventListener('click', () => { video.muted = false; soundBtn.hidden = true; if (video.paused) video.play(); });
replayBtn.addEventListener('click', () => { replayBtn.hidden = true; video.currentTime = 0; video.muted = false; soundBtn.hidden = true; video.play(); });
video.addEventListener('ended', () => { replayBtn.hidden = false; soundBtn.hidden = true; });
video.addEventListener('timeupdate', updateFilm);
new IntersectionObserver(([e]) => {
  filmInView = e.intersectionRatio > 0.6;
  if (filmInView) playFilm(); else if (!video.paused) video.pause();
  updateFilm();
}, { threshold: [0, 0.6, 1] }).observe(film);

const onVideo = () => { hasVideo = true; film.querySelector('.film').classList.remove('no-video'); updateFilm(); if (filmInView) playFilm(); };
video.addEventListener('loadedmetadata', onVideo);
video.addEventListener('error', () => film.querySelector('.film').classList.add('no-video'));
// si el video ya cargó antes que este script (caché), 'loadedmetadata' no vuelve a dispararse
if (video.readyState >= 1) onVideo();
else setTimeout(() => { if (!hasVideo) film.querySelector('.film').classList.add('no-video'); }, 2500);

function updateFilm() {
  // los pasos y la barra siguen el tiempo del video (no el scroll)
  const p = hasVideo && video.duration ? Math.min(1, video.currentTime / video.duration) : 0;
  $('#filmFill').style.width = `${p * 100}%`;
  const n = RECORRIDO.length;
  const k = Math.min(n - 1, Math.floor(p * n));
  const inside = filmInView;
  steps.forEach((s, i) => s.classList.toggle('is-on', inside && i === k));
  const ipadStep = RECORRIDO.findIndex((s) => s.ipad);
  const onIpad = inside && k === ipadStep;
  ipad.classList.toggle('is-on', onIpad);
  if (onIpad) {
    const local = p * n - k;
    ipad.classList.toggle('is-calling', local > 0.35);
    $('#ipadFloor').textContent = local > 0.35 ? '24' : 'PB';
    $('#ipadStatus').textContent = local > 0.35 ? 'Ascensor 2 · en camino' : 'Toque para llamar';
  }
}

// ── Documentación ──────────────────────────────────
const tabs = $('#docTabs'), sheets = $('#docSheets'), stage = $('#viewerStage'), viewer = $('#viewer');
const labels = { plantas: 'Plantas', cortes: 'Cortes', vistas: 'Vistas', implantacion: 'Implantación' };
let view = { s: 1, x: 0, y: 0 };
function applyView() { stage.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.s})`; }
function zoomAt(f, cx = viewer.clientWidth / 2, cy = viewer.clientHeight / 2) {
  const s = Math.min(8, Math.max(1, view.s * f));
  view.x = cx - ((cx - view.x) * s) / view.s;
  view.y = cy - ((cy - view.y) * s) / view.s;
  view.s = s;
  if (s === 1) view.x = view.y = 0;
  applyView();
}
function showSheet(cat, i) {
  const d = DOCS[cat][i];
  view = { s: 1, x: 0, y: 0 }; applyView();
  if (d.src && /\.pdf$/i.test(d.src)) stage.innerHTML = `<iframe src="${esc(d.src)}" title="${esc(d.title)}"></iframe>`;
  else if (d.src) stage.innerHTML = `<img src="${esc(d.src)}" alt="${esc(d.title)}">`;
  else stage.innerHTML = samplePlan(cat, i);
  $('#viewerMeta').textContent = `${d.title} (${d.code})${d.src ? '' : ', lámina de ejemplo'}`;
  $$('button', sheets).forEach((b, k) => b.classList.toggle('is-on', k === i));
}
function showCat(cat) {
  $$('button', tabs).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.cat === cat)));
  sheets.innerHTML = DOCS[cat].map((d, i) => `<button data-i="${i}">${esc(d.title)}</button>`).join('');
  $$('button', sheets).forEach((b) => b.addEventListener('click', () => showSheet(cat, +b.dataset.i)));
  showSheet(cat, 0);
}
tabs.innerHTML = Object.keys(DOCS).map((c) => `<button role="tab" data-cat="${c}">${labels[c] || c}</button>`).join('');
$$('button', tabs).forEach((b) => b.addEventListener('click', () => showCat(b.dataset.cat)));
showCat('plantas');

viewer.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = viewer.getBoundingClientRect();
  zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
let drag = null;
viewer.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; drag = { x: e.clientX - view.x, y: e.clientY - view.y }; viewer.classList.add('is-drag'); viewer.setPointerCapture(e.pointerId); });
viewer.addEventListener('pointermove', (e) => { if (!drag || view.s === 1) return; view.x = e.clientX - drag.x; view.y = e.clientY - drag.y; applyView(); });
viewer.addEventListener('pointerup', () => { drag = null; viewer.classList.remove('is-drag'); });
$$('[data-zoom]').forEach((b) => b.addEventListener('click', () => {
  const z = b.dataset.zoom;
  if (z === 'reset') { view = { s: 1, x: 0, y: 0 }; applyView(); } else zoomAt(z === 'in' ? 1.4 : 1 / 1.4);
}));
viewer.addEventListener('keydown', (e) => { if (e.key === '+' || e.key === '=') zoomAt(1.25); if (e.key === '-') zoomAt(0.8); });

$('#cutRange').addEventListener('input', (e) => scene.setSection(activeId === 'documentacion', +e.target.value));

// Plano de ejemplo (se reemplaza por los planos reales de LayOut)
function samplePlan(cat, i) {
  const ink = '#1d1c1a', red = '#9c3b2a';
  const grid = Array.from({ length: 7 }, (_, k) => `<line x1="${60 + k * 80}" y1="30" x2="${60 + k * 80}" y2="370" stroke="${ink}" stroke-width=".4" stroke-dasharray="6 3 1 3"/><circle cx="${60 + k * 80}" cy="22" r="9" fill="none" stroke="${ink}" stroke-width=".6"/><text x="${60 + k * 80}" y="25" font-size="8" text-anchor="middle" font-family="monospace">${k + 1}</text>`).join('');
  let body = '';
  if (cat === 'cortes' || cat === 'vistas') {
    const floorsA = 16, floorsB = 28, base = 340;
    for (let f = 0; f <= floorsB; f++) body += `<line x1="350" y1="${base - 30 - f * 10}" x2="${cat === 'vistas' ? 520 : 520}" y2="${base - 30 - f * 10}" stroke="${ink}" stroke-width="${cat === 'cortes' ? 1.6 : 0.6}"/>`;
    for (let f = 0; f <= floorsA; f++) body += `<line x1="80" y1="${base - 30 - f * 10}" x2="240" y2="${base - 30 - f * 10}" stroke="${ink}" stroke-width="${cat === 'cortes' ? 1.6 : 0.6}"/>`;
    body += `<rect x="30" y="${base - 30}" width="540" height="30" fill="${cat === 'cortes' ? '#bdb7ac' : 'none'}" stroke="${ink}"/>
      <rect x="350" y="${base - 30 - floorsB * 10}" width="170" height="${floorsB * 10}" fill="none" stroke="${ink}" stroke-width="1.2"/>
      <rect x="80" y="${base - 30 - floorsA * 10}" width="160" height="${floorsA * 10}" fill="none" stroke="${ink}" stroke-width="1.2"/>
      <line x1="10" y1="${base}" x2="590" y2="${base}" stroke="${ink}" stroke-width="2"/>`;
  } else {
    body = `<rect x="60" y="60" width="480" height="280" fill="none" stroke="${ink}" stroke-width="3"/>
      <rect x="250" y="160" width="90" height="90" fill="#bdb7ac" stroke="${ink}" stroke-width="2"/>
      <path d="M60 200 H250 M340 200 H540 M180 60 V200 M420 200 V340 M140 200 V340" stroke="${ink}" stroke-width="1.6" fill="none"/>
      <path d="M180 200 a30 30 0 0 1 30 -30" stroke="${ink}" stroke-width=".6" fill="none"/>
      <text x="110" y="135" font-size="9" font-family="monospace">ESTAR</text><text x="440" y="135" font-size="9" font-family="monospace">COCINA</text>
      <text x="85" y="280" font-size="9" font-family="monospace">DORM.</text><text x="270" y="300" font-size="9" font-family="monospace">DORM.</text>
      <line x1="60" y1="${200 + i * 20}" x2="540" y2="${200 + i * 20}" stroke="${red}" stroke-width=".8" stroke-dasharray="12 4"/>`;
  }
  return `<svg viewBox="0 0 600 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Plano de ejemplo">
    <rect width="600" height="400" fill="#e8e3d8"/>${cat === 'cortes' || cat === 'vistas' ? '' : grid}${body}
    <text x="590" y="392" font-size="8" text-anchor="end" font-family="monospace" fill="${red}">PLANO DE EJEMPLO — REEMPLAZAR POR LAYOUT</text></svg>`;
}

// Inicializar después de declarar todo
onScroll();
