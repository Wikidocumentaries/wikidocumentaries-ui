<template>
  <a class="wikidata-link" :href="'https://www.wikidata.org/wiki/' + item.id" :aria-label="$t('LivingHeritage.viewWikidata') + ': ' + item.label" :title="$t('LivingHeritage.viewWikidata')" target="_blank" rel="noopener noreferrer">
    <svg viewBox="0 0 32 18" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M2.5 1h1v16h-1zm2 0h3v16h-3zm4 0h3v16h-3z M12.5 1h1v16h-1zm2 0h1v16h-1zm12 0h1v16h-1zm2 0h1v16h-1z M16.5 1h3v16h-3zm4 0h1v16h-1zm2 0h3v16h-3z" />
    </svg>
  </a>
</template>

<script>
export default {
  name: 'WikidataLink',
  props: {
    item: { type: Object, required: true }
  }
}
</script>

<style scoped>
.wikidata-link, .wikidata-link:hover { color: var(--main-link-color); text-decoration: none; box-shadow: none; }
.wikidata-link:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
svg { width: 1.2em; height: 0.8em; vertical-align: -0.1em; }
</style>
