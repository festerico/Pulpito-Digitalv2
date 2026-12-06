"""
Conversor Lexicón STEPBible → strong_lexicon.json
==================================================
Convierte los archivos de lexicón hebreo y griego de STEPBible
a un único JSON de definiciones Strong.

Uso:
  python convertir_lexicon.py hebreo.txt griego.txt strong_lexicon.json

Formato de entrada (columnas separadas por tab):
  H0001   H0001G =   H0001G   אָב   av   H:N-M   father   definición completa...
  G0001   G0001G =   G0001G   α     Alpha  G:N-LI  Alpha  definición completa...

Columnas:
  0: ID Strong (H0001, G0001)
  1: variante (ignorar)
  2: variante (ignorar)
  3: palabra original (hebreo/griego)
  4: transliteración
  5: código gramatical
  6: gloss corto
  7: definición completa (puede tener HTML)

Formato de salida:
  {
    "H1":    { "w": "אָב",  "t": "av",    "g": "father", "d": "1) father..." },
    "H7225": { "w": "רֵאשִׁית", "t": "rēšît", "g": "beginning", "d": "..." },
    "G5547": { "w": "Χριστός", "t": "Christos", "g": "Christ", "d": "..." }
  }

Claves:
  w = palabra original
  t = transliteración
  g = gloss (definición corta)
  d = definición completa (texto limpio, sin HTML)
"""

import json
import re
import sys
import os

def limpiar_html(texto):
    """Elimina tags HTML básicos y normaliza espacios."""
    texto = re.sub(r'<br\s*/?>', '\n', texto, flags=re.IGNORECASE)
    texto = re.sub(r'<b>(.*?)</b>', r'\1', texto, flags=re.IGNORECASE)
    texto = re.sub(r'<i>(.*?)</i>', r'\1', texto, flags=re.IGNORECASE)
    texto = re.sub(r'<ref=\'[^\']*\'>([^<]*)</ref>', r'\1', texto, flags=re.IGNORECASE)
    texto = re.sub(r'<[^>]+>', '', texto)
    texto = re.sub(r'\n{3,}', '\n\n', texto)
    return texto.strip()

def normalizar_id(raw):
    """H0001 → H1, G0002 → G2"""
    raw = raw.strip()
    m = re.match(r'^([HG])0*(\d+)', raw)
    if m:
        return f"{m.group(1)}{int(m.group(2))}"
    return raw

def procesar_archivo(path, resultado):
    """Procesa un archivo de lexicón y agrega entradas al dict resultado."""
    procesados = 0
    omitidos   = 0

    with open(path, encoding='utf-8') as f:
        for line in f:
            line = line.rstrip('\n')
            if not line or line.startswith('#'):
                continue

            parts = line.split('\t')
            if len(parts) < 7:
                omitidos += 1
                continue

            strong_raw  = parts[0].strip()
            word        = parts[3].strip() if len(parts) > 3 else ''
            translit    = parts[4].strip() if len(parts) > 4 else ''
            gloss       = parts[6].strip() if len(parts) > 6 else ''
            definition  = parts[7].strip() if len(parts) > 7 else ''

            strong = normalizar_id(strong_raw)
            if not strong or (not word and not gloss):
                omitidos += 1
                continue

            # Algunos lexicones tienen variantes con sufijo (H0001G, H0001H)
            # Solo tomamos la entrada principal (sin sufijo de letra al final del ID)
            if re.match(r'^[HG]\d+[A-Z]$', strong_raw):
                # Es una variante — la incluimos solo si no existe la entrada base
                base = normalizar_id(re.sub(r'[A-Z]$', '', strong_raw))
                if base in resultado:
                    omitidos += 1
                    continue
                strong = base

            # No sobreescribir si ya existe la entrada principal
            if strong in resultado:
                omitidos += 1
                continue

            resultado[strong] = {
                'w': word,
                't': translit,
                'g': gloss,
                'd': limpiar_html(definition),
            }
            procesados += 1

    return procesados, omitidos


def convertir(archivo_hebreo, archivo_griego, salida):
    resultado = {}

    print(f"Procesando hebreo: {archivo_hebreo}...")
    p1, o1 = procesar_archivo(archivo_hebreo, resultado)
    print(f"  → {p1:,} entradas, {o1:,} omitidas")

    print(f"Procesando griego: {archivo_griego}...")
    p2, o2 = procesar_archivo(archivo_griego, resultado)
    print(f"  → {p2:,} entradas, {o2:,} omitidas")

    print(f"Escribiendo {salida}...")
    with open(salida, 'w', encoding='utf-8') as f:
        json.dump(resultado, f, ensure_ascii=False, separators=(',', ':'))

    size_kb = os.path.getsize(salida) / 1024
    print(f"✅ Listo: {salida}")
    print(f"   Entradas totales: {len(resultado):,}")
    print(f"   Tamaño:           {size_kb:.1f} KB")


if __name__ == '__main__':
    if len(sys.argv) != 4:
        print("Uso: python convertir_lexicon.py <hebreo.txt> <griego.txt> <salida.json>")
        sys.exit(1)

    hebreo, griego, salida = sys.argv[1], sys.argv[2], sys.argv[3]

    for f in [hebreo, griego]:
        if not os.path.exists(f):
            print(f"Error: no se encuentra {f}")
            sys.exit(1)

    convertir(hebreo, griego, salida)
