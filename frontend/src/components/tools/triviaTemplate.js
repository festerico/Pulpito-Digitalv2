

// ── Temas/libros disponibles para la trivia ───────────────────────────────────
const TRIVIA_TEMAS = [
  { label: 'Aleatorio (AT y NT)', value: '' },
  { label: 'Génesis',             value: 'el libro de Génesis' },
  { label: 'Éxodo',               value: 'el libro de Éxodo' },
  { label: 'Salmos',              value: 'el libro de Salmos' },
  { label: 'Proverbios',          value: 'el libro de Proverbios' },
  { label: 'Isaías',              value: 'el libro de Isaías' },
  { label: 'Daniel',              value: 'el libro de Daniel' },
  { label: 'Evangelios',          value: 'los cuatro Evangelios (Mateo, Marcos, Lucas, Juan)' },
  { label: 'Juan',                value: 'el Evangelio de Juan' },
  { label: 'Hechos',              value: 'el libro de Hechos de los Apóstoles' },
  { label: 'Romanos',             value: 'la carta a los Romanos' },
  { label: 'Apocalipsis',         value: 'el libro de Apocalipsis' },
  { label: 'Vida de Jesús',       value: 'la vida, milagros y enseñanzas de Jesús' },
  { label: 'Personajes bíblicos', value: 'personajes importantes del Antiguo y Nuevo Testamento' },
  { label: 'Milagros bíblicos',   value: 'milagros del Antiguo y Nuevo Testamento' },
  { label: 'Profetas',            value: 'los profetas del Antiguo Testamento y sus mensajes' },
  { label: 'Epístolas de Pablo',  value: 'las cartas del apóstol Pablo' },
]

const TRIVIA_DIFICULTADES = ['Fácil', 'Intermedio', 'Difícil']

// ── HTML autónomo de la Trivia Bíblica (se abre en ventana nueva) ─────────────
export function buildTriviaHTML(apiUrl, preloadedVerseTexts) {
  const temas = JSON.stringify(TRIVIA_TEMAS)
  const difs  = JSON.stringify(TRIVIA_DIFICULTADES)

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Trivia Bíblica</title>
<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
body{background:#0f1923;color:#e8e4d9;font-family:'Source Serif 4',Georgia,serif;min-height:100vh;display:flex;align-items:flex-start;justify-content:center;padding:20px}
.card{background:#1a2636;border:1px solid #2a3d52;border-radius:18px;padding:36px 32px;max-width:480px;width:100%;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.5)}
.card-wide{max-width:560px;width:100%;display:flex;flex-direction:column}.card-top{border-radius:18px 18px 0 0;overflow:hidden;border:1px solid #2a3d52;border-bottom:none;background:#1a2636}.card-body{background:#1a2636;border:1px solid #2a3d52;border-top:none;border-radius:0 0 18px 18px;padding:20px 28px 28px;box-shadow:0 12px 40px rgba(0,0,0,.5)}
h1{color:#c9a227;font-size:24px;letter-spacing:1px;margin:10px 0 4px}
.sub{color:#7a8a99;font-size:13px;margin-bottom:28px}
.cross{font-size:48px;display:block;margin-bottom:6px}
label{display:block;color:#e8e4d9;font-size:13px;margin-bottom:8px;text-align:left}
select,input{width:100%;padding:10px 12px;background:#0f1923;border:1px solid #2a3d52;border-radius:8px;color:#e8e4d9;font-size:14px;font-family:'Source Serif 4',Georgia,serif;margin-bottom:16px;outline:none}
select:focus,input:focus{border-color:#c9a227}
.btn-row{display:flex;gap:8px;justify-content:center;margin-bottom:24px;flex-wrap:wrap}.dif-row{display:flex;gap:8px;justify-content:center;margin-bottom:16px;flex-wrap:wrap}
.btn-dif{padding:8px 16px;border-radius:8px;font-family:'Source Serif 4',Georgia,serif;font-size:13px;cursor:pointer;transition:all .2s;border:2px solid #2a3d52;background:transparent;color:#7a8a99}
.btn-dif.active{border-color:#c9a227;background:#c9a22733;color:#c9a227}
.btn-primary{width:100%;padding:14px;background:#c9a227;border:none;border-radius:10px;color:#1a1000;font-weight:700;font-size:15px;cursor:pointer;font-family:'Source Serif 4',Georgia,serif;letter-spacing:.5px;transition:opacity .15s}
.btn-primary:hover{opacity:.9}
.btn-primary:disabled{opacity:.5;cursor:not-allowed}
.btn-secondary{flex:1;padding:12px;background:transparent;border:1.5px solid #2a3d52;border-radius:9px;color:#7a8a99;cursor:pointer;font-family:'Source Serif 4',Georgia,serif;font-size:13px}
.progress-bar{height:5px;background:#1e2d40;border-radius:3px;margin-bottom:22px;overflow:hidden}
.progress-fill{height:100%;background:#c9a227;border-radius:3px;transition:width .4s}
.q-card{background:#1a2636;border:1px solid #2a3d52;border-radius:14px;padding:24px 20px;margin-bottom:14px;text-align:left;font-size:16px;line-height:1.7;color:#e8e4d9}
.opt{padding:13px 16px;background:#1e2d40;border:1.5px solid #2a3d52;border-radius:10px;color:#e8e4d9;cursor:pointer;text-align:left;font-size:15px;font-family:'Source Serif 4',Georgia,serif;transition:all .2s;display:flex;align-items:center;gap:12px;margin-bottom:8px;width:100%}
.opt:hover:not(:disabled){border-color:#c9a227;background:#c9a22720}
.opt.correct{background:#2d6a4f55;border-color:#2d6a4f;color:#a8e6c1}
.opt.wrong{background:#c1121f33;border-color:#c1121f;color:#ffaaaa}
.opt:disabled{cursor:default}
.opt-letter{opacity:.5;font-weight:700;min-width:18px}
.ref-row{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-top:4px}
.ref{color:#c9a227;font-size:13px;font-style:italic}
.score-big{font-size:52px;font-weight:700;color:#e8e4d9;margin:8px 0 4px}
.score-sub{font-size:13px;color:#7a8a99;margin-bottom:14px}
.score-bar{height:8px;background:#0f1923;border-radius:4px;margin:0 0 20px;overflow:hidden}
.hist{display:flex;justify-content:center;gap:5px;flex-wrap:wrap;margin-bottom:24px}
.hist-dot{width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px}
.msg{color:#7a8a99;font-size:14px;line-height:1.6;font-style:italic;margin-bottom:24px}
.err{color:#ffaaaa;font-size:13px;margin-bottom:14px}
/* ── Partículas de fondo ── */
#particles{position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:0;overflow:hidden}
.particle{position:absolute;border-radius:50%;animation:float-up linear infinite;opacity:0}
@keyframes float-up{0%{transform:translateY(100vh) scale(0);opacity:0}10%{opacity:.6}80%{opacity:.3}100%{transform:translateY(-10vh) scale(1.2) rotate(360deg);opacity:0}}

/* ── Loading ── */
@keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(.85)}}
@keyframes orbit{0%{transform:rotate(0deg) translateX(28px) rotate(0deg)}100%{transform:rotate(360deg) translateX(28px) rotate(-360deg)}}
.loading-cross{font-size:40px;animation:pulse 1.5s ease-in-out infinite;display:block;margin-bottom:14px}
.loading-orbit{position:relative;width:80px;height:80px;margin:0 auto 18px;display:flex;align-items:center;justify-content:center}
.orbit-center{font-size:36px;animation:pulse 2s ease-in-out infinite}
.orbit-dot{position:absolute;font-size:14px;animation:orbit linear infinite}

/* ── Entrada de card ── */
@keyframes card-enter{0%{opacity:0;transform:translateY(32px) scale(.96)}60%{transform:translateY(-4px) scale(1.01)}100%{opacity:1;transform:translateY(0) scale(1)}}
@keyframes card-exit{0%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(-24px) scale(.97)}}
.card-enter{animation:card-enter .45s cubic-bezier(.22,1,.36,1) forwards}

/* ── Opciones stagger ── */
@keyframes opt-in{0%{opacity:0;transform:translateX(-22px)}100%{opacity:1;transform:translateX(0)}}
.opt{padding:13px 16px;background:#1e2d40;border:1.5px solid #2a3d52;border-radius:10px;color:#e8e4d9;cursor:pointer;text-align:left;font-size:15px;font-family:'Source Serif 4',Georgia,serif;transition:border-color .2s,background .2s,transform .15s,box-shadow .2s;display:flex;align-items:center;gap:12px;margin-bottom:8px;width:100%;opacity:0;animation:opt-in .35s cubic-bezier(.22,1,.36,1) forwards}
.opt:hover:not(:disabled){border-color:#c9a227;background:#c9a22720;transform:translateX(4px);box-shadow:0 0 0 1px #c9a22744}
.opt.correct{opacity:1;background:linear-gradient(135deg,#2d6a4f88,#1a4a3288);border-color:#2d6a4f;color:#a8e6c1;animation:correct-burst .5s cubic-bezier(.22,1,.36,1) forwards}
.opt.wrong{opacity:1;background:linear-gradient(135deg,#c1121f55,#8b000044);border-color:#c1121f;color:#ffaaaa;animation:wrong-shake .4s ease forwards}
.opt:disabled{cursor:default}
.opt-letter{opacity:.5;font-weight:700;min-width:18px}

/* ── Feedback correcto/incorrecto ── */
@keyframes correct-burst{0%{transform:scale(1)}20%{transform:scale(1.04)}50%{transform:scale(.98)}100%{transform:scale(1);box-shadow:0 0 0 4px #2d6a4f44,0 0 24px #2d6a4f33}}
@keyframes wrong-shake{0%,100%{transform:translateX(0)}15%{transform:translateX(-8px)}30%{transform:translateX(7px)}45%{transform:translateX(-6px)}60%{transform:translateX(5px)}75%{transform:translateX(-3px)}90%{transform:translateX(2px)}}
@keyframes correct-flash{0%{background:rgba(45,106,79,.35)}100%{background:transparent}}
.correct-overlay{animation:correct-flash .6s ease forwards}

/* ── Confeti al responder correcto ── */
.confetti-piece{position:fixed;width:8px;height:8px;pointer-events:none;z-index:999;animation:confetti-fall linear forwards}
@keyframes confetti-fall{0%{opacity:1;transform:translateY(0) rotate(0deg) scale(1)}100%{opacity:0;transform:translateY(70vh) rotate(720deg) scale(.5)}}

/* ── Barra de progreso animada ── */
.progress-bar{height:6px;background:#1e2d40;border-radius:3px;margin-bottom:22px;overflow:hidden;position:relative}
.progress-fill{height:100%;background:linear-gradient(90deg,#c9a227,#f0c040,#c9a227);background-size:200% 100%;border-radius:3px;transition:width .5s cubic-bezier(.22,1,.36,1);animation:shimmer 2s linear infinite}
@keyframes shimmer{0%{background-position:200% center}100%{background-position:-200% center}}

/* ── Trofeos y emojis resultado ── */
@keyframes trophy-bounce{0%,100%{transform:translateY(0) scale(1)}20%{transform:translateY(-22px) scale(1.2)}40%{transform:translateY(-10px) scale(1.06)}60%{transform:translateY(-17px) scale(1.12)}80%{transform:translateY(-5px) scale(1.03)}}
@keyframes trophy-glow{0%,100%{filter:drop-shadow(0 0 8px #c9a22788)}50%{filter:drop-shadow(0 0 28px #c9a227ee) drop-shadow(0 0 50px #c9a22755)}}
@keyframes star-pulse{0%,100%{transform:scale(1) rotate(0deg);filter:drop-shadow(0 0 4px #facc1588)}40%{transform:scale(1.25) rotate(10deg);filter:drop-shadow(0 0 20px #facc15cc)}70%{transform:scale(0.9) rotate(-5deg)}}
@keyframes book-flip{0%,100%{transform:scaleX(1) rotate(0deg)}50%{transform:scaleX(.6) translateX(-4px) rotate(-5deg)}}
@keyframes cross-swing{0%,100%{transform:rotate(0deg) scale(1)}25%{transform:rotate(8deg) scale(1.05)}75%{transform:rotate(-8deg) scale(1.05)}}
.emoji-trophy{font-size:68px;display:block;margin-bottom:10px;animation:trophy-bounce 1.2s ease-in-out 3,trophy-glow 1.5s ease-in-out infinite;animation-delay:0s,3.6s;position:relative}
.emoji-star{font-size:62px;display:block;margin-bottom:10px;animation:star-pulse 1.4s ease-in-out infinite}
.emoji-book{font-size:58px;display:block;margin-bottom:10px;animation:book-flip 2s ease-in-out infinite}
.emoji-cross{font-size:56px;display:block;margin-bottom:10px;animation:cross-swing 2.5s ease-in-out infinite}

/* ── Sparkles ── */
@keyframes sparkle{0%{opacity:0;transform:scale(0) translate(0,0)}50%{opacity:1}100%{opacity:0;transform:scale(1.8) translate(var(--tx),var(--ty))}}
.sparkle-wrap{position:relative;display:inline-block}
.spark{position:absolute;font-size:18px;animation:sparkle 1.4s ease-out forwards;pointer-events:none}

/* ── Número de pregunta flip ── */
@keyframes num-flip{0%{transform:rotateX(90deg);opacity:0}100%{transform:rotateX(0deg);opacity:1}}
.q-num{animation:num-flip .4s cubic-bezier(.22,1,.36,1) forwards;display:inline-block}

/* ── Referencia slide-up ── */
@keyframes ref-in{0%{opacity:0;transform:translateY(10px)}100%{opacity:1;transform:translateY(0)}}
.ref-row{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-top:4px;animation:ref-in .4s ease forwards}
.ref{color:#c9a227;font-size:13px;font-style:italic}

/* ── Paisaje y personaje ── */
@keyframes walk{0%{transform:translateY(0) rotate(-1deg)}25%{transform:translateY(-3px) rotate(0deg)}50%{transform:translateY(-1px) rotate(1deg)}75%{transform:translateY(-4px) rotate(0deg)}100%{transform:translateY(0) rotate(-1deg)}}
@keyframes arm-swing{0%,100%{transform:rotate(-18deg)}50%{transform:rotate(18deg)}}
@keyframes leg-l{0%,100%{transform:rotate(20deg)}50%{transform:rotate(-20deg)}}
@keyframes leg-r{0%,100%{transform:rotate(-20deg)}50%{transform:rotate(20deg)}}
@keyframes cloak-wave{0%,100%{transform:skewX(-2deg) scaleX(1)}50%{transform:skewX(3deg) scaleX(1.04)}}
@keyframes shake-char{0%,100%{transform:translateX(0) rotate(0deg)}15%{transform:translateX(-8px) rotate(-4deg)}30%{transform:translateX(7px) rotate(3deg)}45%{transform:translateX(-6px) rotate(-3deg)}60%{transform:translateX(5px) rotate(2deg)}80%{transform:translateX(-2px) rotate(-1deg)}}
@keyframes heaven-glow{0%,100%{opacity:.4;filter:blur(0px)}50%{opacity:1;filter:blur(.5px)}}
@keyframes halo-spin{0%{transform:rotate(0deg) scale(1)}50%{transform:rotate(180deg) scale(1.08)}100%{transform:rotate(360deg) scale(1)}}
@keyframes arrival-glow{0%,100%{filter:drop-shadow(0 0 4px #c9a22788)}50%{filter:drop-shadow(0 0 18px #c9a227ee) drop-shadow(0 0 30px #fff4)}}
@keyframes road-shimmer{0%{stroke-dashoffset:0}100%{stroke-dashoffset:-44}}
@keyframes tree-sway{0%,100%{transform-origin:50% 100%;transform:rotate(-1.5deg)}50%{transform-origin:50% 100%;transform:rotate(1.5deg)}}
@keyframes star-twinkle{0%,100%{opacity:.7;r:0.8}50%{opacity:1;r:1.4}}
@keyframes sun-rise{0%{opacity:.6;transform:scale(.92)}50%{opacity:1;transform:scale(1.06)}100%{opacity:.6;transform:scale(.92)}}
@keyframes streak-fire{0%,100%{transform:scale(1) rotate(-3deg)}50%{transform:scale(1.15) rotate(3deg)}}

/* ── Contador regresivo ── */
@keyframes timer-tick{0%{transform:scale(1)}50%{transform:scale(1.12)}100%{transform:scale(1)}}
@keyframes timer-urgent{0%,100%{color:#f87171;transform:scale(1)}50%{color:#ff4444;transform:scale(1.2)}}
.timer-bar{height:5px;border-radius:3px;transition:width .9s linear,background .3s}

/* ── Score pop ── */
@keyframes score-pop{0%{transform:scale(1)}30%{transform:scale(1.4)}60%{transform:scale(.92)}100%{transform:scale(1)}}
@keyframes score-float{0%{opacity:1;transform:translateY(0)}100%{opacity:0;transform:translateY(-40px)}}
.score-float{position:fixed;pointer-events:none;font-weight:900;font-size:22px;animation:score-float .9s ease-out forwards;z-index:1000}

/* ── Streak ── */
@keyframes streak-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.18)}}
.streak-badge{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:20px;font-size:13px;font-weight:700;background:linear-gradient(135deg,#c9a22733,#f0c04022);border:1.5px solid #c9a22766;animation:streak-pulse 1s ease-in-out infinite}

/* ── Transición entre preguntas ── */
@keyframes q-exit{0%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(-30px) scale(.96)}}
@keyframes q-enter{0%{opacity:0;transform:translateY(40px) scale(.97)}100%{opacity:1;transform:translateY(0) scale(1)}}
.q-enter{animation:q-enter .42s cubic-bezier(.22,1,.36,1) forwards}

/* ── Fondo reactivo ── */
body{transition:background .6s ease}
body.bg-correct{background:#0c1f0f}
body.bg-wrong{background:#1f0c0c}
body.bg-neutral{background:#0f1923}
.genero-btns{display:flex;gap:12px;justify-content:center;margin:20px 0 8px}
.genero-btn{flex:1;padding:18px 8px;background:#1e2d40;border:2.5px solid #2a3d52;border-radius:14px;cursor:pointer;font-size:13px;color:#e8e4d9;font-family:'Source Serif 4',Georgia,serif;transition:all .2s;text-align:center;line-height:1.5}
.genero-btn:hover{border-color:#c9a227;background:#c9a22715}
.genero-btn.active{border-color:#c9a227;background:#c9a22720}
.g-icon{font-size:40px;display:block;margin-bottom:8px}
.landscape-wrap{width:100%;height:120px;flex-shrink:0}
.etapa-label{text-align:center;color:#c9a227;font-size:12.5px;font-style:italic;margin:0 0 10px;letter-spacing:.5px;min-height:16px}
@keyframes walk{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.5px)}}
@keyframes shake-char{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-4px)}40%,80%{transform:translateX(4px)}}
@keyframes heaven-glow{0%,100%{opacity:.5}50%{opacity:1}}
@keyframes correct-flash{0%{filter:brightness(2) drop-shadow(0 0 6px #c9a227)}100%{filter:none}}

/* ── v1.7: pulido visual, accesibilidad y proyección ── */
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
body{background-image:radial-gradient(900px 480px at 50% -80px,rgba(201,162,39,.10),transparent 70%)}
.cross{animation:cross-breathe 4.5s ease-in-out infinite}
@keyframes cross-breathe{0%,100%{text-shadow:0 0 16px rgba(201,162,39,.2)}50%{text-shadow:0 0 38px rgba(201,162,39,.7)}}
.btn-primary{position:relative;overflow:hidden;box-shadow:0 6px 22px rgba(201,162,39,.25);transition:transform .15s,box-shadow .2s,opacity .2s}
.btn-primary:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 10px 28px rgba(201,162,39,.38)}
.btn-primary:active:not(:disabled){transform:translateY(1px) scale(.99)}
.btn-primary::after{content:'';position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);transform:skewX(-20deg);animation:btn-sheen 3.8s ease-in-out infinite;pointer-events:none}
@keyframes btn-sheen{0%,60%{left:-60%}100%{left:130%}}
.btn-dif:hover{transform:translateY(-1px)}
.progress-fill{background:linear-gradient(90deg,#a8821a,#f0c040);box-shadow:0 0 10px rgba(240,192,64,.55)}
.q-card{border-left:3px solid #c9a227;box-shadow:0 8px 24px rgba(0,0,0,.25),inset 0 0 40px rgba(201,162,39,.04)}
.opt{transition:transform .15s,border-color .2s,background .2s,box-shadow .2s}
.opt:hover:not(:disabled){transform:translateX(4px);box-shadow:0 4px 16px rgba(201,162,39,.14)}
.opt:active:not(:disabled){transform:scale(.99)}
.opt-letter{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;min-width:26px;border-radius:50%;background:rgba(201,162,39,.14);color:#c9a227;opacity:1;font-size:13px}
.opt.correct .opt-letter{background:#2d6a4f;color:#d8f5e3}
.opt.wrong .opt-letter{background:#c1121f;color:#ffe3e3}
.opt.correct{box-shadow:0 0 0 1px #2d6a4f,0 0 26px rgba(45,106,79,.45)}
.hist-dot{animation:opt-in .4s both;animation-delay:calc(var(--i,0)*.07s)}
.keys-hint{margin-top:14px;text-align:center;font-size:11px;color:#6b7b8b;letter-spacing:.3px}
.keys-hint kbd{font-family:inherit;border:1px solid #2a3d52;border-bottom-width:2px;border-radius:5px;padding:0 5px;color:#8a9aaa}
@media (hover:none){.keys-hint{display:none}}
#pd-chrome{position:fixed;top:10px;right:10px;display:flex;gap:6px;z-index:50}
#pd-chrome button{width:36px;height:36px;border-radius:50%;border:1px solid #2a3d52;background:rgba(15,25,35,.85);color:#e8e4d9;cursor:pointer;font-size:16px;transition:border-color .2s,transform .15s}
#pd-chrome button:hover{border-color:#c9a227;transform:scale(1.06)}
button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #f0c040;outline-offset:2px}
/* Pantallas anchas (TV, proyector): tarjeta ancha y opciones en 2 columnas */
@media (min-width:1240px) and (min-aspect-ratio:3/2){
.card-quiz{width:1180px;max-width:none}
.card-quiz .card-body{display:grid;grid-template-columns:1fr 1fr;column-gap:14px}
.card-quiz .card-body > :not(.opt){grid-column:1 / -1}
.card-quiz .q-card{font-size:20px;padding:26px 24px}
.card-quiz .landscape-wrap{height:190px}
}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
</style>
</head>
<body>
<div id="particles"></div>
<div id="app"></div>
<script>
const API_URL   = ${JSON.stringify(apiUrl || '')} || window.location.origin

// ── Esta ventana no tiene sesión ni la Biblia: se las pide a la app que la abrió ──
function askOpener(msg, replyType, ms) {
  return new Promise(function (resolve) {
    if (!window.opener) return resolve(null)
    var id = Math.random().toString(36).slice(2)
    var timer = setTimeout(function () { window.removeEventListener('message', onMsg); resolve(null) }, ms)
    function onMsg(e) {
      var d = e.data
      if (e.origin !== window.location.origin || !d || d.type !== replyType || d.id !== id) return
      clearTimeout(timer); window.removeEventListener('message', onMsg); resolve(d)
    }
    window.addEventListener('message', onMsg)
    window.opener.postMessage(Object.assign({}, msg, { id: id }), window.location.origin)
  })
}
var AUTH_TOKEN = null
async function apiFetch(url, init) {
  init = init || {}
  async function send(force) {
    if (!AUTH_TOKEN || force) {
      var r = await askOpener({ type: 'pd-need-token', force: !!force }, 'pd-token', 5000)
      AUTH_TOKEN = (r && r.token) || null
    }
    var headers = Object.assign({}, init.headers || {})
    if (AUTH_TOKEN) headers['Authorization'] = 'Bearer ' + AUTH_TOKEN
    return fetch(url, Object.assign({}, init, { headers: headers }))
  }
  var res = await send(false)
  return res.status === 401 ? send(true) : res
}
// Si el servidor corta (504 por tiempo, 502...) devuelve texto/HTML, no JSON.
async function readJson(res) {
  const raw = await res.text()
  try { return JSON.parse(raw) } catch {
    throw new Error(res.status === 504 || res.status === 408
      ? 'La IA tardó demasiado. Probá de nuevo en unos segundos.'
      : 'El servidor no pudo generar la trivia (' + res.status + '). Probá de nuevo.')
  }
}
async function requestVerse(ref) {
  var r = await askOpener({ type: 'pd-verse', ref: ref }, 'pd-verse-result', 5000)
  return r ? (r.text || null) : null
}
const TEMAS     = ${temas}
const DIFS      = ${difs}
const LETRAS    = ['A','B','C','D']

// ── Partículas de fondo ──────────────────────────────────────────────────────
function initParticles() {
  if (REDUCED) return
  const container = document.getElementById('particles')
  if (!container) return
  const symbols = ['✦','✧','·','•','⊕','✝','◇','○']
  const colors  = ['#c9a22733','#2a3d5266','#c9a22722','#ffffff11']
  for (let i = 0; i < 22; i++) {
    const p = document.createElement('span')
    p.className = 'particle'
    p.textContent = symbols[i % symbols.length]
    const size = 8 + Math.random() * 14
    p.style.cssText = [
      \`left:\${Math.random()*100}%\`,
      \`font-size:\${size}px\`,
      \`color:\${colors[i % colors.length]}\`,
      \`animation-duration:\${8 + Math.random()*14}s\`,
      \`animation-delay:\${-Math.random()*14}s\`,
    ].join(';')
    container.appendChild(p)
  }
}


// ── v1.7: preferencias, teclado, sonido, pantalla grande y accesibilidad ─────
const REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
let MUTED = false
try { MUTED = localStorage.getItem('trivia-muted') === '1' } catch (e) {}
let _lastAnnounced = ''

function announce(text) {
  const el = document.getElementById('sr-live')
  if (!el) return
  el.textContent = ''
  setTimeout(function () { el.textContent = text }, 60)
}

function toggleMute() {
  MUTED = !MUTED
  try { localStorage.setItem('trivia-muted', MUTED ? '1' : '0') } catch (e) {}
  paintMute()
}
function paintMute() {
  const b = document.getElementById('pd-mute')
  if (!b) return
  b.textContent = MUTED ? '🔇' : '🔊'
  b.setAttribute('aria-pressed', MUTED ? 'true' : 'false')
  b.setAttribute('aria-label', MUTED ? 'Activar sonido (M)' : 'Silenciar sonido (M)')
  b.title = b.getAttribute('aria-label')
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen()
  else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {})
}

// En pantallas grandes (TV, proyector) la tarjeta se agranda; en la ventana chica no cambia.
function fitScale() {
  const app = document.getElementById('app')
  if (!app) return
  const wide = state.screen === 'jugando' && window.innerWidth >= 1240 && window.innerWidth / window.innerHeight >= 1.5
  const refW = wide ? 1240 : 760, refH = wide ? 800 : 860
  const s = Math.max(1, Math.min(2.2, Math.min(window.innerWidth / refW, window.innerHeight / refH)))
  app.style.zoom = String(s)
}

function countUpScore() {
  const el = document.querySelector('.score-big')
  if (!el || !el.firstChild || el.firstChild.nodeType !== 3) return
  const target = state.score, t0 = performance.now(), dur = 700
  el.firstChild.nodeValue = '0'
  function step(now) {
    const p = Math.min(1, (now - t0) / dur)
    el.firstChild.nodeValue = String(Math.round(target * (1 - Math.pow(1 - p, 3))))
    if (p < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

function afterRender() {
  document.querySelectorAll('.landscape-wrap, #particles').forEach(function (el) { el.setAttribute('aria-hidden', 'true') })
  fitScale()
  if (state.screen === 'jugando') {
    const q = state.preguntas[state.idx]
    if (q && state.sel === null && _lastAnnounced !== 'q' + state.idx) {
      _lastAnnounced = 'q' + state.idx
      announce('Pregunta ' + (state.idx + 1) + ' de ' + state.preguntas.length + '. ' + q.pregunta + ' ' +
        q.opciones.map(function (o, i) { return LETRAS[i] + ': ' + o }).join('. '))
    }
    const body = document.querySelector('.card-body')
    if (body && !body.querySelector('.keys-hint')) {
      const h = document.createElement('div')
      h.className = 'keys-hint'
      h.innerHTML = '<kbd>A</kbd>–<kbd>D</kbd> responder · <kbd>Espacio</kbd> siguiente · <kbd>M</kbd> sonido · <kbd>F</kbd> pantalla completa'
      body.appendChild(h)
    }
  } else if (state.screen === 'resultado' && !REDUCED) {
    countUpScore()
  }
}

function initChrome() {
  const font = document.createElement('style')
  font.textContent = "@font-face{font-family:'Source Serif 4';font-style:normal;font-weight:200 900;font-display:swap;src:url('" + window.location.origin + "/fonts/source-serif-4-latin-wght-normal.woff2') format('woff2')}" +
    "@font-face{font-family:'Source Serif 4';font-style:italic;font-weight:200 900;font-display:swap;src:url('" + window.location.origin + "/fonts/source-serif-4-latin-wght-italic.woff2') format('woff2')}"
  document.head.appendChild(font)

  const live = document.createElement('div')
  live.id = 'sr-live'; live.className = 'sr-only'
  live.setAttribute('aria-live', 'polite'); live.setAttribute('role', 'status')
  document.body.appendChild(live)

  const bar = document.createElement('div')
  bar.id = 'pd-chrome'
  bar.innerHTML = '<button id="pd-mute" type="button"></button><button id="pd-full" type="button" aria-label="Pantalla completa (F)" title="Pantalla completa (F)">⛶</button>'
  document.body.appendChild(bar)
  document.getElementById('pd-mute').onclick = toggleMute
  document.getElementById('pd-full').onclick = toggleFullscreen
  paintMute()

  window.addEventListener('resize', fitScale)
  fitScale()

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const tag = (e.target && e.target.tagName) || ''
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
    const k = e.key
    if (k === 'm' || k === 'M') { toggleMute(); return }
    if (k === 'f' || k === 'F') { toggleFullscreen(); return }
    if (state.screen !== 'jugando') return
    const q = state.preguntas[state.idx]
    if (!q) return
    if (state.sel === null) {
      let i = k.length === 1 ? 'abcd'.indexOf(k.toLowerCase()) : -1
      if (i < 0 && /^[1-4]$/.test(k)) i = Number(k) - 1
      if (i >= 0 && i < q.opciones.length) { e.preventDefault(); elegir(i) }
    } else if (k === ' ' || k === 'Enter' || k === 'ArrowRight') {
      e.preventDefault(); siguiente()
    }
  })
}

// ── Motor de sonido Web Audio ────────────────────────────────────────────────
let _audioCtx = null
function getAudioCtx() {
  if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  return _audioCtx
}
function playTone(freq, type, duration, gain = 0.18) {
  if (MUTED) return
  try {
    const ctx  = getAudioCtx()
    const osc  = ctx.createOscillator()
    const vol  = ctx.createGain()
    osc.type   = type
    osc.frequency.setValueAtTime(freq, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.92, ctx.currentTime + duration)
    vol.gain.setValueAtTime(gain, ctx.currentTime)
    vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration)
    osc.connect(vol); vol.connect(ctx.destination)
    osc.start(); osc.stop(ctx.currentTime + duration)
  } catch {}
}
function playCorrect() {
  playTone(523, 'sine', 0.12, 0.15)
  setTimeout(() => playTone(659, 'sine', 0.12, 0.15), 100)
  setTimeout(() => playTone(784, 'sine', 0.18, 0.2),  200)
}
function playWrong() {
  playTone(330, 'sawtooth', 0.08, 0.08)
  setTimeout(() => playTone(277, 'sawtooth', 0.14, 0.18), 80)
}
function playTick() {
  playTone(880, 'square', 0.04, 0.04)
}

// ── Contador regresivo ────────────────────────────────────────────────────────
let _timerInterval = null
function startTimer() {
  clearInterval(_timerInterval)
  state.timerSec = 30
  _timerInterval = setInterval(() => {
    if (state.screen !== 'jugando' || state.sel !== null) { clearInterval(_timerInterval); return }
    state.timerSec--
    if (state.timerSec <= 5) playTick()
    const bar = document.getElementById('timer-bar')
    const num = document.getElementById('timer-num')
    if (bar) {
      const pct = (state.timerSec / 30) * 100
      bar.style.width   = pct + '%'
      bar.style.background = state.timerSec > 15 ? '#2d6a4f' : state.timerSec > 7 ? '#c9a227' : '#c1121f'
    }
    if (num) {
      num.textContent = state.timerSec
      num.style.color = state.timerSec <= 7 ? '#f87171' : '#c9a227'
      num.style.animation = state.timerSec <= 7 ? 'timer-urgent .5s ease-in-out infinite' : 'none'
    }
    if (state.timerSec <= 0) {
      clearInterval(_timerInterval)
      // Tiempo agotado: marcar como incorrecta
      const correcta = state.preguntas[state.idx].correcta
      showScoreFloat(window.innerWidth / 2 - 80, window.innerHeight / 2 - 60, '⏰ ¡Se acabó el tiempo!', '#f87171')
      elegir(correcta === 0 ? 1 : 0) // elige una incorrecta para penalizar
    }
  }, 1000)
}

// ── Floating score ────────────────────────────────────────────────────────────
function showScoreFloat(x, y, text, color) {
  const el = document.createElement('span')
  el.className = 'score-float'
  el.textContent = text
  el.style.cssText = \`left:\${x}px;top:\${y}px;color:\${color}\`
  document.body.appendChild(el)
  setTimeout(() => el.remove(), 950)
}

// ── Fondo reactivo ────────────────────────────────────────────────────────────
function setBgMood(mood) {
  document.body.className = 'bg-' + mood
  setTimeout(() => document.body.className = 'bg-neutral', 1200)
}

// ── Confeti al responder correcto ────────────────────────────────────────────
function launchConfetti() {
  if (REDUCED) return
  const colors = ['#c9a227','#f0c040','#a8e6c1','#fff','#e8e4d9','#2d6a4f']
  const shapes = ['●','■','▲','★','✦']
  for (let i = 0; i < 28; i++) {
    const el = document.createElement('span')
    el.className = 'confetti-piece'
    el.textContent = shapes[i % shapes.length]
    const startX = 20 + Math.random() * 60
    el.style.cssText = [
      \`left:\${startX}vw\`,
      \`top:\${20 + Math.random()*20}vh\`,
      \`color:\${colors[i % colors.length]}\`,
      \`font-size:\${8 + Math.random()*10}px\`,
      \`animation-duration:\${0.8 + Math.random()*0.7}s\`,
      \`animation-delay:\${Math.random()*0.3}s\`,
    ].join(';')
    document.body.appendChild(el)
    setTimeout(() => el.remove(), 1400)
  }
}

// ── Historial de preguntas vistas (evita repetición, persiste por día en localStorage) ──
function getTriviaKey() {
  return 'trivia_seen_' + new Date().toISOString().slice(0, 10) // ej: trivia_seen_2024-06-05
}
function loadSeenQuestions() {
  try {
    // Limpiar claves de días anteriores
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith('trivia_seen_') && k !== getTriviaKey()) localStorage.removeItem(k)
    })
    return new Set(JSON.parse(localStorage.getItem(getTriviaKey()) || '[]'))
  } catch { return new Set() }
}
function saveSeenQuestion(pregunta) {
  try {
    const seen = loadSeenQuestions()
    seen.add(pregunta.trim().toLowerCase().slice(0, 80))
    const arr = [...seen].slice(-150) // hasta 150 preguntas por día
    localStorage.setItem(getTriviaKey(), JSON.stringify(arr))
  } catch {}
}
function getSeenList() {
  return [...loadSeenQuestions()]
}

let state = {
  screen: 'inicio',
  shaking: false,
  modoClase: false,
  regenerando: {},
  regenError:  {},
  streak: 0,
  timerSec: 30,
  dif:    'Intermedio',
  tema:   '',
  temaCustom: '',
  edad:   'Jóvenes',         // ← selector de edad nuevo
  modo:   'normal',          // 'normal' | 'versiculo' | 'turno'
  preguntas: [],
  verseTexts: {},
  jugadores: [],             // para modo turno: [{nombre, score, historial}]
  jugadorActual: 0,
  idx: 0, sel: null, score: 0, historial: [], error: ''
}

const EDADES = ['Niños', 'Jóvenes', 'Adultos']
const MODOS  = [
  { id: 'normal',    icon: '🎮', label: 'Juego normal',       desc: 'Respondé solo, a tu ritmo' },
  { id: 'versiculo', icon: '📖', label: 'Versículo incompleto', desc: 'Completá el versículo que falta' },
  { id: 'turno',     icon: '👥', label: 'Turno por turno',     desc: 'Varios jugadores, un dispositivo' },
]

function setState(patch) { Object.assign(state, patch); render() }

// ── Construye el prompt según edad, modo y preguntas ya vistas ────────────────
function buildPromptExtras() {
  const edadMap = {
    'Niños':   'para niños de 7 a 12 años, con vocabulario sencillo y preguntas sobre historias conocidas',
    'Jóvenes': 'para jóvenes de 13 a 25 años, con profundidad moderada',
    'Adultos': 'para adultos, con preguntas detalladas que requieren conocimiento profundo de las Escrituras',
  }
  const seen = getSeenList()
  const seenNote = seen.length > 0
    ? \`IMPORTANTE: NO repetir preguntas similares a estas (ya fueron usadas hoy): \${seen.slice(-30).join(' | ')}\`
    : ''
  const autoriaNote = 'NUNCA hagas preguntas del tipo "¿Quién escribió el libro de X?" cuando el nombre del autor coincide con el nombre del libro. Ejemplos prohibidos: autor de Miqueas, autor de Ezequiel, autor de Isaías, autor de Jeremías, autor de Amós, autor de Abdías, autor de Jonás, autor de Nahúm, autor de Habacuc, autor de Sofonías, autor de Hageo, autor de Zacarías, autor de Malaquías, autor de Oseas, autor de Joel, autor de Josué, autor de Rut, autor de Job, autor de Lucas, autor de Marcos, autor de Juan. La respuesta es obvia por el nombre del libro.'
  const modoNote = state.modo === 'versiculo'
    ? 'El formato de TODAS las preguntas debe ser: mostrar un versículo bíblico con UNA palabra o frase clave reemplazada por "___", y las opciones deben ser posibles palabras/frases para ese espacio. Ejemplo: "Porque tanto amó Dios al ___ que dio a su Hijo único (Juan 3:16)" con opciones: mundo / pueblo / hombre / cielo.'
    : 'Incluir variedad de tipos: personajes, lugares, hechos, enseñanzas, cronología.'
  return { edadExtra: edadMap[state.edad] || edadMap['Jóvenes'], seenNote, autoriaNote, modoNote }
}

async function iniciar() {
  setState({ screen: 'cargando', error: '' })
  try {
    const tema = state.tema === '__custom__' ? state.temaCustom.trim() : state.tema
    const { edadExtra, seenNote, autoriaNote, modoNote } = buildPromptExtras()
    const res  = await apiFetch(API_URL + '/api/trivia', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dificultad: state.dif, tema, edadExtra, seenNote, autoriaNote, modoNote })
    })
    const data = await readJson(res)
    if (!res.ok) throw new Error(data.error || 'Error del servidor')
    if (!Array.isArray(data.preguntas) || data.preguntas.length === 0) throw new Error('Sin preguntas')
    // Registrar preguntas como vistas
    data.preguntas.forEach(q => saveSeenQuestion(q.pregunta))
    const nextScreen = state.modoClase ? 'revision' : 'jugando'
    // Modo turno: inicializar jugadores con score 0
    const jugadores = state.modo === 'turno' && state.jugadores.length > 0
      ? state.jugadores.map(j => ({ ...j, score: 0, historial: [] }))
      : state.jugadores
    setState({ preguntas: data.preguntas, idx: 0, sel: null, score: 0, historial: [],
               verseTexts: {}, regenerando: {}, jugadorActual: 0, jugadores, screen: nextScreen,
               streak: 0, timerSec: 30 })
    requestVerseTexts()
    setTimeout(startTimer, 200)
  } catch(e) {
    setState({ screen: 'inicio', error: e.message || 'Error al cargar. Intentá de nuevo.' })
  }
}

function elegir(i) {
  if (state.sel !== null) return
  clearInterval(_timerInterval)
  if (!state.verseTexts || state.verseTexts[state.idx] === undefined) {
    requestVerseTexts()
  }
  const ok = i === state.preguntas[state.idx].correcta
  { const _q = state.preguntas[state.idx]
    announce(ok ? 'Correcto.' : 'Incorrecto. La respuesta correcta era ' + LETRAS[_q.correcta] + ': ' + _q.opciones[_q.correcta] + '.') }
  // En modo turno: acumular score por jugador
  if (state.modo === 'turno' && state.jugadores.length > 0) {
    const jugadores = state.jugadores.map((j, ji) => {
      if (ji !== state.jugadorActual) return j
      return {
        ...j,
        score: ok ? (j.score || 0) + 1 : (j.score || 0),
        historial: [...(j.historial || []), { ok, sel: i, correcta: state.preguntas[state.idx].correcta }]
      }
    })
    setState({ sel: i, historial: [...state.historial, { ok, sel: i, correcta: state.preguntas[state.idx].correcta }], shaking: !ok, jugadores })
  } else {
    setState({
      sel: i,
      score: ok ? state.score + 1 : state.score,
      historial: [...state.historial, { ok, sel: i, correcta: state.preguntas[state.idx].correcta }],
      shaking: !ok
    })
  }
  if (ok) {
    launchConfetti()
    playCorrect()
    setBgMood('correct')
    state.streak = (state.streak || 0) + 1
    showScoreFloat(window.innerWidth / 2 - 20, window.innerHeight / 2 - 60, '+1', '#a8e6c1')
    if (state.streak >= 3) showScoreFloat(window.innerWidth / 2 - 30, window.innerHeight / 2 - 90, '🔥×' + state.streak, '#f0c040')
    if (state.streak === 5) showScoreFloat(window.innerWidth / 2 - 70, window.innerHeight / 2 - 130, '🔥 ¡Imparable!', '#ff8c00')
  }
  if (!ok) {
    state.streak = 0
    playWrong()
    setBgMood('wrong')
    setTimeout(() => { state.shaking = false; render() }, 600)
  }
}

function siguiente() {
  const total = state.preguntas.length
  const siguienteIdx = state.idx + 1
  clearInterval(_timerInterval)
  if (state.modo === 'turno' && state.jugadores.length > 0) {
    // Rotar al siguiente jugador
    const nextJugador = (state.jugadorActual + 1) % state.jugadores.length
    if (siguienteIdx >= total) setState({ screen: 'resultado' })
    else setState({ idx: siguienteIdx, sel: null, jugadorActual: nextJugador })
  } else {
    if (siguienteIdx >= total) setState({ screen: 'resultado' })
    else setState({ idx: siguienteIdx, sel: null })
  }
}

// ── Pedir textos de versículos a la app (se leen de la Biblia local) ──────────
async function requestVerseTexts() {
  if (!state.preguntas || state.preguntas.length === 0) return
  try {
    const results = await Promise.all(
      state.preguntas.map(async (q, idx) => [idx, await requestVerse(q.referencia)])
    )
    const texts = {}
    results.forEach(([idx, text]) => { if (text) texts[idx] = text })
    state.verseTexts = texts
    if (state.screen === 'jugando' && state.sel !== null) render()
  } catch(e) { console.warn('[trivia] requestVerseTexts failed', e) }
}

function render() {
  // Preservar posición de scroll del contenedor de revisión antes de re-renderizar
  const scrollEl = document.getElementById('revision-scroll')
  const savedScroll = scrollEl ? scrollEl.scrollTop : 0

  document.getElementById('app').innerHTML = html()
  bindEvents()
  afterRender()

  // Restaurar scroll después del render
  if (savedScroll > 0) {
    const newScrollEl = document.getElementById('revision-scroll')
    if (newScrollEl) newScrollEl.scrollTop = savedScroll
  }
}

function html() {
  if (state.screen === 'inicio')    return htmlInicio()
  if (state.screen === 'cargando')  return htmlCargando()
  if (state.screen === 'revision')  return htmlRevision()
  if (state.screen === 'jugando')   return htmlJugando()
  if (state.screen === 'resultado') return htmlResultado()
  if (state.screen === 'repaso')    return htmlRepaso()
  return ''
}

// ── Datos de personajes ───────────────────────────────────────────────────────
const CHAR_X = [22, 66, 110, 155, 200, 248, 297, 342, 387, 435, 476]
const CHAR_Y = [90, 84,  77,  70,  62,  53,  43,  33,  23,  13,   5]

const ETAPAS = [
  { min: 0,  label: 'Aprendiz' },
  { min: 2,  label: 'Discípulo' },
  { min: 4,  label: 'Siervo fiel' },
  { min: 6,  label: 'Embajador' },
  { min: 8,  label: 'Guardián de la Palabra' },
  { min: 10, label: '¡En la presencia del Señor!' },
]

function getEtapa(score) {
  return [...ETAPAS].reverse().find(e => score >= e.min)?.label || ETAPAS[0].label
}

function renderLandscape(score) {
  const pos   = Math.min(score, 10)
  const x     = CHAR_X[pos]
  const y     = CHAR_Y[pos]
  const atTop = score >= 10
  const shaking = state.shaking

  // ── Personaje articulado ──────────────────────────────────────────────────
  const walkAnim   = shaking ? 'shake-char 0.35s ease-in-out 3' : 'walk 0.65s ease-in-out infinite'
  const armLAnim   = shaking ? 'shake-char .3s ease-in-out 3' : 'arm-swing 0.65s ease-in-out infinite'
  const armRAnim   = shaking ? 'shake-char .3s ease-in-out 3' : 'arm-swing 0.65s ease-in-out infinite reverse'
  const legLAnim   = shaking ? '' : 'leg-l 0.65s ease-in-out infinite'
  const legRAnim   = shaking ? '' : 'leg-r 0.65s ease-in-out infinite'
  const cloakAnim  = shaking ? '' : 'cloak-wave 1.1s ease-in-out infinite'
  const arrivalFx  = atTop   ? 'arrival-glow 1.2s ease-in-out infinite' : ''

  // Halo sólo al llegar a la cima
  const halo = atTop ? \`
    <ellipse cx="0" cy="-34" rx="9" ry="3.5" fill="none" stroke="#f0d060" stroke-width="1.2" opacity=".8" style="animation:halo-spin 3s linear infinite"/>
    <ellipse cx="0" cy="-34" rx="7" ry="2.5" fill="none" stroke="#fff" stroke-width=".6" opacity=".5"/>
  \` : ''

  const character = \`
    \${halo}
    <!-- Capa/manto -->
    <g style="animation:\${cloakAnim}">
      <path d="M-5,-15 Q-9,0 -8,8 L8,8 Q9,0 5,-15 Z" fill="#1a2e5a" opacity=".85"/>
    </g>
    <!-- Cuerpo -->
    <rect x="-4" y="-16" width="8" height="11" rx="2" fill="#1a3a6c"/>
    <!-- Cruz en pecho -->
    <line x1="0" y1="-14" x2="0" y2="-8" stroke="#c9a227" stroke-width="1.2" stroke-linecap="round"/>
    <line x1="-2" y1="-12" x2="2" y2="-12" stroke="#c9a227" stroke-width="1.2" stroke-linecap="round"/>
    <!-- Brazo izq -->
    <g style="transform-origin:-4px -12px;animation:\${armLAnim}">
      <line x1="-4" y1="-13" x2="-9" y2="-7" stroke="#1a3a6c" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="-9" cy="-7" r="1.8" fill="#f0c090"/>
    </g>
    <!-- Brazo der (sostiene libro) -->
    <g style="transform-origin:4px -12px;animation:\${armRAnim}">
      <line x1="4" y1="-13" x2="9" y2="-7" stroke="#1a3a6c" stroke-width="2.8" stroke-linecap="round"/>
      <rect x="7" y="-10" width="5.5" height="7" rx="0.8" fill="#8b0000"/>
      <line x1="9.75" y1="-10" x2="9.75" y2="-3" stroke="#fff" stroke-width=".6" opacity=".6"/>
    </g>
    <!-- Pierna izq -->
    <g style="transform-origin:-2px -5px;animation:\${legLAnim}">
      <line x1="-2" y1="-5" x2="-3" y2="7" stroke="#0f2040" stroke-width="3.5" stroke-linecap="round"/>
      <ellipse cx="-3.5" cy="8" rx="3.2" ry="1.6" fill="#1a0e05"/>
    </g>
    <!-- Pierna der -->
    <g style="transform-origin:2px -5px;animation:\${legRAnim}">
      <line x1="2" y1="-5" x2="3" y2="7" stroke="#0f2040" stroke-width="3.5" stroke-linecap="round"/>
      <ellipse cx="3.5" cy="8" rx="3.2" ry="1.6" fill="#1a0e05"/>
    </g>
    <!-- Cabeza -->
    <circle cx="0" cy="-22" r="5.5" fill="#f0c090"/>
    <!-- Cara -->
    <circle cx="-1.8" cy="-22.5" r=".9" fill="#3a2010"/>
    <circle cx="1.8" cy="-22.5" r=".9" fill="#3a2010"/>
    <path d="M-1.5,-20 Q0,-19 1.5,-20" fill="none" stroke="#3a2010" stroke-width=".8"/>
    <!-- Cabello/turbante -->
    <path d="M-5,-25 Q0,-30 5,-25 Q4,-22 -4,-22 Z" fill="#4a2a0a"/>
    <line x1="-5" y1="-25" x2="-4" y2="-22" stroke="#6a3a12" stroke-width=".8"/>
  \`

  // ── Camino con hitos ──────────────────────────────────────────────────────
  const dots = CHAR_X.slice(0, 6).map((px, i) => {
    const py  = CHAR_Y[i * 2] ?? CHAR_Y[9]
    const done = score >= i * 2
    const glow = done ? \`filter:drop-shadow(0 0 3px #c9a227)\` : ''
    return \`
      <circle cx="\${px}" cy="\${py}" r="\${done ? 3.5 : 2.5}" fill="\${done ? '#c9a227' : '#3a4a5a'}" stroke="\${done ? '#f0d080' : '#2a3a4a'}" stroke-width="1.2" style="\${glow}"/>
      \${done && i > 0 ? \`<circle cx="\${px}" cy="\${py}" r="1.5" fill="#fff" opacity=".5"/>\` : ''}
    \`
  }).join('')

  // ── Árboles animados ──────────────────────────────────────────────────────
  const trees = [
    { x: 40,  y: 82, h: 22, c: '#1a4010' },
    { x: 55,  y: 78, h: 18, c: '#1e4a14' },
    { x: 100, y: 80, h: 20, c: '#1a4010' },
    { x: 380, y: 50, h: 14, c: '#142a0a' },
  ].map(({ x: tx, y: ty, h, c }, ti) => \`
    <g style="animation:tree-sway \${1.8 + ti * .4}s ease-in-out infinite;animation-delay:\${ti * .3}s">
      <line x1="\${tx}" y1="\${ty}" x2="\${tx}" y2="\${ty - h}" stroke="#4a2a0a" stroke-width="2"/>
      <ellipse cx="\${tx}" cy="\${ty - h}" rx="\${h * .55}" ry="\${h * .45}" fill="\${c}"/>
      <ellipse cx="\${tx - 2}" cy="\${ty - h - 3}" rx="\${h * .35}" ry="\${h * .28}" fill="\${c}" opacity=".7"/>
    </g>
  \`).join('')

  // ── Estrellas titilantes ──────────────────────────────────────────────────
  const stars = [[12,6],[35,14],[22,22],[58,8],[78,18],[15,30],[45,3],[70,25]].map(([sx,sy],si) => \`
    <circle cx="\${sx}" cy="\${sy}" r=".8" fill="#fff" opacity=".7"
      style="animation:star-twinkle \${1.5 + si*.4}s ease-in-out infinite;animation-delay:\${si*.25}s"/>
  \`).join('')

  return \`<svg viewBox="0 0 500 110" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:100%">
    <defs>
      <linearGradient id="skyG" x1="0" x2="1">
        <stop offset="0%" stop-color="#070d1a"/>
        <stop offset="30%" stop-color="#0f2340"/>
        <stop offset="65%" stop-color="#4a3a1a"/>
        <stop offset="100%" stop-color="#c9a227"/>
      </linearGradient>
      <linearGradient id="groundG" x1="0" x2="1">
        <stop offset="0%" stop-color="#1a1008"/>
        <stop offset="30%" stop-color="#2d4a18"/>
        <stop offset="70%" stop-color="#6b7c3a"/>
        <stop offset="100%" stop-color="#c9a22788"/>
      </linearGradient>
      <filter id="glowF">
        <feGaussianBlur stdDeviation="2" result="blur"/>
        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
      <radialGradient id="sunG" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#fff8e0"/>
        <stop offset="60%" stop-color="#c9a22788"/>
        <stop offset="100%" stop-color="transparent"/>
      </radialGradient>
    </defs>

    <!-- Cielo -->
    <rect width="500" height="110" fill="url(#skyG)"/>

    <!-- Sol/destino radiante -->
    <g style="animation:sun-rise 3s ease-in-out infinite">
      <circle cx="482" cy="8" r="22" fill="url(#sunG)" opacity=".5"/>
      <circle cx="482" cy="8" r="10" fill="#c9a22799"/>
      <circle cx="482" cy="8" r="6"  fill="#f0d06088"/>
    </g>

    <!-- Rayos de gloria -->
    <g style="animation:heaven-glow 2.2s ease-in-out infinite">
      <line x1="490" y1="0" x2="420" y2="55" stroke="#c9a227" stroke-width="2" opacity=".3"/>
      <line x1="500" y1="8" x2="445" y2="58" stroke="#f0d060" stroke-width="1.5" opacity=".2"/>
      <line x1="485" y1="0" x2="430" y2="48" stroke="#c9a227" stroke-width="1" opacity=".18"/>
      <line x1="494" y1="3" x2="460" y2="52" stroke="#fff" stroke-width=".8" opacity=".12"/>
    </g>

    <!-- Nubes -->
    <ellipse cx="458" cy="10" rx="32" ry="10" fill="#fff" opacity=".88"/>
    <ellipse cx="480" cy="7"  rx="22" ry="8"  fill="#fff" opacity=".82"/>
    <ellipse cx="440" cy="14" rx="18" ry="7"  fill="#fff" opacity=".72"/>
    <ellipse cx="320" cy="20" rx="28" ry="9"  fill="#b8ccd8" opacity=".5"/>
    <ellipse cx="348" cy="16" rx="20" ry="7"  fill="#b8ccd8" opacity=".42"/>

    <!-- Estrellas -->
    \${stars}

    <!-- Montaña -->
    <polygon points="258,4 210,62 306,62" fill="#3a4a5a"/>
    <polygon points="258,4 242,36 274,36" fill="#eef3f8" opacity=".3"/>
    <polygon points="255,4 250,20 260,20" fill="#fff" opacity=".15"/>

    <!-- Bosque fondo -->
    <ellipse cx="170" cy="72" rx="75" ry="38" fill="#2a4818"/>
    <ellipse cx="225" cy="76" rx="60" ry="32" fill="#1e3812"/>
    <ellipse cx="145" cy="68" rx="35" ry="20" fill="#1a3d14"/>

    <!-- Árboles animados -->
    \${trees}

    <!-- Camino con shimmer -->
    <path d="M8,102 Q100,92 180,76 Q265,58 345,38 Q405,22 490,8"
      fill="none" stroke="#8b6914" stroke-width="4" stroke-dasharray="7,4" opacity=".6"
      style="animation:road-shimmer 1.8s linear infinite"/>
    <path d="M8,102 Q100,92 180,76 Q265,58 345,38 Q405,22 490,8"
      fill="none" stroke="#c9a22744" stroke-width="2" stroke-dasharray="3,8" opacity=".5"/>

    <!-- Terreno -->
    <path d="M0,98 Q60,88 120,92 Q180,84 240,78 Q300,72 360,64 Q420,54 480,42 L500,42 L500,110 L0,110 Z" fill="url(#groundG)"/>

    <!-- Pasto y detalles -->
    <path d="M20,100 Q22,96 24,100" fill="none" stroke="#3a6020" stroke-width="1.2"/>
    <path d="M38,98  Q40,94 42,98"  fill="none" stroke="#3a6020" stroke-width="1.2"/>
    <path d="M80,92  Q82,88 84,92"  fill="none" stroke="#3a6020" stroke-width="1.2"/>

    <!-- Hitos del camino -->
    \${dots}

    <!-- Personaje articulado -->
    <g transform="translate(\${x},\${y})" style="\${arrivalFx ? \`animation:\${arrivalFx}\` : ''}">
      <g style="animation:\${walkAnim}">\${character}</g>
    </g>
  </svg>\`
}

function htmlInicio() {
  const temaOpts = TEMAS.map(t =>
    \`<option value="\${t.value}" \${state.tema === t.value ? 'selected' : ''}>\${t.label}</option>\`
  ).join('') + \`<option value="__custom__" \${state.tema === '__custom__' ? 'selected' : ''}>✏️ Otro tema...</option>\`

  const difBtns = DIFS.map(d =>
    \`<button class="btn-dif \${state.dif === d ? 'active' : ''}" onclick="setState({dif:'\${d}'})">\${d}</button>\`
  ).join('')

  const edadBtns = EDADES.map(e =>
    \`<button class="btn-dif \${state.edad === e ? 'active' : ''}" onclick="setState({edad:'\${e}'})">\${e}</button>\`
  ).join('')

  const modoBtns = MODOS.map(m => \`
    <button class="btn-dif \${state.modo === m.id ? 'active' : ''}" style="flex:1;padding:10px 6px;text-align:center;line-height:1.4"
      onclick="setState({modo:'\${m.id}'})">
      <span style="display:block;font-size:20px;margin-bottom:3px">\${m.icon}</span>
      <span style="display:block;font-size:12px;font-weight:700">\${m.label}</span>
      <span style="display:block;font-size:10px;opacity:.6;margin-top:2px">\${m.desc}</span>
    </button>
  \`).join('')

  // Jugadores para modo turno
  const jugadoresHtml = state.modo === 'turno' ? \`
    <label style="margin-top:4px">Jugadores <span style="color:#7a8a99;font-weight:400">(ingresá los nombres)</span></label>
    <div id="jugadores-list" style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px">
      \${(state.jugadores.length ? state.jugadores : [{nombre:''},{nombre:''}]).map((j,i) => \`
        <div style="display:flex;gap:6px;align-items:center">
          <span style="color:#c9a227;font-size:13px;min-width:20px;text-align:right">\${i+1}.</span>
          <input type="text" style="flex:1;margin-bottom:0" placeholder="Nombre del jugador \${i+1}"
            value="\${j.nombre || ''}"
            oninput="updateJugador(\${i}, this.value)" />
          \${state.jugadores.length > 2 ? \`<button onclick="removeJugador(\${i})" style="background:transparent;border:1px solid #2a3d52;border-radius:6px;color:#7a8a99;padding:6px 10px;cursor:pointer;font-size:13px">✕</button>\` : ''}
        </div>
      \`).join('')}
    </div>
    \${state.jugadores.length < 6 ? \`<button onclick="addJugador()" style="width:100%;padding:8px;background:transparent;border:1.5px dashed #2a3d52;border-radius:8px;color:#7a8a99;cursor:pointer;font-size:13px;margin-bottom:14px">+ Agregar jugador</button>\` : ''}
  \` : ''

  // Info de preguntas ya vistas
  const seenCount = loadSeenQuestions().size
  const seenNote = seenCount > 0 ? \`<p style="color:#7a8a99;font-size:11px;margin:-6px 0 14px;opacity:.7">📚 \${seenCount} pregunta\${seenCount!==1?'s':''} ya vistas en esta sesión — no se repetirán. <button onclick="clearSeen()" style="background:none;border:none;color:#c9a22788;cursor:pointer;font-size:11px;text-decoration:underline;padding:0">Limpiar</button></p>\` : ''

  return \`
    <div class="card card-wide">
      <span class="cross">✝</span>
      <h1>Trivia Bíblica</h1>
      <p class="sub">Probá tu conocimiento de las Escrituras</p>
      \${state.error ? \`<p style="color:#e05050;font-size:13px;margin-bottom:12px">\${state.error}</p>\` : ''}

      <label>Edad del grupo</label>
      <div class="dif-row" style="margin-bottom:16px">\${edadBtns}</div>

      <label>Dificultad</label>
      <div class="dif-row">\${difBtns}</div>

      <label>Tema</label>
      <select id="tema-sel" onchange="onTemaChange(this.value)">\${temaOpts}</select>
      \${state.tema === '__custom__' ? \`
        <input id="tema-custom" type="text"
          placeholder="Ej: Los Salmos, El pacto, La gracia..."
          value="\${state.temaCustom}"
          oninput="onCustomInput(this.value)"
          onblur="onCustomBlur(this.value)" />
      \` : ''}

      <label style="margin-top:6px">Modo de juego</label>
      <div style="display:flex;gap:8px;margin-bottom:14px">\${modoBtns}</div>

      \${jugadoresHtml}

      <label style="margin-top:2px">Clase</label>
      <div style="display:flex;gap:8px;margin-bottom:16px">
        <button class="btn-dif \${!state.modoClase ? 'active' : ''}" style="flex:1;padding:10px" onclick="setState({modoClase:false})">
          🎮 Directo
        </button>
        <button class="btn-dif \${state.modoClase ? 'active' : ''}" style="flex:1;padding:10px" onclick="setState({modoClase:true})">
          🏫 Revisar antes
        </button>
      </div>
      \${state.modoClase ? \`<p style="color:#7a8a99;font-size:12px;margin:-8px 0 14px;font-style:italic">Podrás revisar y regenerar cada pregunta antes de comenzar.</p>\` : ''}

      \${seenNote}
      <button class="btn-primary" onclick="iniciarValidado()">Comenzar partida</button>
    </div>
  \`
}

// Validar que en modo turno haya al menos 2 jugadores con nombre
function iniciarValidado() {
  if (state.modo === 'turno') {
    const validos = (state.jugadores.length ? state.jugadores : [{nombre:''},{nombre:''}]).filter(j => j.nombre.trim())
    if (validos.length < 2) {
      setState({ error: 'En modo turno por turno necesitás al menos 2 jugadores con nombre.' })
      return
    }
    state.jugadores = validos
  }
  state.error = ''
  iniciar()
}

function updateJugador(i, nombre) {
  const jugadores = state.jugadores.length ? [...state.jugadores] : [{nombre:''},{nombre:''}]
  while (jugadores.length <= i) jugadores.push({nombre:''})
  jugadores[i] = { ...jugadores[i], nombre }
  state.jugadores = jugadores
  // No re-render para no perder el foco del input
}
function addJugador() {
  const jugadores = state.jugadores.length ? [...state.jugadores] : [{nombre:''},{nombre:''}]
  jugadores.push({nombre:'', score:0, historial:[]})
  setState({ jugadores })
}
function removeJugador(i) {
  const jugadores = [...state.jugadores]
  jugadores.splice(i, 1)
  setState({ jugadores })
}
function clearSeen() {
  try { localStorage.removeItem(getTriviaKey()) } catch {}
  render()
}
window.iniciarValidado = iniciarValidado
window.updateJugador   = updateJugador
window.addJugador      = addJugador
window.removeJugador   = removeJugador
window.clearSeen       = clearSeen

function htmlRevision() {
  const preguntasHtml = state.preguntas.map((q, idx) => {
    const isRegen  = !!state.regenerando[idx]
    const regenErr = state.regenError && state.regenError[idx]
    const optsHtml = q.opciones.map((op, i) => {
      const isCorrect = i === q.correcta
      return \`<div style="padding:7px 10px;border-radius:7px;border:1.5px solid \${isCorrect?'#2d6a4f':'#1e2d40'};background:\${isCorrect?'#2d6a4f22':'transparent'};color:\${isCorrect?'#a8e6c1':'#7a8a99'};font-size:13px;display:flex;align-items:center;gap:8px;margin-bottom:4px">
        <span style="font-weight:700;opacity:.6;min-width:18px">\${LETRAS[i]}.</span>
        <span>\${op}</span>
        \${isCorrect ? '<span style="margin-left:auto;font-size:11px;white-space:nowrap">✓ correcta</span>' : ''}
      </div>\`
    }).join('')
    return \`
    <div style="background:#1a2636;border:1.5px solid \${isRegen?'#c9a22766':'#2a3d52'};border-radius:12px;padding:16px;margin-bottom:12px;opacity:\${isRegen?0.6:1};transition:all .25s">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:10px">
        <div style="display:flex;gap:10px;flex:1">
          <span style="color:#c9a227;font-weight:700;font-size:15px;min-width:24px;flex-shrink:0">\${idx+1}.</span>
          <p style="color:#e8e4d9;font-size:14px;line-height:1.6;margin:0">\${q.pregunta}</p>
        </div>
        <button onclick="regenerarPregunta(\${idx})" \${isRegen?'disabled':''} style="flex-shrink:0;padding:5px 10px;background:transparent;border:1.5px solid #2a3d52;border-radius:7px;color:#7a8a99;font-size:12px;cursor:\${isRegen?'not-allowed':'pointer'};font-family:'Source Serif 4',Georgia,serif;white-space:nowrap;transition:all .2s" onmouseover="this.style.borderColor='#c9a227';this.style.color='#c9a227'" onmouseout="this.style.borderColor='#2a3d52';this.style.color='#7a8a99'">
          \${isRegen ? '⟳ Generando...' : '↺ Regenerar'}
        </button>
      </div>
      \${optsHtml}
      \${regenErr ? \`<p style="color:#ffaaaa;font-size:12px;margin:6px 0 0">⚠ \${regenErr}</p>\` : ''}
      <p style="color:#c9a227;font-size:12px;font-style:italic;margin:8px 0 0">📖 \${q.referencia}</p>
    </div>
    \`
  }).join('')

  return \`
    <div style="max-width:600px;width:100%">
      <div style="text-align:center;margin-bottom:18px">
        <span style="font-size:32px;display:block;margin-bottom:6px">🏫</span>
        <h1 style="color:#c9a227;font-size:20px;letter-spacing:.5px;margin-bottom:6px">Modo clase — Revisión</h1>
        <p style="color:#7a8a99;font-size:13px">Revisá cada pregunta antes de comenzar. La respuesta correcta aparece en verde. Si alguna no es precisa, regenerala.</p>
      </div>
      <div id="revision-scroll" style="max-height:58vh;overflow-y:auto;padding-right:4px;margin-bottom:14px">
        \${preguntasHtml}
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn-secondary" style="flex:0 0 auto" onclick="setState({screen:'inicio'})">← Volver</button>
        <button class="btn-primary" style="flex:1" onclick="setState({screen:'jugando',idx:0,sel:null,score:0,historial:[]})">
          Comenzar clase →
        </button>
      </div>
    </div>
  \`
}

function htmlCargando() {
  const temaLabel = state.tema === '__custom__'
    ? state.temaCustom || 'tema personalizado'
    : TEMAS.find(t => t.value === state.tema)?.label || 'Aleatorio'
  return \`
    <div style="text-align:center">
      <span class="loading-cross">✝</span>
      <p style="color:#c9a227;font-size:17px;margin-bottom:6px">Preparando preguntas…</p>
      <p style="color:#7a8a99;font-size:13px;margin-bottom:4px">Nivel: \${state.dif} · \${temaLabel}</p>
      <p style="color:#7a8a99;font-size:12px;opacity:.7">Generando y verificando respuestas bíblicas…</p>
    </div>
  \`
}

function htmlJugando() {
  const q   = state.preguntas[state.idx]
  if (!q) return ''
  const pct = ((state.idx + (state.sel !== null ? 1 : 0)) / state.preguntas.length) * 100

  const optsHtml = q.opciones.map((op, i) => {
    let cls = 'opt'
    if (state.sel !== null) {
      if (i === q.correcta)     cls += ' correct'
      else if (i === state.sel) cls += ' wrong'
    }
    const mark = state.sel !== null
      ? (i === q.correcta ? ' <span style="margin-left:auto">✓</span>'
        : i === state.sel ? ' <span style="margin-left:auto">✗</span>' : '')
      : ''
    const delay = \`\${i * 0.09}s\`
    return \`<button class="\${cls}" style="animation-delay:\${delay}" \${state.sel !== null ? 'disabled' : ''} onclick="elegir(\${i})">
      <span class="opt-letter">\${LETRAS[i]}.</span><span>\${op}</span>\${mark}
    </button>\`
  }).join('')

  const nextBtn = state.sel !== null ? \`
    <button class="btn-primary" style="margin-top:4px" onclick="siguiente()">
      \${state.idx + 1 >= state.preguntas.length ? 'Ver resultado' : 'Siguiente →'}
    </button>
  \` : ''

  // En modo turno: score del jugador actual
  const scoreDisplay = state.modo === 'turno' && state.jugadores.length > 0
    ? state.jugadores[state.jugadorActual]?.score || 0
    : state.score

  // Variables requeridas por el template
  const timerMax    = 30
  const timerPct    = Math.max(0, ((state.timerSec ?? timerMax) / timerMax) * 100)
  const timerColor  = (state.timerSec ?? timerMax) > 15 ? '#2d6a4f' : (state.timerSec ?? timerMax) > 7 ? '#c9a227' : '#c1121f'
  const streak      = state.streak || 0
  const streakBadge = streak >= 2
    ? \`<span style="font-size:12px;font-weight:700;color:#ff8c00">\${streak >= 3 ? '🔥' : '⚡'} \${streak} en fila</span>\`
    : ''
  const jugadorBanner = state.modo === 'turno' && state.jugadores.length > 0 ? \`
    <div style="background:#0f192388;border-bottom:1px solid #2a3d52;padding:8px 16px;display:flex;align-items:center;justify-content:space-between">
      <span style="color:#c9a227;font-size:13px;font-weight:700">👤 \${state.jugadores[state.jugadorActual]?.nombre}</span>
      <div style="display:flex;gap:10px">
        \${state.jugadores.map((j,i) => \`<span style="font-size:12px;color:\${i===state.jugadorActual?'#c9a227':'#3a4a5a'};font-weight:\${i===state.jugadorActual?'700':'400'}">\${j.nombre.split(' ')[0]} \${j.score||0}</span>\`).join('')}
      </div>
    </div>
  \` : ''

  return \`
    <div class="card-wide card-quiz">
      <div class="card-top">
        <div class="landscape-wrap">\${renderLandscape(scoreDisplay)}</div>
        <p class="etapa-label" style="padding:6px 0 4px">\${getEtapa(scoreDisplay)}</p>
      </div>
      \${jugadorBanner}
      <div class="card-body">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <span style="color:#7a8a99;font-size:13px">Pregunta \${state.idx+1} / \${state.preguntas.length}</span>
          <span style="color:#c9a227;font-size:14px;font-weight:700">⭐ \${scoreDisplay}</span>
        </div>
        <!-- Progreso general -->
        <div class="progress-bar"><div class="progress-fill" style="width:\${pct}%"></div></div>
        <!-- Timer + streak -->
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px">
          <div style="flex:1">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px">
              <span style="font-size:10px;color:#7a8a99;letter-spacing:.5px">TIEMPO</span>
              <span id="timer-num" style="font-size:13px;font-weight:700;color:\${timerColor};min-width:22px;text-align:right">\${state.timerSec}</span>
            </div>
            <div style="height:5px;background:#1e2d40;border-radius:3px;overflow:hidden">
              <div id="timer-bar" class="timer-bar" style="height:100%;width:\${timerPct}%;background:\${timerColor};border-radius:3px"></div>
            </div>
          </div>
          <div style="min-width:80px;text-align:right">\${streakBadge}</div>
        </div>
        <div class="q-card q-enter">\${q.pregunta}</div>
        \${optsHtml}
        \${state.sel !== null ? \`
          <div class="ref-row"><span class="ref">📖 \${q.referencia}</span>\${nextBtn}</div>
          \${state.verseTexts && state.verseTexts[state.idx]
            ? '<div style="background:#0f192388;border:1px solid #c9a22733;border-radius:8px;padding:10px 14px;margin-top:8px;font-size:13px;line-height:1.7;color:#bfa96a;font-style:italic">' + state.verseTexts[state.idx] + '</div>'
            : ''}
        \` : ''}
      </div>
    </div>
  \`
}

function htmlResultado() {
  const pct  = Math.round((state.score / state.preguntas.length) * 100)
  const [emoji, emojiClass, msg] =
    pct >= 90 ? ['🏆', 'emoji-trophy', '¡Excelente! Conocés muy bien las Escrituras.'] :
    pct >= 70 ? ['⭐',  'emoji-star',   '¡Muy bien! Seguí creciendo en el conocimiento de la Palabra.'] :
    pct >= 50 ? ['📖', 'emoji-book',   'Buen intento. La Biblia siempre tiene más para darnos.'] :
               ['✝',  'emoji-cross',  '"El principio de la sabiduría es el temor del Señor." Pr 9:10']

  const barColor = pct >= 70 ? '#2d6a4f' : pct >= 50 ? '#c9a227' : '#c1121f'
  const histDots = state.historial.map((h, i) =>
    \`<div class="hist-dot" style="--i:\${i};background:\${h.ok?'#2d6a4f':'#c1121f'}">\${h.ok?'✓':'✗'}</div>\`
  ).join('')

  // Destellos dorados solo para el trofeo
  const sparkles = pct >= 90 ? \`
    <span class="spark" style="top:-10px;left:10px;--tx:-18px;--ty:-20px;animation-delay:.1s">✨</span>
    <span class="spark" style="top:-8px;right:8px;--tx:20px;--ty:-18px;animation-delay:.3s">⭐</span>
    <span class="spark" style="top:10px;left:-8px;--tx:-22px;--ty:8px;animation-delay:.5s">✨</span>
    <span class="spark" style="top:8px;right:-6px;--tx:18px;--ty:10px;animation-delay:.2s">⭐</span>
    <span class="spark" style="top:-14px;left:30px;--tx:4px;--ty:-24px;animation-delay:.6s">✨</span>
  \` : ''

  const emojiHtml = pct >= 90
    ? \`<div class="sparkle-wrap" style="display:inline-block;margin-bottom:10px">\${sparkles}<span class="\${emojiClass}">\${emoji}</span></div>\`
    : \`<span class="\${emojiClass}">\${emoji}</span>\`

  // Modo turno: mostrar podio
  if (state.modo === 'turno' && state.jugadores.length > 0) {
    const sorted = [...state.jugadores].sort((a,b) => (b.score||0)-(a.score||0))
    const medals = ['🥇','🥈','🥉']
    const podioHtml = sorted.map((j, i) => \`
      <div style="display:flex;align-items:center;gap:12px;padding:12px 16px;background:\${i===0?'#c9a22722':'#1a2636'};border:1.5px solid \${i===0?'#c9a227':'#2a3d52'};border-radius:10px;margin-bottom:8px">
        <span style="font-size:24px">\${medals[i] || (i+1+'°')}</span>
        <span style="flex:1;font-size:16px;font-weight:700;color:\${i===0?'#c9a227':'#e8e4d9'}">\${j.nombre}</span>
        <span style="font-size:20px;font-weight:700;color:#e8e4d9">\${j.score||0}<span style="font-size:13px;color:#7a8a99">/\${state.preguntas.length}</span></span>
      </div>
    \`).join('')
    return \`
      <div class="card-wide" style="max-width:480px">
        <div class="card-top">
          <div class="landscape-wrap">\${renderLandscape(sorted[0]?.score||0)}</div>
          <p class="etapa-label" style="padding:6px 0 4px">\${getEtapa(sorted[0]?.score||0)}</p>
        </div>
        <div class="card-body" style="text-align:center">
          <span style="font-size:48px;display:block;margin-bottom:6px">🏆</span>
          <h1 style="margin-bottom:16px">¡Resultado final!</h1>
          \${podioHtml}
          <div style="display:flex;gap:8px;margin-top:16px">
            <button class="btn-secondary" onclick="setState({screen:'inicio'})">Cambiar opciones</button>
            <button class="btn-primary" style="flex:1" onclick="iniciar()">Jugar de nuevo</button>
          </div>
        </div>
      </div>
    \`
  }

  return \`
    <div class="card-wide" style="max-width:480px">
      <div class="card-top">
        <div class="landscape-wrap">\${renderLandscape(state.score)}</div>
        <p class="etapa-label" style="padding:6px 0 4px">\${getEtapa(state.score)}</p>
      </div>
      <div class="card-body" style="text-align:center">
        \${emojiHtml}
        <h1 style="margin-bottom:8px">Resultado final</h1>
        <div class="score-big">\${state.score}<span style="font-size:22px;color:#7a8a99">/\${state.preguntas.length}</span></div>
        <div class="score-sub">Nivel \${state.dif} · \${pct}% correctas</div>
        <div class="score-bar"><div style="height:100%;width:\${pct}%;border-radius:4px;background:\${barColor};transition:width .6s"></div></div>
        <p class="msg">\${msg}</p>
        <div class="hist">\${histDots}</div>
        <div style="display:flex;gap:8px;margin-bottom:10px">
          <button class="btn-secondary" onclick="setState({screen:'inicio'})">Cambiar nivel</button>
          <button class="btn-primary" style="flex:1" onclick="iniciar()">Jugar de nuevo</button>
        </div>
        <button class="btn-secondary" style="width:100%;color:#c9a227;border-color:#c9a22755" onclick="setState({screen:'repaso'})">
          📖 Repasar preguntas y respuestas
        </button>
      </div>
    </div>
  \`
}

function htmlRepaso() {
  const items = state.preguntas.map((q, i) => {
    const h       = state.historial[i]
    const ok      = h?.ok
    const selIdx  = h?.sel
    const selText = selIdx !== undefined ? q.opciones[selIdx] : '—'
    const corrText = q.opciones[q.correcta]
    const dotColor = ok ? '#2d6a4f' : '#c1121f'

    const optsHtml = q.opciones.map((op, oi) => {
      let bg = 'transparent', border = '#2a3d52', color = '#7a8a99'
      if (oi === q.correcta)              { bg='#2d6a4f33'; border='#2d6a4f'; color='#a8e6c1' }
      else if (oi === selIdx && !ok)      { bg='#c1121f22'; border='#c1121f'; color='#ffaaaa' }
      return \`<div style="padding:7px 12px;border-radius:7px;border:1px solid \${border};background:\${bg};color:\${color};font-size:13px;display:flex;align-items:center;gap:8px;margin-bottom:4px">
        <span style="opacity:.5;font-weight:700;min-width:16px">\${LETRAS[oi]}.</span>
        <span>\${op}</span>
        \${oi === q.correcta ? '<span style="margin-left:auto">✓</span>' : (oi === selIdx && !ok ? '<span style="margin-left:auto">✗</span>' : '')}
      </div>\`
    }).join('')

    return \`
      <div style="background:#1a2636;border:1px solid #2a3d52;border-radius:12px;padding:18px 16px;margin-bottom:12px">
        <div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:12px">
          <div style="width:22px;height:22px;border-radius:50%;background:\${dotColor};display:flex;align-items:center;justify-content:center;font-size:11px;flex-shrink:0;margin-top:2px">
            \${ok?'✓':'✗'}
          </div>
          <p style="color:#e8e4d9;font-size:15px;line-height:1.6;margin:0">\${i+1}. \${q.pregunta}</p>
        </div>
        \${optsHtml}
        <div style="margin-top:10px;padding:8px 12px;background:#0f192388;border-radius:7px;border-left:3px solid #c9a227">
          <span style="color:#c9a227;font-size:12px">📖 \${q.referencia}</span>
          \${!ok ? \`<div style="color:#7a8a99;font-size:12px;margin-top:4px">Tu respuesta: <span style="color:#ffaaaa">\${selText}</span></div>\` : ''}
        </div>
      </div>
    \`
  }).join('')

  return \`
    <div style="max-width:580px;width:100%">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:18px">
        <h2 style="color:#c9a227;font-size:18px;margin:0">📖 Repaso de preguntas</h2>
        <button class="btn-secondary" style="padding:7px 14px;font-size:13px" onclick="setState({screen:'resultado'})">← Resultado</button>
      </div>
      \${items}
      <div style="display:flex;gap:8px;margin-top:4px">
        <button class="btn-secondary" onclick="setState({screen:'inicio'})">Cambiar nivel</button>
        <button class="btn-primary" style="flex:1" onclick="iniciar()">Jugar de nuevo</button>
      </div>
    </div>
  \`
}

function bindEvents() {}

// Exponer funciones al scope global
window.setState          = setState
window.iniciar           = iniciar
window.elegir            = elegir
async function regenerarPregunta(idx) {
  state.regenerando = { ...state.regenerando, [idx]: true }
  state.regenError  = { ...state.regenError,  [idx]: null }
  render()
  try {
    const tema = state.tema === '__custom__' ? state.temaCustom.trim() : state.tema

    // ── Mismo contexto completo que iniciar() ──────────────────────────────
    const { edadExtra, seenNote, autoriaNote, modoNote } = buildPromptExtras()

    // Incluir también el texto de las preguntas actuales para evitar repetición
    const preguntasActuales = state.preguntas
      .filter((_, i) => i !== idx)  // excluir la que se está regenerando
      .map(q => q.pregunta.trim().toLowerCase().slice(0, 80))
      .join(' | ')
    const noRepetirNote = preguntasActuales
      ? (seenNote ? seenNote + ' | ' : 'IMPORTANTE: NO repetir estas preguntas de la sesión actual: ') + preguntasActuales
      : seenNote

    const res  = await apiFetch(API_URL + '/api/trivia', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dificultad: state.dif, tema, edadExtra, seenNote: noRepetirNote, autoriaNote, modoNote, cantidad: 1 })
    })
    const data = await readJson(res)
    if (!res.ok) throw new Error(data.error || 'Error del servidor')
    if (data.preguntas && data.preguntas.length > 0) {
      const nueva = data.preguntas[0]
      // Validar formato en modo versículo
      if (state.modo === 'versiculo' && !nueva.pregunta.includes('___')) {
        throw new Error('La pregunta no tiene el formato de versículo (falta ___). Intentá de nuevo.')
      }
      // Guardar como vista para no repetir en futuras regeneraciones
      saveSeenQuestion(nueva.pregunta)
      const nuevas = [...state.preguntas]
      nuevas[idx]  = nueva
      state.preguntas = nuevas
    } else {
      throw new Error('No se pudo generar una pregunta. Intentá de nuevo.')
    }
  } catch(e) {
    state.regenError = { ...state.regenError, [idx]: e.message || 'Error al regenerar.' }
  }
  state.regenerando = { ...state.regenerando, [idx]: false }
  render()
}

window.regenerarPregunta = regenerarPregunta
window.siguiente         = siguiente
function onCustomInput(val) { state.temaCustom = val }
function onCustomBlur(val)  { state.temaCustom = val; render() }
function onTemaChange(val) {
  state.tema = val
  state.temaCustom = ''
  render()
  if (val === '__custom__') {
    setTimeout(() => { const el = document.getElementById('tema-custom'); if(el) el.focus() }, 0)
  }
}

window.onTemaChange      = onTemaChange
window.onCustomInput     = onCustomInput
window.onCustomBlur      = onCustomBlur
window.iniciarValidado   = iniciarValidado
window.updateJugador     = updateJugador
window.addJugador        = addJugador
window.removeJugador     = removeJugador
window.clearSeen         = clearSeen

render()
initParticles()
initChrome()
</script>
</body>
</html>`
}
