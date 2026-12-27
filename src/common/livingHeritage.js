const WDQS_V2_QUERY_URL = 'https://query-next.wikidata.org/sparql'
const WIKIDATA_URL = 'https://www.wikidata.org/w/api.php'
const COMMONS_URL = 'https://commons.wikimedia.org/w/api.php'
const ITEM_ID = /^Q[1-9]\d*$/

export function validItemId (id) {
  return typeof id === 'string' && ITEM_ID.test(id)
}

export function languagePreferences (language) {
  const parts = typeof language === 'string' && /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i.test(language)
    ? language.toLowerCase().split('-') : ['en']
  const result = []
  while (parts.length) {
    result.push(parts.join('-'))
    parts.pop()
  }
  if (!result.includes('en')) result.push('en')
  return result
}

export function localizedValue (values, language) {
  if (!values) return null
  for (const code of languagePreferences(language)) {
    if (values[code]) return values[code]
  }
  const first = Object.keys(values).sort()[0]
  return first ? values[first] : null
}

function activeClaims (entity, property) {
  return ((entity && entity.claims && entity.claims[property]) || [])
    .filter(claim => claim.rank !== 'deprecated')
}

function bestValues (entity, property) {
  const claims = activeClaims(entity, property)
  const preferred = claims.filter(claim => claim.rank === 'preferred')
  return (preferred.length ? preferred : claims)
    .filter(claim => claim.mainsnak && claim.mainsnak.snaktype === 'value' && claim.mainsnak.datavalue)
    .map(claim => claim.mainsnak.datavalue.value)
}

function entityIds (entity, property) {
  return [...new Set(bestValues(entity, property).map(value => value && value.id).filter(validItemId))]
}

function snakValues (snaks, property) {
  return ((snaks && snaks[property]) || [])
    .filter(snak => snak.snaktype === 'value' && snak.datavalue)
    .map(snak => snak.datavalue.value)
}

function inventoryStatements (entity) {
  return activeClaims(entity, 'P3259').map(statement => {
    const inventory = statement.mainsnak && statement.mainsnak.datavalue && statement.mainsnak.datavalue.value
    const countryIds = snakValues(statement.qualifiers, 'P17').map(value => value && value.id).filter(validItemId)
    const years = [...new Set(['P580', 'P585'].flatMap(property => snakValues(statement.qualifiers, property))
      .filter(value => value && value.precision >= 9 && !value.before && !value.after && typeof value.time === 'string')
      .map(value => /^\+(\d{4})-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.exec(value.time))
      .filter(match => match && match[1] !== '0000')
      .map(match => match[1]))]
    const groups = [statement.qualifiers, ...(statement.references || []).map(reference => reference.snaks)]
    const titles = {}
    groups.flatMap(group => snakValues(group, 'P1476')).forEach(title => {
      if (title && title.language && title.text && !titles[title.language]) {
        titles[title.language] = { language: title.language, value: title.text }
      }
    })
    const urls = [...new Set((statement.references || [])
      .flatMap(reference => snakValues(reference.snaks, 'P854'))
      .filter(value => typeof value === 'string' && /^https?:\/\//i.test(value)))]
    return { id: inventory && inventory.id, countryIds, years, titles, url: urls.length === 1 ? urls[0] : null }
  }).filter(statement => validItemId(statement.id))
}

export function locationPatterns (place) {
  if (place !== '?place' && !/^wd:Q[1-9]\d*$/.test(place)) throw new Error('Invalid place identifier')
  return [
    `?item wdt:P3259 ?inventory; wdt:P17|wdt:P495|wdt:P276 ${place}.`,
    `?item wdt:P3259 ?inventory. ?inventory wdt:P17|wdt:P2541|wdt:P1001 ${place}.`,
    `?item p:P3259 ?statement. ?statement ps:P3259 ?inventory; pq:P17 ${place}; wikibase:rank ?rank. FILTER(?rank != wikibase:DeprecatedRank)`,
    `?item wdt:P6104 wd:Q112898263; wdt:P17|wdt:P495|wdt:P276 ${place}.`
  ]
}

export function inventoryPattern (inventory) {
  if (inventory !== '?inventory' && !/^wd:Q[1-9]\d*$/.test(inventory)) throw new Error('Invalid inventory identifier')
  return `?item wdt:P3259 ${inventory}. FILTER NOT EXISTS { ?item wdt:P31 wd:Q13406463. }`
}

function idFromUri (value) {
  const match = /^https?:\/\/www\.wikidata\.org\/entity\/(Q[1-9]\d*)$/.exec(value || '')
  return match ? match[1] : null
}

async function requestJson (url, params, signal, headers) {
  const response = await fetch(`${url}?${new URLSearchParams(params)}`, { signal, headers })
  if (!response.ok) throw new Error(`${new URL(url).hostname} returned HTTP ${response.status}`)
  const data = await response.json()
  if (data.error) throw new Error(data.error.info || 'The data source returned an error')
  return data
}

async function query (sparql, signal) {
  const data = await requestJson(WDQS_V2_QUERY_URL, { query: sparql, format: 'json' }, signal, {
    Accept: 'application/sparql-results+json'
  })
  if (!data.results || !Array.isArray(data.results.bindings)) throw new Error('Unexpected Wikidata query response')
  return data.results.bindings
}

async function fetchEntities (ids, props, signal, onBatch) {
  const result = {}
  for (let offset = 0; offset < ids.length; offset += 120) {
    const batches = []
    for (let start = offset; start < Math.min(offset + 120, ids.length); start += 40) {
      batches.push(ids.slice(start, start + 40))
    }
    const responses = await Promise.all(batches.map(batch => requestJson(WIKIDATA_URL, {
      action: 'wbgetentities', format: 'json', origin: '*', ids: batch.join('|'), props
    }, signal)))
    for (let index = 0; index < responses.length; index++) {
      const data = responses[index]
      if (!data.entities) throw new Error('Unexpected Wikidata entity response')
      const entities = Object.fromEntries(batches[index].map(id => [id, data.entities[id] || { id, missing: '' }]))
      Object.assign(result, entities)
      if (onBatch) onBatch(entities)
    }
  }
  return result
}

async function queryIds (patterns, variable, signal) {
  const results = await Promise.allSettled(patterns.map(pattern =>
    query(`SELECT DISTINCT ${variable} WHERE { ${pattern} }`, signal)
  ))
  if (signal && signal.aborted) throw new DOMException('Request aborted', 'AbortError')
  const warnings = results.filter(result => result.status === 'rejected')
    .map(result => `A Wikidata query failed: ${result.reason.message}. Results may be incomplete.`)
  if (warnings.length === results.length) throw new Error(warnings.join(' '))
  const ids = [...new Set(results.filter(result => result.status === 'fulfilled')
    .flatMap(result => result.value.map(row => idFromUri(row[variable.slice(1)] && row[variable.slice(1)].value)))
    .filter(Boolean))]
  return { ids, warnings }
}

function nameFor (entity, language, id) {
  const name = localizedValue(entity && entity.labels, language)
  return name ? name.value : id
}

export function groupInventories (inventories, names) {
  const countries = new Map()
  const unesco = []
  const withoutCountry = []
  const unavailable = []
  for (const inventory of inventories) {
    if (inventory.unavailable) {
      unavailable.push(inventory)
    } else if (inventory.unesco) {
      unesco.push(inventory)
    } else if (!inventory.countries.length) {
      withoutCountry.push(inventory)
    } else {
      inventory.countries.forEach(id => {
        // Avoid overlapping Netherlands headings for this inventory without changing its Wikidata countries.
        if (inventory.id === 'Q28485874' && id === 'Q29999' && inventory.countries.includes('Q55')) return
        if (!countries.has(id)) countries.set(id, [])
        countries.get(id).push(inventory)
      })
    }
  }
  const sortByName = (a, b) => a.label.localeCompare(b.label)
  return [
    { id: 'unesco', label: 'UNESCO lists', items: unesco.sort(sortByName) },
    ...[...countries].map(([id, items]) => ({ id, label: names[id] || id, items: items.sort(sortByName) }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    { id: 'other', label: 'No recorded country', items: withoutCountry.sort(sortByName) },
    { id: 'unavailable', label: 'Inventory details unavailable', items: unavailable.sort(sortByName) }
  ].filter(group => group.items.length)
}

function parentState (id, entities) {
  const visited = new Set()
  let current = id
  while (current && !visited.has(current)) {
    visited.add(current)
    const entity = entities[current]
    if (!entity || entity.missing !== undefined) return { unavailable: true }
    const types = entityIds(entity, 'P31')
    if (types.includes('Q10711424')) return { id: current, limited: true }
    if (types.includes('Q3624078')) return { id: current, limited: false }
    current = administrativeParent(entity, current === id)
  }
  return {}
}

function administrativeParent (entity, allowCountryFallback = true) {
  const parents = entityIds(entity, 'P131')
  const countries = entityIds(entity, 'P17')
  const danishRealm = parents[0] === 'Q756617' && countries.every(id => ['Q35', 'Q756617'].includes(id))
  if (allowCountryFallback && !parents.length && countries.length === 1 && countries[0] !== entity.id) return countries[0]
  return parents.length === 1 && (countries.length <= 1 || danishRealm) ? parents[0] : null
}

export function groupByValues (items, valuesFor, missingLabel) {
  const groups = new Map()
  const missing = []
  for (const item of items) {
    const values = valuesFor(item)
    if (!values.length) missing.push(item)
    const seen = new Set()
    for (const value of values) {
      if (seen.has(value.id)) continue
      seen.add(value.id)
      if (!groups.has(value.id)) groups.set(value.id, { id: value.id, label: value.label, items: [] })
      groups.get(value.id).items.push(item)
    }
  }
  return [
    ...[...groups.values()].sort((a, b) => a.label.localeCompare(b.label)),
    ...(missing.length ? [{ id: 'other', label: missingLabel, items: missing }] : [])
  ]
}

export async function loadLocations (language, signal, onProgress, within) {
  if (within && !validItemId(within)) throw new Error('Invalid place identifier')
  const patterns = locationPatterns('?place')
    .flatMap(pattern => within
      ? [`${pattern} ?place wdt:P131* wd:${within}.`, `${pattern} ?place wdt:P17 wd:${within}.`]
      : [pattern])
  const { ids, warnings } = await queryIds(patterns, '?place', signal)
  const items = []
  const entities = await fetchEntities(ids, 'labels|descriptions|claims', signal, batch => {
    Object.keys(batch).filter(validItemId).forEach(id => {
      if (batch[id].missing !== undefined) warnings.push(`Details for ${id} are unavailable.`)
      items.push({
        id,
        label: nameFor(batch[id], language, id),
        description: (localizedValue(batch[id] && batch[id].descriptions, language) || {}).value || '',
        areaTypes: entityIds(batch[id], 'P31'),
        imageFile: '',
        groupingPending: true
      })
    })
    items.sort((a, b) => a.label.localeCompare(b.label))
    if (onProgress) onProgress([...items], ids.length)
  })
  const sourceIds = new Set(ids)
  const visited = new Set(ids)
  let pending = Object.values(entities)
  while (pending.length) {
    const parents = [...new Set(pending.flatMap(entity => {
      const types = entityIds(entity, 'P31')
      if (entity.missing !== undefined || types.includes('Q3624078') || types.includes('Q10711424')) return []
      const parent = administrativeParent(entity, sourceIds.has(entity.id))
      return parent && !visited.has(parent) ? [parent] : []
    }))]
    if (!parents.length) break
    parents.forEach(id => visited.add(id))
    const batch = await fetchEntities(parents, 'labels|claims', signal)
    Object.assign(entities, batch)
    pending = Object.values(batch)
    pending.filter(entity => entity.missing !== undefined)
      .forEach(entity => warnings.push(`Administrative details for ${entity.id} are unavailable.`))
  }
  items.forEach(item => {
    const state = parentState(item.id, entities)
    const flagFile = state.id && bestValues(entities[state.id], 'P41').find(value => typeof value === 'string' && value.trim())
    item.state = state.id ? {
      id: state.id,
      label: nameFor(entities[state.id], language, state.id),
      limited: state.limited,
      ...(flagFile ? { flagFile } : {})
    } : null
    item.classificationUnavailable = !!state.unavailable
    item.groupingPending = false
  })
  return { items, warnings }
}

export async function loadInventories (language, signal, onProgress) {
  const rows = await query(`SELECT ?inventory (COUNT(DISTINCT ?item) AS ?count) WHERE { ${inventoryPattern('?inventory')} } GROUP BY ?inventory`, signal)
  const counts = {}
  rows.forEach(row => {
    const id = idFromUri(row.inventory && row.inventory.value)
    const value = row.count && row.count.value
    const count = Number(value)
    if (!id || typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(count) || counts[id] !== undefined) {
      throw new Error('Unexpected Wikidata inventory count response')
    }
    counts[id] = count
  })
  const ids = Object.keys(counts)
  const warnings = []
  const items = []
  await fetchEntities(ids, 'labels|descriptions|claims', signal, entities => {
    Object.keys(entities).filter(validItemId).forEach(id => {
      const entity = entities[id]
      if (entity.missing !== undefined) warnings.push(`Details for ${id} are unavailable.`)
      items.push({
        id,
        elementCount: counts[id],
        label: nameFor(entity, language, id),
        description: (localizedValue(entity && entity.descriptions, language) || {}).value || '',
        imageFile: [...bestValues(entity, 'P154'), ...bestValues(entity, 'P18')]
          .find(value => typeof value === 'string' && value.trim()) || '',
        countries: entityIds(entity, 'P17'),
        unavailable: !entity || entity.missing !== undefined,
        unesco: id === 'Q877988' || entityIds(entity, 'P361').includes('Q4435332')
      })
    })
    if (onProgress) onProgress([...items], ids.length)
  })
  const countryIds = [...new Set(items.flatMap(item => item.countries))]
  const countries = await fetchEntities(countryIds, 'labels', signal)
  countryIds.filter(id => countries[id].missing !== undefined)
    .forEach(id => warnings.push(`Details for ${id} are unavailable; country labels may be incomplete.`))
  const names = Object.fromEntries(countryIds.map(id => [id, nameFor(countries[id], language, id)]))
  return { items, groups: groupInventories(items, names), warnings }
}

export async function loadCollection (kind, id, language, signal, onProgress) {
  let patterns
  let locationWarnings = []
  if (kind === 'location' && validItemId(id)) {
    let placeIds = [id]
    try {
      const locations = await loadLocations(language, signal, undefined, id)
      placeIds = [...new Set([id, ...locations.items.filter(item => item.state && item.state.id === id).map(item => item.id)])]
      locationWarnings = locations.warnings
    } catch (error) {
      if (error.name === 'AbortError') throw error
      locationWarnings = [`Subdivision lookup failed: ${error.message}. Results may be incomplete.`]
    }
    patterns = []
    for (let offset = 0; offset < placeIds.length; offset += 40) {
      const values = placeIds.slice(offset, offset + 40).map(placeId => `wd:${placeId}`).join(' ')
      patterns.push(...locationPatterns('?place').map(pattern => `VALUES ?place { ${values} } ${pattern}`))
    }
  } else if (kind === 'inventory' && validItemId(id)) patterns = [inventoryPattern(`wd:${id}`)]
  else if (kind === 'unesco') patterns = ['?item wdt:P3259/wdt:P361 wd:Q4435332.']
  else throw new Error('Invalid collection')
  const { ids, warnings } = await queryIds(patterns, '?item', signal)
  warnings.unshift(...locationWarnings)
  const preliminary = []
  const entities = await fetchEntities(ids, 'labels|descriptions|claims', signal, batch => {
    Object.keys(batch).filter(validItemId).forEach(itemId => {
      const entity = batch[itemId]
      if (entity.missing !== undefined) warnings.push(`Details for ${itemId} are unavailable.`)
      preliminary.push({
        id: itemId,
        label: nameFor(entity, language, itemId),
        description: (localizedValue(entity && entity.descriptions, language) || {}).value || '',
        imageFile: bestValues(entity, 'P18').find(value => typeof value === 'string' && value.trim()) || '',
        inventories: [],
        unescoLists: [],
        inscriptionYears: [],
        places: [],
        countries: [],
        types: [],
        groupingPending: kind === 'unesco'
      })
    })
    preliminary.sort((a, b) => a.label.localeCompare(b.label))
    if (onProgress) onProgress([...preliminary], ids.length)
  })
  const relatedIds = [...new Set(ids.flatMap(itemId => [
    ...inventoryStatements(entities[itemId]).flatMap(statement => [statement.id, ...statement.countryIds]),
    ...entityIds(entities[itemId], 'P17'),
    ...entityIds(entities[itemId], 'P495'),
    ...entityIds(entities[itemId], 'P31')
  ]))]
  if (id && !relatedIds.includes(id)) relatedIds.push(id)
  const inventoryIds = kind === 'unesco'
    ? [...new Set(ids.flatMap(itemId => inventoryStatements(entities[itemId]).map(statement => statement.id)))]
    : []
  const [related, inventories] = await Promise.all([
    fetchEntities(relatedIds, 'labels', signal),
    fetchEntities(inventoryIds, 'claims', signal)
  ])
  relatedIds.filter(relatedId => related[relatedId].missing !== undefined)
    .forEach(relatedId => warnings.push(`Details for ${relatedId} are unavailable; labels may be incomplete.`))
  inventoryIds.filter(inventoryId => inventories[inventoryId].missing !== undefined)
    .forEach(inventoryId => warnings.push(`Details for ${inventoryId} are unavailable; UNESCO inscription countries may be incomplete.`))
  const items = ids.map(itemId => {
    const entity = entities[itemId]
    const file = bestValues(entity, 'P18').find(value => typeof value === 'string' && value.trim())
    const statements = inventoryStatements(entity)
    const countryStatements = kind === 'unesco'
      ? statements.filter(statement => entityIds(inventories[statement.id], 'P361').includes('Q4435332'))
      : statements
    return {
      id: itemId,
      label: nameFor(entity, language, itemId),
      description: (localizedValue(entity && entity.descriptions, language) || {}).value || '',
      imageFile: file || '',
      inventories: statements.map((statement, index) => ({
        key: `${statement.id}-${index}`,
        id: statement.id,
        label: (localizedValue(statement.titles, language) || {}).value || nameFor(related[statement.id], language, statement.id),
        countries: statement.countryIds.map(value => nameFor(related[value], language, value)),
        source: statement.url || `https://www.wikidata.org/wiki/${statement.id}`
      })),
      unescoLists: kind === 'unesco' ? [...new Set(countryStatements.map(statement => statement.id))]
        .map(value => ({ id: value, label: nameFor(related[value], language, value) })) : [],
      inscriptionYears: kind === 'unesco' ? [...new Set(countryStatements.flatMap(statement => statement.years))]
        .map(year => ({ id: year, label: year })) : [],
      places: [...new Set([...entityIds(entity, 'P17'), ...entityIds(entity, 'P495')])]
        .map(value => ({ id: value, label: nameFor(related[value], language, value) })),
      countries: [...new Set([
        ...(kind === 'unesco' ? [] : [...entityIds(entity, 'P17'), ...entityIds(entity, 'P495')]),
        ...countryStatements.flatMap(statement => statement.countryIds)
      ])].map(value => ({ id: value, label: nameFor(related[value], language, value) })),
      types: entityIds(entity, 'P31')
        .map(value => ({ id: value, label: nameFor(related[value], language, value) }))
    }
  }).sort((a, b) => a.label.localeCompare(b.label))
  return { items, label: id ? nameFor(related[id], language, id) : 'UNESCO lists', warnings }
}

function plainText (html) {
  const document = new DOMParser().parseFromString(html || '', 'text/html')
  return document.body.textContent.trim()
}

export async function loadImages (files, signal, width = 600) {
  const images = {}
  const titles = [...new Set(files.filter(Boolean).map(file => `File:${file}`))]
  for (let offset = 0; offset < titles.length; offset += 40) {
    const data = await requestJson(COMMONS_URL, {
      action: 'query',
      format: 'json',
      origin: '*',
      prop: 'imageinfo',
      titles: titles.slice(offset, offset + 40).join('|'),
      iiprop: 'url|extmetadata',
      iiurlwidth: String(width)
    }, signal)
    if (!data.query || !data.query.pages) throw new Error('Unexpected Wikimedia Commons response')
    const normalized = new Map((data.query.normalized || []).map(entry => [entry.to, entry.from]))
    for (const page of Object.values(data.query.pages)) {
      const info = page.imageinfo && page.imageinfo[0]
      const metadata = info && info.extmetadata
      if (!metadata || !metadata.Artist || !metadata.LicenseShortName || !info.thumburl || !info.descriptionurl) continue
      const title = normalized.get(page.title) || page.title
      images[title.replace(/^File:/, '')] = {
        url: info.thumburl,
        source: info.descriptionurl,
        author: plainText(metadata.Artist.value),
        license: plainText(metadata.LicenseShortName.value)
      }
    }
  }
  return images
}
