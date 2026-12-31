import Vue from 'vue'
import Wikipedia from '@/components/topic_page/Wikipedia'

describe('Wikipedia article links', () => {
  it('uses the existing router for article links while preserving normal external and modified clicks', () => {
    const stub = { render (h) { return h('span') } }
    const Constructor = Vue.extend(Wikipedia)
    const router = { push: jest.fn() }
    const store = {
      state: {
        wikidocumentaries: {
          wikidata: { title: 'Falconry', sitelinks: [] },
          wikipedia: {
            wikipediaURL: 'https://en.wikipedia.org/wiki/Falconry',
            excerptHTML: '<a href="/wikipedia/en/Falcon?language=en"><em>Falcon</em></a>' +
              '<a href="https://example.org/" target="_blank">External</a>',
            remainingHTML: ''
          }
        }
      }
    }
    const vm = new Constructor({
      components: { HeaderLink: stub, ArticleLanguageMenu: stub, Links: stub },
      beforeCreate () {
        this.$i18n = { locale: 'en' }
        this.$t = key => key
        this.$router = router
        this.$store = store
      }
    })
    vm.$mount()

    const article = vm.$el.querySelector('.excerpt em')
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
    article.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    expect(vm.$router.push).toHaveBeenCalledWith(
      '/wikipedia/en/Falcon?language=en', undefined, expect.any(Function)
    )

    const modified = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })
    article.dispatchEvent(modified)
    expect(modified.defaultPrevented).toBe(false)
    const external = vm.$el.querySelector('.excerpt a[target="_blank"]')
    const externalClick = new MouseEvent('click', { bubbles: true, cancelable: true })
    external.dispatchEvent(externalClick)
    expect(externalClick.defaultPrevented).toBe(false)
    expect(vm.$router.push).toHaveBeenCalledTimes(1)
    vm.$destroy()
  })
})
