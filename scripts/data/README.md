# Conversores de datos

Generan los JSON de `frontend/public/` a partir de fuentes externas. Las fuentes NO están en el repo
(pesan ~12 MB y tienen sus propias licencias); descargalas y ponelas en `scripts/data/sources/`
(ya ignorada por git):

- `convertir_lexicon.py` — Lexicón STEPBible (TBESH / TBESG) → `strong_lexicon.json`
- `convertir_ttesv.py` — TTESV (STEPBible, CC BY-NC) → `strong_verses.json`
- `convertir_biblia.py` — JSON de una traducción → formato de `public/bibles/*.json`
- `triviaBiblica.txt` — banco de preguntas de trivia

Uso de ejemplo: `python convertir_lexicon.py sources/hebreo.txt sources/griego.txt ../../frontend/public/strong_lexicon.json`
