"""
Conversor TTESV → strong_verses.json
=====================================
Convierte el archivo TTESV de STEPBible (texto taggeado con Strong)
al formato JSON del proyecto.

Uso:
  python convertir_ttesv.py "TTESV - Tyndale...txt" strong_verses.json

Formato de entrada:
  $Gen 1:1    03=<07225>    04=<00430>    05=<01254>    07=<08064>
  $Gen 1:2    02=<00776>    04+05=<08414> ...

Formato de salida:
  {
    "GEN": {
      "1": {
        "1": ["H7225", "H430", "H1254", "H8064"],
        "2": ["H776", "H8414", ...]
      }
    }
  }

Nota: los números Strong se normalizan eliminando ceros iniciales.
  <07225> → H7225
  <00430> → H430
"""

import json
import re
import sys
import os

BOOK_MAP = {
    'Gen': 'GEN', 'Exo': 'EXO', 'Lev': 'LEV', 'Num': 'NUM', 'Deu': 'DEU',
    'Jos': 'JOS', 'Jdg': 'JDG', 'Rut': 'RUT', '1Sa': '1SA', '2Sa': '2SA',
    '1Ki': '1KI', '2Ki': '2KI', '1Ch': '1CH', '2Ch': '2CH', 'Ezr': 'EZR',
    'Neh': 'NEH', 'Est': 'EST', 'Job': 'JOB', 'Psa': 'PSA', 'Pro': 'PRO',
    'Ecc': 'ECC', 'Sng': 'SNG', 'Son': 'SNG', 'Isa': 'ISA', 'Jer': 'JER',
    'Lam': 'LAM', 'Ezk': 'EZK', 'Eze': 'EZK', 'Dan': 'DAN', 'Hos': 'HOS',
    'Joe': 'JOL', 'Jol': 'JOL', 'Amo': 'AMO', 'Oba': 'OBA', 'Jon': 'JON',
    'Mic': 'MIC', 'Nam': 'NAM', 'Nah': 'NAM', 'Hab': 'HAB', 'Zep': 'ZEP',
    'Hag': 'HAG', 'Zec': 'ZEC', 'Mal': 'MAL',
    'Mat': 'MAT', 'Mrk': 'MRK', 'Mar': 'MRK', 'Luk': 'LUK', 'Jhn': 'JHN',
    'Joh': 'JHN', 'Act': 'ACT', 'Rom': 'ROM', '1Co': '1CO', '2Co': '2CO',
    'Gal': 'GAL', 'Eph': 'EPH', 'Php': 'PHP', 'Phi': 'PHP', 'Col': 'COL',
    '1Th': '1TH', '2Th': '2TH', '1Ti': '1TI', '2Ti': '2TI', 'Tit': 'TIT',
    'Phm': 'PHM', 'Heb': 'HEB', 'Jas': 'JAS', '1Pe': '1PE', '2Pe': '2PE',
    '1Jn': '1JN', '2Jn': '2JN', '3Jn': '3JN', 'Jud': 'JUD', 'Rev': 'REV',
}

def normalizar_strong(raw):
    """
    <07225> → H7225
    <00430> → H430
    <G5547> → G5547
    """
    raw = raw.strip('<>').strip()
    if raw.startswith('G') or raw.startswith('H'):
        # Ya tiene prefijo
        prefix = raw[0]
        num = raw[1:].lstrip('0') or '0'
        return f"{prefix}{num}"
    # Solo dígitos → hebreo (OT) o griego (NT) según contexto
    # El archivo TTESV usa solo números para hebreo
    num = raw.lstrip('0') or '0'
    return f"H{num}"

def convertir(entrada, salida):
    print(f"Leyendo {entrada}...")

    resultado = {}
    procesados = 0
    omitidos   = 0

    with open(entrada, encoding='utf-8') as f:
        for line in f:
            line = line.strip()

            # Solo procesar líneas de versículo (empiezan con $)
            if not line.startswith('$'):
                continue

            parts = line.split('\t')
            if not parts:
                continue

            # Parsear referencia: "$Gen 1:1"
            ref_raw = parts[0].lstrip('$').strip()
            m = re.match(r'^(\w+)\s+(\d+):(\d+)', ref_raw)
            if not m:
                omitidos += 1
                continue

            book_raw = m.group(1)
            chapter  = str(int(m.group(2)))
            verse    = str(int(m.group(3)))
            usfm     = BOOK_MAP.get(book_raw)
            if not usfm:
                omitidos += 1
                continue

            # Extraer números Strong de las columnas restantes
            # Formato: "03=<07225>" o "04+05=<08414>"
            strongs = []
            seen    = set()

            for col in parts[1:]:
                col = col.strip()
                if not col:
                    continue
                m2 = re.match(r'[\d+]+=<(.+?)>', col)
                if m2:
                    s = normalizar_strong(m2.group(1))
                    if s not in seen:
                        seen.add(s)
                        strongs.append(s)

            if not strongs:
                omitidos += 1
                continue

            resultado.setdefault(usfm, {}).setdefault(chapter, {})[verse] = strongs
            procesados += 1

    if not resultado:
        print("⚠️  No se procesó ningún versículo. Revisá el formato del archivo.")
        sys.exit(1)

    print(f"Escribiendo {salida}...")
    with open(salida, 'w', encoding='utf-8') as f:
        json.dump(resultado, f, ensure_ascii=False, separators=(',', ':'))

    size_kb = os.path.getsize(salida) / 1024
    total   = sum(
        len(vv)
        for book in resultado.values()
        for cap in book.values()
        for vv in cap.values()
    )
    print(f"✅ Listo: {salida}")
    print(f"   Libros:              {len(resultado)}")
    print(f"   Versículos:          {procesados:,}")
    print(f"   Tokens Strong total: {total:,}")
    print(f"   Omitidos:            {omitidos:,}")
    print(f"   Tamaño:              {size_kb:.1f} KB")


if __name__ == '__main__':
    if len(sys.argv) != 3:
        print("Uso: python convertir_ttesv.py <archivo_entrada.txt> <salida.json>")
        sys.exit(1)
    entrada, salida = sys.argv[1], sys.argv[2]
    if not os.path.exists(entrada):
        print(f"Error: no se encuentra {entrada}")
        sys.exit(1)
    convertir(entrada, salida)
