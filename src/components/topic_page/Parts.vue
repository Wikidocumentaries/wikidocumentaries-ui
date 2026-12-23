<template>
  <div v-if="results.length">
    <div class="gallery-component">
      <div class="toolbar">
        <h1 class="header-title">{{ $t('topic_page.Parts.headerTitle') }}</h1>
        <DisplayMenu @doDisplayChange="onDisplayChange"></DisplayMenu>
        <ToolbarMenu
          icon="wikiglyph-sort"
          :tooltip="$t('menus.sortMenu.tooltip')"
          :items="toolbarActionMenuItems"
          @doMenuItemAction="onDoMenuItemAction"
        >
          <div slot="menu-title">{{ $t('menus.sortMenu.title') }}</div>
        </ToolbarMenu>
      </div>
      <div class="intro">{{ $t('topic_page.Parts.intro') }}</div>
      <TopicResults :items="results" :mode="viewMode" entity-key="item" :item-url="getItemURL" :image-url="getImageLink">
        <template slot="gallery" slot-scope="{ item }">
          <div class="thumb-image-info">
            <div class="gallery-title">{{ item.item.label }}</div>
            <div class="thumb-credit">{{ item.item.description }}</div>
          </div>
          <!--div class="thumb-image-header"-->
          <div>
            <div class="left-align">
              <!--ImagesActionMenu></ImagesActionMenu-->
            </div>
            <div class="right-align">
              <!--ImagesRemoveMenu></ImagesRemoveMenu-->
            </div>
          </div>
        </template>
        <template slot="list" slot-scope="{ item }">
          <b>{{ item.item.label }}</b>
            {{ item.item.description}}
        </template>
        <TopicResultsMap v-if="viewMode === VIEW_MODES.MAP" slot="map"
          id="PartsMapContainer" :items="results"
          :center="[$store.state.wikidocumentaries.wikidata.geo.lon, $store.state.wikidocumentaries.wikidata.geo.lat]"
          :popup-html="mapPopup" :fit-padding="50" />
      </TopicResults>
    </div>
  </div>
</template>

<script>
import TopicResults from "@/components/topic_page/TopicResults";
import TopicResultsMap from "@/components/topic_page/TopicResultsMap";
import ToolbarMenu from "@/components/menu/ToolbarMenu";
import { selectTopicResults } from "@/common/topicResults";
import axios from "axios";
import wdk from "wikidata-sdk";
import DisplayMenu from "@/components/menu/ComponentViewModeMenu";
import { VIEW_MODES } from "@/common/viewModes";

const SORT_ACTIONS = {
  BY_LABEL: 0,
  BY_TIME: 1,
  SORT_REVERSE: 2,
  SORT_CLEAR: 3
};

/* const DISPLAY_ACTIONS = {
  GALLERY: 0,
  LIST: 1
}; */

const MAX_ITEMS_TO_VIEW = 1000;
const DEFAULT_SORT = ["item.label"];

let fullResults, currentSort, currentDisplay;

export default {
  name: "Parts",
  created() {
    this.VIEW_MODES = VIEW_MODES; // Export for use in template
  },
  components: {
    TopicResults,
    TopicResultsMap,
    ToolbarMenu,
    DisplayMenu
  },
  data() {
    return {
      results: [],
      viewMode: VIEW_MODES.GALLERY,
      toolbarActionMenuItems: [
        {
          id: SORT_ACTIONS.BY_LABEL,
          text: "menus.sortMenu.optionAlpha"
        },
        {
          id: SORT_ACTIONS.BY_TIME,
          text: "menus.sortMenu.optionTime"
        },
        {
          id: SORT_ACTIONS.SORT_REVERSE,
          text: "menus.sortMenu.optionRev"
        },
        {
          id: SORT_ACTIONS.SORT_CLEAR,
          text: "menus.sortMenu.optionClear"
        }
      ]
    };
  },
  mounted() {
    currentSort = DEFAULT_SORT.slice();
    currentDisplay = VIEW_MODES.GALLERY;
    var title = this.$store.state.wikidocumentaries.title;
    const statements = this.$store.state.wikidocumentaries.wikidata.statements;
    let sparql;
    sparql = `
SELECT ?item ?itemLabel ?itemDescription (SAMPLE(?image) AS ?image) (SAMPLE(?coordinates) AS ?coordinates) (MIN(?_time) AS ?time) 
WHERE {
  { wd:Q407542 wdt:P527 ?item. }
  UNION
  { ?item wdt:P361 wd:Q407542 . }
  UNION
  { ?item wdt:P131 wd:Q407542 .
  ?item wdt:P31/wdt:P279* wd:Q56061. }
  UNION
  { wd:Q407542 wdt:P150 ?item . }
  OPTIONAL { ?item wdt:P625 ?coordinates . }
  OPTIONAL { ?item wdt:P18 ?image . }
  MINUS { ?item wdt:P31 wd:Q5 .}
  OPTIONAL { ?item wdt:P580 ?startdate. }
  OPTIONAL { ?item wdt:P582 ?enddate .}
  BIND(STR(COALESCE(?startdate, ?enddate)) AS ?_time)
  SERVICE wikibase:label { bd:serviceParam wikibase:language "[AUTO_LANGUAGE],fi,sv,en,de,fr,it,es,no,nb,et,nl,pl,ca,se,sms,is,da,ru,et". }
}
GROUP BY ?item ?itemLabel ?itemDescription
LIMIT 1000
        `.replace(/Q407542/g, this.$store.state.wikidocumentaries.wikidataId)
        .replace(/fi/g, this.$i18n.locale);;
    const [url, body] = wdk.sparqlQuery(sparql).split("?");
    axios
      .post(url, body)
      .then(response => {
        fullResults = wdk.simplify.sparqlResults(response.data);
        this.results = selectResults(this.$i18n.locale);
        this.viewMode = currentDisplay;
      })
      .catch(error => console.log(error));
  },
  computed: {
    wikidocumentaries() {
      return this.$store.state.wikidocumentaries;
    }
  },
  watch: {},
  methods: {
    onDoMenuItemAction(menuItem) {
      switch (menuItem.id) {
        case SORT_ACTIONS.BY_LABEL:
          currentSort = ["item.label"];
          break;
        case SORT_ACTIONS.BY_TIME:
          currentSort = ["time", "item.label"];
          break;
        case SORT_ACTIONS.SORT_REVERSE:
          if (currentSort[0].charAt(0) == "-")
            currentSort[0] = currentSort[0].substr(1);
          else currentSort[0] = "-" + currentSort[0];
          break;
        case SORT_ACTIONS.SORT_CLEAR:
          currentSort = DEFAULT_SORT.slice();
          break;
      }
      this.results = selectResults(this.$i18n.locale);
    },
    onDisplayChange(menuItem) {
      currentDisplay = menuItem.id;
      if (currentDisplay !== VIEW_MODES.MAP) {
        this.results = selectResults(this.$i18n.locale);
      }
      this.viewMode = currentDisplay;
    },
    mapPopup(item) {
      return '<a href="' +
              item.item.value +
              '"><div class="popup-body">' +
                (item.image
                  ? '<img src="' + item.image + '" class="popup-image">'
                  : '') +
                '<div class="popup-txt">' +
                '<div class="gallery-title">' +
                item.item.label +
                "</div>" +
                '<div class="thumb-credit">' +
                (item.item.description ? item.item.description : "") +
                "</div></div></div></a>";
    },
    fitTitle(title) {
      var newTitle = title;
      return newTitle;
    },
    navigate(target) {
      this.$router.push({ target });
    },
    getItemURL(value) {
      return "/" + value + "?language=" + this.$i18n.locale;
    },
    getImageLink(value) {
      return value.replace(/\s/g, "_") + "?width=500";
    }
  }
};

const selectResults = lcl => {
  let filteredResults = fullResults;
  if (currentSort[0].includes("time"))
    filteredResults = filteredResults.filter(x => x.time);
  const selected = selectTopicResults(filteredResults, currentSort, currentDisplay, lcl, MAX_ITEMS_TO_VIEW);
  currentDisplay = selected.mode;
  return selected.items;
};
</script>

<style scoped>
.basemap {
  width: 100%;
  height: 40vh;
}
</style>
