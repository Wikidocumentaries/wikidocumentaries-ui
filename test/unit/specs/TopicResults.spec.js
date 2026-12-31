import Vue from 'vue'
import maplibregl from 'maplibre-gl'
import axios from 'axios'
import wdk from 'wikidata-sdk'
import { selectTopicResults } from '@/common/topicResults'
import { VIEW_MODES } from '@/common/viewModes'

jest.mock('maplibre-gl', () => {
  const map = { remove: jest.fn(), fitBounds: jest.fn(), addControl: jest.fn() }
  const marker = {
    setLngLat: jest.fn().mockReturnThis(),
    setPopup: jest.fn().mockReturnThis(),
    addTo: jest.fn().mockReturnThis()
  }
  const popup = {
    setMaxWidth: jest.fn().mockReturnThis(),
    setHTML: jest.fn().mockReturnThis()
  }
  return {
    Map: jest.fn(() => map),
    Marker: jest.fn(() => marker),
    Popup: jest.fn(() => popup),
    AttributionControl: jest.fn(),
    map,
    marker,
    popup
  }
})

const sections = [
  ['Affiliations', 'aff'], ['Awards', 'item'], ['Collection', 'item'],
  ['Cups', 'item', true], ['Depicted', 'depicted'], ['Depicts', 'depicted'],
  ['Effects', 'item'], ['Heritage', 'instance'], ['Instances', 'instance'],
  ['Location', 'item'], ['Locations', 'location', false, true], ['Partof', 'item'],
  ['Parts', 'item', false, true], ['People', 'person'], ['Seasons', 'item', true],
  ['Similar', 'item', false, true], ['Subclasses', 'subclass'],
  ['Teams', 'item', true], ['Things', 'thing'], ['Twins', 'item'],
  ['Works', 'work', false, true]
]

const routerLink = {
  props: ['to', 'tag'],
  render (h) {
    return h(this.tag || 'a', { attrs: { 'data-route': this.to } }, this.$slots.default)
  }
}
const menu = { render (h) { return h('span') } }

describe('topic result displays', () => {
  beforeAll(() => { Vue.component('RouterLink', routerLink) })
  afterAll(() => { delete Vue.options.components.RouterLink })

  sections.forEach(([name, entityKey, listRouter, hasMap]) => {
    it('renders ' + name + ' gallery and list with its original target', async () => {
      jest.clearAllMocks()
      const section = require('@/components/topic_page/' + name + '.vue').default
      const Constructor = Vue.extend(Object.assign({}, section, {
        mounted () {}
      }))
      const vm = new Constructor({
        components: { RouterLink: routerLink, DisplayMenu: menu, ToolbarMenu: menu },
        beforeCreate () {
          this.$t = key => key
          this.$i18n = { locale: 'en' }
          this.$store = { state: { wikidocumentaries: { wikidata: {
            instance_of: { id: 'Q1' }, geo: { lat: 60, lon: 24 }
          } } } }
        }
      })
      vm.results = [
        { id: 'one', [entityKey]: { value: 'Q1', label: 'First', description: 'First description' }, image: 'first image.jpg', coordinates: 'Point(24.1 60.2)' },
        { id: 'two', [entityKey]: { value: 'Q2', label: 'Second', description: 'Second description' }, image: 'second.jpg' }
      ]
      vm.$mount()
      expect(vm.$el.querySelectorAll('.gallery-item').length).toBe(2)
      expect(vm.$el.querySelector('.gallery-item').getAttribute('data-route')).toBe('/Q1?language=en')
      expect(vm.$el.querySelector('.gallery-image').getAttribute('src')).toBe('first_image.jpg?width=500')
      if (hasMap) vm.viewMode = 1
      else vm.gallery = false
      await Vue.nextTick()
      expect(vm.$el.querySelectorAll('.listrow').length).toBe(2)
      const link = vm.$el.querySelector(listRouter ? '.listrow' : '.listrow a')
      expect(link.getAttribute(listRouter ? 'data-route' : 'href')).toBe('/Q1?language=en')
      expect(link.textContent).toContain('First')
      if (hasMap) {
        vm.viewMode = 2
        await Vue.nextTick()
        expect(vm.$el.querySelector('#' + name + 'MapContainer')).not.toBeNull()
        const options = maplibregl.Map.mock.calls[0][0]
        expect(options.style.sources.openstreetmap.tiles).toEqual(['https://tile.openstreetmap.org/{z}/{x}/{y}.png'])
        expect(options.style.sources.openstreetmap.attribution).toContain('OpenStreetMap')
        expect(maplibregl.AttributionControl).toHaveBeenCalledWith({ compact: false })
        expect(maplibregl.marker.setLngLat).toHaveBeenCalledWith([24.1, 60.2])
        expect(maplibregl.popup.setHTML.mock.calls[0][0]).toContain('First')
        expect(maplibregl.map.fitBounds.mock.calls.length).toBe(name === 'Works' ? 0 : 1)
        vm.viewMode = 1
        await Vue.nextTick()
        expect(vm.$el.querySelector('#' + name + 'MapContainer')).toBeNull()
        expect(maplibregl.map.remove).toHaveBeenCalledTimes(1)
        vm.viewMode = 2
        await Vue.nextTick()
      }
      vm.$destroy()
      if (hasMap) expect(maplibregl.map.remove).toHaveBeenCalledTimes(2)
    })
  })

  it('retains the missing-image placeholder and plain caption for instances', () => {
    const section = require('@/components/topic_page/Instances.vue').default
    const Constructor = Vue.extend(Object.assign({}, section, { mounted () {} }))
    const vm = new Constructor({
      components: { RouterLink: routerLink, DisplayMenu: menu, ToolbarMenu: menu },
      beforeCreate () {
        this.$t = key => key
        this.$i18n = { locale: 'en' }
      }
    })
    vm.results = [{ id: 'one', instance: { value: 'Q1', label: 'No image' } }]
    vm.$mount()
    expect(vm.$el.querySelector('.noimage')).not.toBeNull()
    expect(vm.$el.querySelector('.thumb-image-info-plain').textContent).toContain('No image')
    vm.$destroy()
  })

  it('does not fit bounds when no items have coordinates', () => {
    jest.clearAllMocks()
    const TopicResultsMap = require('@/components/topic_page/TopicResultsMap.vue').default
    const Constructor = Vue.extend(TopicResultsMap)
    const vm = new Constructor({ propsData: {
      items: [{ id: 'one' }],
      center: [24, 60],
      popupHtml: () => '',
      fitPadding: 50
    } })
    vm.$mount()
    expect(maplibregl.map.fitBounds).not.toHaveBeenCalled()
    vm.$destroy()
    expect(maplibregl.map.remove).toHaveBeenCalledTimes(1)
  })

  it('keeps image filtering, list contents and sorting in the section', async () => {
    const records = [
      { id: 'one', instance: { value: 'Q1', label: 'Zulu' }, image: 'z.jpg' },
      { id: 'two', instance: { value: 'Q2', label: 'Alpha' } }
    ]
    const post = jest.spyOn(axios, 'post').mockResolvedValue({ data: {} })
    const simplify = jest.spyOn(wdk.simplify, 'sparqlResults').mockReturnValue(records)
    const section = require('@/components/topic_page/Instances.vue').default
    const vm = new (Vue.extend(section))({
      components: { DisplayMenu: menu, ToolbarMenu: menu },
      beforeCreate () {
        this.$t = key => key
        this.$i18n = { locale: 'en' }
        this.$store = { state: { wikidocumentaries: {
          wikidataId: 'Q1', wikidata: { statements: [] }
        } } }
      }
    })
    vm.$mount()
    await Promise.resolve()
    await Vue.nextTick()
    expect(vm.$el.querySelectorAll('.gallery-item').length).toBe(1)
    vm.onDisplayChange({ id: 1 })
    await Vue.nextTick()
    expect(Array.from(vm.$el.querySelectorAll('.listrow b')).map(el => el.textContent)).toEqual(['Alpha', 'Zulu'])
    vm.onDoMenuItemAction({ id: 1 })
    await Vue.nextTick()
    expect(Array.from(vm.$el.querySelectorAll('.listrow b')).map(el => el.textContent)).toEqual(['Zulu', 'Alpha'])
    vm.$destroy()
    post.mockRestore()
    simplify.mockRestore()
  })

  it('falls back to the list when no results have images', async () => {
    const post = jest.spyOn(axios, 'post').mockResolvedValue({ data: {} })
    const simplify = jest.spyOn(wdk.simplify, 'sparqlResults').mockReturnValue([
      { id: 'one', instance: { value: 'Q1', label: 'No image' } }
    ])
    const section = require('@/components/topic_page/Instances.vue').default
    const vm = new (Vue.extend(section))({
      components: { DisplayMenu: menu, ToolbarMenu: menu },
      beforeCreate () {
        this.$t = key => key
        this.$i18n = { locale: 'en' }
        this.$store = { state: { wikidocumentaries: {
          wikidataId: 'Q1', wikidata: { statements: [] }
        } } }
      }
    })
    vm.$mount()
    await Promise.resolve()
    await Vue.nextTick()
    expect(vm.$el.querySelector('.gallery')).toBeNull()
    expect(vm.$el.querySelector('.listrow').textContent).toContain('No image')
    vm.$destroy()
    post.mockRestore()
    simplify.mockRestore()
  })

  it('sorts and limits map results without filtering out imageless items', () => {
    const records = [
      { label: 'Zulu', image: 'z.jpg' },
      { label: 'Alpha' },
      { label: 'Beta' }
    ]
    const selected = selectTopicResults(records, ['label'], VIEW_MODES.MAP, 'en', 2)
    expect(selected.mode).toBe(VIEW_MODES.MAP)
    expect(selected.items.map(item => item.label)).toEqual(['Alpha', 'Beta'])
  })
})
