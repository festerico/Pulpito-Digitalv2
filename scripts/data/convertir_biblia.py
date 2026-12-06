"""
Conversor de Biblias — formato mrk214 → formato Púlpito Digital
================================================================
Uso:
  python convertir_biblia.py NBLA_vid_103.json nbla.json
  python convertir_biblia.py NTV_vid_127.json  ntv.json
  python convertir_biblia.py NVI_vid_128.json  nvi.json
  python convertir_biblia.py RVR1960_vid_149.json rv1960_nuevo.json
  python convertir_biblia.py LBLA_vid_89.json  lbla.json

Formato de entrada (mrk214):
  {
    "books": [
      {
        "book_usfm": "GEN",
        "chapters": [
          {
            "is_chapter": true,
            "chapter_usfm": "GEN.1",
            "items": [
              { "type": "verse", "verse_numbers": [1], "lines": ["En el principio..."] },
              ...
            ]
          }
        ]
      }
    ]
  }

Formato de salida (Púlpito Digital):
  {
    "GEN": {
      "1": { "1": "En el principio...", "2": "..." },
      "2": { "1": "...", ... }
    },
    ...
  }
"""

import json
import sys
import os

def convertir(entrada, salida):
    print(f"Leyendo {entrada}...")
    with open(entrada, encoding="utf-8") as f:
        data = json.load(f)

    resultado = {}
    books = data.get("books", [])

    for book in books:
        usfm = book.get("book_usfm", "")
        if not usfm:
            continue

        resultado[usfm] = {}

        for chapter in book.get("chapters", []):
            # Saltar intros y no-capítulos
            if not chapter.get("is_chapter", False):
                continue

            # Número de capítulo desde el usfm (ej: "GEN.1" → "1")
            chapter_usfm = chapter.get("chapter_usfm", "")
            parts = chapter_usfm.split(".")
            if len(parts) < 2:
                continue
            chapter_num = parts[-1]
            if not chapter_num.isdigit():
                continue

            versiculos = {}

            for item in chapter.get("items", []):
                if item.get("type") != "verse":
                    continue

                verse_numbers = item.get("verse_numbers", [])
                lines = item.get("lines", [])

                if not verse_numbers or not lines:
                    continue

                # Unir líneas del versículo en un solo texto
                texto = " ".join(line.strip() for line in lines if line.strip())

                # Puede haber versículos compuestos (ej: [1, 2] para versículos fusionados)
                for vnum in verse_numbers:
                    versiculos[str(vnum)] = texto

            if versiculos:
                resultado[usfm][chapter_num] = versiculos

    print(f"Convirtiendo {len(resultado)} libros...")

    with open(salida, "w", encoding="utf-8") as f:
        json.dump(resultado, f, ensure_ascii=False, separators=(",", ":"))

    size_kb = os.path.getsize(salida) / 1024
    total_verses = sum(
        len(vv)
        for book in resultado.values()
        for vv in book.values()
    )
    print(f"✅ Listo: {salida}")
    print(f"   Libros: {len(resultado)}")
    print(f"   Versículos totales: {total_verses}")
    print(f"   Tamaño: {size_kb:.1f} KB")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("Uso: python convertir_biblia.py <archivo_entrada.json> <archivo_salida.json>")
        sys.exit(1)

    entrada = sys.argv[1]
    salida  = sys.argv[2]

    if not os.path.exists(entrada):
        print(f"Error: no se encuentra el archivo {entrada}")
        sys.exit(1)

    convertir(entrada, salida)
