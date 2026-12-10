// Detecta referencias bíblicas en español y las normaliza a 'libro.cap.vers' y 'libro.cap'
// (libro = número canónico protestante 1..66). Ej.: "Jn 1:4" → ['43.1.4', '43.1'].
//
// Reglas para evitar falsos positivos:
//  - Una abreviatura (Jn, Ro, Os...) solo cuenta si va seguida de capítulo:versículo.
//  - Un nombre completo (Romanos 8) puede ir solo con capítulo.
//  - El capítulo tiene que existir en ese libro.

// [número, ordinal requerido (0 = ninguno), nombres completos, abreviaturas]  (sin tildes)
const LIBROS = [
  [1,0,['genesis'],['gn','gen','ge']], [2,0,['exodo'],['ex','exo']], [3,0,['levitico'],['lv','lev']],
  [4,0,['numeros'],['nm','num']], [5,0,['deuteronomio'],['dt','deut']], [6,0,['josue'],['jos']],
  [7,0,['jueces'],['jue','jc']], [8,0,['rut'],['rt']],
  [9,1,['samuel'],['sam','sa','s']], [10,2,['samuel'],['sam','sa','s']],
  [11,1,['reyes'],['rey','re','r']], [12,2,['reyes'],['rey','re','r']],
  [13,1,['cronicas'],['cron','cro','cr']], [14,2,['cronicas'],['cron','cro','cr']],
  [15,0,['esdras'],['esd']], [16,0,['nehemias'],['neh','ne']], [17,0,['ester'],['est']],
  [18,0,['job'],['jb']], [19,0,['salmos','salmo'],['sal','sl']], [20,0,['proverbios'],['prov','pr']],
  [21,0,['eclesiastes'],['ecl','ec']], [22,0,['cantar de los cantares','cantares'],['cant','cnt','ct']],
  [23,0,['isaias'],['is']], [24,0,['jeremias'],['jer','jr']], [25,0,['lamentaciones'],['lam','lm']],
  [26,0,['ezequiel'],['eze','ez']], [27,0,['daniel'],['dan','dn']], [28,0,['oseas'],['os']],
  [29,0,['joel'],['jl']], [30,0,['amos'],['am']], [31,0,['abdias'],['abd']], [32,0,['jonas'],['jon']],
  [33,0,['miqueas'],['miq','mi']], [34,0,['nahum'],['nah']], [35,0,['habacuc'],['hab']],
  [36,0,['sofonias'],['sof']], [37,0,['hageo'],['hag']], [38,0,['zacarias'],['zac']],
  [39,0,['malaquias'],['mal']], [40,0,['mateo'],['mat','mt']], [41,0,['marcos'],['mar','mc','mr']],
  [42,0,['lucas'],['luc','lc']], [43,0,['juan'],['jn']], [44,0,['hechos'],['hech','hch']],
  [45,0,['romanos'],['rom','ro']], [46,1,['corintios'],['cor','co']], [47,2,['corintios'],['cor','co']],
  [48,0,['galatas'],['gal','ga']], [49,0,['efesios'],['ef']], [50,0,['filipenses'],['flp','fil']],
  [51,0,['colosenses'],['col']], [52,1,['tesalonicenses'],['tes','ts']], [53,2,['tesalonicenses'],['tes','ts']],
  [54,1,['timoteo'],['tim','ti']], [55,2,['timoteo'],['tim','ti']], [56,0,['tito'],['tit']],
  [57,0,['filemon'],['filem','flm']], [58,0,['hebreos'],['heb','he']], [59,0,['santiago'],['sant','stg']],
  [60,1,['pedro'],['ped','pe','p']], [61,2,['pedro'],['ped','pe','p']],
  [62,1,['juan'],['jn']], [63,2,['juan'],['jn']], [64,3,['juan'],['jn']],
  [65,0,['judas'],['jud']], [66,0,['apocalipsis'],['apoc','ap']],
]

// Cantidad de capítulos por libro (índice = número de libro)
const CAPS = [0,50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,
  28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22]

const TABLA = new Map()   // `${ordinal}|${base}` → { libro, completo }
for (const [n, ord, completos, abrevs] of LIBROS) {
  for (const b of completos) TABLA.set(`${ord}|${b}`, { libro: n, completo: true })
  for (const b of abrevs)    TABLA.set(`${ord}|${b}`, { libro: n, completo: false })
}
const BASES = [...new Set(LIBROS.flatMap(l => [...l[2], ...l[3]]))]
  .sort((a, b) => b.length - a.length)
  .map(b => b.replace(/ /g, '\\s+'))
  .join('|')

// Ordinal escrito (primera, segundo…) solo vale si sigue "de": "Primera de Corintios", pero no "Primero Jn 1:4"
const ORD = '(?:(1|2|3|iii|ii|i|(?:primera|primero|segunda|segundo|tercera|tercero)(?=\\s+de\\s))\\s*(?:a|o|ª|º)?\\.?\\s*(?:de\\s+)?)?'
const SEP = '(?:\\s*:\\s*|[.,](?=\\d))'
const NUM_EXTRA = '(?:\\s*,\\s*\\d{1,3}(?:\\s*[-–]\\s*\\d{1,3})?(?![ªº\\d])(?!\\s*[a-z]))*'
const RE = new RegExp(
  `\\b${ORD}(${BASES})\\b\\.?\\s*(\\d{1,3})(?:${SEP}(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?(${NUM_EXTRA}))?`, 'gi')
const RE_CONT = /\s*;\s*(\d{1,3})\s*:\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?/y

const ORDINAL = { '1':1, i:1, primera:1, primero:1, '2':2, ii:2, segunda:2, segundo:2, '3':3, iii:3, tercera:3, tercero:3 }
const MAX_RANGO = 40

// Quita tildes pero conserva mayúsculas (se usan para descartar "los hechos 2 veces")
export function normalizar(texto) {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

// Igual que normalizar, pero carácter a carácter: el resultado mide EXACTAMENTE lo mismo que
// el original, así una posición en uno vale para el otro.
function normalizarPosicional(texto) {
  let out = ''
  for (let i = 0; i < texto.length; i++) out += texto[i].normalize('NFD')[0] ?? texto[i]
  return out
}

function agregar(set, libro, cap, desde, hasta) {
  if (!cap || cap > CAPS[libro]) return
  set.add(`${libro}.${cap}`)
  if (!desde) return
  const fin = Math.min(hasta && hasta >= desde ? hasta : desde, desde + MAX_RANGO)
  for (let v = desde; v <= fin; v++) set.add(`${libro}.${cap}.${v}`)
}

/**
 * Cada referencia encontrada con su posición en el texto original:
 * [{ inicio, fin, codes: ['45.3', '45.3.24'] }]
 */
export function buscarReferencias(texto) {
  const t = normalizarPosicional(texto)
  const salida = []
  RE.lastIndex = 0
  let m
  while ((m = RE.exec(t))) {
    const [, ordTxt, baseTxt, capTxt, vTxt, hastaTxt, extra] = m
    const ord = ordTxt ? ORDINAL[ordTxt.toLowerCase()] : 0
    const base = baseTxt.toLowerCase().replace(/\s+/g, ' ')
    const info = TABLA.get(`${ord}|${base}`)
    if (!info) continue
    const refs = new Set()
    let cap = +capTxt, v = vTxt ? +vTxt : 0, hasta = hastaTxt ? +hastaTxt : 0
    if (!v && CAPS[info.libro] === 1) { v = cap; cap = 1 }         // Judas 3 = Judas 1:3
    else if (!v && (!info.completo || baseTxt[0] !== baseTxt[0].toUpperCase())) continue  // "Os 3" o "los hechos 2" no alcanzan
    agregar(refs, info.libro, cap, v, hasta)
    if (extra) for (const p of extra.matchAll(/(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?/g))
      agregar(refs, info.libro, cap, +p[1], p[2] ? +p[2] : 0)
    let fin = RE.lastIndex
    if (v) {
      RE_CONT.lastIndex = RE.lastIndex
      let c
      while ((c = RE_CONT.exec(t))) {
        agregar(refs, info.libro, +c[1], +c[2], c[3] ? +c[3] : 0)
        RE.lastIndex = RE_CONT.lastIndex
        fin = RE_CONT.lastIndex
      }
    }
    if (refs.size) salida.push({ inicio: m.index, fin, codes: [...refs] })
  }
  return salida
}

export function extraerReferencias(texto) {
  const todas = new Set()
  for (const r of buscarReferencias(texto)) for (const c of r.codes) todas.add(c)
  return [...todas]
}
