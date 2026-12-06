import { resolvePalette } from './SlideGeneratorPanel.jsx'

// ── HTML de presentación — datos embebidos como base64 ───────────────────────
export function buildPresentationHTML(slides, palette, customPalette) {
  const pal = resolvePalette(palette, customPalette)
  // Para la presentación en vivo usamos el link directo a la foto (hotlink,
  // como pide la guía de Unsplash) — el dataUri pesado solo hace falta para
  // incrustar en .pptx/.jpg, así que lo sacamos antes de embeber el JSON acá,
  // si no cada foto de ~500KB-1MB en base64 infla innecesariamente el .html.
  const slidesForHtml = slides.map(s => s.image
    ? { ...s, image: { url: s.image.url, photographer: s.image.photographer, photographerUrl: s.image.photographerUrl, source: s.image.source } }
    : s
  )
  // Base64 evita problemas con caracteres especiales, comillas o </script> en el texto
  const slidesB64 = btoa(unescape(encodeURIComponent(JSON.stringify(slidesForHtml))))

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Presentación</title>
<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html,body{width:100%;height:100%;background:#111;overflow:hidden;user-select:none}
#stage{position:relative;width:100%;height:100%}
.slide{
  display:none;position:absolute;inset:0;
  background:#${pal.bg};
  background-size:cover;background-position:center;
  flex-direction:column;justify-content:center;align-items:center;
  padding:5% 7%;
}
.slide.active{display:flex}
.slide.has-image::before{
  content:'';position:absolute;inset:0;
  background:linear-gradient(180deg, rgba(0,0,0,.45), rgba(0,0,0,.68));
  z-index:0;
}
.slide.has-image>*:not(.top-bar):not(.image-credit){position:relative;z-index:1}
.slide.has-image .slide-title-main,
.slide.has-image .slide-heading{color:#fdf6e3;text-shadow:0 2px 10px rgba(0,0,0,.6)}
.slide.has-image .slide-subtitle,
.slide.has-image .points-list li,
.slide.has-image .slide-verse-title{color:#f0ead6;text-shadow:0 1px 6px rgba(0,0,0,.55)}
.top-bar{position:absolute;top:0;left:0;right:0;height:7px;background:#${pal.accent};z-index:2}
.image-credit{
  position:absolute;right:14px;bottom:14px;z-index:2;
  font-family:Calibri,sans-serif;font-size:10px;color:rgba(255,255,255,.65);
  text-shadow:0 1px 3px rgba(0,0,0,.7);text-align:right;
}
.image-credit a{color:rgba(255,255,255,.75);text-decoration:none}
.slide-title-main{
  font-family:Georgia,serif;font-size:clamp(28px,4.5vw,64px);
  font-weight:700;color:#${pal.title};
  text-align:center;line-height:1.2;max-width:86%;
}
.slide-subtitle{
  font-family:Calibri,sans-serif;font-size:clamp(15px,2.1vw,28px);
  color:#${pal.accent};text-align:center;margin-top:4%;
  font-style:italic;max-width:76%;
}
.slide-verse-title{
  font-family:Calibri,sans-serif;font-size:clamp(12px,1.3vw,18px);
  color:#${pal.text};text-align:center;margin-top:5%;
  font-style:italic;max-width:66%;opacity:.82;
}
.content-slide{align-items:flex-start}
.slide-heading{
  font-family:Georgia,serif;font-size:clamp(18px,2.6vw,40px);
  font-weight:700;color:#${pal.title};line-height:1.2;
  margin-bottom:2%;max-width:92%;
}
.accent-line{
  width:clamp(50px,7vw,110px);height:4px;
  background:#${pal.accent};margin-bottom:3.5%;border-radius:2px;
}
.points-list{list-style:none;width:100%;max-width:90%}
.points-list li{
  display:flex;align-items:flex-start;gap:14px;
  font-family:Calibri,sans-serif;font-size:clamp(13px,1.85vw,26px);
  color:#${pal.text};line-height:1.45;margin-bottom:2.8%;
}
.bullet-dot{
  flex-shrink:0;width:9px;height:9px;margin-top:.5em;
  border-radius:50%;background:#${pal.accent};
}
.verse-bar{
  position:absolute;bottom:0;left:0;right:0;
  background:#${pal.verseBg};padding:10px 6%;
  font-family:Calibri,sans-serif;font-size:clamp(11px,1.15vw,16px);
  color:#${pal.text};text-align:center;font-style:italic;opacity:.9;
}
/* Miniaturas laterales */
#thumbs{
  position:fixed;right:0;top:0;bottom:0;width:160px;
  overflow-y:auto;background:rgba(0,0,0,.75);
  padding:10px 8px;display:none;flex-direction:column;gap:8px;
  z-index:200;scrollbar-width:thin;
}
#thumbs.visible{display:flex}
.thumb{
  border:2px solid transparent;border-radius:4px;cursor:pointer;
  background:#${pal.bg};padding:8px 6px;
  font-family:Calibri,sans-serif;font-size:11px;color:#${pal.text};
  line-height:1.3;transition:border-color .15s;flex-shrink:0;
}
.thumb.active-thumb{border-color:#${pal.accent}}
.thumb-num{font-size:9px;color:#${pal.accent};margin-bottom:3px;font-weight:700}
/* Controles */
#controls{
  position:fixed;bottom:18px;left:50%;transform:translateX(-50%);
  display:flex;gap:10px;align-items:center;
  background:rgba(0,0,0,.55);border-radius:40px;
  padding:7px 18px;backdrop-filter:blur(8px);
  transition:opacity .3s;z-index:100;
}
#controls.hidden{opacity:0;pointer-events:none}
#controls button{
  background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.25);
  color:#fff;border-radius:50%;width:36px;height:36px;
  font-size:18px;cursor:pointer;display:flex;align-items:center;
  justify-content:center;transition:background .15s;
}
#controls button:hover{background:rgba(255,255,255,.3)}
#controls button:disabled{opacity:.3;cursor:default}
#slide-counter{
  color:rgba(255,255,255,.75);font-size:13px;
  font-family:Calibri,sans-serif;min-width:52px;text-align:center;
}
.ctrl-wide{
  border-radius:8px!important;width:auto!important;
  padding:0 12px!important;font-size:12px!important;white-space:nowrap;
}
@keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
.slide.active>*{animation:fadeUp .3s ease both}
</style>
</head>
<body>
<div id="stage"></div>
<div id="thumbs"></div>
<div id="controls">
  <button id="prev-btn" title="Anterior (←)">&#8249;</button>
  <span id="slide-counter"></span>
  <button id="next-btn" title="Siguiente (→)">&#8250;</button>
  <button id="thumbs-btn" class="ctrl-wide" title="Miniaturas (T)">&#8862;</button>
  <button id="fs-btn" class="ctrl-wide" title="Pantalla completa (F)">&#9974; Pantalla completa</button>
</div>
<script>
var slides = JSON.parse(decodeURIComponent(escape(atob('${slidesB64}'))));
var cur = 0, hideTimer = null, thumbsVisible = false;

function esc(s) {
  return String(s||'')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function buildStage() {
  var stage = document.getElementById('stage');
  var thumbsEl = document.getElementById('thumbs');
  slides.forEach(function(sl, i) {
    var div = document.createElement('div');
    var hasImage = !!(sl.image && sl.image.url);
    div.className = 'slide' + (i > 0 ? ' content-slide' : '') + (i === 0 ? ' active' : '') + (hasImage ? ' has-image' : '');
    // Hotlink directo a la foto (no la reincrustamos) — así cumplimos con
    // la guía de Unsplash de linkear en vez de rehostear la imagen.
    if (hasImage) div.style.backgroundImage = "url('" + sl.image.url + "')";
    div.innerHTML = '<div class="top-bar"></div>' + (i === 0 ? buildTitle(sl) : buildContent(sl)) + buildCredit(sl);
    stage.appendChild(div);
    var th = document.createElement('div');
    th.className = 'thumb' + (i === 0 ? ' active-thumb' : '');
    th.innerHTML = '<div class="thumb-num">' + (i+1) + '</div>' + esc(sl.title || '');
    th.addEventListener('click', (function(idx){ return function(){ goTo(idx); }; })(i));
    thumbsEl.appendChild(th);
  });
  updateUI();
}

function buildCredit(sl) {
  if (!sl.image) return '';
  var name = esc(sl.image.photographer || '');
  var label = sl.image.source === 'unsplash' ? 'Unsplash' : 'Pexels';
  var nameHtml = sl.image.photographerUrl
    ? '<a href="' + sl.image.photographerUrl + '" target="_blank" rel="noopener noreferrer">' + name + '</a>'
    : name;
  return '<div class="image-credit">Foto: ' + nameHtml + ' · ' + label + '</div>';
}

function buildTitle(sl) {
  return '<div class="slide-title-main">' + esc(sl.title) + '</div>'
    + (sl.subtitle ? '<div class="slide-subtitle">' + esc(sl.subtitle) + '</div>' : '')
    + (sl.verse    ? '<div class="slide-verse-title">' + esc(sl.verse) + '</div>' : '');
}

function buildContent(sl) {
  var pts = (sl.points||[]).map(function(p){
    return '<li><span class="bullet-dot"></span><span>' + esc(p) + '</span></li>';
  }).join('');
  return '<div class="slide-heading">' + esc(sl.title) + '</div>'
    + '<div class="accent-line"></div>'
    + (pts ? '<ul class="points-list">' + pts + '</ul>' : '')
    + (sl.verse ? '<div class="verse-bar">' + esc(sl.verse) + '</div>' : '');
}

function goTo(n) {
  var all = document.querySelectorAll('.slide');
  var thumbs = document.querySelectorAll('.thumb');
  all[cur].classList.remove('active');
  thumbs[cur].classList.remove('active-thumb');
  cur = Math.max(0, Math.min(slides.length - 1, n));
  all[cur].classList.add('active');
  thumbs[cur].classList.add('active-thumb');
  thumbs[cur].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  updateUI();
}

function updateUI() {
  document.getElementById('slide-counter').textContent = (cur+1) + ' / ' + slides.length;
  document.getElementById('prev-btn').disabled = cur === 0;
  document.getElementById('next-btn').disabled = cur === slides.length - 1;
}

document.getElementById('prev-btn').onclick = function(){ goTo(cur-1); showControls(); };
document.getElementById('next-btn').onclick = function(){ goTo(cur+1); showControls(); };
document.getElementById('fs-btn').onclick   = toggleFS;
document.getElementById('thumbs-btn').onclick = toggleThumbs;

function toggleFS() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(function(){});
  else document.exitFullscreen();
}
function toggleThumbs() {
  thumbsVisible = !thumbsVisible;
  document.getElementById('thumbs').classList.toggle('visible', thumbsVisible);
  document.getElementById('thumbs-btn').textContent = thumbsVisible ? '\u2715' : '\u229e';
}

// Evita que la pantalla se apague sola durante la predicación — sin esto,
// varios minutos parado en la misma diapositiva sin tocar nada puede
// hacer que la tablet se bloquee en medio del sermón. No todos los
// navegadores lo soportan (Safari/iPad todavía no) — si falla, no rompe
// nada, solo no protege la pantalla en ese caso.
var wakeLock = null;
async function requestWakeLock() {
  if (!('wakeLock' in navigator)) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* no disponible ahora, seguir sin esto */ }
}
requestWakeLock();
document.addEventListener('visibilitychange', function() {
  if (document.visibilityState === 'visible') requestWakeLock();
});

document.addEventListener('keydown', function(e) {
  var tag = document.activeElement && document.activeElement.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.key==='ArrowRight'||e.key==='ArrowDown'||e.key===' '){ e.preventDefault(); goTo(cur+1); }
  if (e.key==='ArrowLeft' ||e.key==='ArrowUp')               { e.preventDefault(); goTo(cur-1); }
  if (e.key==='f'||e.key==='F') toggleFS();
  if (e.key==='t'||e.key==='T') toggleThumbs();
  if (e.key==='Home') goTo(0);
  if (e.key==='End')  goTo(slides.length-1);
  showControls();
});

function showControls() {
  document.getElementById('controls').classList.remove('hidden');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(function(){ document.getElementById('controls').classList.add('hidden'); }, 3500);
}
document.addEventListener('mousemove', showControls);
document.addEventListener('touchstart', showControls, { passive: true });

var tx = 0, ty = 0;
document.addEventListener('touchstart', function(e){ tx=e.touches[0].clientX; ty=e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchend', function(e){
  var dx=e.changedTouches[0].clientX-tx, dy=e.changedTouches[0].clientY-ty;
  if (Math.abs(dx)>Math.abs(dy) && Math.abs(dx)>40) { dx<0 ? goTo(cur+1) : goTo(cur-1); }
});

buildStage();
showControls();
</script>
</body>
</html>`
}
