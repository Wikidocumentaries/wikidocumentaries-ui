jest.mock('maplibre-gl', () => ({}))

import Vue from 'vue'
import Banner from '@/components/topic_page/Banner'
import HomePage from '@/components/topic_page/HomePage'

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
})
