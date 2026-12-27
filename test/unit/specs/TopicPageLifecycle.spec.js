import Vue from 'vue'
import Banner from '@/components/topic_page/Banner'
import HomePage from '@/components/topic_page/HomePage'
import Wikipedia from '@/components/topic_page/Wikipedia'
import Wikidata from '@/components/topic_page/Wikidata'

jest.mock('maplibre-gl', () => ({}))

describe('topic page lifecycle', () => {
  it.each([['banner', Banner], ['topic page', HomePage]])('mounts the %s without lifecycle errors', (name, component) => {
    const previousHandler = Vue.config.errorHandler
    const errorHandler = jest.fn()
    Vue.config.errorHandler = errorHandler
    const vm = new (Vue.extend({ ...component, render: h => h('div') }))()
    try {
      vm.$mount()
      expect(errorHandler).not.toHaveBeenCalled()
    } finally {
      vm.$destroy()
      Vue.config.errorHandler = previousHandler
    }
  })

  it('places article before facts and expands them independently', async () => {
    const previous = {
      store: Vue.prototype.$store,
      i18n: Vue.prototype.$i18n,
      t: Vue.prototype.$t,
      route: Vue.prototype.$route
    }
    Vue.prototype.$i18n = { locale: 'en' }
    Vue.prototype.$t = key => key
    Vue.prototype.$route = { meta: {}, query: {} }
    Vue.prototype.$store = { state: { wikidocumentaries: {
      wikidataId: 'Q1',
      wikidata: { id: 'Q1', title: 'Topic', sitelinks: [], instance_of: { value: 'Topic' }, statements: [] },
      wikipedia: { wikipediaURL: 'https://en.wikipedia.org/wiki/Topic', excerptHTML: '<p>Article</p>', remainingHTML: '<p>More</p>' }
    } } }
    const stub = { render: h => h('div') }
    const components = {}
    Object.keys(HomePage.components).forEach(name => { components[name] = stub })
    components.WikipediaArticle = { ...Wikipedia, components: { HeaderLink: stub, ArticleLanguageMenu: stub, Links: stub } }
    components.WikidataItem = { ...Wikidata, components: { HeaderLink: stub } }
    const vm = new (Vue.extend(HomePage))({ components }).$mount()
    try {
      const article = vm.$el.querySelector('.wikipedia')
      const facts = vm.$el.querySelector('.Wikidata')
      const articleButton = article.querySelector('button.section-toggle')
      const factsButton = facts.querySelector('button.section-toggle')
      expect(article.nextElementSibling).toBe(facts)
      expect(articleButton.getAttribute('aria-expanded')).toBe('false')
      expect(factsButton.getAttribute('aria-expanded')).toBe('false')
      articleButton.click()
      await Vue.nextTick()
      expect(articleButton.getAttribute('aria-expanded')).toBe('true')
      expect(factsButton.getAttribute('aria-expanded')).toBe('false')
      factsButton.click()
      articleButton.click()
      await Vue.nextTick()
      expect(articleButton.getAttribute('aria-expanded')).toBe('false')
      expect(factsButton.getAttribute('aria-expanded')).toBe('true')
    } finally {
      vm.$destroy()
      Vue.prototype.$store = previous.store
      Vue.prototype.$i18n = previous.i18n
      Vue.prototype.$t = previous.t
      Vue.prototype.$route = previous.route
    }
  })
})
