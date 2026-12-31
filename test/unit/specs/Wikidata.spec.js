import Vue from 'vue'
import Wikidata from '@/components/topic_page/Wikidata'

describe('Wikidata statement links', () => {
  it('links safe URLs and identifiers while retaining plain text and item navigation', () => {
    const Constructor = Vue.extend(Wikidata)
    const vm = new Constructor({
      components: {
        RouterLink: {
          props: ['to'],
          render (h) {
            return h('a', { attrs: { href: this.to } }, this.$slots.default)
          }
        }
      }
    })
    vm.$i18n = { locale: 'en' }
    vm.$t = key => key
    vm.$store = {
      state: {
        wikidocumentaries: {
          wikidata: {
            id: 'Q1',
            instance_of: { value: 'Example' },
            statements: [
              {
                id: 'P973',
                label: 'Source',
                values: [{
                  value: 'Source page',
                  url: 'https://example.org/source',
                  qualifiers: [
                    { label: 'Reference', value: 'Reference page', datatype: 'url', url: 'https://example.org/ref' },
                    { label: 'Author', value: 'Someone', datatype: 'string', url: null }
                  ]
                }]
              },
              { id: 'P1417', label: 'Identifier', values: [{ value: 'sports/falconry', url: 'https://example.org/sports/falconry' }] },
              { id: 'P1234', label: 'Unknown', values: [{ value: 'unlinked', url: null }] },
              { id: 'P1235', label: 'Unsafe', values: [{ value: 'unsafe', url: 'javascript:alert(1)' }] },
              { id: 'P50', label: 'Author', values: [{ id: 'Q2', value: 'Person', url: 'https://www.wikidata.org/wiki/Q2' }] }
            ]
          }
        }
      }
    }
    vm.$mount()

    const links = Array.from(vm.$el.querySelectorAll('.statement-value a'))
    expect(links.map(link => link.getAttribute('href'))).toEqual([
      'https://example.org/source',
      'https://example.org/ref',
      'https://example.org/sports/falconry',
      '/Q2?language=en'
    ])
    expect(links[0].getAttribute('rel')).toBe('noopener noreferrer')
    expect(vm.$el.textContent).toContain('unlinked')
    expect(vm.$el.textContent).toContain('unsafe')
    expect(vm.$el.textContent).toContain('Someone')
    vm.$destroy()
  })
})
