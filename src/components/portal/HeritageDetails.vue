<template>
  <div class="heritage-details">
    <div v-if="item.inventories.length">
      {{ $t('LivingHeritage.inventories') }}:
      <span v-for="(inventory, index) in item.inventories" :key="inventory.key">
        <span v-if="index">, </span><a :href="inventory.source" target="_blank" rel="noopener noreferrer">{{ inventory.label }}</a><span v-if="inventory.countries.length"> ({{ inventory.countries.join(', ') }})</span>
      </span>
    </div>
    <div v-if="item.places.length">
      {{ $t('LivingHeritage.places') }}:
      <span v-for="(place, index) in item.places" :key="place.id">
        <span v-if="index">, </span><router-link :to="{ name: 'heritage-location', params: { id: place.id }, query: languageQuery }">{{ place.label }}</router-link>
      </span>
    </div>
    <div v-if="showTypes && item.types && item.types.length">
      {{ $t('LivingHeritage.types') }}:
      <span v-for="(type, index) in item.types" :key="type.id">
        <span v-if="index">, </span><router-link :to="itemLink(type)">{{ type.label }}</router-link>
      </span>
    </div>
  </div>
</template>

<script>
export default {
  name: 'HeritageDetails',
  props: {
    item: { type: Object, required: true },
    languageQuery: { type: Object, required: true },
    showTypes: { type: Boolean, default: false },
    itemLink: { type: Function, required: true }
  }
}
</script>
