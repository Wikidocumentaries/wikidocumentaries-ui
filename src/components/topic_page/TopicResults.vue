<template>
  <div v-if="mode === viewModes.GALLERY" class="gallery">
    <router-link
      v-for="item in items"
      :key="item.id"
      tag="div"
      :to="itemUrl(item[entityKey].value)"
      class="gallery-item"
    >
      <img v-if="!placeholder || item.image" :src="imageUrl(item.image)" class="gallery-image">
      <div v-else class="noimage"></div>
      <slot name="gallery" :item="item"></slot>
    </router-link>
  </div>
  <div v-else-if="mode === viewModes.LIST" class="list">
    <template v-if="listRouter">
      <router-link
        v-for="item in items"
        :key="item.id"
        tag="div"
        :to="itemUrl(item[entityKey].value)"
        class="listrow listblock"
      >
        <slot name="list" :item="item"></slot>
      </router-link>
    </template>
    <template v-else>
      <div v-for="item in items" :key="item.id" class="listrow">
        <a :href="itemUrl(item[entityKey].value)">
          <slot name="list" :item="item"></slot>
        </a>
      </div>
    </template>
  </div>
  <div v-else-if="mode === viewModes.MAP">
    <slot name="map"></slot>
  </div>
</template>

<script>
import { VIEW_MODES } from '@/common/viewModes'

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
  }
}
</script>
