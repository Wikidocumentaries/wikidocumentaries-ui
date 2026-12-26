import Vue from 'vue'
import { groupInventories, loadCollection, loadInventories, loadLocations, locationPatterns } from '@/common/livingHeritage'
import { portalArticleHtml, portalReturnPath, withPortalContext } from '@/common/portalNavigation'
import Portal from '@/components/portal/LivingHeritagePortal'
import ImageCredit from '@/components/portal/ImageCredit'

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
  const router = Vue.prototype.$router
  const route = Vue.prototype.$route
  const routerLink = Vue.options.components.RouterLink
  beforeAll(() => {
    Vue.prototype.$t = key => key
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
    Vue.prototype.$router = router
    Vue.prototype.$route = route
    if (routerLink) Vue.options.components.RouterLink = routerLink
    else delete Vue.options.components.RouterLink
  })
  afterEach(() => { delete global.fetch })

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
      components: { MainToolbar: { render: h => h('div') } },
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
      components: { MainToolbar: { render: h => h('div') } },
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
      components: {
        MainToolbar: { render: h => h('div') }
      },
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
      components: { MainToolbar: { render: h => h('div') } },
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
      components: { MainToolbar: { render: h => h('div') } },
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
    expect(text(row)).toBe('Practice A tradition. Finland, Sweden LivingHeritage.viewWikidata ↗')
    expect(row.querySelector('a[href="https://example.org/source"]')).toBeNull()
    expect(row.querySelector('a[href^="/heritage-location/Q33"]')).not.toBeNull()
    expect(row.querySelector('i').textContent.replace(/\s+/g, ' ').trim()).toBe('Finland, Sweden')
    expect(text(findRow('No country'))).toBe('No country Already complete. LivingHeritage.viewWikidata ↗')
    expect(text(findRow('No description'))).toBe('No description Finland LivingHeritage.viewWikidata ↗')
    expect(text(findRow('Exclamation'))).toBe('Exclamation A tradition! LivingHeritage.viewWikidata ↗')
    vm.mode = 'grid'
    await Vue.nextTick()
    row = [...vm.$el.querySelectorAll('.heritage-card')].find(card => card.querySelector('h4').textContent === 'Practice')
    expect(row.querySelector('a a')).toBeNull()
    expect(row.querySelector('a[href="https://example.org/source"]')).not.toBeNull()
    expect(row.querySelector('a[href^="/heritage-location/Q33"]')).not.toBeNull()
    expect(row.querySelector('a[href^="/heritage-topic/Q44"]')).not.toBeNull()
    expect(row.querySelector('.heritage-card-image')).toBeNull()
    expect(row.querySelector('.heritage-card-body h4').textContent).toBe('Practice')
    expect(row.querySelector('a[href="https://www.wikidata.org/wiki/Q1"]')).not.toBeNull()
    vm.$destroy()
  })

  it.each(['locations', 'location', 'inventories', 'inventory', 'unesco'])('sorts %s results through the toolbar before pagination', async page => {
    const vm = new (Vue.extend(Portal))({
      components: { MainToolbar: { render: h => h('div') } },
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
      components: { MainToolbar: { render: h => h('div') } },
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
    expect(groups().map(group => group.name)).toEqual(['UNESCO lists', 'Finland', 'Sweden', 'No recorded country'])
    expect(groups()[1].items).toEqual(['Apple', 'Zebra'])
    vm.$el.querySelector('[aria-label="menus.sortMenu.tooltip"]').click()
    vm.$el.querySelectorAll('.toolbar .toolbar-item')[2].querySelectorAll('.options a')[1].click()
    await Vue.nextTick()
    expect(groups().map(group => group.name)).toEqual(['UNESCO lists', 'Sweden', 'Finland', 'No recorded country'])
    expect(groups()[2].items).toEqual(['Zebra', 'Apple'])
    vm.$destroy()
  })

  it('switches UNESCO grouping between lists and inscription countries', async () => {
    const vm = new (Vue.extend(Portal))({
      components: { MainToolbar: { render: h => h('div') } },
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
      components: { MainToolbar: { render: h => h('div') } },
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
      components: { MainToolbar: { render: h => h('div') } },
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
      ['Finland', ['Town']], ['LivingHeritage.otherPlaces', ['Other']],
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

  it.each(['locations', 'location', 'inventories', 'inventory', 'unesco'])('shows all %s results, including subsequent progress', async page => {
    const vm = new (Vue.extend(Portal))({
      components: { MainToolbar: { render: h => h('div') } },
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
      components: { MainToolbar: { render: h => h('div') } },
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
      components: { MainToolbar: { render: h => h('div') } },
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
      components: { MainToolbar: { render: h => h('div') } },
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
      components: { MainToolbar: { render: h => h('div') } },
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
      if (url.startsWith('https://query.wikidata.org/')) {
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
    global.fetch = jest.fn(async url => url.startsWith('https://query.wikidata.org/')
      ? response({ results: { bindings: [{ place: { value: 'http://www.wikidata.org/entity/Q33' } }] } })
      : response({ entities: {} }))
    const result = await loadLocations('en')
    expect(result.items.map(item => item.id)).toEqual(['Q33'])
    expect(result.warnings).toContain('Details for Q33 are unavailable.')
  })

  it('resolves state groups only through unambiguous administrative paths', async () => {
    const entities = {
      Q1: entity('Q1', 'State', { P31: [claim({ id: 'Q3624078' })] }),
      Q2: entity('Q2', 'Town', { P131: [claim({ id: 'Q10' })], P17: [claim({ id: 'Q1' })] }),
      Q3: entity('Q3', 'Multiple parents', { P131: [claim({ id: 'Q1' }), claim({ id: 'Q10' })] }),
      Q4: entity('Q4', 'Multiple countries', { P131: [claim({ id: 'Q1' })], P17: [claim({ id: 'Q1' }), claim({ id: 'Q11' })] }),
      Q5: entity('Q5', 'Missing parent', { P131: [claim({ id: 'Q99' })] }),
      Q6: entity('Q6', 'Cyclic', { P131: [claim({ id: 'Q12' })] }),
      Q7: entity('Q7', 'No administrative parent', { P17: [claim({ id: 'Q1' })] }),
      Q10: entity('Q10', 'Region', { P131: [claim({ id: 'Q1' })] }),
      Q12: entity('Q12', 'Cyclic region', { P131: [claim({ id: 'Q6' })] })
    }
    global.fetch = jest.fn(async url => {
      const parsed = new URL(url)
      if (parsed.hostname === 'query.wikidata.org') {
        return response({ results: { bindings: ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7'].map(id => ({ place: { value: `http://www.wikidata.org/entity/${id}` } })) } })
      }
      const ids = parsed.searchParams.get('ids').split('|')
      return response({ entities: Object.fromEntries(ids.filter(id => entities[id]).map(id => [id, entities[id]])) })
    })
    const result = await loadLocations('en')
    const byId = Object.fromEntries(result.items.map(item => [item.id, item]))
    expect(byId.Q1.state).toEqual({ id: 'Q1', label: 'State' })
    expect(byId.Q2.state).toEqual({ id: 'Q1', label: 'State' })
    for (const id of ['Q3', 'Q4', 'Q6', 'Q7']) {
      expect(byId[id].state).toBeNull()
      expect(byId[id].classificationUnavailable).toBe(false)
    }
    expect(byId.Q5.classificationUnavailable).toBe(true)
    expect(result.warnings).toContain('Administrative details for Q99 are unavailable.')
  })

  it('reports inventory and collection progress before their final metadata loads', async () => {
    const entities = { Q1: entity('Q1', 'Practice', { P3259: [claim({ id: 'Q2' })] }), Q2: entity('Q2', 'Inventory') }
    global.fetch = jest.fn(async url => {
      const parsed = new URL(url)
      if (parsed.hostname === 'query.wikidata.org') {
        const key = parsed.searchParams.get('query').includes('?inventory WHERE') ? 'inventory' : 'item'
        return response({ results: { bindings: [{ [key]: { value: `http://www.wikidata.org/entity/${key === 'item' ? 'Q1' : 'Q2'}` } }] } })
      }
      const ids = parsed.searchParams.get('ids').split('|')
      return response({ entities: Object.fromEntries(ids.map(id => [id, entities[id]])) })
    })
    const inventoryProgress = jest.fn()
    await loadInventories('en', undefined, inventoryProgress)
    expect(inventoryProgress).toHaveBeenCalledWith([expect.objectContaining({ id: 'Q2' })], 1)
    const collectionProgress = jest.fn()
    const result = await loadCollection('inventory', 'Q2', 'en', undefined, collectionProgress)
    expect(collectionProgress).toHaveBeenCalledWith([expect.objectContaining({ id: 'Q1' })], 1)
    expect(result.items[0].inventories[0].label).toBe('Inventory')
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
      if (parsed.hostname === 'query.wikidata.org') {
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
      if (parsed.hostname === 'query.wikidata.org') {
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
