<template>
  <details class="image-credit">
    <summary :aria-label="$t('LivingHeritage.imageCredit')">i</summary>
    <div class="image-credit-popup">
      <a :href="image.source" target="_blank" rel="noopener noreferrer">{{ image.author }} · {{ image.license }}</a>
    </div>
  </details>
</template>

<script>
export default {
  name: 'ImageCredit',
  props: {
    image: { type: Object, required: true }
  }
}
</script>

<style scoped>
.image-credit { position: absolute; top: 0; right: 0; z-index: 2; }
.image-credit[open] { z-index: 3; }
summary { position: relative; display: flex; justify-content: center; align-items: center; width: 32px; height: 32px; background: transparent; color: white; cursor: pointer; font-size: 10px; font-weight: bold; line-height: 1; list-style: none; }
summary::before { content: ''; position: absolute; width: 14px; height: 14px; box-sizing: border-box; border: 1px solid white; border-radius: 50%; }
summary::-webkit-details-marker { display: none; }
summary:focus-visible { outline: 2px solid white; outline-offset: -2px; }
.image-credit-popup { position: absolute; top: 34px; right: 0; width: max-content; max-width: min(240px, calc(100vw - 32px)); padding: 5px 7px; background: black; color: white; font-size: 0.85rem; line-height: 1.2; overflow-wrap: anywhere; }
.image-credit-popup::before { content: ''; position: absolute; bottom: 100%; right: 11px; border: 5px solid transparent; border-bottom-color: black; }
.image-credit-popup a { color: white; text-decoration: underline; }
</style>
