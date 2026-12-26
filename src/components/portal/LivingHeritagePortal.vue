<template>
  <div :class="{ 'portal-home': page === 'home' }">
    <MainToolbar />
    <nav class="portal-nav" aria-label="Living Heritage Box">
      <router-link :to="portalLink('home')">Living Heritage Box</router-link>
      <router-link :to="portalLink('locations')">{{ $t('LivingHeritage.locations') }}</router-link>
      <router-link :to="portalLink('inventories')">{{ $t('LivingHeritage.inventories') }}</router-link>
      <router-link :to="portalLink('unesco')">{{ $t('LivingHeritage.unesco') }}</router-link>
      <router-link :to="{ path: '/', query: languageQuery }">Wikidocumentaries</router-link>
    </nav>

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
        :mode.sync="mode"
        :search.sync="search"
        :status="status"
        :error="error"
        :warnings="warnings"
        :image-error="imageError"
        :is-collection="isCollection"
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
        @retry="load"
        @retry-images="retryImages"
        @show-more="showMore"
        @show-all="showAll"
      />
    </main>
  </div>
</template>

<script>
import MainToolbar from '@/components/menu/MainToolbar'
import ImageCredit from '@/components/portal/ImageCredit'
import HeritageListing from '@/components/portal/HeritageListing'
import { loadLocations, loadInventories, loadCollection, loadImages, loadImageFiles, groupInventories, groupByValues } from '@/common/livingHeritage'

const PAGE_SIZE = 24
const COVER_FILE = 'Young Iriabos in traditional attire at Agiri Festival Bille Kingdom Rivers State Nigeria 2026 6.jpg'
const ENTRANCES = [
  { page: 'locations', file: 'Lavash Bakers (1).jpg' },
  { page: 'inventories', file: 'Buenos Aires - Classic tango dance ballroom - 6334.jpg' },
  { page: 'unesco', file: COVER_FILE }
]

export default {
  name: 'LivingHeritagePortal',
  components: { MainToolbar, ImageCredit, HeritageListing },
  data () {
    return {
      items: [],
      groups: [],
      collectionLabel: '',
      loading: false,
      error: '',
      warnings: [],
      imageError: '',
      images: {},
      imageFilesRequested: [],
      imageIdsRequested: [],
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
      if (this.page === 'home') return 'Living Heritage Box'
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
        groups = this.groups
      } else if (this.page === 'locations' || this.page === 'unesco') {
        const ready = this.items.filter(item => !item.groupingPending && !item.classificationUnavailable)
        const byLocations = this.page === 'locations'
        const valuesFor = byLocations
          ? item => item.state ? [item.state] : []
          : item => (this.grouping === 'country' ? item.countries : this.grouping === 'year' ? item.inscriptionYears : item.unescoLists) || []
        const missing = byLocations ? 'otherPlaces'
          : this.grouping === 'country' ? 'noInscriptionCountry'
            : this.grouping === 'year' ? 'noInscriptionYear' : 'noUnescoList'
        groups = groupByValues(ready, valuesFor, this.$t(`LivingHeritage.${missing}`))
        const unavailable = this.items.filter(item => item.classificationUnavailable || (!this.loading && item.groupingPending))
        const pending = this.items.filter(item => this.loading && item.groupingPending && !item.classificationUnavailable)
        if (unavailable.length) groups.push({ id: 'unavailable', label: this.$t('LivingHeritage.classificationUnavailable'), items: unavailable })
        if (pending.length) groups.push({ id: 'pending', label: this.$t('LivingHeritage.groupingPending'), items: pending })
      } else {
        groups = [{ id: 'results', label: '', items: this.items }]
      }
      const filtered = groups.map(group => ({
        ...group,
        items: group.items.filter(item => [item.id, item.label, item.description, group.label]
          .some(value => value && value.toLocaleLowerCase().includes(term)))
          .sort((a, b) => this.sortDirection * a.label.localeCompare(b.label))
      })).filter(group => group.items.length)
      if (!['inventories', 'locations', 'unesco'].includes(this.page)) return filtered
      const isSortableGroup = group => /^Q[1-9]\d*$/.test(group.id) ||
        (this.page === 'unesco' && this.grouping === 'year' && /^\d{4}$/.test(group.id))
      const countryGroups = filtered.filter(isSortableGroup)
        .sort((a, b) => this.sortDirection * a.label.localeCompare(b.label))
      let countryIndex = 0
      return filtered.map(group => isSortableGroup(group) ? countryGroups[countryIndex++] : group)
    },
    filteredCount () { return this.filteredGroups.reduce((count, group) => count + group.items.length, 0) },
    visibleGroups () {
      let remaining = this.visibleCount
      return this.filteredGroups.map(group => {
        const items = group.items.slice(0, remaining)
        remaining -= items.length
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
    '$route.fullPath': 'load',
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
    async loadCover () {
      this.coverController = new AbortController()
      try {
        const files = this.page === 'home' ? ENTRANCES.map(entrance => entrance.file) : [COVER_FILE]
        const images = await loadImages(files, this.coverController.signal, 1600)
        this.entranceImages = images
        if (!images[COVER_FILE]) throw new Error('Image or attribution details are unavailable')
        this.cover = images[COVER_FILE]
        if (files.some(file => !images[file])) this.coverError = 'Some entrance images or their attribution details are unavailable.'
      } catch (error) {
        if (error.name !== 'AbortError') this.coverError = `Cover image unavailable: ${error.message}`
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
      this.imageIdsRequested = []
      this.expectedCount = 0
      this.collectionLabel = ''
      this.search = ''
      this.visibleCount = PAGE_SIZE
      this.error = ''
      this.warnings = []
      this.imageError = ''
      if (this.page === 'home') return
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
      const items = this.visibleGroups.flatMap(group => group.items)
      const ids = this.page === 'locations'
        ? [...new Set(items.map(item => item.id).filter(id => !this.imageIdsRequested.includes(id)))] : []
      const version = this.requestVersion
      let files = []
      try {
        if (ids.length) {
          this.imageIdsRequested.push(...ids)
          const filesById = await loadImageFiles(ids, this.controller.signal)
          if (version !== this.requestVersion) return
          this.items.forEach(item => {
            if (Object.prototype.hasOwnProperty.call(filesById, item.id)) item.imageFile = filesById[item.id]
          })
        }
        files = [...new Set(items.map(item => item.imageFile)
          .filter(file => file && !this.imageFilesRequested.includes(file)))]
        if (!files.length) return
        this.imageFilesRequested.push(...files)
        const images = await loadImages(files, this.controller.signal)
        if (version !== this.requestVersion) return
        this.images = { ...this.images, ...images }
        if (files.some(file => !images[file])) this.imageError = 'Some images or their attribution details are unavailable.'
      } catch (error) {
        if (version !== this.requestVersion || error.name === 'AbortError') return
        this.imageIdsRequested = this.imageIdsRequested.filter(id => !ids.includes(id))
        this.imageFilesRequested = this.imageFilesRequested.filter(file => !files.includes(file))
        this.imageError = `Images could not be loaded: ${error.message}`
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
.portal-nav { display: flex; flex-wrap: wrap; gap: 1.2em; padding: 12px 20px; background: var(--main-modal-color); }
.portal-hero { position: relative; min-height: 420px; background: var(--main-dark); color: white; }
.portal-home .portal-hero { flex: 1 1 auto; min-height: clamp(150px, 25vh, 320px); }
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
  .portal-home .portal-hero { min-height: 110px; }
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
