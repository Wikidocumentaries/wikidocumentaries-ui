<template>
  <div ref="container" class="basemap"></div>
</template>

<script>
import mapboxgl from 'mapbox-gl'
import bbox from '@turf/bbox'
import { geometryCollection, geometry } from '@turf/helpers'
import { MAPBOX_AT } from '@/common/tokens'

export default {
  name: 'TopicResultsMap',
  props: {
    items: { type: Array, required: true },
    center: { type: Array, required: true },
    popupHtml: { type: Function, required: true },
    fitPadding: { type: [Number, Object], default: null }
  },
  mounted () {
    mapboxgl.accessToken = MAPBOX_AT
    this.map = new mapboxgl.Map({
      container: this.$refs.container,
      style: 'mapbox://styles/mapbox/streets-v11',
      center: this.center,
      zoom: 12
    })
    const points = []
    this.items.forEach(item => {
      if (!item.coordinates) return
      const match = /^Point\(\s*(\S+)\s+(\S+)\s*\)$/i.exec(item.coordinates)
      const coordinates = match && [Number(match[1]), Number(match[2])]
      if (!coordinates || !coordinates.every(Number.isFinite)) {
        console.warn('Invalid map coordinates:', item.coordinates)
        return
      }
      points.push(geometry('Point', coordinates))
      new mapboxgl.Marker()
        .setLngLat(coordinates)
        .setPopup(new mapboxgl.Popup().setMaxWidth('300px').setHTML(this.popupHtml(item)))
        .addTo(this.map)
    })
    if (this.fitPadding !== null && points.length) {
      this.map.fitBounds(bbox(geometryCollection(points)), { padding: this.fitPadding, maxZoom: 19 })
    }
  },
  beforeDestroy () {
    if (this.map) this.map.remove()
  }
}
</script>

<style scoped>
.basemap {
  width: 100%;
  height: 40vh;
}
</style>
