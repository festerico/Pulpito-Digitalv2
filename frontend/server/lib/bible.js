// Utilidades compartidas para api.bible.

export const NBLA_ID = 'ce11b813f9a27e20-01'

// Sin prototipo: evita que claves como "constructor" o "__proto__" resuelvan a algo.
// prettier-ignore
export const BOOK_MAP = Object.freeze(Object.assign(Object.create(null), {
  'gn': 'GEN', 'gén': 'GEN', 'gen': 'GEN', 'génesis': 'GEN', 'genesis': 'GEN',
  'ex': 'EXO', 'éx': 'EXO', 'éxodo': 'EXO', 'exodo': 'EXO',
  'lv': 'LEV', 'lev': 'LEV', 'levítico': 'LEV', 'levitico': 'LEV',
  'nm': 'NUM', 'núm': 'NUM', 'num': 'NUM', 'números': 'NUM', 'numeros': 'NUM',
  'dt': 'DEU', 'deu': 'DEU', 'deut': 'DEU', 'deuteronomio': 'DEU',
  'jos': 'JOS', 'josué': 'JOS', 'josue': 'JOS',
  'jue': 'JDG', 'jueces': 'JDG',
  'rt': 'RUT', 'rut': 'RUT',
  '1s': '1SA', '1sa': '1SA', '1sam': '1SA', '1 samuel': '1SA',
  '2s': '2SA', '2sa': '2SA', '2sam': '2SA', '2 samuel': '2SA',
  '1r': '1KI', '1re': '1KI', '1rey': '1KI', '1reyes': '1KI', '1 reyes': '1KI',
  '2r': '2KI', '2re': '2KI', '2rey': '2KI', '2reyes': '2KI', '2 reyes': '2KI',
  '1cr': '1CH', '1cro': '1CH', '1crónicas': '1CH', '1 crónicas': '1CH',
  '2cr': '2CH', '2cro': '2CH', '2crónicas': '2CH', '2 crónicas': '2CH',
  'esd': 'EZR', 'esdras': 'EZR',
  'neh': 'NEH', 'nehemías': 'NEH', 'nehemias': 'NEH',
  'est': 'EST', 'ester': 'EST',
  'job': 'JOB',
  'sal': 'PSA', 'salm': 'PSA', 'salmos': 'PSA', 'ps': 'PSA', 'psa': 'PSA',
  'pr': 'PRO', 'pro': 'PRO', 'prov': 'PRO', 'proverbios': 'PRO',
  'ec': 'ECC', 'ecl': 'ECC', 'eclesiastés': 'ECC', 'eclesiastes': 'ECC',
  'cnt': 'SNG', 'can': 'SNG', 'cantares': 'SNG',
  'is': 'ISA', 'isa': 'ISA', 'isaías': 'ISA', 'isaias': 'ISA',
  'jer': 'JER', 'jeremías': 'JER', 'jeremias': 'JER',
  'lm': 'LAM', 'lam': 'LAM', 'lamentaciones': 'LAM',
  'ez': 'EZK', 'eze': 'EZK', 'ezequiel': 'EZK',
  'dn': 'DAN', 'dan': 'DAN', 'daniel': 'DAN',
  'os': 'HOS', 'hos': 'HOS', 'oseas': 'HOS',
  'jl': 'JOL', 'joel': 'JOL',
  'am': 'AMO', 'amo': 'AMO', 'amós': 'AMO', 'amos': 'AMO',
  'ab': 'OBA', 'oba': 'OBA', 'abdías': 'OBA', 'abdias': 'OBA',
  'jon': 'JON', 'jonás': 'JON', 'jonas': 'JON',
  'mi': 'MIC', 'mic': 'MIC', 'miqueas': 'MIC',
  'na': 'NAM', 'nah': 'NAM', 'nahúm': 'NAM', 'nahum': 'NAM',
  'hab': 'HAB', 'habacuc': 'HAB',
  'sof': 'ZEP', 'sofonías': 'ZEP', 'sofonias': 'ZEP',
  'hag': 'HAG', 'hageo': 'HAG',
  'zac': 'ZEC', 'zacarías': 'ZEC', 'zacarias': 'ZEC',
  'mal': 'MAL', 'malaquías': 'MAL', 'malaquias': 'MAL',
  'mt': 'MAT', 'mat': 'MAT', 'mateo': 'MAT',
  'mr': 'MRK', 'mc': 'MRK', 'mar': 'MRK', 'marcos': 'MRK',
  'lc': 'LUK', 'luk': 'LUK', 'lucas': 'LUK',
  'jn': 'JHN', 'jhn': 'JHN', 'juan': 'JHN',
  'hch': 'ACT', 'act': 'ACT', 'hechos': 'ACT',
  'ro': 'ROM', 'rom': 'ROM', 'romanos': 'ROM',
  '1co': '1CO', '1cor': '1CO', '1 corintios': '1CO',
  '2co': '2CO', '2cor': '2CO', '2 corintios': '2CO',
  'ga': 'GAL', 'gal': 'GAL', 'gálatas': 'GAL', 'galatas': 'GAL',
  'ef': 'EPH', 'efe': 'EPH', 'efesios': 'EPH',
  'fil': 'PHP', 'php': 'PHP', 'filipenses': 'PHP',
  'col': 'COL', 'colosenses': 'COL',
  '1ts': '1TH', '1tes': '1TH', '1 tesalonicenses': '1TH',
  '2ts': '2TH', '2tes': '2TH', '2 tesalonicenses': '2TH',
  '1ti': '1TI', '1tim': '1TI', '1 timoteo': '1TI',
  '2ti': '2TI', '2tim': '2TI', '2 timoteo': '2TI',
  'tit': 'TIT', 'tito': 'TIT',
  'flm': 'PHM', 'filemón': 'PHM', 'filemon': 'PHM',
  'heb': 'HEB', 'hebreos': 'HEB',
  'stg': 'JAS', 'sant': 'JAS', 'santiago': 'JAS',
  '1p': '1PE', '1pe': '1PE', '1ped': '1PE', '1 pedro': '1PE',
  '2p': '2PE', '2pe': '2PE', '2ped': '2PE', '2 pedro': '2PE',
  '1jn': '1JN', '1juan': '1JN', '1 juan': '1JN',
  '2jn': '2JN', '2juan': '2JN', '2 juan': '2JN',
  '3jn': '3JN', '3juan': '3JN', '3 juan': '3JN',
  'jud': 'JUD', 'judas': 'JUD',
  'ap': 'REV', 'rev': 'REV', 'apoc': 'REV', 'apocalipsis': 'REV',
}))

export function parseVerses(content) {
  const clean = content.replace(/¶\s*/g, '').trim()
  const parts = clean.split(/\[(\d+)\]/)
  const verses = []
  for (let i = 1; i < parts.length; i += 2) {
    const verseNum = parseInt(parts[i])
    const text = parts[i + 1]?.trim().replace(/\s+/g, ' ') || ''
    if (text) verses.push({ verse: verseNum, text })
  }
  return verses
}
