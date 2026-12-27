import Vue from 'vue'
import * as heritage from '@/common/livingHeritage'
import { readHeritageCache, writeHeritageCache } from '@/common/livingHeritageCache'
import { portalArticleHtml, portalReturnPath, withPortalContext } from '@/common/portalNavigation'
import Portal from '@/components/portal/LivingHeritagePortal'
import SiteChrome from '@/components/menu/SiteChrome'
import ImageCredit from '@/components/portal/ImageCredit'
import englishMessages from '@/store/translation/en.json'
import translatorNotes from '@/store/translation/qqq.json'

jest.mock('@/components/menu/MainToolbar', () => ({ render: h => h('div') }))

const { groupInventories, loadCollection, loadInventories, loadLocations, locationPatterns } = heritage
const entity = (id, label, claims = {}) => ({ id, labels: { en: { language: 'en', value: label } }, claims })
const claim = (value, extra = {}) => ({
  rank: 'normal',
  mainsnak: { snaktype: 'value', datavalue: { value } },
  ...extra
})
const snak = value => ({ snaktype: 'value', datavalue: { value } })
const response = data => ({ ok: true, json: async () => data })

describe('living heritage portal', () => {
  const translate = Vue.prototype.$t
  const translateChoice = Vue.prototype.$tc
  const router = Vue.prototype.$router
  const route = Vue.prototype.$route
  const routerLink = Vue.options.components.RouterLink
  beforeAll(() => {
    Vue.prototype.$t = key => key
    Vue.prototype.$tc = (key, count) => `${count} ${count === 1 ? 'element' : 'elements'}.`
    Vue.prototype.$route = { meta: {}, query: {} }
    Vue.prototype.$router = {
      resolve: to => ({ href: typeof to === 'string' ? to : `/${to.name}/${(to.params || {}).id || (to.params || {}).wikidata || ''}?${new URLSearchParams(to.query || {})}` })
    }
    Vue.component('RouterLink', {
      props: ['to'],
      render (h) { return h('a', { attrs: { href: this.$router.resolve(this.to).href } }, this.$slots.default) }
    })
  })
  afterAll(() => {
    Vue.prototype.$t = translate
    Vue.prototype.$tc = translateChoice
    Vue.prototype.$router = router
    Vue.prototype.$route = route
    if (routerLink) Vue.options.components.RouterLink = routerLink
    else delete Vue.options.components.RouterLink
  })
  afterEach(() => { delete global.fetch })

  it('reveals shared navigation when scrolling up or interacting with its controls', async () => {
    const scrollPosition = Object.getOwnPropertyDescriptor(window, 'scrollY')
    window.scrollY = 0
    const vm = new (Vue.extend(SiteChrome))({
      components: { MainToolbar: { render: h => h('div', [h('div', { class: 'stripe' }), h('input')]) } }
    }).$mount()
    document.body.appendChild(vm.$el)
    try {
      Object.defineProperty(vm.$refs.mainToolbar.$el, 'offsetHeight', { value: 69 })
      Object.defineProperty(vm.$refs.mainToolbar.$el.querySelector('.stripe'), 'offsetHeight', { value: 24 })
      Object.defineProperty(vm.$refs.chrome, 'offsetHeight', { value: 120 })
      Object.defineProperty(vm.$refs.chrome, 'clientWidth', { value: 1185, configurable: true })
      vm.measure()
      window.scrollY = 100
      window.dispatchEvent(new Event('scroll'))
      expect(vm.hidden).toBe(true)
      await Vue.nextTick()
      expect(vm.$el.style.getPropertyValue('--site-sticky-offset')).toBe('24px')
      expect(vm.$el.style.getPropertyValue('--site-viewport-width')).toBe('1185px')
      Object.defineProperty(vm.$refs.chrome, 'clientWidth', { value: 375 })
      window.dispatchEvent(new Event('resize'))
      await Vue.nextTick()
      expect(vm.$el.style.getPropertyValue('--site-viewport-width')).toBe('375px')
      window.scrollY = 96
      window.dispatchEvent(new Event('scroll'))
      expect(vm.hidden).toBe(true)
      window.scrollY = 90
      window.dispatchEvent(new Event('scroll'))
      expect(vm.hidden).toBe(false)
      await Vue.nextTick()
      expect(vm.$el.style.getPropertyValue('--site-sticky-offset')).toBe(`${vm.chromeHeight}px`)
      window.scrollY = 120
      window.dispatchEvent(new Event('scroll'))
      expect(vm.hidden).toBe(true)
      vm.$el.querySelector('.site-main-toolbar input').focus()
      expect(vm.hidden).toBe(false)
      window.scrollY = 150
      window.dispatchEvent(new Event('scroll'))
      expect(vm.hidden).toBe(false)
      vm.$el.querySelector('.site-main-toolbar input').blur()
      const dropdown = document.createElement('div')
      dropdown.className = 'dropdown-content'
      vm.$refs.chrome.appendChild(dropdown)
      window.scrollY = 180
      window.dispatchEvent(new Event('scroll'))
      expect(vm.hidden).toBe(false)
      dropdown.remove()
      window.scrollY = 210
      window.dispatchEvent(new Event('scroll'))
      expect(vm.hidden).toBe(true)
      window.scrollY = 0
      window.dispatchEvent(new Event('scroll'))
      expect(vm.hidden).toBe(false)
    } finally {
      vm.$destroy()
      vm.$el.remove()
      Object.defineProperty(window, 'scrollY', scrollPosition)
    }
  })

  describe('tab-session cache', () => {
    const item = { id: 'Q1', label: 'Practice', imageFile: 'Example.jpg', inventories: [], places: [] }
    const image = { url: 'https://example.org/image.jpg', source: 'https://commons.wikimedia.org/wiki/File:Example.jpg', author: 'Creator', license: 'CC BY-SA' }
    const result = () => ({ items: [item], label: 'Collection', warnings: [] })
    const settle = async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
      await Vue.nextTick()
    }
    const mountPortal = (page = 'inventory', id = 'Q2', language = 'en') => new (Vue.extend(Portal))({

      methods: { loadCover () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: page }, query: { language }, params: { id }, fullPath: `/${page}/${id}?language=${language}` }
      }
    }).$mount()

    beforeEach(() => {
      Object.keys(window.sessionStorage).filter(key => key.startsWith('living-heritage-v1:'))
        .forEach(key => window.sessionStorage.removeItem(key))
    })
    afterEach(() => {
      jest.restoreAllMocks()
      Object.keys(window.sessionStorage).filter(key => key.startsWith('living-heritage-v1:'))
        .forEach(key => window.sessionStorage.removeItem(key))
    })

    it('reuses results and images across component recreation, with separate page, id and language keys', async () => {
      const collections = jest.spyOn(heritage, 'loadCollection').mockImplementation(async () => result())
      const images = jest.spyOn(heritage, 'loadImages').mockResolvedValue({ 'Example.jpg': image })
      let vm = mountPortal()
      await settle()
      expect(collections).toHaveBeenCalledTimes(1)
      expect(images).toHaveBeenCalledTimes(1)
      vm.$destroy()

      vm = mountPortal()
      await settle()
      expect(vm.cached).toBe(true)
      expect(vm.images['Example.jpg']).toEqual(image)
      expect(collections).toHaveBeenCalledTimes(1)
      expect(images).toHaveBeenCalledTimes(1)
      const refresh = vm.$el.querySelector('.toolbar .refresh-control')
      expect(refresh.getAttribute('aria-label')).toBe('LivingHeritage.refresh')
      refresh.click()
      await settle()
      expect(vm.cached).toBe(false)
      expect(collections).toHaveBeenCalledTimes(2)
      vm.$destroy()

      for (const [page, id, language] of [['inventory', 'Q2', 'fi'], ['inventory', 'Q3', 'en'], ['unesco', 'Q2', 'en']]) {
        vm = mountPortal(page, id, language)
        await settle()
        expect(vm.cached).toBe(false)
        vm.$destroy()
      }
      expect(collections).toHaveBeenCalledTimes(5)
    })

    it('reloads inventory directory results cached before grouping and logo updates', async () => {
      const oldPage = {
        items: [{ id: 'Q1', label: 'Old', imageFile: 'Old.jpg' }],
        groups: [],
        label: '',
        images: {}
      }
      writeHeritageCache(`page:${JSON.stringify(['inventories', '', 'en'])}`, oldPage)
      writeHeritageCache(`page-inventories-v2:${JSON.stringify(['inventories', '', 'en'])}`, oldPage)
      writeHeritageCache(`page-inventories-v3:${JSON.stringify(['inventories', '', 'en'])}`, oldPage)
      writeHeritageCache(`page-inventories-v4:${JSON.stringify(['inventories', '', 'en'])}`, oldPage)
      const inventories = jest.spyOn(heritage, 'loadInventories').mockResolvedValue({
        items: [{ id: 'Q1', label: 'New', imageFile: 'Logo.svg', countries: [] }],
        groups: [],
        warnings: []
      })
      jest.spyOn(heritage, 'loadImages').mockResolvedValue({})
      const vm = mountPortal('inventories', '')
      await settle()
      expect(inventories).toHaveBeenCalledTimes(1)
      expect(vm.items[0].imageFile).toBe('Logo.svg')
      expect(vm.cached).toBe(false)
      vm.$destroy()
    })

    it('reloads inventory collections cached before the v2 endpoint switch', async () => {
      writeHeritageCache(`page:${JSON.stringify(['inventory', 'Q2', 'en'])}`, {
        items: [], groups: [], label: 'Old', images: {}
      })
      const collections = jest.spyOn(heritage, 'loadCollection').mockResolvedValue({
        items: [], groups: [], label: 'New', warnings: []
      })
      const vm = mountPortal()
      await settle()
      expect(collections).toHaveBeenCalledTimes(1)
      expect(vm.collectionLabel).toBe('New')
      expect(vm.cached).toBe(false)
      vm.$destroy()
    })

    it('reloads UNESCO results cached before the v2 endpoint switch', async () => {
      writeHeritageCache(`page:${JSON.stringify(['unesco', '', 'en'])}`, {
        items: [], groups: [], label: 'Old', images: {}
      })
      const collections = jest.spyOn(heritage, 'loadCollection').mockResolvedValue({
        items: [], groups: [], label: 'New', warnings: []
      })
      const vm = mountPortal('unesco', '')
      await settle()
      expect(collections).toHaveBeenCalledWith('unesco', '', 'en', expect.anything(), expect.any(Function))
      expect(vm.collectionLabel).toBe('New')
      expect(vm.cached).toBe(false)
      vm.$destroy()
    })

    it('reloads location pages cached before country grouping changes', async () => {
      const oldPage = { items: [], groups: [], label: '', images: {} }
      for (const [page, id] of [['locations', ''], ['location', 'Q1']]) {
        writeHeritageCache(`page:${JSON.stringify([page, id, 'en'])}`, oldPage)
        writeHeritageCache(`page-locations-v2:${JSON.stringify([page, id, 'en'])}`, oldPage)
        writeHeritageCache(`page-locations-v3:${JSON.stringify([page, id, 'en'])}`, oldPage)
      }
      const locations = jest.spyOn(heritage, 'loadLocations').mockResolvedValue({ items: [], warnings: [] })
      const collections = jest.spyOn(heritage, 'loadCollection').mockResolvedValue({ items: [], warnings: [] })
      for (const [page, id] of [['locations', ''], ['location', 'Q1']]) {
        const vm = mountPortal(page, id)
        await settle()
        expect(vm.cached).toBe(false)
        vm.$destroy()
      }
      expect(locations).toHaveBeenCalledTimes(1)
      expect(collections).toHaveBeenCalledTimes(1)
    })

    it('does not cache warnings, failures or requests completed after destruction', async () => {
      const locations = jest.spyOn(heritage, 'loadLocations')
        .mockResolvedValueOnce({ items: [], warnings: ['Incomplete'] })
        .mockRejectedValueOnce(new Error('Offline'))
        .mockResolvedValueOnce({ items: [], warnings: [] })
      let vm = mountPortal('locations', '')
      await settle()
      expect(vm.warnings).toEqual(['Incomplete'])
      vm.$destroy()
      vm = mountPortal('locations', '')
      await settle()
      expect(vm.error).toBe('Offline')
      vm.$el.querySelector('.portal-error button').click()
      await settle()
      expect(vm.error).toBe('')
      expect(locations).toHaveBeenCalledTimes(3)
      vm.$destroy()
      vm = mountPortal('locations', '')
      await settle()
      expect(vm.cached).toBe(true)
      expect(locations).toHaveBeenCalledTimes(3)
      vm.$destroy()

      let finish
      const collections = jest.spyOn(heritage, 'loadCollection')
        .mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
        .mockImplementationOnce(async () => result())
      jest.spyOn(heritage, 'loadImages').mockResolvedValue({ 'Example.jpg': image })
      vm = mountPortal()
      vm.$destroy()
      finish(result())
      await settle()
      vm = mountPortal()
      await settle()
      expect(vm.cached).toBe(false)
      expect(collections).toHaveBeenCalledTimes(2)
      vm.$destroy()
    })

    it('continues loading and reports storage failures when the cache is unavailable', async () => {
      const collections = jest.spyOn(heritage, 'loadCollection').mockImplementation(async () => result())
      jest.spyOn(heritage, 'loadImages').mockResolvedValue({ 'Example.jpg': image })
      const warning = jest.spyOn(console, 'warn').mockImplementation(() => {})
      const storage = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Storage unavailable', 'QuotaExceededError')
      })
      let vm = mountPortal()
      await settle()
      expect(vm.items[0].label).toBe('Practice')
      expect(vm.error).toBe('')
      expect(warning).toHaveBeenCalled()
      vm.$destroy()
      storage.mockRestore()
      vm = mountPortal()
      await settle()
      expect(collections).toHaveBeenCalledTimes(2)
      vm.$destroy()
    })

    it('discards malformed entries and bounds cache entries without touching other storage', async () => {
      const collections = jest.spyOn(heritage, 'loadCollection').mockImplementation(async () => result())
      jest.spyOn(heritage, 'loadImages').mockResolvedValue({ 'Example.jpg': image })
      const warning = jest.spyOn(console, 'warn').mockImplementation(() => {})
      const key = `living-heritage-v1:page-inventory-v2:${JSON.stringify(['inventory', 'Q2', 'en'])}`
      window.sessionStorage.setItem(key, '{invalid')
      const vm = mountPortal()
      await settle()
      expect(collections).toHaveBeenCalledTimes(1)
      expect(warning).toHaveBeenCalled()
      expect(vm.error).toBe('')
      vm.$destroy()

      window.sessionStorage.setItem('unrelated-test-key', 'keep')
      for (let index = 0; index < 13; index++) writeHeritageCache(`test:${index}`, { index })
      expect(Object.keys(window.sessionStorage).filter(entry => entry.startsWith('living-heritage-v1:'))).toHaveLength(12)
      expect(readHeritageCache('test:12')).toEqual({ index: 12 })
      expect(window.sessionStorage.getItem('unrelated-test-key')).toBe('keep')
      window.sessionStorage.removeItem('unrelated-test-key')
    })

    it('does not let an older request overwrite refreshed results', async () => {
      let finish
      jest.spyOn(heritage, 'loadCollection')
        .mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
        .mockResolvedValueOnce({ ...result(), label: 'Refreshed' })
      jest.spyOn(heritage, 'loadImages').mockResolvedValue({ 'Example.jpg': image })
      let vm = mountPortal()
      await vm.refresh()
      finish({ ...result(), label: 'Outdated' })
      await settle()
      expect(vm.collectionLabel).toBe('Refreshed')
      vm.$destroy()
      vm = mountPortal()
      await settle()
      expect(vm.cached).toBe(true)
      expect(vm.collectionLabel).toBe('Refreshed')
      vm.$destroy()
    })

    it('disables the refresh icon while results load', async () => {
      let finish
      const collections = jest.spyOn(heritage, 'loadCollection')
        .mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
        .mockImplementationOnce(async () => result())
      jest.spyOn(heritage, 'loadImages').mockResolvedValue({ 'Example.jpg': image })
      const vm = mountPortal()
      const refresh = vm.$el.querySelector('.toolbar .refresh-control')
      expect(refresh.disabled).toBe(true)
      refresh.click()
      expect(collections).toHaveBeenCalledTimes(1)
      finish(result())
      await settle()
      expect(refresh.disabled).toBe(false)
      refresh.click()
      await settle()
      expect(collections).toHaveBeenCalledTimes(2)
      vm.$destroy()
    })

    it('reuses successful cover metadata but retries missing cover metadata', async () => {
      const images = jest.spyOn(heritage, 'loadImages')
      const mountHome = () => new (Vue.extend(Portal))({

        methods: { load () {} },
        beforeCreate () {
          this.$i18n = { locale: 'en' }
          this.$route = { meta: { heritagePage: 'home' }, query: {}, params: {}, fullPath: '/' }
        }
      }).$mount()
      images.mockImplementation(async files => Object.fromEntries(files
        .filter(file => !file.startsWith('Lavash'))
        .map(file => [file, image])))
      let vm = mountHome()
      await settle()
      expect(vm.cover).toEqual(image)
      expect(vm.coverError).toBe('LivingHeritage.entranceImagesUnavailable')
      vm.$destroy()
      vm = mountHome()
      await settle()
      expect(images).toHaveBeenCalledTimes(2)
      expect(images.mock.calls[1][0]).toEqual(['Lavash Bakers (1).jpg'])
      vm.$destroy()
    })
  })

  it('documents every Living Heritage message for translators', () => {
    expect(Object.keys(translatorNotes.LivingHeritage).sort())
      .toEqual(Object.keys(englishMessages.LivingHeritage).sort())
    for (const [key, message] of Object.entries(englishMessages.LivingHeritage)) {
      for (const placeholder of message.match(/\{[a-zA-Z]+\}/g) || []) {
        expect(translatorNotes.LivingHeritage[key]).toContain(placeholder)
      }
    }
  })

  it('uses a translatable cover error with the original failure detail', async () => {
    jest.spyOn(heritage, 'loadImages').mockRejectedValue(new Error('offline'))
    const translate = jest.fn(key => key)
    const vm = new (Vue.extend(Portal))({

      methods: { load () {} },
      beforeCreate () {
        this.$t = translate
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'home' }, query: {}, params: {}, fullPath: '/' }
      }
    }).$mount()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(translate).toHaveBeenCalledWith('LivingHeritage.coverImageFailed', { error: 'offline' })
    expect(vm.coverError).toBe('LivingHeritage.coverImageFailed')
    vm.$destroy()
    jest.restoreAllMocks()
  })

  it('shows image attribution in an expandable, linked credit', () => {
    const image = { source: 'https://commons.wikimedia.org/wiki/File:Example.jpg', author: 'Creator', license: 'CC BY-SA 4.0' }
    const vm = new (Vue.extend(ImageCredit))({
      propsData: { image },
      beforeCreate () { this.$t = () => 'Image information' }
    }).$mount()
    const details = vm.$el
    expect(details.open).toBe(false)
    expect(details.querySelector('summary').getAttribute('aria-label')).toBe('Image information')
    details.querySelector('summary').click()
    expect(details.open).toBe(true)
    const link = details.querySelector('a')
    expect(link.getAttribute('href')).toBe(image.source)
    expect(link.textContent).toContain('Creator · CC BY-SA 4.0')
    vm.$destroy()
  })

  it.each([
    ['locations', 'list'], ['inventories', 'list'], ['unesco', 'list'],
    ['location', 'grid'], ['inventory', 'grid']
  ])('opens %s in %s view', (page, mode) => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: page }, query: {}, params: { id: 'Q2' }, fullPath: `/portals/living-heritage/${page}` }
      }
    }).$mount()
    expect(vm.mode).toBe(mode)
    vm.$destroy()
  })

  it('resets the view when navigating to a different collection but not for query changes', async () => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        Vue.util.defineReactive(this, '$route', { meta: { heritagePage: 'inventory' }, query: {}, params: { id: 'Q2' }, fullPath: '/inventory/Q2' })
      }
    }).$mount()
    vm.mode = 'gallery'
    vm.$route = { meta: { heritagePage: 'inventory' }, query: { language: 'fi' }, params: { id: 'Q2' }, fullPath: '/inventory/Q2?language=fi' }
    await Vue.nextTick()
    expect(vm.mode).toBe('gallery')
    vm.$route = { meta: { heritagePage: 'location' }, query: {}, params: { id: 'Q33' }, fullPath: '/location/Q33' }
    await Vue.nextTick()
    expect(vm.mode).toBe('grid')
    vm.$route = { meta: { heritagePage: 'unesco' }, query: {}, params: {}, fullPath: '/unesco' }
    await Vue.nextTick()
    expect(vm.mode).toBe('list')
    expect(vm.grouping).toBe('list')
    vm.$destroy()
  })

  it('places gallery credits within the image but outside its topic link', async () => {
    const image = { url: 'https://example.org/image.jpg', source: 'https://commons.wikimedia.org/wiki/File:Example.jpg', author: 'Creator', license: 'CC BY-SA 4.0' }
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$t = key => key
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'inventory' }, query: {}, params: { id: 'Q2' }, fullPath: '/portals/living-heritage/inventories/Q2' }
      }
    }).$mount()
    vm.mode = 'gallery'
    vm.items = [{ id: 'Q1', label: 'Practice', imageFile: 'Example.jpg', inventories: [], places: [] }]
    vm.images = { 'Example.jpg': image }
    await Vue.nextTick()
    const imageArea = vm.$el.querySelector('.gallery-item')
    expect(imageArea.querySelector('.image-credit')).not.toBeNull()
    expect(imageArea.querySelector('a .image-credit')).toBeNull()
    const topicLink = imageArea.querySelector('.topic-result-link')
    expect(topicLink.getAttribute('aria-label')).toBe('Practice')
    expect(topicLink.getAttribute('href')).toContain('/heritage-topic/Q1?')
    expect(topicLink.getAttribute('href')).toContain('from=')
    const credit = imageArea.querySelector('.image-credit')
    const cardClick = jest.fn()
    imageArea.addEventListener('click', cardClick)
    credit.querySelector('summary').click()
    expect(credit.open).toBe(true)
    expect(cardClick).not.toHaveBeenCalled()
    expect(credit.querySelector('a').getAttribute('href')).toBe(image.source)
    vm.$destroy()
  })

  it.each([
    ['locations', 'heritage-location'],
    ['location', 'heritage-topic'],
    ['inventories', 'heritage-inventory'],
    ['inventory', 'heritage-topic'],
    ['unesco', 'heritage-topic']
  ])('uses the topic toolbar and correct targets on %s', async (page, target) => {
    const item = { id: 'Q1', label: 'Practice', inventories: [], places: [] }
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: page }, query: {}, params: { id: 'Q2' }, fullPath: `/portals/living-heritage/${page}/Q2` }
      }
    }).$mount()
    vm.mode = 'list'
    vm.items = [item]
    vm.groups = [{ id: 'Q33', label: 'Finland', items: [item] }]
    await Vue.nextTick()
    expect(vm.$el.querySelector('.toolbar .header-title')).not.toBeNull()
    const row = vm.$el.querySelector('.listrow')
    expect(row.querySelector('a').getAttribute('href')).toContain(`/${target}/Q1?`)
    const wikidataLink = row.querySelector('a[href="https://www.wikidata.org/wiki/Q1"]')
    expect(wikidataLink).toBe(row.lastElementChild)
    expect(wikidataLink.getAttribute('target')).toBe('_blank')
    expect(wikidataLink.getAttribute('rel')).toBe('noopener noreferrer')
    expect(wikidataLink.getAttribute('aria-label')).toBe('LivingHeritage.viewWikidata: Practice')
    expect(wikidataLink.getAttribute('title')).toBe('LivingHeritage.viewWikidata')
    expect(wikidataLink.querySelector('svg').getAttribute('fill')).toBe('currentColor')
    expect(wikidataLink.querySelector('svg').getAttribute('aria-hidden')).toBe('true')
    expect(row.querySelector('a a')).toBeNull()
    if (page === 'inventories') expect(vm.$el.querySelector('.listing-group h3').textContent).toBe('Finland')
    vm.$el.querySelectorAll('.toolbar-item-a')[1].click()
    vm.$el.querySelectorAll('.options a')[0].click()
    await Vue.nextTick()
    expect(vm.mode).toBe('gallery')
    expect(vm.$el.querySelector('.gallery-item .topic-result-link').getAttribute('href')).toContain(`/${target}/Q1?`)
    vm.$el.querySelectorAll('.toolbar-item-a')[1].click()
    vm.$el.querySelectorAll('.options a')[2].click()
    await Vue.nextTick()
    expect(vm.mode).toBe('grid')
    expect(vm.$el.querySelector('.heritage-card h4 a').getAttribute('href')).toContain(`/${target}/Q1?`)
    expect(vm.$el.querySelector('select')).toBeNull()
    vm.$destroy()
  })

  it.each(['inventory', 'location', 'unesco'])('shows only name, description and countries in %s lists while preserving card details', async page => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: page }, query: {}, params: { id: 'Q2' }, fullPath: `/portals/living-heritage/${page}/Q2` }
      }
    }).$mount()
    vm.mode = 'list'
    vm.items = [{
      id: 'Q1',
      label: 'Practice',
      description: 'A tradition',
      inventories: [{ key: 'one', label: 'Source', source: 'https://example.org/source', countries: [] }],
      places: [{ id: 'Q33', label: 'Finland' }],
      countries: [{ id: 'Q33', label: 'Finland' }, { id: 'Q34', label: 'Sweden' }],
      types: [{ id: 'Q44', label: 'Tradition' }]
    },
    { id: 'Q2', label: 'No country', description: 'Already complete.', inventories: [], places: [], countries: [] },
    { id: 'Q3', label: 'No description', inventories: [], places: [], countries: [{ id: 'Q33', label: 'Finland' }] },
    { id: 'Q4', label: 'Exclamation', description: 'A tradition!', inventories: [], places: [], countries: [] }]
    await Vue.nextTick()
    const findRow = label => [...vm.$el.querySelectorAll('.listrow')].find(row => row.querySelector('b').textContent === label)
    let row = findRow('Practice')
    expect(row.querySelectorAll('a')).toHaveLength(4)
    const text = element => element.textContent.replace(/\s+/g, ' ').trim()
    expect(text(row)).toBe('Practice A tradition. Finland, Sweden')
    expect(row.querySelector('a[href="https://example.org/source"]')).toBeNull()
    expect(row.querySelector('a[href^="/heritage-location/Q33"]')).not.toBeNull()
    expect(row.querySelector('i').textContent.replace(/\s+/g, ' ').trim()).toBe('Finland, Sweden')
    expect(text(findRow('No country'))).toBe('No country Already complete.')
    expect(text(findRow('No description'))).toBe('No description Finland')
    expect(text(findRow('Exclamation'))).toBe('Exclamation A tradition!')
    vm.mode = 'grid'
    await Vue.nextTick()
    row = [...vm.$el.querySelectorAll('.heritage-card')].find(card => card.querySelector('h4').textContent === 'Practice')
    expect(row.querySelector('a a')).toBeNull()
    expect(row.querySelector('a[href="https://example.org/source"]')).not.toBeNull()
    expect(row.querySelector('a[href^="/heritage-location/Q33"]')).not.toBeNull()
    expect(row.querySelector('a[href^="/heritage-topic/Q44"]')).not.toBeNull()
    expect(row.querySelector('.heritage-card-image')).toBeNull()
    expect(row.querySelector('.heritage-card-body h4').textContent).toBe('Practice')
    const wikidataLink = row.querySelector('a[href="https://www.wikidata.org/wiki/Q1"]')
    expect(wikidataLink.getAttribute('aria-label')).toBe('LivingHeritage.viewWikidata: Practice')
    expect(wikidataLink.getAttribute('target')).toBe('_blank')
    expect(wikidataLink.querySelector('svg').getAttribute('fill')).toBe('currentColor')
    vm.$destroy()
  })

  it('shows italic element counts after punctuated inventory descriptions', async () => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'inventories' }, query: {}, params: {}, fullPath: '/inventories' }
      }
    }).$mount()
    const items = [
      { id: 'Q1', label: 'One', description: 'A description', elementCount: 1 },
      { id: 'Q2', label: 'Many', description: 'Already complete.', elementCount: 12 },
      { id: 'Q3', label: 'Without description', elementCount: 2 },
      { id: 'Q4', label: 'Unavailable count', description: 'Unknown' }
    ]
    vm.groups = [{ id: 'other', label: 'Other', items }]
    await Vue.nextTick()
    const rowFor = label => [...vm.$el.querySelectorAll('.listrow')].find(row => row.querySelector('b').textContent === label)
    const text = row => row.textContent.replace(/\s+/g, ' ').trim()
    expect(text(rowFor('One'))).toBe('One A description. 1 element.')
    expect(rowFor('One').querySelector('i').textContent).toBe('1 element.')
    expect(text(rowFor('Many'))).toBe('Many Already complete. 12 elements.')
    expect(text(rowFor('Without description'))).toBe('Without description 2 elements.')
    expect(rowFor('Unavailable count').querySelector('i')).toBeNull()
    vm.$destroy()
  })

  it.each(['locations', 'location', 'inventories', 'inventory', 'unesco'])('sorts %s results through the toolbar before pagination', async page => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: page }, query: {}, params: { id: 'Q2' }, fullPath: `/portals/living-heritage/${page}` }
      }
    }).$mount()
    vm.mode = 'list'
    const items = Array.from({ length: 26 }, (_, index) => ({
      id: `Q${index + 1}`, label: `Item ${String(index + 1).padStart(2, '0')}`, inventories: [], places: []
    })).reverse()
    vm.items = items
    vm.groups = [{ id: 'Q33', label: 'Finland', items }]
    await Vue.nextTick()
    const labels = () => [...vm.$el.querySelectorAll('.listrow b')].map(element => element.textContent)
    const choose = async index => {
      vm.$el.querySelector('[aria-label="menus.sortMenu.tooltip"]').click()
      vm.$el.querySelectorAll('.toolbar .toolbar-item')[2].querySelectorAll('.options a')[index].click()
      await Vue.nextTick()
    }
    expect(labels()).toHaveLength(24)
    expect(labels()[0]).toBe('Item 01')
    vm.showMore()
    await Vue.nextTick()
    expect(labels()).toHaveLength(26)
    await choose(1)
    expect(labels()).toHaveLength(24)
    expect(labels()[0]).toBe('Item 26')
    vm.search = 'Item 0'
    await Vue.nextTick()
    expect(labels()[0]).toBe('Item 09')
    await choose(0)
    expect(labels()[0]).toBe('Item 01')
    await choose(1)
    await choose(2)
    expect(labels()[0]).toBe('Item 01')
    vm.$destroy()
  })

  it('sorts country groups and their items without moving special inventory groups', async () => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'inventories' }, query: {}, params: {}, fullPath: '/portals/living-heritage/inventories' }
      }
    }).$mount()
    const item = (id, label) => ({ id, label })
    vm.groups = [
      { id: 'unesco', label: 'UNESCO lists', items: [item('Q1', 'UNESCO list')] },
      { id: 'Q33', label: 'Finland', items: [item('Q2', 'Zebra'), item('Q3', 'Apple')] },
      { id: 'Q34', label: 'Sweden', items: [item('Q4', 'Swedish inventory')] },
      { id: 'other', label: 'No recorded country', items: [item('Q5', 'Other')] }
    ]
    await Vue.nextTick()
    const groups = () => [...vm.$el.querySelectorAll('.listing-group')].map(group => ({
      name: group.querySelector('h3').textContent,
      items: [...group.querySelectorAll('.listrow b')].map(element => element.textContent)
    }))
    expect(groups().map(group => group.name)).toEqual(['LivingHeritage.unesco', 'Finland', 'Sweden', 'LivingHeritage.noRecordedCountry'])
    expect(groups()[1].items).toEqual(['Apple', 'Zebra'])
    vm.$el.querySelector('[aria-label="menus.sortMenu.tooltip"]').click()
    vm.$el.querySelectorAll('.toolbar .toolbar-item')[2].querySelectorAll('.options a')[1].click()
    await Vue.nextTick()
    expect(groups().map(group => group.name)).toEqual(['LivingHeritage.unesco', 'Sweden', 'Finland', 'LivingHeritage.noRecordedCountry'])
    expect(groups()[2].items).toEqual(['Zebra', 'Apple'])
    vm.$destroy()
  })

  it('translates special inventory headings while retaining Wikidata country labels', async () => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = Vue.observable({ locale: 'en' })
        this.$t = key => this.$i18n.locale === 'test' ? `translated:${key}` : key
        this.$route = { meta: { heritagePage: 'inventories' }, query: {}, params: {}, fullPath: '/inventories' }
      }
    }).$mount()
    vm.groups = [
      { id: 'unesco', label: 'UNESCO lists', items: [{ id: 'Q1', label: 'A' }] },
      { id: 'Q33', label: 'Finland', items: [{ id: 'Q2', label: 'B' }] },
      { id: 'other', label: 'No recorded country', items: [{ id: 'Q3', label: 'C' }] },
      { id: 'unavailable', label: 'Inventory details unavailable', items: [{ id: 'Q4', label: 'D' }] }
    ]
    await Vue.nextTick()
    vm.$i18n.locale = 'test'
    await Vue.nextTick()
    expect(vm.filteredGroups.map(group => group.label)).toEqual([
      'translated:LivingHeritage.unesco', 'Finland',
      'translated:LivingHeritage.noRecordedCountry', 'translated:LivingHeritage.inventoryDetailsUnavailable'
    ])
    vm.$destroy()
  })

  it('switches UNESCO grouping between lists and inscription countries', async () => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'unesco' }, query: {}, params: {}, fullPath: '/unesco' }
      }
    }).$mount()
    vm.items = [
      { id: 'Q1', label: 'Shared', unescoLists: [{ id: 'Q2', label: 'List A' }, { id: 'Q2', label: 'List A' }, { id: 'Q3', label: 'List B' }], countries: [{ id: 'Q33', label: 'Finland' }, { id: 'Q34', label: 'Sweden' }] },
      { id: 'Q4', label: 'No country', unescoLists: [{ id: 'Q2', label: 'List A' }], countries: [] }
    ]
    await Vue.nextTick()
    const groups = () => [...vm.$el.querySelectorAll('.listing-group')].map(group => ({
      name: group.querySelector('h3').textContent,
      items: [...group.querySelectorAll('.listrow b')].map(element => element.textContent)
    }))
    expect(groups()).toEqual([
      { name: 'List A', items: ['No country', 'Shared'] },
      { name: 'List B', items: ['Shared'] }
    ])
    vm.visibleCount = Infinity
    vm.$el.querySelector('[aria-label="LivingHeritage.groupBy"]').click()
    const menu = vm.$el.querySelector('[aria-label="LivingHeritage.groupBy"]').closest('.toolbar-item')
    expect(menu.querySelector('.menu-title').textContent).toContain('LivingHeritage.groupByList')
    menu.querySelectorAll('.options a')[1].click()
    await Vue.nextTick()
    expect(vm.visibleCount).toBe(24)
    expect(groups()).toEqual([
      { name: 'Finland', items: ['Shared'] },
      { name: 'Sweden', items: ['Shared'] },
      { name: 'LivingHeritage.noInscriptionCountry', items: ['No country'] }
    ])
    vm.search = 'sweden'
    await Vue.nextTick()
    expect(groups().map(group => group.name)).toEqual(['Sweden'])
    vm.$destroy()
  })

  it('groups UNESCO results by inscription year and reverses the year order', async () => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'unesco' }, query: {}, params: {}, fullPath: '/unesco' }
      }
    }).$mount()
    vm.items = [
      { id: 'Q1', label: 'Shared', inscriptionYears: [{ id: '2020', label: '2020' }, { id: '2011', label: '2011' }] },
      { id: 'Q2', label: 'Recent', inscriptionYears: [{ id: '2023', label: '2023' }] },
      { id: 'Q3', label: 'Unknown', inscriptionYears: [] }
    ]
    await Vue.nextTick()
    const trigger = vm.$el.querySelector('[aria-label="LivingHeritage.groupBy"]')
    trigger.click()
    const menu = trigger.closest('.toolbar-item')
    menu.querySelectorAll('.options a')[2].click()
    await Vue.nextTick()
    const groups = () => [...vm.$el.querySelectorAll('.listing-group')].map(group => ({
      name: group.querySelector('h3').textContent,
      items: [...group.querySelectorAll('.listrow b')].map(element => element.textContent)
    }))
    expect(groups()).toEqual([
      { name: '2011', items: ['Shared'] },
      { name: '2020', items: ['Shared'] },
      { name: '2023', items: ['Recent'] },
      { name: 'LivingHeritage.noInscriptionYear', items: ['Unknown'] }
    ])
    trigger.click()
    expect(menu.querySelector('.menu-title').textContent).toContain('LivingHeritage.groupByYear')
    vm.changeSort('reverse')
    await Vue.nextTick()
    expect(groups().map(group => group.name)).toEqual(['2023', '2020', '2011', 'LivingHeritage.noInscriptionYear'])
    vm.search = '2020'
    await Vue.nextTick()
    expect(groups()).toEqual([{ name: '2020', items: ['Shared'] }])
    vm.$destroy()
  })

  it('groups location results by their recorded state and leaves others separate', async () => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'locations' }, query: {}, params: {}, fullPath: '/locations' }
      }
    }).$mount()
    vm.items = [
      { id: 'Q1', label: 'Town', state: { id: 'Q33', label: 'Finland' } },
      { id: 'Q2', label: 'Other', state: null },
      { id: 'Q3', label: 'Unknown', classificationUnavailable: true },
      { id: 'Q4', label: 'Loading', groupingPending: true }
    ]
    vm.loading = true
    await Vue.nextTick()
    expect(vm.filteredGroups.map(group => [group.label, group.items.map(item => item.label)])).toEqual([
      ['Finland', ['Town']], ['LivingHeritage.unclassifiedAreas', ['Other']],
      ['LivingHeritage.classificationUnavailable', ['Unknown']], ['LivingHeritage.groupingPending', ['Loading']]
    ])
    vm.search = 'finland'
    await Vue.nextTick()
    expect(vm.filteredGroups[0].items[0].label).toBe('Town')
    vm.search = ''
    vm.loading = false
    await Vue.nextTick()
    expect(vm.filteredGroups[2]).toEqual(expect.objectContaining({
      label: 'LivingHeritage.classificationUnavailable',
      items: expect.arrayContaining([expect.objectContaining({ label: 'Loading' }), expect.objectContaining({ label: 'Unknown' })])
    }))
    vm.$destroy()
  })

  it('links country headings and collapses subdivisions, with limited-recognition areas separate', async () => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'locations' }, query: {}, params: {}, fullPath: '/locations' }
      }
    }).$mount()
    vm.items = [
      { id: 'Q31', label: 'Belgium', state: { id: 'Q31', label: 'Belgium', limited: false } },
      { id: 'Q239', label: 'Brussels', state: { id: 'Q31', label: 'Belgium', limited: false } },
      { id: 'Q9337', label: 'Flanders', state: { id: 'Q31', label: 'Belgium', limited: false } },
      { id: 'Q223', label: 'Greenland', state: { id: 'Q756617', label: 'Kingdom of Denmark', limited: false } },
      { id: 'Q1246', label: 'Kosovo', state: { id: 'Q1246', label: 'Kosovo', limited: true } },
      { id: 'Q219060', label: 'Palestine', state: { id: 'Q219060', label: 'Palestine', limited: true } },
      { id: 'Q42', label: 'Other area', state: null }
    ]
    await Vue.nextTick()
    const groups = [...vm.$el.querySelectorAll('.listing-group')]
    expect(groups.map(group => group.textContent)).toEqual([
      expect.stringContaining('Belgium'), expect.stringContaining('Greenland'),
      expect.stringContaining('Kosovo'), expect.stringContaining('Palestine'), expect.stringContaining('Other area')
    ])
    expect(groups[0].querySelector('h4 a').getAttribute('href')).toContain('/heritage-location/Q31?')
    const subdivisions = groups[0].querySelector('details')
    expect(subdivisions.open).toBe(false)
    const caret = subdivisions.querySelector('summary')
    expect(caret.getAttribute('title')).toBe('LivingHeritage.subdivisions')
    expect(caret.getAttribute('aria-label')).toBe('LivingHeritage.subdivisions: Belgium')
    caret.click()
    expect(subdivisions.open).toBe(true)
    caret.click()
    expect(subdivisions.open).toBe(false)
    expect(subdivisions.textContent).toContain('Brussels')
    expect(subdivisions.textContent).toContain('Flanders')
    expect(subdivisions.textContent).not.toContain('Belgium')
    expect(groups[1].querySelector('h4 a').getAttribute('href')).toContain('/heritage-location/Q756617?')
    expect(groups[1].querySelector('details').textContent).toContain('Greenland')
    expect([...vm.$el.querySelectorAll('.location-section-heading')].map(heading => heading.textContent)).toEqual([
      'LivingHeritage.sovereignStates', 'LivingHeritage.limitedRecognition'
    ])
    expect(groups[2].querySelector('h4 a[href^="/heritage-location/Q1246"]')).not.toBeNull()
    expect(groups[3].querySelector('h4 a[href^="/heritage-location/Q219060"]')).not.toBeNull()
    expect(groups[4].textContent).toContain('LivingHeritage.unclassifiedAreas')
    expect(groups[4].querySelector('h3').textContent).toBe('LivingHeritage.unclassifiedAreas')
    vm.search = 'flanders'
    await Vue.nextTick()
    expect(vm.$el.querySelector('.listing-group h4').textContent).toBe('Belgium')
    expect(vm.$el.querySelector('details').textContent).toContain('Flanders')
    expect(vm.$el.querySelector('details').open).toBe(true)
    vm.$destroy()
  })

  it('groups other areas by recorded types, including overlaps and an unmatched group', async () => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'locations' }, query: {}, params: {}, fullPath: '/locations' }
      }
    }).$mount()
    vm.items = [
      { id: 'Q1', label: 'Africa', areaTypes: ['Q5107', 'Q82794'] },
      { id: 'Q2', label: 'Ancient Egypt', areaTypes: ['Q3024240', 'Q1620908', 'Q3502482'] },
      { id: 'Q3', label: 'Basque Country', areaTypes: ['Q3502482'] },
      { id: 'Q4', label: 'Alpine region', areaTypes: ['Q82794'] },
      { id: 'Q5', label: 'Unclear', areaTypes: [] },
      { id: 'Q6', label: 'Country region', areaTypes: ['Q3502482'], state: { id: 'Q33', label: 'Finland' } },
      { id: 'Q7', label: 'Unavailable', areaTypes: ['Q5107'], classificationUnavailable: true }
    ]
    await Vue.nextTick()
    expect(vm.filteredGroups.map(group => [group.label, group.items.map(item => item.label)])).toEqual([
      ['Finland', ['Country region']],
      ['LivingHeritage.continents', ['Africa']],
      ['LivingHeritage.historicalAreas', ['Ancient Egypt']],
      ['LivingHeritage.culturalAreas', ['Ancient Egypt', 'Basque Country']],
      ['LivingHeritage.geographicalAreas', ['Africa', 'Alpine region']],
      ['LivingHeritage.unclassifiedAreas', ['Unclear']],
      ['LivingHeritage.classificationUnavailable', ['Unavailable']]
    ])
    expect(vm.$el.querySelectorAll('.location-section-heading')).toHaveLength(1)
    expect(vm.$el.querySelector('.location-section-heading').textContent).toBe('LivingHeritage.sovereignStates')
    expect([...vm.$el.querySelectorAll('.location-special-group h3')].map(heading => heading.textContent)).toEqual([
      'LivingHeritage.continents',
      'LivingHeritage.historicalAreas',
      'LivingHeritage.culturalAreas',
      'LivingHeritage.geographicalAreas',
      'LivingHeritage.unclassifiedAreas',
      'LivingHeritage.classificationUnavailable'
    ])
    vm.search = 'otherPlaces'
    await Vue.nextTick()
    expect(vm.filteredGroups).toHaveLength(5)
    vm.search = 'Africa'
    await Vue.nextTick()
    expect(vm.filteredGroups.map(group => group.label)).toEqual([
      'LivingHeritage.continents', 'LivingHeritage.geographicalAreas'
    ])
    vm.$destroy()
  })

  it('paginates locations by country rather than hidden subdivisions', async () => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'locations' }, query: {}, params: {}, fullPath: '/locations' }
      }
    }).$mount()
    vm.items = [
      ...Array.from({ length: 30 }, (_, index) => ({
        id: `Q${100 + index}`, label: `Subdivision ${index}`, state: { id: 'Q1', label: 'Country 00' }
      })),
      ...Array.from({ length: 24 }, (_, index) => ({
        id: `Q${index + 2}`,
        label: `Country ${String(index + 1).padStart(2, '0')}`,
        state: { id: `Q${index + 2}`, label: `Country ${String(index + 1).padStart(2, '0')}` }
      }))
    ]
    await Vue.nextTick()
    expect(vm.filteredCount).toBe(25)
    expect(vm.visibleGroups).toHaveLength(24)
    expect(vm.visibleGroups[0].items).toHaveLength(30)
    vm.showMore()
    await Vue.nextTick()
    expect(vm.visibleGroups).toHaveLength(25)
    vm.$destroy()
  })

  it.each(['locations', 'location', 'inventories', 'inventory', 'unesco'])('shows all %s results, including subsequent progress', async page => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: page }, query: {}, params: { id: 'Q2' }, fullPath: `/portals/living-heritage/${page}` }
      }
    }).$mount()
    vm.mode = 'list'
    const items = Array.from({ length: 60 }, (_, index) => ({
      id: `Q${index + 1}`, label: `Item ${String(index + 1).padStart(2, '0')}`, inventories: [], places: []
    }))
    const setItems = count => {
      vm.items = items.slice(0, count)
      vm.groups = [{ id: 'Q33', label: 'Finland', items: vm.items }]
    }
    setItems(55)
    await Vue.nextTick()
    const rows = () => vm.$el.querySelectorAll('.listrow')
    const buttons = () => vm.$el.querySelectorAll('.pagination-actions button')
    expect(rows()).toHaveLength(24)
    expect(buttons()).toHaveLength(2)
    buttons()[0].click()
    await Vue.nextTick()
    expect(rows()).toHaveLength(48)
    buttons()[1].click()
    await Vue.nextTick()
    expect(rows()).toHaveLength(55)
    expect(buttons()).toHaveLength(0)
    setItems(60)
    await Vue.nextTick()
    expect(rows()).toHaveLength(60)
    expect(buttons()).toHaveLength(0)
    vm.search = 'Item 0'
    await Vue.nextTick()
    expect(rows()).toHaveLength(9)
    vm.search = ''
    await Vue.nextTick()
    expect(rows()).toHaveLength(24)
    vm.$destroy()
  })

  it('uses grouped columns only for the inventory directory list', async () => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'inventories' }, query: {}, params: {}, fullPath: '/portals/living-heritage/inventories' }
      }
    }).$mount()
    vm.groups = [{ id: 'Q33', label: 'Finland', items: [{ id: 'Q1', label: 'Inventory' }] }]
    await Vue.nextTick()
    expect(vm.$el.querySelector('.listing-groups-columns .listing-group h3').textContent).toBe('Finland')
    vm.mode = 'gallery'
    await Vue.nextTick()
    expect(vm.$el.querySelector('.listing-groups-columns')).toBeNull()
    vm.$destroy()
  })

  it('filters results using the toolbar search popup and keeps it open while typing', async () => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'location' }, query: {}, params: { id: 'Q33' }, fullPath: '/portals/living-heritage/locations/Q33' }
      }
    }).$mount()
    vm.mode = 'list'
    vm.items = [
      { id: 'Q1', label: 'Finnish sauna', inventories: [], places: [] },
      { id: 'Q2', label: 'Other practice', inventories: [], places: [] }
    ]
    await Vue.nextTick()
    const trigger = vm.$el.querySelector('.toolbar-item-a')
    trigger.click()
    await Vue.nextTick()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    const input = vm.$el.querySelector('.search-popup input')
    input.value = ' finnish sauna '
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await Vue.nextTick()
    expect(vm.$el.querySelectorAll('.listrow')).toHaveLength(1)
    expect(vm.$el.querySelector('.listrow').textContent).toContain('Finnish sauna')
    trigger.parentNode.dispatchEvent(new Event('mouseleave'))
    await Vue.nextTick()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }))
    await Vue.nextTick()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    trigger.click()
    document.body.click()
    await Vue.nextTick()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    vm.$destroy()
  })

  it('reflows grid cards when their content changes and disconnects its observer', async () => {
    const originalObserver = global.ResizeObserver
    const observers = []
    global.ResizeObserver = class {
      constructor (callback) {
        this.callback = callback
        this.observe = jest.fn()
        this.disconnect = jest.fn()
        observers.push(this)
      }
    }
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'inventory' }, query: {}, params: { id: 'Q2' }, fullPath: '/inventory/Q2' }
      }
    }).$mount()
    try {
      vm.items = [{ id: 'Q1', label: 'Practice', inventories: [], places: [] }]
      await Vue.nextTick()
      await Vue.nextTick()
      const card = vm.$el.querySelector('.heritage-card')
      const observer = observers.find(instance => instance.observe.mock.calls.some(([target]) => target === card))
      expect(vm.$el.querySelector('.heritage-grid.masonry-ready')).not.toBeNull()
      expect(observer.observe).toHaveBeenCalledWith(card)
      card.getBoundingClientRect = () => ({ height: 100.5 })
      observer.callback([{ target: card }])
      expect(card.style.getPropertyValue('--card-rows')).toBe('24')
      card.getBoundingClientRect = () => ({ height: 175 })
      observer.callback([{ target: card }])
      expect(card.style.getPropertyValue('--card-rows')).toBe('38')
      vm.mode = 'list'
      await Vue.nextTick()
      await Vue.nextTick()
      expect(vm.$el.querySelector('.heritage-grid')).toBeNull()
    } finally {
      vm.$destroy()
      expect(observers.every(observer => observer.disconnect.mock.calls.length)).toBe(true)
      global.ResizeObserver = originalObserver
    }
  })

  it('loads images and credits in card grid mode', async () => {
    global.fetch = jest.fn(async () => response({ query: { pages: {
      1: {
        title: 'File:Example.jpg',
        imageinfo: [{
          thumburl: 'https://example.org/image.jpg',
          descriptionurl: 'https://commons.wikimedia.org/wiki/File:Example.jpg',
          extmetadata: { Artist: { value: 'Creator' }, LicenseShortName: { value: 'CC BY-SA 4.0' } }
        }]
      }
    } } }))
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'inventory' }, query: {}, params: { id: 'Q2' }, fullPath: '/portals/living-heritage/inventories/Q2' }
      }
    }).$mount()
    vm.controller = new AbortController()
    vm.items = [{ id: 'Q1', label: 'Practice', imageFile: 'Example.jpg', inventories: [], places: [] }]
    vm.mode = 'grid'
    await Vue.nextTick()
    await vm.fetchVisibleImages()
    await new Promise(resolve => setTimeout(resolve, 0))
    await Vue.nextTick()
    expect(vm.$el.querySelector('.heritage-card img').getAttribute('src')).toBe('https://example.org/image.jpg')
    const imageLink = vm.$el.querySelector('.heritage-card-image > a')
    expect(imageLink.querySelector('h4').textContent).toBe('Practice')
    expect(imageLink.getAttribute('href')).toContain('/heritage-topic/Q1?')
    expect(vm.$el.querySelector('.heritage-card-body h4')).toBeNull()
    const credit = vm.$el.querySelector('.heritage-card .image-credit')
    expect(credit.closest('a')).toBeNull()
    credit.querySelector('summary').click()
    expect(credit.open).toBe(true)
    expect(credit.querySelector('a').getAttribute('href')).toBe('https://commons.wikimedia.org/wiki/File:Example.jpg')
    vm.$destroy()
  })

  it('loads list thumbnails without attribution controls and leaves imageless entries unindented', async () => {
    global.fetch = jest.fn(async () => response({ query: { pages: {
      1: {
        title: 'File:Example.jpg',
        imageinfo: [{
          thumburl: 'https://example.org/image.jpg',
          descriptionurl: 'https://commons.wikimedia.org/wiki/File:Example.jpg',
          extmetadata: { Artist: { value: 'Creator' }, LicenseShortName: { value: 'CC BY-SA 4.0' } }
        }]
      }
    } } }))
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'inventory' }, query: {}, params: { id: 'Q2' }, fullPath: '/portals/living-heritage/inventories/Q2' }
      }
    }).$mount()
    vm.controller = new AbortController()
    vm.mode = 'list'
    vm.items = [
      { id: 'Q1', label: 'With image', imageFile: 'Example.jpg', inventories: [], places: [] },
      { id: 'Q2', label: 'Without image', inventories: [], places: [] }
    ]
    await Vue.nextTick()
    await new Promise(resolve => setTimeout(resolve, 0))
    await Vue.nextTick()
    const rows = [...vm.$el.querySelectorAll('.listrow')]
    const image = rows[0].querySelector('.heritage-list-image img')
    expect(image.getAttribute('src')).toBe('https://example.org/image.jpg')
    expect(image.getAttribute('width')).toBe('50')
    expect(image.getAttribute('height')).toBe('50')
    expect(image.closest('a').getAttribute('href')).toContain('/heritage-topic/Q1?')
    expect(rows[0].querySelector('.image-credit')).toBeNull()
    expect(rows[1].querySelector('.heritage-list-image')).toBeNull()
    expect(rows[1].firstElementChild.textContent).toBe('Without image')
    vm.$destroy()
  })

  it.each(['list', 'gallery', 'grid'])('does not fetch or show location directory images in %s view', async mode => {
    global.fetch = jest.fn()
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'locations' }, query: {}, params: {}, fullPath: '/portals/living-heritage/locations' }
      }
    }).$mount()
    vm.controller = new AbortController()
    vm.items = [{ id: 'Q33', label: 'Finland', imageFile: 'Example.jpg' }]
    vm.images = { 'Example.jpg': { url: 'https://example.org/image.jpg' } }
    vm.mode = mode
    await Vue.nextTick()
    await vm.fetchVisibleImages()
    expect(global.fetch).not.toHaveBeenCalled()
    expect(vm.$el.querySelector('.listing-group img')).toBeNull()
    expect(vm.$el.querySelector('.listing-group .image-credit')).toBeNull()
    expect(vm.$el.querySelector('.listing-group').textContent).toContain('Finland')
    vm.$destroy()
  })

  it('loads country flags with attribution and shows Wikidata links in location headings', async () => {
    const flag = { url: 'https://example.org/flag.png', source: 'https://commons.wikimedia.org/wiki/File:Flag.svg', author: 'Creator', license: 'CC BY-SA' }
    const images = jest.spyOn(heritage, 'loadImages').mockResolvedValue({ 'Flag.svg': flag })
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'locations' }, query: {}, params: {}, fullPath: '/locations' }
      }
    }).$mount()
    vm.controller = new AbortController()
    vm.items = [{ id: 'Q2', label: 'Town', state: { id: 'Q1', label: 'Country', flagFile: 'Flag.svg' } }]
    await Vue.nextTick()
    await new Promise(resolve => setTimeout(resolve, 0))
    await Vue.nextTick()
    expect(images).toHaveBeenCalledWith(['Flag.svg'], vm.controller.signal, 80)
    const heading = vm.$el.querySelector('.listing-group h4')
    expect(heading.querySelector('.location-flag img').getAttribute('src')).toBe(flag.url)
    expect(heading.querySelector('.location-flag').getAttribute('href')).toBe(flag.source)
    expect(heading.querySelector('.location-flag').getAttribute('aria-label')).toContain('Creator · CC BY-SA')
    expect(heading.querySelector('.wikidata-link').getAttribute('href')).toBe('https://www.wikidata.org/wiki/Q1')
    expect(heading.querySelector('a[href^="/heritage-location/Q1"]')).not.toBeNull()
    vm.$destroy()
    images.mockRestore()
  })

  it('continues showing heritage item images on individual location pages', async () => {
    const vm = new (Vue.extend(Portal))({

      methods: { load () {}, loadCover () {}, fetchVisibleImages () {} },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$route = { meta: { heritagePage: 'location' }, query: {}, params: { id: 'Q33' }, fullPath: '/portals/living-heritage/locations/Q33' }
      }
    }).$mount()
    vm.mode = 'list'
    vm.items = [{ id: 'Q1', label: 'Practice', imageFile: 'Example.jpg', inventories: [], places: [] }]
    vm.images = { 'Example.jpg': { url: 'https://example.org/image.jpg' } }
    await Vue.nextTick()
    expect(vm.$el.querySelector('.heritage-list-image img').getAttribute('src')).toBe('https://example.org/image.jpg')
    vm.$destroy()
  })

  it('keeps portal context in topic links and rejects external return locations', () => {
    const from = '/portals/living-heritage/inventories/Q113039042?language=en'
    const route = { meta: { heritageTopic: true }, query: { from } }
    expect(withPortalContext('/Q42?language=fi', route))
      .toBe('/portals/living-heritage/topic/Q42?language=fi&from=%2Fportals%2Fliving-heritage%2Finventories%2FQ113039042%3Flanguage%3Den')
    expect(withPortalContext('/wikipedia/en/Example?language=en', route))
      .toContain('/portals/living-heritage/wikipedia/en/Example?language=en')
    expect(withPortalContext('/Q42?language=fi', { meta: {}, query: {} })).toBe('/Q42?language=fi')
    expect(withPortalContext('https://example.org/Q42', route)).toBe('https://example.org/Q42')
    expect(portalReturnPath('//example.org')).toBe('/portals/living-heritage')
    expect(portalReturnPath('/portals/living-heritage/topic/Q42')).toBe('/portals/living-heritage')
    expect(portalReturnPath(from)).toBe(from)
  })

  it('groups multi-country inventories without treating missing details as a missing country', () => {
    const items = [
      { id: 'Q1', label: 'Shared', countries: ['Q10', 'Q20'] },
      { id: 'Q2', label: 'Global', countries: [], unesco: true },
      { id: 'Q3', label: 'Unknown', countries: [], unavailable: true },
      { id: 'Q4', label: 'Unspecified', countries: [] }
    ]
    const groups = groupInventories(items, { Q10: 'A', Q20: 'B' })
    expect(groups.map(group => group.id)).toEqual(['unesco', 'Q10', 'Q20', 'other', 'unavailable'])
    expect(groups[1].items[0].id).toBe('Q1')
    expect(groups[2].items[0].id).toBe('Q1')
    expect(groups[3].items[0].id).toBe('Q4')
    expect(groups[4].items[0].id).toBe('Q3')
  })

  it('avoids overlapping Netherlands groups only for the Dutch inventory when both are recorded', () => {
    const inventory = { id: 'Q28485874', label: 'Dutch inventory', countries: ['Q29999', 'Q55', 'Q33'] }
    const shared = { id: 'Q1', label: 'Shared', countries: ['Q29999', 'Q55'] }
    const names = { Q55: 'Netherlands', Q29999: 'Kingdom', Q33: 'Finland' }
    const groups = groupInventories([inventory, shared], names)
    const itemsFor = id => groups.find(group => group.id === id).items.map(item => item.id)
    expect(itemsFor('Q55')).toEqual(['Q28485874', 'Q1'])
    expect(itemsFor('Q29999')).toEqual(['Q1'])
    expect(itemsFor('Q33')).toEqual(['Q28485874'])
    expect(inventory.countries).toEqual(['Q29999', 'Q55', 'Q33'])

    const kingdomOnly = { ...inventory, countries: ['Q29999'] }
    expect(groupInventories([kingdomOnly], names)[0].id).toBe('Q29999')
  })

  it('puts portal context in article hrefs for new-tab and modified clicks', () => {
    const html = '<a href="/wikipedia/en/Example?language=en">Example</a><a href="https://example.org/">External</a>'
    const route = { meta: { heritageTopic: true }, query: { from: '/portals/living-heritage/unesco?language=en' } }
    const result = portalArticleHtml(html, route)
    expect(result).toContain('/portals/living-heritage/wikipedia/en/Example?language=en&amp;from=')
    expect(result).toContain('href="https://example.org/"')
    expect(portalArticleHtml(html, { meta: {} })).toBe(html)
  })

  it('loads all matching locations and reports a partial query failure', async () => {
    let queries = 0
    global.fetch = jest.fn(async url => {
      if (url.startsWith('https://query-next.wikidata.org/')) {
        queries++
        if (queries === 1) throw new Error('offline')
        return response({ results: { bindings: [{ place: { value: 'http://www.wikidata.org/entity/Q33' } }] } })
      }
      return response({ entities: { Q33: entity('Q33', 'Finland') } })
    })
    const progress = jest.fn()
    const result = await loadLocations('en', undefined, progress)
    expect(result.items.map(item => item.id)).toEqual(['Q33'])
    expect(progress).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ label: 'Finland' })]), 1)
    expect(result.warnings[0]).toContain('offline')
    expect(() => locationPatterns('wd:Q33} UNION {')).toThrow('Invalid place')
  })

  it('reports missing entity details instead of silently omitting results', async () => {
    global.fetch = jest.fn(async url => url.startsWith('https://query-next.wikidata.org/')
      ? response({ results: { bindings: [{ place: { value: 'http://www.wikidata.org/entity/Q33' } }] } })
      : response({ entities: {} }))
    const result = await loadLocations('en')
    expect(result.items.map(item => item.id)).toEqual(['Q33'])
    expect(result.warnings).toContain('Details for Q33 are unavailable.')
  })

  it('resolves state groups through unambiguous administrative paths or a single recorded country', async () => {
    const entities = {
      Q1: entity('Q1', 'State', { P31: [claim({ id: 'Q3624078' })], P41: [claim('Flag.svg')] }),
      Q2: entity('Q2', 'Town', { P131: [claim({ id: 'Q10' })], P17: [claim({ id: 'Q1' })] }),
      Q3: entity('Q3', 'Multiple parents', { P131: [claim({ id: 'Q1' }), claim({ id: 'Q10' })] }),
      Q4: entity('Q4', 'Multiple countries', { P131: [claim({ id: 'Q1' })], P17: [claim({ id: 'Q1' }), claim({ id: 'Q11' })] }),
      Q5: entity('Q5', 'Missing parent', { P131: [claim({ id: 'Q99' })] }),
      Q6: entity('Q6', 'Cyclic', { P131: [claim({ id: 'Q12' })] }),
      Q7: entity('Q7', 'No administrative parent', { P17: [claim({ id: 'Q1' })] }),
      Q8: entity('Q8', 'Multiple countries without a parent', { P17: [claim({ id: 'Q1' }), claim({ id: 'Q11' })] }),
      Q13: entity('Q13', 'Missing country', { P17: [claim({ id: 'Q98' })] }),
      Q14: entity('Q14', 'Non-state country', { P17: [claim({ id: 'Q15' })] }),
      Q15: entity('Q15', 'Non-state'),
      Q16: entity('Q16', 'Indirect country', { P131: [claim({ id: 'Q17' })] }),
      Q17: entity('Q17', 'Parent with country only', { P17: [claim({ id: 'Q1' })] }),
      Q10: entity('Q10', 'Region', { P131: [claim({ id: 'Q1' })] }),
      Q12: entity('Q12', 'Cyclic region', { P131: [claim({ id: 'Q6' })] })
    }
    global.fetch = jest.fn(async url => {
      const parsed = new URL(url)
      if (parsed.hostname === 'query-next.wikidata.org') {
        return response({ results: { bindings: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8', 'Q13', 'Q14', 'Q16'].map(id => ({ place: { value: `http://www.wikidata.org/entity/${id}` } })) } })
      }
      const ids = parsed.searchParams.get('ids').split('|')
      return response({ entities: Object.fromEntries(ids.filter(id => entities[id]).map(id => [id, entities[id]])) })
    })
    const result = await loadLocations('en')
    const byId = Object.fromEntries(result.items.map(item => [item.id, item]))
    const state = { id: 'Q1', label: 'State', limited: false, flagFile: 'Flag.svg' }
    expect(byId.Q1.state).toEqual(state)
    expect(byId.Q2.state).toEqual(state)
    expect(byId.Q7.state).toEqual(state)
    for (const id of ['Q3', 'Q4', 'Q6', 'Q8', 'Q14', 'Q16']) {
      expect(byId[id].state).toBeNull()
      expect(byId[id].classificationUnavailable).toBe(false)
    }
    expect(byId.Q5.classificationUnavailable).toBe(true)
    expect(byId.Q13.classificationUnavailable).toBe(true)
    expect(result.warnings).toContain('Administrative details for Q99 are unavailable.')
  })

  it('classifies limited-recognition states and Greenland from Wikidata statements', async () => {
    const entities = {
      Q1246: entity('Q1246', 'Kosovo', { P31: [claim({ id: 'Q3624078' }), claim({ id: 'Q10711424' })] }),
      Q219060: entity('Q219060', 'Palestine', { P31: [claim({ id: 'Q10711424' })] }),
      Q223: entity('Q223', 'Greenland', {
        P131: [claim({ id: 'Q756617' })], P17: [claim({ id: 'Q35' }), claim({ id: 'Q756617' })]
      }),
      Q756617: entity('Q756617', 'Kingdom of Denmark', { P31: [claim({ id: 'Q3624078' })] })
    }
    global.fetch = jest.fn(async url => {
      const parsed = new URL(url)
      if (parsed.hostname === 'query-next.wikidata.org') {
        return response({ results: { bindings: ['Q1246', 'Q219060', 'Q223'].map(id => ({ place: { value: `http://www.wikidata.org/entity/${id}` } })) } })
      }
      const ids = parsed.searchParams.get('ids').split('|')
      return response({ entities: Object.fromEntries(ids.filter(id => entities[id]).map(id => [id, entities[id]])) })
    })
    const result = await loadLocations('en')
    const byId = Object.fromEntries(result.items.map(item => [item.id, item]))
    expect(byId.Q1246.state).toEqual({ id: 'Q1246', label: 'Kosovo', limited: true })
    expect(byId.Q1246.areaTypes).toContain('Q10711424')
    expect(byId.Q219060.state).toEqual({ id: 'Q219060', label: 'Palestine', limited: true })
    expect(byId.Q223.state).toEqual({ id: 'Q756617', label: 'Kingdom of Denmark', limited: false })
  })

  it('loads country heritage from listed subdivisions as well as the country', async () => {
    const entities = {
      Q31: entity('Q31', 'Belgium', { P31: [claim({ id: 'Q3624078' })] }),
      Q239: entity('Q239', 'Brussels', { P131: [claim({ id: 'Q31' })] }),
      Q9337: entity('Q9337', 'Flanders', { P131: [claim({ id: 'Q31' })] }),
      Q8: entity('Q8', 'Direct country', { P17: [claim({ id: 'Q31' })] }),
      Q9: entity('Q9', 'Other area'),
      Q1: entity('Q1', 'Practice')
    }
    const itemQueries = []
    global.fetch = jest.fn(async url => {
      const parsed = new URL(url)
      if (parsed.hostname === 'query-next.wikidata.org') {
        const query = parsed.searchParams.get('query')
        if (query.startsWith('SELECT DISTINCT ?place')) {
          const directCountry = query.includes('?place wdt:P17 wd:Q31.')
          if (!directCountry) expect(query).toContain('?place wdt:P131* wd:Q31.')
          const ids = directCountry ? ['Q8'] : ['Q31', 'Q239', 'Q9337', 'Q9']
          return response({ results: { bindings: ids.map(id => ({ place: { value: `http://www.wikidata.org/entity/${id}` } })) } })
        }
        itemQueries.push(query)
        return response({ results: { bindings: [{ item: { value: 'http://www.wikidata.org/entity/Q1' } }] } })
      }
      const ids = parsed.searchParams.get('ids').split('|')
      return response({ entities: Object.fromEntries(ids.filter(id => entities[id]).map(id => [id, entities[id]])) })
    })
    const result = await loadCollection('location', 'Q31', 'en')
    expect(itemQueries).toHaveLength(4)
    itemQueries.forEach(query => {
      expect(query).toContain('VALUES ?place { wd:Q31')
      expect(query).toContain('wd:Q239')
      expect(query).toContain('wd:Q9337')
      expect(query).toContain('wd:Q8')
      expect(query).not.toContain('wd:Q9 ')
    })
    expect(result.items.map(item => item.id)).toEqual(['Q1'])
    expect(result.label).toBe('Belgium')
    expect(result.warnings).toEqual([])
  })

  it('warns when subdivision lookup fails while still loading direct country results', async () => {
    global.fetch = jest.fn(async url => {
      const parsed = new URL(url)
      if (parsed.hostname === 'query-next.wikidata.org') {
        if (parsed.searchParams.get('query').startsWith('SELECT DISTINCT ?place')) throw new Error('offline')
        return response({ results: { bindings: [{ item: { value: 'http://www.wikidata.org/entity/Q1' } }] } })
      }
      const entities = { Q1: entity('Q1', 'Practice'), Q31: entity('Q31', 'Belgium') }
      const ids = parsed.searchParams.get('ids').split('|')
      return response({ entities: Object.fromEntries(ids.filter(id => entities[id]).map(id => [id, entities[id]])) })
    })
    const result = await loadCollection('location', 'Q31', 'en')
    expect(result.items.map(item => item.id)).toEqual(['Q1'])
    expect(result.warnings).toEqual([expect.stringContaining('Subdivision lookup failed')])
  })

  it('reports location endpoint failures without falling back to v1', async () => {
    global.fetch = jest.fn(async () => ({ ok: false, status: 429 }))
    await expect(loadLocations('en')).rejects.toThrow('query-next.wikidata.org returned HTTP 429')
    await expect(loadCollection('location', 'Q33', 'en')).rejects.toThrow('query-next.wikidata.org returned HTTP 429')
    expect(global.fetch.mock.calls.every(([url]) => new URL(url).hostname === 'query-next.wikidata.org')).toBe(true)
  })

  it('reports inventory and collection progress before their final metadata loads', async () => {
    const entities = { Q1: entity('Q1', 'Practice', { P3259: [claim({ id: 'Q2' })] }), Q2: entity('Q2', 'Inventory') }
    global.fetch = jest.fn(async url => {
      const parsed = new URL(url)
      if (parsed.hostname === 'query-next.wikidata.org') {
        const query = parsed.searchParams.get('query')
        if (query.includes('COUNT(DISTINCT ?item)')) {
          expect(query).toContain(heritage.inventoryPattern('?inventory'))
          expect(query).toContain('GROUP BY ?inventory')
          return response({ results: { bindings: [{ inventory: { value: 'http://www.wikidata.org/entity/Q2' }, count: { value: '1' } }] } })
        }
        return response({ results: { bindings: [{ item: { value: 'http://www.wikidata.org/entity/Q1' } }] } })
      }
      const ids = parsed.searchParams.get('ids').split('|')
      return response({ entities: Object.fromEntries(ids.map(id => [id, entities[id]])) })
    })

    const inventoryProgress = jest.fn()
    await loadInventories('en', undefined, inventoryProgress)
    expect(inventoryProgress).toHaveBeenCalledWith([expect.objectContaining({ id: 'Q2', elementCount: 1 })], 1)
    const collectionProgress = jest.fn()
    const result = await loadCollection('inventory', 'Q2', 'en', undefined, collectionProgress)
    expect(collectionProgress).toHaveBeenCalledWith([expect.objectContaining({ id: 'Q1' })], 1)
    expect(result.items[0].inventories[0].label).toBe('Inventory')
  })

  it('prefers inventory logos and falls back to images when no usable logo exists', async () => {
    const entities = {
      Q1: entity('Q1', 'Both', { P154: [claim('Logo.svg')], P18: [claim('Photo.jpg')] }),
      Q2: entity('Q2', 'Photo only', { P18: [claim('Fallback.jpg')] }),
      Q3: entity('Q3', 'Deprecated logo', { P154: [claim('Old.svg', { rank: 'deprecated' })], P18: [claim('Current.jpg')] }),
      Q4: entity('Q4', 'No image'),
      Q5: entity('Q5', 'Preferred logo', { P154: [claim('Normal.svg'), claim('Preferred.svg', { rank: 'preferred' })] }),
      Q6: entity('Q6', 'Empty logo', { P154: [claim('  ')], P18: [claim('Other.jpg')] })
    }
    global.fetch = jest.fn(async url => {
      const parsed = new URL(url)
      if (parsed.hostname === 'query-next.wikidata.org') {
        return response({ results: { bindings: Object.keys(entities).map(id => ({ inventory: { value: `http://www.wikidata.org/entity/${id}` }, count: { value: '2' } })) } })
      }
      const ids = parsed.searchParams.get('ids').split('|')
      return response({ entities: Object.fromEntries(ids.map(id => [id, entities[id]])) })
    })
    const progress = jest.fn()
    const result = await loadInventories('en', undefined, progress)
    const files = Object.fromEntries(result.items.map(item => [item.id, item.imageFile]))
    expect(files).toEqual({ Q1: 'Logo.svg', Q2: 'Fallback.jpg', Q3: 'Current.jpg', Q4: '', Q5: 'Preferred.svg', Q6: 'Other.jpg' })
    expect(progress).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ id: 'Q1', imageFile: 'Logo.svg' })]), 6)
  })

  it('rejects invalid inventory count responses instead of showing misleading counts', async () => {
    global.fetch = jest.fn(async () => response({ results: { bindings: [
      { inventory: { value: 'http://www.wikidata.org/entity/Q2' }, count: { value: 'invalid' } }
    ] } }))
    await expect(loadInventories('en')).rejects.toThrow('Unexpected Wikidata inventory count response')
  })

  it('retains individual non-deprecated inscriptions and their source information', async () => {
    const item = entity('Q1', 'Practice', {
      P31: [claim({ id: 'Q44' })],
      P17: [claim({ id: 'Q33' })],
      P495: [claim({ id: 'Q34' })],
      P3259: [
        claim({ id: 'Q2' }, {
          qualifiers: { P17: [snak({ id: 'Q33' }), snak({ id: 'Q35' })], P1476: [snak({ language: 'en', text: 'Inscription title' })] },
          references: [{ snaks: { P854: [snak('https://example.org/source')] } }]
        }),
        claim({ id: 'Q3' }, { rank: 'deprecated' })
      ]
    })
    const entities = { Q1: item, Q2: entity('Q2', 'Inventory'), Q33: entity('Q33', 'Finland'), Q34: entity('Q34', 'Sweden'), Q35: entity('Q35', 'Denmark'), Q44: entity('Q44', 'Tradition') }
    global.fetch = jest.fn(async url => {
      const parsed = new URL(url)
      if (parsed.hostname === 'query-next.wikidata.org') {
        expect(parsed.searchParams.get('query')).toContain('wd:Q2')
        return response({ results: { bindings: [{ item: { value: 'http://www.wikidata.org/entity/Q1' } }] } })
      }
      const ids = parsed.searchParams.get('ids').split('|')
      return response({ entities: Object.fromEntries(ids.map(id => [id, entities[id]])) })
    })
    const result = await loadCollection('inventory', 'Q2', 'en')
    expect(result.label).toBe('Inventory')
    expect(result.items[0].inventories).toEqual([expect.objectContaining({
      id: 'Q2', label: 'Inscription title', countries: ['Finland', 'Denmark'], source: 'https://example.org/source'
    })])
    expect(result.items[0].countries).toEqual([
      { id: 'Q33', label: 'Finland' }, { id: 'Q34', label: 'Sweden' }, { id: 'Q35', label: 'Denmark' }
    ])
    expect(result.items[0].types).toEqual([{ id: 'Q44', label: 'Tradition' }])
    await expect(loadCollection('inventory', 'Q2} UNION {', 'en')).rejects.toThrow('Invalid collection')
  })

  it('reports inventory endpoint failures without falling back to v1', async () => {
    global.fetch = jest.fn(async () => ({ ok: false, status: 429 }))
    await expect(loadInventories('en')).rejects.toThrow('query-next.wikidata.org returned HTTP 429')
    await expect(loadCollection('inventory', 'Q2', 'en')).rejects.toThrow('query-next.wikidata.org returned HTTP 429')
    expect(global.fetch).toHaveBeenCalledTimes(2)
    expect(global.fetch.mock.calls.every(([url]) => new URL(url).hostname === 'query-next.wikidata.org')).toBe(true)
  })

  it('reports UNESCO endpoint failures without falling back to v1', async () => {
    global.fetch = jest.fn(async () => ({ ok: false, status: 429 }))
    await expect(loadCollection('unesco', null, 'en')).rejects.toThrow('query-next.wikidata.org returned HTTP 429')
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(new URL(global.fetch.mock.calls[0][0]).hostname).toBe('query-next.wikidata.org')
  })

  it('uses only countries and precise years on UNESCO inscription statements', async () => {
    const date = year => ({ time: `+${year}-00-00T00:00:00Z`, precision: 9, before: 0, after: 0 })
    const entities = {
      Q1: entity('Q1', 'Practice', {
        P17: [claim({ id: 'Q33' })],
        P495: [claim({ id: 'Q34' })],
        P580: [claim(date('1980'))],
        P3259: [
          claim({ id: 'Q2' }, { qualifiers: {
            P17: [snak({ id: 'Q35' }), snak({ id: 'Q36' })],
            P580: [snak(date('2020')), snak({ ...date('1900'), precision: 8 }), snak({ ...date('2000'), before: 1 }), snak({ time: '+2022-invalid', precision: 9 })]
          } }),
          claim({ id: 'Q3' }, { qualifiers: { P17: [snak({ id: 'Q33' })], P580: [snak(date('2017'))] } }),
          claim({ id: 'Q4' }, { qualifiers: { P17: [snak({ id: 'Q36' })], P585: [snak(date('2023')), snak(date('2020'))] } }),
          claim({ id: 'Q2' }, { rank: 'deprecated', qualifiers: { P17: [snak({ id: 'Q34' })], P580: [snak(date('2004'))] } }),
          claim({ id: 'Q5' }, { qualifiers: { P17: [snak({ id: 'Q33' })], P580: [snak(date('2018'))] } })
        ]
      }),
      Q6: entity('Q6', 'Without inscription country', {
        P17: [claim({ id: 'Q33' })],
        P3259: [claim({ id: 'Q2' })]
      }),
      Q2: entity('Q2', 'UNESCO list', { P361: [claim({ id: 'Q4435332' })] }),
      Q3: entity('Q3', 'Other inventory'),
      Q4: entity('Q4', 'Another UNESCO list', { P361: [claim({ id: 'Q4435332' })] }),
      Q33: entity('Q33', 'Finland'),
      Q34: entity('Q34', 'Sweden'),
      Q35: entity('Q35', 'Denmark'),
      Q36: entity('Q36', 'Poland')
    }
    global.fetch = jest.fn(async url => {
      const parsed = new URL(url)
      if (parsed.hostname === 'query-next.wikidata.org') {
        expect(parsed.searchParams.get('query')).toContain('wd:Q4435332')
        return response({ results: { bindings: ['Q1', 'Q6'].map(id => ({ item: { value: `http://www.wikidata.org/entity/${id}` } })) } })
      }
      const ids = parsed.searchParams.get('ids').split('|')
      return response({ entities: Object.fromEntries(ids.filter(id => entities[id]).map(id => [id, entities[id]])) })
    })
    const result = await loadCollection('unesco', null, 'en')
    expect(result.items.find(item => item.id === 'Q1').countries).toEqual([
      { id: 'Q35', label: 'Denmark' }, { id: 'Q36', label: 'Poland' }
    ])
    expect(result.items.find(item => item.id === 'Q1').unescoLists).toEqual([
      { id: 'Q2', label: 'UNESCO list' }, { id: 'Q4', label: 'Another UNESCO list' }
    ])
    expect(result.items.find(item => item.id === 'Q1').inscriptionYears).toEqual([
      { id: '2020', label: '2020' }, { id: '2023', label: '2023' }
    ])
    expect(result.items.find(item => item.id === 'Q6').countries).toEqual([])
    expect(result.items.find(item => item.id === 'Q6').inscriptionYears).toEqual([])
    expect(result.warnings).toContain('Details for Q5 are unavailable; UNESCO inscription countries may be incomplete.')
  })

  it('links results to the portal and preserves the collection address', () => {
    const vm = {
      page: 'inventory',
      languageQuery: { language: 'en' },
      $route: { fullPath: '/portals/living-heritage/inventories/Q2?language=en' }
    }
    expect(Portal.methods.itemLink.call(vm, { id: 'Q1' })).toEqual({
      name: 'heritage-topic',
      params: { wikidata: 'Q1' },
      query: { language: 'en', from: vm.$route.fullPath }
    })
  })
})
