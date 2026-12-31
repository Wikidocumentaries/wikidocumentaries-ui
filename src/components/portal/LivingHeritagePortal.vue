<template>
  <SiteChrome :class="{ 'portal-home': page === 'home' }">
    <template #navigation>
      <nav class="portal-nav" :aria-label="$t('LivingHeritage.name')">
        <router-link :to="portalLink('home')">{{ $t('LivingHeritage.name') }}</router-link>
        <router-link :to="portalLink('locations')">{{ $t('LivingHeritage.locations') }}</router-link>
        <router-link :to="portalLink('inventories')">{{ $t('LivingHeritage.inventories') }}</router-link>
        <router-link :to="portalLink('unesco')">{{ $t('LivingHeritage.unesco') }}</router-link>
        <router-link :to="{ path: '/', query: languageQuery }">Wikidocumentaries</router-link>
      </nav>
    </template>

    <header class="portal-hero">
      <img v-if="cover" :src="cover.url" alt="" class="portal-cover">
      <div class="bottomshade">
        <div class="titlebox">
          <h1 class="title">{{ title }}</h1>
          <p class="subtitle">{{ introduction }}</p>
        </div>
      </div>
      <ImageCredit v-if="cover" :image="cover" />
    </header>
    <p v-if="coverError" class="portal-error portal-cover-credit" role="status">{{ coverError }}</p>

    <main class="portal-content">
      <template v-if="page === 'home'">
        <p>{{ $t('LivingHeritage.about') }}</p>
        <div class="portal-entrances">
          <div v-for="entrance in entrances" :key="entrance.page" class="portal-entrance" :class="'portal-entrance-' + entrance.page">
            <router-link :to="portalLink(entrance.page)">
              <img v-if="entranceImages[entrance.file]" :src="entranceImages[entrance.file].url" alt="">
              <div class="portal-entrance-text"><h2>{{ $t('LivingHeritage.' + entrance.page) }}</h2><p>{{ $t('LivingHeritage.' + entrance.page + 'Description') }}</p></div>
            </router-link>
            <ImageCredit v-if="entranceImages[entrance.file]" :image="entranceImages[entrance.file]" />
          </div>
        </div>
      </template>
      <HeritageListing
        v-else
        :heading="listingHeading"
        :groups="visibleGroups"
        :images="images"
        :show-images="page !== 'locations'"
        :mode.sync="mode"
        :search.sync="search"
        :status="status"
        :cached="cached"
        :loading="loading"
        :error="error"
        :warnings="warnings"
        :image-error="imageError"
        :is-collection="isCollection"
        :locations-directory="page === 'locations'"
        :inventories-directory="page === 'inventories'"
        :grouped-directory="page === 'inventories' || page === 'locations'"
        :grouping-menu="page === 'unesco'"
        :grouping="grouping"
        :grouping-notice="groupingNotice"
        :simple-list="isCollection"
        :visible-count="visibleCount"
        :filtered-count="filteredCount"
        :item-link="itemLink"
        :language-query="languageQuery"
        @sort="changeSort"
        @group="changeGrouping"
        @retry="refresh"
        @refresh="refresh"
        @retry-images="retryImages"
        @show-more="showMore"
        @show-all="showAll"
      />
    </main>
  </SiteChrome>
</template>

<script>
import SiteChrome from '@/components/menu/SiteChrome'
import ImageCredit from '@/components/portal/ImageCredit'
import HeritageListing from '@/components/portal/HeritageListing'
import { loadLocations, loadInventories, loadCollection, loadImages, groupInventories, groupByValues } from '@/common/livingHeritage'
import { readHeritageCache, writeHeritageCache, removeHeritageCache } from '@/common/livingHeritageCache'

const PAGE_SIZE = 24
const OTHER_AREA_CATEGORIES = [
  { id: 'area-continents', label: 'continents', types: ['Q5107'] },
  { id: 'area-historical', label: 'historicalAreas', types: ['Q3024240', 'Q1620908'] },
  { id: 'area-cultural', label: 'culturalAreas', types: ['Q3502482'] },
  { id: 'area-geographical', label: 'geographicalAreas', types: ['Q82794', 'Q2221906', 'Q46831', 'Q23442', 'Q34763'] }
]
const COVER_FILE = 'Young Iriabos in traditional attire at Agiri Festival Bille Kingdom Rivers State Nigeria 2026 6.jpg'
const ENTRANCES = [
  { page: 'locations', file: 'Lavash Bakers (1).jpg' },
  { page: 'inventories', file: 'Buenos Aires - Classic tango dance ballroom - 6334.jpg' },
  { page: 'unesco', file: COVER_FILE }
]

export default {
  name: 'LivingHeritagePortal',
  components: { SiteChrome, ImageCredit, HeritageListing },
  data () {
    return {
      items: [],
      groups: [],
      collectionLabel: '',
      loading: false,
      cached: false,
      error: '',
      warnings: [],
      imageError: '',
      images: {},
      imageFilesRequested: [],
      expectedCount: 0,
      cover: null,
      entranceImages: {},
      coverError: '',
      coverController: null,
      search: '',
      mode: ['inventory', 'location'].includes(this.$route.meta.heritagePage) ? 'grid' : 'list',
      grouping: 'list',
      sortDirection: 1,
      visibleCount: PAGE_SIZE,
      controller: null,
      requestVersion: 0
    }
  },
  computed: {
    entrances () { return ENTRANCES },
    page () { return this.$route.meta.heritagePage },
    language () { return this.$route.query.language || this.$i18n.locale || 'en' },
    languageQuery () { return { language: this.language } },
    isCollection () { return ['location', 'inventory', 'unesco'].includes(this.page) },
    groupingNotice () {
      if (this.page === 'locations') return this.$t('LivingHeritage.locationGroupingNotice')
      if (this.page === 'unesco') return this.$t('LivingHeritage.unescoGroupingNotice')
      return ''
    },
    listingHeading () {
      if (this.page === 'locations') return this.$t('LivingHeritage.locations')
      if (this.page === 'inventories') return this.$t('LivingHeritage.inventories')
      return this.$t('LivingHeritage.elements')
    },
    title () {
      if (this.page === 'home') return this.$t('LivingHeritage.name')
      if (this.page === 'locations') return this.$t('LivingHeritage.locations')
      if (this.page === 'inventories') return this.$t('LivingHeritage.inventories')
      if (this.page === 'unesco') return this.$t('LivingHeritage.unesco')
      return this.collectionLabel || this.$route.params.id
    },
    introduction () {
      if (this.page === 'home') return this.$t('LivingHeritage.subtitle')
      if (this.page === 'locations') return this.$t('LivingHeritage.locationsIntro')
      if (this.page === 'inventories') return this.$t('LivingHeritage.inventoriesIntro')
      return this.$t('LivingHeritage.collectionIntro')
    },
    filteredGroups () {
      const term = this.search.trim().toLocaleLowerCase()
      let groups
      if (this.page === 'inventories') {
        const labels = { unesco: 'unesco', other: 'noRecordedCountry', unavailable: 'inventoryDetailsUnavailable' }
        groups = this.groups.map(group => ({
          ...group,
          label: labels[group.id] ? this.$t(`LivingHeritage.${labels[group.id]}`) : group.label
        }))
      } else if (this.page === 'locations' || this.page === 'unesco') {
        const ready = this.items.filter(item => !item.groupingPending && !item.classificationUnavailable)
        const byLocations = this.page === 'locations'
        if (byLocations) {
          const countries = groupByValues(ready.filter(item => item.state), item => [item.state], '').map(group => ({
            ...group,
            isCountry: true,
            limited: group.items[0].state.limited,
            flagFile: group.items[0].state.flagFile
          }))
          const categories = OTHER_AREA_CATEGORIES.map(category => ({
            ...category, label: this.$t(`LivingHeritage.${category.label}`)
          }))
          const areas = groupByValues(ready.filter(item => !item.state),
            item => categories.filter(category => category.types.some(type => (item.areaTypes || []).includes(type))),
            this.$t('LivingHeritage.unclassifiedAreas'))
            .map(group => ({ ...group, otherArea: true }))
            .sort((a, b) => {
              const position = group => {
                const index = categories.findIndex(category => category.id === group.id)
                return index === -1 ? categories.length : index
              }
              return position(a) - position(b)
            })
          groups = [...countries, ...areas]
        } else {
          const valuesFor = item => (this.grouping === 'country' ? item.countries : this.grouping === 'year' ? item.inscriptionYears : item.unescoLists) || []
          const missing = this.grouping === 'country' ? 'noInscriptionCountry'
            : this.grouping === 'year' ? 'noInscriptionYear' : 'noUnescoList'
          groups = groupByValues(ready, valuesFor, this.$t(`LivingHeritage.${missing}`))
        }
        const unavailable = this.items.filter(item => item.classificationUnavailable || (!this.loading && item.groupingPending))
        const pending = this.items.filter(item => this.loading && item.groupingPending && !item.classificationUnavailable)
        if (unavailable.length) groups.push({ id: 'unavailable', label: this.$t('LivingHeritage.classificationUnavailable'), items: unavailable })
        if (pending.length) groups.push({ id: 'pending', label: this.$t('LivingHeritage.groupingPending'), items: pending })
      } else {
        groups = [{ id: 'results', label: '', items: this.items }]
      }
      const filtered = groups.map(group => ({
        ...group,
        items: group.items.filter(item => [item.id, item.label, item.description, group.label, group.otherArea ? this.$t('LivingHeritage.otherPlaces') : '']
          .some(value => value && value.toLocaleLowerCase().includes(term)))
          .sort((a, b) => this.sortDirection * a.label.localeCompare(b.label))
      })).filter(group => group.items.length)
      if (!['inventories', 'locations', 'unesco'].includes(this.page)) return filtered
      const isSortableGroup = group => /^Q[1-9]\d*$/.test(group.id) ||
        (this.page === 'unesco' && this.grouping === 'year' && /^\d{4}$/.test(group.id))
      const countryGroups = filtered.filter(group => isSortableGroup(group) && !group.limited)
        .sort((a, b) => this.sortDirection * a.label.localeCompare(b.label))
      const limitedGroups = filtered.filter(group => isSortableGroup(group) && group.limited)
        .sort((a, b) => this.sortDirection * a.label.localeCompare(b.label))
      if (this.page === 'locations') {
        return [...countryGroups, ...limitedGroups, ...filtered.filter(group => !isSortableGroup(group))]
      }
      let countryIndex = 0
      return filtered.map(group => isSortableGroup(group) ? countryGroups[countryIndex++] : group)
    },
    filteredCount () {
      return this.filteredGroups.reduce((count, group) => count + (group.isCountry ? 1 : group.items.length), 0)
    },
    visibleGroups () {
      let remaining = this.visibleCount
      return this.filteredGroups.map(group => {
        const items = group.isCountry && remaining > 0 ? group.items : group.items.slice(0, remaining)
        remaining -= group.isCountry && items.length ? 1 : items.length
        return { ...group, items }
      }).filter(group => group.items.length)
    },
    status () {
      if (this.loading) {
        return this.expectedCount
          ? this.$t('LivingHeritage.loadingProgress', { count: this.items.length, total: this.expectedCount })
          : this.$t('LivingHeritage.loading')
      }
      if (this.error) return this.$t('LivingHeritage.loadFailed')
      const count = this.$t('LivingHeritage.results', { count: this.filteredCount })
      return this.page === 'inventories' ? `${count} ${this.$t('LivingHeritage.groupedNotice')}` : count
    }
  },
  watch: {
    '$route.fullPath': 'onRouteChange',
    '$route' (to, from) {
      if (to.meta.heritagePage !== from.meta.heritagePage || to.params.id !== from.params.id) {
        this.mode = ['inventory', 'location'].includes(to.meta.heritagePage) ? 'grid' : 'list'
        this.grouping = 'list'
      }
    },
    search () { this.visibleCount = PAGE_SIZE },
    sortDirection () { this.visibleCount = PAGE_SIZE },
    visibleGroups () { this.fetchVisibleImages() },
    mode () { this.fetchVisibleImages() }
  },
  created () {
    this.load()
    this.loadCover()
  },
  beforeDestroy () {
    ++this.requestVersion
    if (this.controller) this.controller.abort()
    if (this.coverController) this.coverController.abort()
  },
  methods: {
    onRouteChange () {
      this.load()
    },
    changeGrouping (grouping) {
      this.grouping = grouping
      this.visibleCount = PAGE_SIZE
    },
    changeSort (action) {
      if (action === 'reverse') this.sortDirection *= -1
      else if (action === 'alphabetical' || action === 'clear') this.sortDirection = 1
    },
    portalLink (page) {
      return { name: `heritage-${page}`, query: this.languageQuery }
    },
    itemLink (item) {
      if (this.page === 'locations') {
        return { name: 'heritage-location', params: { id: item.id }, query: this.languageQuery }
      }
      if (this.page === 'inventories') {
        return { name: 'heritage-inventory', params: { id: item.id }, query: this.languageQuery }
      }
      return {
        name: 'heritage-topic',
        params: { wikidata: item.id },
        query: { ...this.languageQuery, from: this.$route.fullPath }
      }
    },
    cacheKey () {
      const prefix = this.page === 'inventories' ? 'page-inventories-v5'
        : this.page === 'inventory' ? 'page-inventory-v2'
          : ['locations', 'location'].includes(this.page) ? 'page-locations-v4'
            : this.page === 'unesco' ? 'page-unesco-v2' : 'page'
      return `${prefix}:${JSON.stringify([this.page, this.$route.params.id || '', this.language])}`
    },
    refresh () {
      removeHeritageCache(this.cacheKey())
      return this.load()
    },
    async loadCover () {
      this.coverController = new AbortController()
      try {
        const files = this.page === 'home' ? ENTRANCES.map(entrance => entrance.file) : [COVER_FILE]
        const images = {}
        const missing = files.filter(file => {
          const cached = readHeritageCache(`cover:${file}`)
          if (cached && typeof cached.url === 'string' && typeof cached.source === 'string' &&
              typeof cached.author === 'string' && typeof cached.license === 'string') {
            images[file] = cached
            return false
          }
          return true
        })
        if (missing.length) {
          const loaded = await loadImages(missing, this.coverController.signal, 1600)
          if (this.coverController.signal.aborted) return
          Object.assign(images, loaded)
          Object.entries(loaded).forEach(([file, image]) => writeHeritageCache(`cover:${file}`, image))
        }
        this.entranceImages = images
        if (!images[COVER_FILE]) {
          this.coverError = this.$t('LivingHeritage.coverImageMissing')
          return
        }
        this.cover = images[COVER_FILE]
        if (files.some(file => !images[file])) this.coverError = this.$t('LivingHeritage.entranceImagesUnavailable')
      } catch (error) {
        if (error.name !== 'AbortError') this.coverError = this.$t('LivingHeritage.coverImageFailed', { error: error.message })
      }
    },
    async load () {
      if (this.controller) this.controller.abort()
      this.controller = new AbortController()
      const version = ++this.requestVersion
      this.items = []
      this.groups = []
      this.images = {}
      this.imageFilesRequested = []
      this.expectedCount = 0
      this.collectionLabel = ''
      this.cached = false
      this.search = ''
      this.visibleCount = PAGE_SIZE
      this.error = ''
      this.warnings = []
      this.imageError = ''
      if (this.page === 'home') {
        this.loading = false
        return
      }
      const key = this.cacheKey()
      const cached = readHeritageCache(key)
      if (cached && Array.isArray(cached.items) && Array.isArray(cached.groups) &&
          typeof cached.label === 'string' && cached.images && typeof cached.images === 'object' && !Array.isArray(cached.images)) {
        this.items = cached.items
        this.groups = cached.groups
        this.collectionLabel = cached.label
        this.images = cached.images
        this.imageFilesRequested = Object.keys(cached.images)
        this.cached = true
        this.loading = false
        return
      }
      if (cached !== null) {
        console.warn('Living Heritage cache contained an invalid page; loading it again.')
        removeHeritageCache(key)
      }
      this.loading = true
      try {
        let result
        if (this.page === 'locations') {
          result = await loadLocations(this.language, this.controller.signal, (items, total) => {
            if (version === this.requestVersion) {
              this.items = items
              this.expectedCount = total
            }
          })
        } else if (this.page === 'inventories') {
          result = await loadInventories(this.language, this.controller.signal, (items, total) => {
            if (version === this.requestVersion) {
              this.items = items
              this.groups = groupInventories(items, {})
              this.expectedCount = total
            }
          })
        } else {
          result = await loadCollection(this.page, this.$route.params.id, this.language, this.controller.signal, (items, total) => {
            if (version === this.requestVersion) {
              this.items = items
              this.expectedCount = total
            }
          })
        }
        if (version !== this.requestVersion) return
        this.items = result.items
        this.groups = result.groups || []
        this.collectionLabel = result.label || ''
        this.warnings = [...new Set(result.warnings)]
        if (!this.warnings.length) {
          writeHeritageCache(key, {
            items: this.items,
            groups: this.groups,
            label: this.collectionLabel,
            images: this.images
          })
        }
      } catch (error) {
        if (version !== this.requestVersion || error.name === 'AbortError') return
        this.error = error.message
      } finally {
        if (version === this.requestVersion) this.loading = false
      }
    },
    showMore () { this.visibleCount += PAGE_SIZE },
    showAll () { this.visibleCount = Infinity },
    async fetchVisibleImages () {
      if (!this.controller) return
      const filesForGroups = this.page === 'locations'
        ? this.visibleGroups.map(group => group.flagFile)
        : this.visibleGroups.flatMap(group => group.items.map(item => item.imageFile))
      const version = this.requestVersion
      const key = this.cacheKey()
      let files = []
      try {
        files = [...new Set(filesForGroups
          .filter(file => file && !this.imageFilesRequested.includes(file)))]
        if (!files.length) return
        this.imageFilesRequested.push(...files)
        const images = this.page === 'locations'
          ? await loadImages(files, this.controller.signal, 80)
          : await loadImages(files, this.controller.signal)
        if (version !== this.requestVersion) return
        this.images = { ...this.images, ...images }
        const cached = readHeritageCache(key)
        if (cached) writeHeritageCache(key, { ...cached, images: this.images })
        if (files.some(file => !images[file])) this.imageError = this.$t('LivingHeritage.imagesUnavailable')
      } catch (error) {
        if (version !== this.requestVersion || error.name === 'AbortError') return
        this.imageFilesRequested = this.imageFilesRequested.filter(file => !files.includes(file))
        this.imageError = this.$t('LivingHeritage.imagesFailed', { error: error.message })
      }
    },
    retryImages () {
      this.imageError = ''
      this.imageFilesRequested = this.imageFilesRequested.filter(file => this.images[file])
      this.fetchVisibleImages()
    }
  }
}
</script>

<style scoped>
.portal-home { min-height: 100vh; min-height: 100svh; display: flex; flex-direction: column; }
.portal-nav { display: flex; flex-wrap: wrap; gap: 1.2em; padding: 12px 20px; background: rgba(255, 255, 255, 0.92); }
.portal-hero { position: relative; min-height: max(420px, calc(var(--site-chrome-height) + 130px)); background: var(--main-dark); color: white; }
.portal-home .portal-hero { flex: 1 1 auto; min-height: max(clamp(150px, 25vh, 320px), calc(var(--site-chrome-height) + 100px)); }
.portal-cover { position: absolute; width: 100%; height: 100%; object-fit: cover; }
.portal-hero .titlebox { position: static; margin: 20px; }
.portal-hero h1, .portal-hero p { margin: 0; }
.portal-hero .title { font-size: clamp(1.75rem, 5vw, 3.5rem); }
.portal-hero .subtitle { font-size: clamp(1rem, 2.4vw, 1.7rem); }
.portal-cover-credit { margin: 4px 20px; font-size: 0.8em; }
.portal-content { max-width: 1200px; margin: auto; padding: 20px; }
.portal-home .portal-content { box-sizing: border-box; flex: 0 0 auto; width: 100%; }
.portal-content > p:first-child { margin-top: 0; }
.portal-entrances { --color-blend-image-opacity: 0.6; display: flex; flex-wrap: wrap; gap: 20px; }
.portal-entrance { position: relative; flex: 1 1 220px; min-width: 0; }
.portal-entrance > a { position: relative; display: flex; align-items: flex-end; box-sizing: border-box; min-height: clamp(110px, 21vh, 220px); padding: 15px; overflow: hidden; isolation: isolate; color: white; }
.portal-entrance-locations > a { background: var(--main-green); }
.portal-entrance-inventories > a { background: var(--main-orange); }
.portal-entrance-unesco > a { background: var(--main-purple); }
.portal-entrance img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; filter: grayscale(100%) brightness(1.5); mix-blend-mode: multiply; opacity: var(--color-blend-image-opacity); }
.portal-entrance > a::after { content: ''; position: absolute; inset: 0; background: linear-gradient(transparent, rgba(0, 0, 0, 0.65)); pointer-events: none; }
.portal-entrance-text { position: relative; z-index: 1; }
.portal-entrance-text h2, .portal-entrance-text p { margin: 0; }
.portal-entrance-text p { margin-top: 5px; }
.portal-error { color: #a00000; }
@media (max-width: 720px) {
  .portal-home .portal-entrances { gap: 8px; }
  .portal-home .portal-entrance > a { min-height: clamp(80px, 11vh, 110px); padding: 10px 15px; }
  .portal-home .portal-entrance-text h2 { font-size: 1.2rem; }
}
@media (max-width: 480px) and (max-height: 700px) {
  .portal-home .portal-nav { gap: 0.3em 0.8em; padding: 8px 12px; font-size: 0.85rem; }
  .portal-home .portal-hero { min-height: calc(var(--site-chrome-height) + 90px); }
  .portal-home .portal-hero .titlebox { margin: 10px 15px; }
  .portal-home .portal-hero .title { font-size: 1.45rem; }
  .portal-home .portal-hero .subtitle { font-size: 0.9rem; }
  .portal-home .portal-content { padding: 12px; }
  .portal-home .portal-content > p { font-size: 0.85rem; line-height: 1.35; margin-bottom: 8px; }
  .portal-home .portal-entrances { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .portal-home .portal-entrance > a { min-height: 100px; padding: 8px 6px; }
  .portal-home .portal-entrance-text { overflow-wrap: anywhere; }
  .portal-home .portal-entrance-text h2 { font-size: 0.85rem; }
  .portal-home .portal-entrance-text p { font-size: 0.7rem; line-height: 1.2; }
}
</style>
