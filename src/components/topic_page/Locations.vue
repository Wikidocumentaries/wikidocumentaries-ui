<template>
  <div v-if="results.length">
    <div class="gallery-component">
      <div class="toolbar">
        <h1 class="header-title">{{ $t('topic_page.Locations.headerTitle') }}</h1>
        <DisplayMenu @doDisplayChange="onDisplayChange"></DisplayMenu>
        <ToolbarMenu
          icon="wikiglyph-sort"
          :tooltip="$t('topic_page.Locations.sortMenu.tooltip')"
          :items="toolbarActionMenuItems"
          @doMenuItemAction="onDoMenuItemAction"
        >
          <div slot="menu-title">{{ $t('topic_page.Locations.sortMenu.title') }}</div>
        </ToolbarMenu>
      </div>
      <div class="intro">{{ $t('topic_page.Locations.intro') }}</div>
      <TopicResults :items="results" :mode="viewMode" entity-key="location" :item-url="getItemURL" :image-url="getImageLink">
        <template slot="gallery" slot-scope="{ item }">
          <div class="thumb-image-info">
            <div class="thumb-credit over">{{ item.creatorLabel }}</div>
            <div class="gallery-title">{{ item.location.label }}</div>
            <div class="thumb-credit">{{ item.typeLabel }} {{ item.time}}</div>
          </div>
        </template>
        <template slot="list" slot-scope="{ item }">
          <b>{{ item.location.label }}</b>
            {{ item.typeLabel }} {{ item.time}}
        </template>
        <TopicResultsMap v-if="viewMode === VIEW_MODES.MAP" slot="map"
          id="LocationsMapContainer" :items="results"
          :center="[$store.state.wikidocumentaries.wikidata.geo.lon, $store.state.wikidocumentaries.wikidata.geo.lat]"
          :popup-html="mapPopup" :fit-padding="{ top: 50, bottom: 20, left: 50, right: 50 }" />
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
  SORT_CLEAR: 3,
};

const MAX_ITEMS_TO_VIEW = 1000;
const DEFAULT_SORT = ["location.label"];

let fullResults, currentSort, currentDisplay;

export default {
  name: "Locations",
  created() {
    this.VIEW_MODES = VIEW_MODES; // Export for use in template
  },
  components: {
    TopicResults,
    TopicResultsMap,
    ToolbarMenu,
    DisplayMenu,
  },
  data() {
    return {
      results: [],
      viewMode: VIEW_MODES.GALLERY,
      toolbarActionMenuItems: [
        {
          id: SORT_ACTIONS.BY_LABEL,
          text: "menus.sortMenu.optionAlpha",
        },
        {
          id: SORT_ACTIONS.BY_TIME,
          text: "menus.sortMenu.optionTime",
        },
        {
          id: SORT_ACTIONS.SORT_REVERSE,
          text: "menus.sortMenu.optionRev",
        },
        {
          id: SORT_ACTIONS.SORT_CLEAR,
          text: "menus.sortMenu.optionClear",
        },
      ],
    };
  },
  mounted() {
    currentSort = DEFAULT_SORT.slice();
    currentDisplay = VIEW_MODES.GALLERY;
    var title = this.$store.state.wikidocumentaries.title;
    const statements = this.$store.state.wikidocumentaries.wikidata.statements;
    let sparql;
    sparql = `
SELECT ?location ?locationLabel (GROUP_CONCAT(DISTINCT ?relLabel; separator=", ") AS ?relation) (GROUP_CONCAT(DISTINCT ?typeLabel_; separator=", ") as ?typeLabel) (SAMPLE(?image) AS ?image) (SAMPLE(?coordinates) AS ?coordinates)(SAMPLE(?address) as ?address) (GROUP_CONCAT(DISTINCT ?dated; separator="/") as ?time) (GROUP_CONCAT(DISTINCT ?creatorLabel_; separator=", ") as ?creatorLabel) WHERE {
  ?pi wdt:P1647* wd:P276 .
  ?pi wikibase:directClaim ?p .
  OPTIONAL { ?pi wdt:P7087 ?rel .
  ?rel rdfs:label ?relLabel .
  FILTER(LANG(?relLabel)="fi") . }
  ?location ?p wd:Q1772186.
  OPTIONAL { ?location wdt:P31 ?type .
            ?type rdfs:label ?typeLabel_ .
              FILTER(LANG(?typeLabel_)="fi") }
  OPTIONAL { ?location wdt:P18 ?image. }
  OPTIONAL { ?location wdt:P625 ?coordinates .}
  OPTIONAL { ?location wdt:P6375 ?address. }
  OPTIONAL { ?location wdt:P571 ?date.
           BIND(STR(YEAR(?date)) AS ?dated)}
  OPTIONAL { ?location wdt:P170|wdt:P84 ?creator.
           ?creator rdfs:label ?creatorLabel_ .
           FILTER(LANG(?creatorLabel_)="fi")}
  MINUS { ?location wdt:P31 wd:Q5 .}
  SERVICE wikibase:label { bd:serviceParam wikibase:language "[AUTO_LANGUAGE],fi,sv,en,de,fr,it,es,no,nb,et,nl,pl,ca,se,sms,is,da,ru,et". }
}
GROUP BY ?location ?locationLabel
LIMIT 1000
        `
      .replace(/Q1772186/g, this.$store.state.wikidocumentaries.wikidataId)
      .replace(/fi/g, this.$i18n.locale);
    const [url, body] = wdk.sparqlQuery(sparql).split("?");
    axios
      .post(url, body)
      .then((response) => {
        fullResults = wdk.simplify.sparqlResults(response.data);
        this.results = selectResults(this.$i18n.locale);
        this.viewMode = currentDisplay;
      })
      .catch((error) => console.log(error));
  },
  computed: {
    wikidocumentaries() {
      return this.$store.state.wikidocumentaries;
    },
  },
  watch: {},
  methods: {
    onDoMenuItemAction(menuItem) {
      switch (menuItem.id) {
        case SORT_ACTIONS.BY_LABEL:
          currentSort = ["location.label"];
          break;
        case SORT_ACTIONS.BY_TIME:
          currentSort = ["time", "location.label"];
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
              item.location.value +
              '"><div class="popup-body">' +
                (item.image
                  ? '<img src="' + item.image.replace(/\s/g, "_") + "?width=200" + '" class="popup-image">'
                  : '') +
                '<div class="popup-txt"><div class="thumb-credit over">' +
                item.creatorLabel +
                '</div><div class="gallery-title">' +
                item.location.label +
                "</div>" +
                '<div class="thumb-credit">' +
                (item.typeLabel ? item.typeLabel : "") +
                (item.time ? " " + item.time : "") +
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
    },
  },
};

const selectResults = (lcl) => {
  let filteredResults = fullResults;
  if (currentSort[0].includes("time"))
    filteredResults = filteredResults.filter((x) => x.time);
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
