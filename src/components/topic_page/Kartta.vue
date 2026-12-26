<template>
<div v-if="lat != null && lon != null">
  <div class="gallery-component">
    <div class="toolbar">
      <h1 class="header-title">{{ $t('topic_page.TopicMap.headerTitle') }}</h1>
      <HeaderLink
        class="toolbar-item"
        :tooltip="$t('topic_page.TopicMap.extLink.menuTooltip')"
        :link="osmURL"
        icon="wikiglyph-new-window"
        v-show="osmElements != undefined"
      ></HeaderLink>
    </div>
      <div ref="mapContainer" id="mapContainer" class="basemap"></div>
  </div>
</div>
</template>

<script>
import { withPortalContext } from '@/common/portalNavigation'
import HeaderLink from "@/components/HeaderLink";
import maplibregl from 'maplibre-gl'
import { createBaseMapStyle } from '@/common/baseMapStyle'
import bbox from '@turf/bbox'
import { geometryCollection, geometry } from '@turf/helpers'

export default {
  name: 'Kartta',
  components: {
    HeaderLink
  },
  data () {
    return {
      osmElements: [],
      lon: this.$store.state.wikidocumentaries.wikidata.geo.lon,
      lat: this.$store.state.wikidocumentaries.wikidata.geo.lat,
      zoom: 12
    }
  },
  mounted () {
    const lat = this.lat
    const lon = this.lon
    if (lat == null || lon == null) return
    const wikidataId = this.$store.state.wikidocumentaries.wikidataId

    const kartta = new maplibregl.Map({
      container: this.$refs.mapContainer,
      style: createBaseMapStyle(),
      center: [lon, lat],
      zoom: 12,
      attributionControl: false
    })
    this.map = kartta
    kartta.addControl(new maplibregl.AttributionControl({ compact: false }))

    kartta.scrollZoom.disable()
    kartta.on('click', function (e) {
      kartta.scrollZoom.enable()
    })

    kartta.addControl(new maplibregl.NavigationControl())

    new maplibregl.Marker()
      .setLngLat([lon, lat])
      .addTo(kartta)

    kartta.on('load', () => {
      // Request for Wikidata linked shape from OpenStreetMap data
      return fetch(`https://osm.wikidata.link/tagged/api/item/${wikidataId}?geojson=1`)
        .then(response => {
          if (!response.ok) throw new Error('OSM shape request failed: ' + response.status)
          return response.json()
        })
        .then(data => {
          if (this.map !== kartta) return
          this.osmElements = data.osm;
/*           console.log(this.osmElements); */

          // Gather the geometries of the OSM elements into a collection
          const geojson = {
            type: "GeometryCollection",
            geometries: data.osm.map((element) => element.geojson)
          }

          kartta.addSource('osmshape', {
            type: 'geojson',
            data: geojson
          })

          // Draw outlines of osm geometries below any label layers
          kartta.addLayer({
            'id': 'osmlayer-line',
            'type': 'line',
            'source': 'osmshape',
            'layout': {
              'line-cap': 'round'
            },
            'paint': {
              'line-color': '#ce492a',
              'line-width': [
                'interpolate',
                ['linear'],
                ['zoom'],
                10,
                2,
                16,
                4
              ],
              'line-opacity': 1
            }
          })

          // Draw fills of polygon osm geometries below any label layers
          kartta.addLayer({
            'id': 'osmlayer-fill',
            'type': 'fill',
            'source': 'osmshape',
            'layout': {},
            'paint': {
              'fill-color': '#ffd76e',
              'fill-opacity': 0.2
            },
            'filter': ["in", "Polygon", ["geometry-type"]],
          })

          // Fit map to shape if available
          if (geojson.geometries.length) {
            const wikidataPoint = geometry('Point', [lon, lat])
            const bounds = bbox(geometryCollection([geojson, wikidataPoint]))
            kartta.fitBounds(bounds, {
              padding: {top: 50, bottom:20, left: 50, right: 50},
              maxZoom: 19
            })
            this.lon = kartta.getCenter().lng.toFixed(4);
            this.lat = kartta.getCenter().lat.toFixed(4);
            this.zoom = kartta.getZoom().toFixed(2);
          }
        })
        .catch(error => console.error('Could not load OSM shapes:', error))
    })
  },
  beforeDestroy () {
    if (this.map) {
      this.map.remove()
      this.map = null
    }
  },
  methods: {
    fitTitle (title) {
      var newTitle = title
      return newTitle
    },
    navigate (target) {
      this.$router.push({ target })
    },
    getItemURL (value) {
      return withPortalContext('/' + value + '?language=' + this.$i18n.locale, this.$route)
    },
    getImageLink (value) {
      return value.replace(/\s/g, _) + '?width=500'
    }
  },
  computed: {
    wikidocumentaries () {
      return this.$store.state.wikidocumentaries
    },
    osmURL () {
      if (
        this.osmElements != undefined
      ) {
        return (
          "https://www.openstreetmap.org/#map=" + this.zoom + "/" + this.lat + "/" + this.lon
        );
      } else {
        return null;
      }
    }
  }
}
</script>
<style scoped>
.basemap {
  width: 100%;
  height: 50vh;
}
</style>
