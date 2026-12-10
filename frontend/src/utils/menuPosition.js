/**
 * Posición de un menú flotante para que entre completo en la pantalla.
 *  - Si no entra hacia abajo desde el cursor, se abre hacia arriba.
 *  - Si no entra de ninguna forma, se pega al borde inferior (y el menú debe tener scroll propio).
 *  - Horizontalmente se mantiene siempre dentro de la pantalla.
 */
export function posicionMenu({ x, y, ancho, alto, anchoVentana, altoVentana, margen = 8 }) {
  const left = Math.max(margen, Math.min(x, anchoVentana - ancho - margen))
  let top
  if (y + alto + margen <= altoVentana) top = y
  else if (y - alto >= margen) top = y - alto
  else top = Math.max(margen, altoVentana - alto - margen)
  return { left, top }
}
