<template>
  <section class="gallery-component">
    <div class="toolbar">
      <h2 class="header-title">{{ heading }}</h2>
      <ToolbarMenu icon="wikiglyph-magnifying-glass" :tooltip="$t('LivingHeritage.search')" :items="[]" :dismiss-on-mouse-leave="false">
        <div slot="menu-title">{{ $t('LivingHeritage.search') }}</div>
        <div slot="custom-menu-item" class="search-popup">
          <label>
            <span class="visually-hidden">{{ $t('LivingHeritage.search') }}</span>
            <input type="search" :value="search" @input="$emit('update:search', $event.target.value)">
          </label>
        </div>
      </ToolbarMenu>
      <DisplayMenu card-grid @doDisplayChange="changeDisplay" />
      <ToolbarMenu icon="wikiglyph-sort" :tooltip="$t('menus.sortMenu.tooltip')" :items="sortItems" @doMenuItemAction="changeSort">
        <div slot="menu-title">{{ $t('menus.sortMenu.title') }}</div>
      </ToolbarMenu>
      <ToolbarMenu v-if="groupingMenu" icon="wikiglyph-list-bullet" :tooltip="$t('LivingHeritage.groupBy')" :items="groupItems" @doMenuItemAction="changeGrouping">
        <div slot="menu-title">{{ $t('LivingHeritage.groupBy') }}: {{ $t(groupItems.find(item => item.id === grouping).text) }}</div>
      </ToolbarMenu>
    </div>
    <div class="intro">
      <p>{{ $t('LivingHeritage.notice') }}</p>
      <p v-if="groupingNotice">{{ groupingNotice }}</p>
      <p role="status">{{ status }}</p>
      <div v-if="error" class="portal-error" role="alert">
        {{ error }} <button type="button" @click="$emit('retry')">{{ $t('LivingHeritage.retry') }}</button>
      </div>
      <p v-for="warning in warnings" :key="warning" class="portal-error" role="status">{{ warning }}</p>
      <p v-if="imageError" class="portal-error" role="status">{{ imageError }} <button type="button" @click="$emit('retry-images')">{{ $t('LivingHeritage.retry') }}</button></p>
    </div>
    <div :class="{ 'listing-groups-columns': groupedDirectory && mode === 'list' }">
      <section v-for="group in resultGroups" :key="group.id" class="listing-group">
        <h3 v-if="group.label">{{ group.label }}</h3>
        <div v-if="mode === 'grid'" class="heritage-grid">
          <article v-for="item in group.items" :key="item.id" class="heritage-card">
            <div v-if="item.image" class="heritage-card-image">
              <router-link :to="itemLink(item)" :aria-label="item.label">
                <img :src="item.image" alt="" loading="lazy">
                <h4 class="thumb-image-info gallery-title heritage-image-title">{{ item.label }}</h4>
              </router-link>
              <ImageCredit v-if="images[item.imageFile]" :image="images[item.imageFile]" />
            </div>
            <div class="heritage-card-body">
              <h4 v-if="!item.image"><router-link :to="itemLink(item)">{{ item.label }}</router-link></h4>
              <p v-if="item.description">{{ item.description }}</p>
              <HeritageDetails v-if="isCollection" :item="item" :language-query="languageQuery" :item-link="itemLink" show-types />
              <a class="heritage-card-footer" :href="'https://www.wikidata.org/wiki/' + item.id" target="_blank" rel="noopener noreferrer">{{ $t('LivingHeritage.viewWikidata') }} ↗</a>
            </div>
          </article>
        </div>
        <TopicResults v-else class="heritage-results" :items="group.items" :mode="viewMode" entity-key="entity" :item-url="itemUrl" :image-url="imageUrl" placeholder>
          <template slot="gallery" slot-scope="{ item }">
            <div :class="item.image ? 'thumb-image-info' : 'thumb-image-info-plain'">
              <div class="gallery-title"><a :href="itemUrl(item.id)">{{ item.label }}</a></div>
              <div class="thumb-credit">{{ item.description }}</div>
            </div>
          </template>
          <template slot="gallery-overlay" slot-scope="{ item }">
            <ImageCredit v-if="images[item.imageFile]" :image="images[item.imageFile]" @click.native.stop @keydown.native.stop />
          </template>
          <template slot="list-before" slot-scope="{ item }">
            <div v-if="item.image" class="heritage-list-image">
              <router-link :to="itemLink(item)" :aria-label="item.label">
                <img :src="item.image" alt="" width="50" height="50" loading="lazy">
              </router-link>
            </div>
          </template>
          <template slot="list" slot-scope="{ item }">
            <b>{{ item.label }}</b><template v-if="item.description"> {{ simpleList ? listDescription(item.description) : item.description }}</template>
          </template>
          <template slot="list-after" slot-scope="{ item }">
            <span v-if="simpleList && item.countries && item.countries.length">{{ ' ' }}<i><span v-for="(country, index) in item.countries" :key="country.id">
                <span v-if="index">, </span><router-link :to="{ name: 'heritage-location', params: { id: country.id }, query: languageQuery }">{{ country.label }}</router-link>
              </span></i></span>
            <HeritageDetails v-else-if="isCollection && !simpleList" :item="item" :language-query="languageQuery" :item-link="itemLink" />
            {{ ' ' }}<a :href="'https://www.wikidata.org/wiki/' + item.id" :aria-label="$t('LivingHeritage.viewWikidata') + ': ' + item.label" target="_blank" rel="noopener noreferrer">{{ $t('LivingHeritage.viewWikidata') }} ↗</a>
          </template>
        </TopicResults>
      </section>
    </div>
    <div v-if="visibleCount < filteredCount" class="pagination-actions">
      <button type="button" @click="$emit('show-more')">{{ $t('LivingHeritage.showMore') }}</button>
      <button type="button" @click="$emit('show-all')">{{ $t('LivingHeritage.showAll') }}</button>
    </div>
  </section>
</template>

<script>
import DisplayMenu from '@/components/menu/DisplayMenu'
import ToolbarMenu from '@/components/menu/ToolbarMenu'
import TopicResults from '@/components/topic_page/TopicResults'
import ImageCredit from '@/components/portal/ImageCredit'
import HeritageDetails from '@/components/portal/HeritageDetails'
import { VIEW_MODES } from '@/common/viewModes'

export default {
  name: 'HeritageListing',
  components: { DisplayMenu, ToolbarMenu, TopicResults, ImageCredit, HeritageDetails },
  props: {
    heading: { type: String, required: true },
    groups: { type: Array, required: true },
    images: { type: Object, required: true },
    mode: { type: String, required: true },
    search: { type: String, required: true },
    status: { type: String, required: true },
    error: { type: String, required: true },
    warnings: { type: Array, required: true },
    imageError: { type: String, required: true },
    isCollection: { type: Boolean, required: true },
    groupedDirectory: { type: Boolean, default: false },
    groupingMenu: { type: Boolean, default: false },
    grouping: { type: String, default: 'list' },
    groupingNotice: { type: String, default: '' },
    simpleList: { type: Boolean, default: false },
    visibleCount: { type: Number, required: true },
    filteredCount: { type: Number, required: true },
    itemLink: { type: Function, required: true },
    languageQuery: { type: Object, required: true }
  },
  computed: {
    groupItems () {
      return [
        { id: 'list', text: 'LivingHeritage.groupByList' },
        { id: 'country', text: 'LivingHeritage.groupByCountry' },
        { id: 'year', text: 'LivingHeritage.groupByYear' }
      ]
    },
    sortItems () {
      return [
        { id: 'alphabetical', text: 'menus.sortMenu.optionAlpha' },
        { id: 'reverse', text: 'menus.sortMenu.optionRev' },
        { id: 'clear', text: 'menus.sortMenu.optionClear' }
      ]
    },
    viewMode () { return this.mode === 'gallery' ? VIEW_MODES.GALLERY : VIEW_MODES.LIST },
    resultGroups () {
      return this.groups.map(group => ({
        ...group,
        items: group.items.map(item => ({
          ...item,
          entity: { value: item.id },
          image: this.images[item.imageFile] && this.images[item.imageFile].url
        }))
      }))
    }
  },
  methods: {
    changeGrouping (item) { this.$emit('group', item.id) },
    changeSort (item) { this.$emit('sort', item.id) },
    changeDisplay (item) {
      const modes = { [VIEW_MODES.GALLERY]: 'gallery', [VIEW_MODES.LIST]: 'list', [VIEW_MODES.CARD_GRID]: 'grid' }
      this.$emit('update:mode', modes[item.id])
    },
    listDescription (description) {
      const text = description.trim()
      return text && !/[.!?…]$/.test(text) ? `${text}.` : text
    },
    itemUrl (id) { return this.$router.resolve(this.itemLink({ id })).href },
    imageUrl (url) { return url }
  }
}
</script>

<style scoped>
.search-popup { padding: 0 10px 10px; }
.search-popup input { box-sizing: border-box; width: min(250px, calc(100vw - 80px)); }
.visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.portal-error { color: #a00000; }
.listing-groups-columns { columns: 300px; column-gap: 0; }
.listing-groups-columns .listing-group { break-inside: avoid; display: flow-root; overflow-wrap: anywhere; }
.listing-group h3 { margin: 10px 20px; }
.pagination-actions { display: flex; flex-wrap: wrap; gap: 10px; margin: 10px 20px; }
.thumb-image-info a, .thumb-image-info-plain a { color: white; text-decoration: none; }
.thumb-image-info a:hover, .thumb-image-info-plain a:hover { color: white; box-shadow: none; }
.heritage-results >>> .listrow { display: flow-root; }
.heritage-list-image { position: relative; float: left; width: 50px; height: 50px; margin: 0 10px 5px 0; }
.heritage-list-image > a { display: block; height: 100%; }
.heritage-list-image > a:hover { box-shadow: none; }
.heritage-list-image img { display: block; width: 50px; height: 50px; object-fit: cover; }
.heritage-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr)); gap: 15px; padding: 0 20px; }
.heritage-card { min-width: 0; border: 1px solid var(--main-modal-color); background: white; }
.heritage-card-image { position: relative; height: 190px; background: var(--main-blue); isolation: isolate; }
.heritage-card-image > a { display: block; height: 100%; color: white; }
.heritage-card-image > a:hover { color: white; text-decoration: none; box-shadow: none; }
.heritage-card-image img { width: 100%; height: 100%; object-fit: cover; }
.heritage-card-image > a:hover img, .heritage-card-image > a:focus-visible img { filter: grayscale(100%) brightness(1.5); mix-blend-mode: multiply; opacity: var(--color-blend-image-opacity); }
.heritage-image-title { margin: 0; opacity: 1; overflow-wrap: anywhere; overflow-y: auto; }
.heritage-card-body { padding: 15px; overflow-wrap: anywhere; }
.heritage-card-body h4 { font-size: 1.2em; margin: 0 0 8px; }
.heritage-card-body p { margin: 0 0 10px; }
.heritage-card-footer { display: inline-block; margin-top: 12px; }
</style>
