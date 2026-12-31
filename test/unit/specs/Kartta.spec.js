import Vue from 'vue'
import maplibregl from 'maplibre-gl'
import Kartta from '@/components/topic_page/Kartta'

jest.mock('maplibre-gl', () => {
  const handlers = {}
  const map = {
    scrollZoom: { disable: jest.fn(), enable: jest.fn() },
    on: jest.fn((name, handler) => { handlers[name] = handler }),
    addControl: jest.fn(),
    addSource: jest.fn(),
    addLayer: jest.fn(),
    fitBounds: jest.fn(),
    getCenter: jest.fn(() => ({ lat: 60, lng: 24 })),
    getZoom: jest.fn(() => 12),
    remove: jest.fn()
  }
  const marker = { setLngLat: jest.fn().mockReturnThis(), addTo: jest.fn().mockReturnThis() }
  return {
    Map: jest.fn(() => map),
    Marker: jest.fn(() => marker),
    NavigationControl: jest.fn(),
    AttributionControl: jest.fn(),
    map,
    handlers,
    marker
  }
})

const originalFetch = global.fetch
const header = { render (h) { return h('span') } }

function mountMap (geo) {
  const Constructor = Vue.extend(Kartta)
  const vm = new Constructor({
    components: { HeaderLink: header },
    beforeCreate () {
      this.$t = key => key
      this.$store = { state: { wikidocumentaries: { wikidataId: 'Q42', wikidata: { geo } } } }
    }
  })
  vm.$mount()
  return vm
}

describe('topic location map', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = jest.fn()
  })
  afterEach(() => { global.fetch = originalFetch })

  it('does not create a map without coordinates', () => {
    const vm = mountMap({ lat: null, lon: null })
    expect(maplibregl.Map).not.toHaveBeenCalled()
    vm.$destroy()
  })

  it('renders zero latitude and adds OSM geometry above the raster map', async () => {
    const polygon = { type: 'Polygon', coordinates: [[[24, 0], [25, 0], [25, 1], [24, 0]]] }
    global.fetch.mockResolvedValue({ ok: true, json: () => Promise.resolve({ osm: [{ geojson: polygon }] }) })
    const vm = mountMap({ lat: 0, lon: 24 })
    const options = maplibregl.Map.mock.calls[0][0]
    expect(options.center).toEqual([24, 0])
    expect(options.style.sources.openstreetmap.attribution).toContain('OpenStreetMap')
    expect(maplibregl.AttributionControl).toHaveBeenCalledWith({ compact: false })
    expect(maplibregl.marker.setLngLat).toHaveBeenCalledWith([24, 0])
    await maplibregl.handlers.load()
    expect(maplibregl.map.addSource).toHaveBeenCalledWith('osmshape', {
      type: 'geojson',
      data: { type: 'GeometryCollection', geometries: [polygon] }
    })
    expect(maplibregl.map.addLayer.mock.calls.map(call => call[0].id)).toEqual(['osmlayer-line', 'osmlayer-fill'])
    expect(maplibregl.map.addLayer.mock.calls.every(call => call.length === 1)).toBe(true)
    expect(maplibregl.map.fitBounds).toHaveBeenCalled()
    expect(vm.osmElements.length).toBe(1)
    vm.$destroy()
    expect(maplibregl.map.remove).toHaveBeenCalledTimes(1)
  })

  it('does not add geometry to a map after it is destroyed', async () => {
    let resolveFetch
    global.fetch.mockImplementation(() => new Promise(resolve => { resolveFetch = resolve }))
    const vm = mountMap({ lat: 60, lon: 24 })
    const pending = maplibregl.handlers.load()
    vm.$destroy()
    resolveFetch({ ok: true, json: () => Promise.resolve({ osm: [] }) })
    await pending
    expect(maplibregl.map.addSource).not.toHaveBeenCalled()
  })

  it('reports an unsuccessful OSM shape request', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {})
    global.fetch.mockResolvedValue({ ok: false, status: 503 })
    const vm = mountMap({ lat: 60, lon: 24 })
    await maplibregl.handlers.load()
    expect(log).toHaveBeenCalledWith('Could not load OSM shapes:', expect.any(Error))
    expect(maplibregl.map.addSource).not.toHaveBeenCalled()
    vm.$destroy()
    log.mockRestore()
  })
})
