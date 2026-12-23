jest.mock('@/store/store', () => ({
  state: { wikidocumentaries: { wikidataId: 'Q43489' } },
  dispatch: jest.fn()
}))
jest.mock('@/components/topic_page/HomePage', () => ({}))
jest.mock('@/components/WaitPage', () => ({}))
jest.mock('@/components/TopicSearchBox', () => ({}))
jest.mock('@/components/menu/UILanguageMenu', () => ({}))

import store from '@/store/store'
import MainPage from '@/components/MainPage'

describe('Wikipedia topic routing', () => {
  const article = {
    path: '/wikipedia/en/Falcon',
    fullPath: '/wikipedia/en/Falcon?language=en',
    params: { language: 'en', topic: 'Falcon' },
    query: { language: 'en' },
    hash: ''
  }
  const topic = {
    name: 'TopicPage',
    path: '/Q43489',
    fullPath: '/Q43489?language=en',
    params: { wikidata: 'Q43489' },
    query: { language: 'en' }
  }

  beforeEach(() => {
    store.dispatch.mockReset()
    store.state.wikidocumentaries.wikidataId = 'Q43489'
  })

  it('replaces a resolved article route with its QID without fetching it again', async () => {
    const loading = Promise.resolve({ wikidata: { id: 'Q43489' } })
    store.dispatch.mockReturnValue(loading)
    const vm = {
      $route: article,
      $router: { replace: jest.fn() },
      canonicalizeWikipediaRoute: MainPage.methods.canonicalizeWikipediaRoute
    }
    MainPage.beforeRouteEnter(article, { path: '/' }, callback => callback(vm))
    await loading
    await Promise.resolve()
    expect(store.dispatch).toHaveBeenCalledTimes(1)
    expect(vm.$router.replace).toHaveBeenCalledWith({
      name: 'TopicPage',
      params: { wikidata: 'Q43489' },
      query: { language: 'en' },
      hash: ''
    }, undefined, expect.any(Function))

    const next = jest.fn()
    MainPage.beforeRouteEnter(topic, article, next)
    expect(next).toHaveBeenCalledWith()
    expect(store.dispatch).toHaveBeenCalledTimes(1)

    const updateNext = jest.fn()
    MainPage.beforeRouteUpdate.call(vm, topic, article, updateNext)
    expect(updateNext).toHaveBeenCalledWith()
    expect(store.dispatch).toHaveBeenCalledTimes(1)
  })

  it('uses the article route language and does not redirect an obsolete request', async () => {
    const loading = Promise.resolve({ wikidata: { id: 'Q211011' } })
    store.dispatch.mockReturnValue(loading)
    const finnish = {
      path: '/wikipedia/fi/Haukkametsästys',
      fullPath: '/wikipedia/fi/Haukkamets%C3%A4stys',
      params: { language: 'fi', topic: 'Haukkametsästys' },
      query: {},
      hash: ''
    }
    const vm = {
      $route: topic,
      $router: { replace: jest.fn() },
      canonicalizeWikipediaRoute: MainPage.methods.canonicalizeWikipediaRoute
    }
    MainPage.beforeRouteEnter(finnish, { path: '/' }, callback => callback(vm))
    await loading
    await Promise.resolve()
    expect(store.dispatch).toHaveBeenCalledWith('updateWikidocumentaries', {
      topic: 'Haukkametsästys',
      wikidata: undefined,
      language: 'fi'
    })
    expect(vm.$router.replace).not.toHaveBeenCalled()
  })
})
