const DIA = 24 * 60 * 60 * 1000

/** ¿El usuario descartó el aviso de instalación hace menos de `dias` días? `valor` = lo guardado (timestamp en texto). */
export function descartadoRecientemente(valor, ahora = Date.now(), dias = 30) {
  const t = Number(valor)
  return Number.isFinite(t) && t > 0 && ahora - t < dias * DIA
}
