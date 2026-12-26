<template>
  <div ref="container" class="basemap"></div>
</template>

<script>
import maplibregl from 'maplibre-gl'
import bbox from '@turf/bbox'
import { geometryCollection, geometry } from '@turf/helpers'
import { createBaseMapStyle } from '@/common/baseMapStyle'

export default {
  name: 'TopicResultsMap',
  props: {
    items: { type: Array, required: true },
    center: { type: Array, required: true },
    popupHtml: { type: Function, required: true },
    fitPadding: { type: [Number, Object], default: null }
  },
  mounted () {
    this.map = new maplibregl.Map({
      container: this.$refs.container,
      style: createBaseMapStyle(),
      center: this.center,
      zoom: 12,
      attributionControl: false
    })
    this.map.addControl(new maplibregl.AttributionControl({ compact: false }))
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
      new maplibregl.Marker()
        .setLngLat(coordinates)
        .setPopup(new maplibregl.Popup().setMaxWidth('300px').setHTML(this.popupHtml(item)))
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
