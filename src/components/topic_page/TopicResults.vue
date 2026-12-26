<template>
  <div v-if="mode === viewModes.GALLERY" class="gallery">
    <template v-if="$scopedSlots['gallery-overlay']">
      <div v-for="item in items" :key="item.id" class="gallery-item">
        <router-link :to="contextUrl(item[entityKey].value)" :aria-label="item.label" class="topic-result-link">
          <img v-if="!placeholder || item.image" :src="imageUrl(item.image)" class="gallery-image" alt="" loading="lazy">
          <div v-else class="noimage"></div>
        </router-link>
        <slot name="gallery" :item="item"></slot>
        <slot name="gallery-overlay" :item="item"></slot>
      </div>
    </template>
    <template v-else>
      <router-link
        v-for="item in items"
        :key="item.id"
        tag="div"
        :to="contextUrl(item[entityKey].value)"
        class="gallery-item"
      >
        <img v-if="!placeholder || item.image" :src="imageUrl(item.image)" class="gallery-image">
        <div v-else class="noimage"></div>
        <slot name="gallery" :item="item"></slot>
      </router-link>
    </template>
  </div>
  <div v-else-if="mode === viewModes.LIST" class="list">
    <template v-if="listRouter">
      <router-link
        v-for="item in items"
        :key="item.id"
        tag="div"
        :to="contextUrl(item[entityKey].value)"
        class="listrow listblock"
      >
        <slot name="list" :item="item"></slot>
      </router-link>
    </template>
    <template v-else>
      <div v-for="item in items" :key="item.id" class="listrow">
        <slot name="list-before" :item="item"></slot>
        <a :href="contextUrl(item[entityKey].value)">
          <slot name="list" :item="item"></slot>
        </a>
        <slot name="list-after" :item="item"></slot>
      </div>
    </template>
  </div>
  <div v-else-if="mode === viewModes.MAP">
    <slot name="map"></slot>
  </div>
</template>

<script>
import { VIEW_MODES } from '@/common/viewModes'
import { withPortalContext } from '@/common/portalNavigation'

export default {
  name: 'TopicResults',
  data () {
    return { viewModes: VIEW_MODES }
  },
  props: {
    items: { type: Array, required: true },
    mode: { type: Number, required: true },
    entityKey: { type: String, required: true },
    itemUrl: { type: Function, required: true },
    imageUrl: { type: Function, required: true },
    placeholder: { type: Boolean, default: false },
    listRouter: { type: Boolean, default: false }
  },
  methods: {
    contextUrl (value) {
      return withPortalContext(this.itemUrl(value), this.$route)
    }
  }
}
</script>

<style scoped>
.topic-result-link { display: block; height: 100%; }
.topic-result-link:hover { box-shadow: none; }
.topic-result-link > img { height: 100%; max-width: 400px; object-fit: cover; background: white; }
.topic-result-link > .noimage { width: 150px; height: 100%; }
</style>
