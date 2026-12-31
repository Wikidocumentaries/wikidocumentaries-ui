import Vue from 'vue'
import DisplayMenu from '@/components/menu/DisplayMenu'
import ComponentViewModeMenu from '@/components/menu/ComponentViewModeMenu'

describe('topic display menus', () => {
  const translate = Vue.prototype.$t
  beforeAll(() => { Vue.prototype.$t = key => key })
  afterAll(() => { Vue.prototype.$t = translate })

  it('offers gallery and list choices and forwards the selected item', () => {
    const vm = new (Vue.extend(DisplayMenu))()
    const onChange = jest.fn()
    vm.$on('doDisplayChange', onChange)
    vm.$mount()
    const options = vm.$el.querySelectorAll('.options a')
    expect(options.length).toBe(2)
    options[1].click()
    expect(onChange).toHaveBeenCalledWith({ id: 1, text: 'topic_page.Works.displayMenuOptionList' })
    vm.$destroy()
  })

  it('adds and forwards the map choice for map-enabled sections', () => {
    const vm = new (Vue.extend(ComponentViewModeMenu))()
    const onChange = jest.fn()
    vm.$on('doDisplayChange', onChange)
    vm.$mount()
    const options = vm.$el.querySelectorAll('.options a')
    expect(options.length).toBe(3)
    options[2].click()
    expect(onChange).toHaveBeenCalledWith({ id: 2, text: 'topic_page.Works.displayMenuOptionMap' })
    vm.$destroy()
  })

  it('offers card grid only when enabled', () => {
    const vm = new (Vue.extend(DisplayMenu))({ propsData: { cardGrid: true } })
    const onChange = jest.fn()
    vm.$on('doDisplayChange', onChange)
    vm.$mount()
    const options = vm.$el.querySelectorAll('.options a')
    expect(options.length).toBe(3)
    options[2].click()
    expect(onChange).toHaveBeenCalledWith({ id: 3, text: 'LivingHeritage.cardGrid' })
    vm.$destroy()
  })
})
