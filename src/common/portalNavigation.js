const PORTAL = '/portals/living-heritage'

export function portalReturnPath (value) {
  if (typeof value !== 'string' || !value.startsWith(PORTAL + '/')) return PORTAL
  const parsed = new URL(value, 'https://wikidocumentaries.invalid')
  if (parsed.origin !== 'https://wikidocumentaries.invalid' ||
      !new RegExp(`^${PORTAL}/(?:locations/Q[1-9]\\d*|inventories/Q[1-9]\\d*|unesco)$`).test(parsed.pathname)) {
    return PORTAL
  }
  return parsed.pathname + parsed.search + parsed.hash
}

export function withPortalContext (path, route) {
  if (!route || !route.meta || (!route.meta.heritageTopic && !route.meta.heritagePage) || typeof path !== 'string') return path
  const parsed = new URL(path, 'https://wikidocumentaries.invalid')
  if (parsed.origin !== 'https://wikidocumentaries.invalid') return path
  let destination
  if (/^\/Q[1-9]\d*$/.test(parsed.pathname)) destination = `${PORTAL}/topic${parsed.pathname}`
  else if (/^\/wikipedia\/[^/]+\/[^/]+$/.test(parsed.pathname)) destination = PORTAL + parsed.pathname
  else return path
  const from = portalReturnPath((route.query && route.query.from) || route.fullPath)
  if (from !== PORTAL) parsed.searchParams.set('from', from)
  return destination + parsed.search + parsed.hash
}

export function portalArticleHtml (html, route) {
  if (!html || !route || !route.meta || !route.meta.heritageTopic) return html
  const container = document.createElement('div')
  container.innerHTML = html
  container.querySelectorAll('a[href^="/wikipedia/"]').forEach(link => {
    link.setAttribute('href', withPortalContext(link.getAttribute('href'), route))
  })
  return container.innerHTML
}
