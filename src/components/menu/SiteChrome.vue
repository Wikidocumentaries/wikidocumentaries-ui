<template>
  <div :style="{ '--site-chrome-height': chromeHeight + 'px', '--site-stripe-height': stripeHeight + 'px', '--site-sticky-offset': (hidden ? stripeHeight : chromeHeight) + 'px', '--site-viewport-width': viewportWidth ? viewportWidth + 'px' : '100vw' }">
    <div ref="chrome" class="site-chrome" :class="{ 'site-chrome-hidden': hidden }" @focusin="show">
      <MainToolbar ref="mainToolbar" class="site-main-toolbar" />
      <div v-if="$slots.navigation" class="site-secondary"><slot name="navigation" /></div>
    </div>
    <slot />
  </div>
</template>

<script>
import MainToolbar from '@/components/menu/MainToolbar'

export default {
  name: 'SiteChrome',
  components: { MainToolbar },
  data () {
    return { chromeHeight: 63, stripeHeight: 18, viewportWidth: 0, hidden: false, lastScrollY: 0 }
  },
  watch: {
    '$route.fullPath' () {
      this.show()
      this.lastScrollY = Math.max(0, window.scrollY)
    }
  },
  mounted () {
    this.lastScrollY = Math.max(0, window.scrollY)
    this.measure()
    window.addEventListener('scroll', this.onScroll, { passive: true })
    window.addEventListener('resize', this.measure)
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(this.measure)
      this.observer.observe(this.$refs.chrome)
      this.observer.observe(this.$refs.mainToolbar.$el)
    }
  },
  beforeDestroy () {
    window.removeEventListener('scroll', this.onScroll)
    window.removeEventListener('resize', this.measure)
    if (this.observer) this.observer.disconnect()
  },
  methods: {
    measure () {
      const toolbar = this.$refs.mainToolbar.$el
      const mainHeight = toolbar.offsetHeight
      const stripe = toolbar.querySelector('.stripe')
      const height = this.$refs.chrome.offsetHeight
      this.viewportWidth = this.$refs.chrome.clientWidth
      if (mainHeight && height) {
        this.chromeHeight = height
        if (stripe && stripe.offsetHeight) this.stripeHeight = stripe.offsetHeight
        this.$refs.chrome.style.setProperty('--site-main-height', `${mainHeight}px`)
      }
    },
    show () { this.hidden = false },
    onScroll () {
      const current = Math.max(0, window.scrollY)
      const chrome = this.$refs.chrome
      if (current < 48 || chrome.contains(document.activeElement) || chrome.querySelector('.dropdown-content')) {
        this.show()
        this.lastScrollY = current
      } else if (Math.abs(current - this.lastScrollY) >= 8) {
        this.hidden = current > this.lastScrollY
        this.lastScrollY = current
      }
    }
  }
}
</script>

<style scoped>
.site-chrome { position: fixed; top: 0; left: 0; width: 100%; z-index: 100; pointer-events: none; }
.site-main-toolbar { position: relative; z-index: 1; pointer-events: none; }
.site-main-toolbar >>> .stripe { position: relative; z-index: 1; }
.site-main-toolbar >>> .top-toolbar { pointer-events: auto; background: rgba(255, 255, 255, 0.96); transition: transform 220ms ease; }
.site-secondary { pointer-events: auto; transition: transform 220ms ease; }
.site-chrome-hidden .site-main-toolbar >>> .top-toolbar { transform: translateY(-100%); pointer-events: none; }
.site-chrome-hidden .site-secondary { transform: translateY(calc(-100% - var(--site-main-height, 63px) + var(--site-stripe-height))); pointer-events: none; transition-delay: 70ms; }
@media (prefers-reduced-motion: reduce) {
  .site-main-toolbar >>> .top-toolbar, .site-secondary { transition: none; }
}
</style>
