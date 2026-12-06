import { createElement, lazy, Suspense } from 'react'

/**
 * Componente cargado bajo demanda: su código va en un chunk aparte y se baja
 * la primera vez que se renderiza. Se usa igual que un componente normal.
 *
 *   const HelpModal = lazyComponent(() => import('./HelpModal'))
 *   const Panel = lazyComponent(() => import('./X').then(m => ({ default: m.Panel })), <Spinner />)
 */
export function lazyComponent(loader, fallback = null) {
  const Lazy = lazy(loader)
  return function LazyComponent(props) {
    return createElement(Suspense, { fallback }, createElement(Lazy, props))
  }
}
