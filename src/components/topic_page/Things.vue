<template>
<div v-if="results.length">
	<div class="gallery-component">
		<div class="toolbar">
            <h1 class="header-title">{{ $t('topic_page.Things.headerTitle') }}</h1>
						<DisplayMenu @doDisplayChange="onDisplayChange"></DisplayMenu>
            <ToolbarMenu icon="wikiglyph-sort" :tooltip="$t('topic_page.People.sortMenuTitle')" :items="toolbarActionMenuItems" @doMenuItemAction="onDoMenuItemAction">
                <div slot="menu-title">{{ $t('topic_page.People.sortMenuTitle') }}</div>
            </ToolbarMenu>
        </div>
        <div class="intro">{{ $t('topic_page.Things.intro') }}</div>
        <TopicResults :items="results" :mode="gallery ? 0 : 1" entity-key="thing" :item-url="getItemURL" :image-url="getImageLink" placeholder>
        <template slot="gallery" slot-scope="{ item }">
          <div :class="(item.image ? 'thumb-image-info' : 'thumb-image-info-plain')">
                    <div class="gallery-title">{{ item.thing.label }}</div>
                    <div class="thumb-credit disappearing">{{ item.instanceLabel }} {{ item.countryLabel }}</div>
                    <div class="thumb-credit disappearing">{{ item.causeLabel }}</div>
                    <div class="thumb-credit disappearing">{{ item.partofLabel }}</div>
                    <div class="thumb-credit disappearing">{{ item.subclassofLabel }}</div>
                </div>
        </template>
        <template slot="list" slot-scope="{ item }">
          <b>{{ item.thing.label }}</b><i> {{ item.instanceLabel }} {{ item.countryLabel }}</i> {{ item.causeLabel }} {{ item.partofLabel }} {{ item.subclassofLabel }}
        </template>
      </TopicResults>
	</div>
</div>
</template>

<script>
import TopicResults from "@/components/topic_page/TopicResults";

import ToolbarMenu from '@/components/menu/ToolbarMenu'
import { selectTopicResults } from "@/common/topicResults";
import axios from 'axios'
import wdk from 'wikidata-sdk'
import DisplayMenu from '@/components/menu/DisplayMenu'

const SORT_ACTIONS = {
	BY_LABEL: 0,
    BY_CAUSE: 1,
    BY_PARTOF: 2,
    BY_SUPERCLASS: 3,
    SORT_REVERSE: 4,
    SORT_CLEAR: 5
}

const DISPLAY_ACTIONS = {
	GALLERY: 0,
	LIST: 1,
}

const MAX_ITEMS_TO_VIEW = 1000;
const DEFAULT_SORT = ["thing.label"];

let fullResults, currentSort, currentDisplay;

export default {
    name: 'Things',
    components: {
    TopicResults,
        ToolbarMenu,
				DisplayMenu
    },
    data () {
        return {
            results: [],
			gallery: true,
            toolbarActionMenuItems: [
			{
	            id: SORT_ACTIONS.BY_LABEL,
	            text: 'menus.sortMenu.optionTitle'
	        },
            {
                id: SORT_ACTIONS.BY_CAUSE,
                text: 'menus.sortMenu.optionCause'
            },
            {
                id: SORT_ACTIONS.BY_PARTOF,
                text: 'menus.sortMenu.optionPartof'
            },
            {
                id: SORT_ACTIONS.BY_SUPERCLASS,
                text: 'menus.sortMenu.optionSuperclass'
            },
            {
                id: SORT_ACTIONS.SORT_REVERSE,
                text: 'menus.sortMenu.optionRev'
            },
            {
                id: SORT_ACTIONS.SORT_CLEAR,
                text: 'menus.sortMenu.optionClear'
            },
            ],
        };
    },
    mounted() {
				currentSort = DEFAULT_SORT.slice();
				currentDisplay = DISPLAY_ACTIONS.GALLERY;
        var title = this.$store.state.wikidocumentaries.title;
        const statements = this.$store.state.wikidocumentaries.wikidata.statements;
        let sparql;
        sparql = `
SELECT ?thing ?thingLabel (SAMPLE(?image) as ?image) (GROUP_CONCAT(DISTINCT ?countryLabel_; separator = ", ") as ?countryLabel) (GROUP_CONCAT(DISTINCT ?causeLabel_; separator = ", ") as ?causeLabel) (GROUP_CONCAT(DISTINCT ?partofLabel_; separator = ", ") as ?partofLabel) (GROUP_CONCAT(DISTINCT ?subclassofLabel_; separator = ", ") as ?subclassofLabel) (GROUP_CONCAT(DISTINCT ?instanceLabel_; separator = ", ") as ?instanceLabel) WHERE {

  ?thing wdt:P5008 wd:Q87748614 .
  MINUS {?thing wdt:P31 wd:Q5.}
  OPTIONAL { ?thing wdt:P18 ?image. }
  OPTIONAL { ?thing wdt:P27 ?country.
             ?country rdfs:label ?countryLabel_ .
             FILTER(LANG(?countryLabel_)="fi") }
  OPTIONAL { ?thing wdt:P828 ?cause .
            ?cause rdfs:label ?causeLabel_ .
             FILTER(LANG(?causeLabel_)="fi") }
  OPTIONAL { ?thing wdt:P361 ?partof .
            ?partof rdfs:label ?partofLabel_ .
             FILTER(LANG(?partofLabel_)="fi") }
  OPTIONAL { ?thing wdt:P279 ?subclassof .
            ?subclassof rdfs:label ?subclassofLabel_ .
             FILTER(LANG(?subclassofLabel_)="fi") }
  OPTIONAL { ?thing wdt:P31 ?instance .
            ?instance rdfs:label ?instanceLabel_ .
             FILTER(LANG(?instanceLabel_)="fi") }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "[AUTO_LANGUAGE],fi,sv,en,de,fr,it,es,no,nb,et,nl,pl,ca,se,sms,is,da,ru,et". }

}
GROUP BY ?thing ?thingLabel
LIMIT 1000
        `.replace(/Q87748614/g, this.$store.state.wikidocumentaries.wikidataId)
         .replace(/fi/g, this.$i18n.locale);
        const [url, body] = wdk.sparqlQuery(sparql).split('?');
        axios
            .post(url, body)
            .then(response => {
							fullResults = wdk.simplify.sparqlResults(response.data);
							this.results = selectResults(this.$i18n.locale);
							this.gallery = (currentDisplay === DISPLAY_ACTIONS.GALLERY);
						})
            .catch(error => console.log(error));
    },
    computed: {
        wikidocumentaries () {
            return this.$store.state.wikidocumentaries;
        }
    },
    watch: {
    },
    methods: {
        onDoMenuItemAction (menuItem) {
            switch (menuItem.id) {
			case SORT_ACTIONS.BY_LABEL:
				currentSort = ["thing.label"];
	        break;
            case SORT_ACTIONS.BY_CAUSE:
				currentSort = ["causeLabel", "thing.label"];
            break;
            case SORT_ACTIONS.BY_PARTOF:
				currentSort = ["partofLabel", "thing.label"];
            break;
            case SORT_ACTIONS.BY_SUPERCLASS:
				currentSort = ["subclassofLabel", "thing.label"];
            break;
			case SORT_ACTIONS.SORT_REVERSE:
				if (currentSort[0].charAt(0)=='-') currentSort[0]=currentSort[0].substr(1);
				else currentSort[0] = '-' + currentSort[0];
		    break;
            case SORT_ACTIONS.SORT_CLEAR:
				currentSort = DEFAULT_SORT.slice();
            break;
            }
						this.results = selectResults(this.$i18n.locale);
						// console.log("currentSort: ", currentSort);
						// console.log("results: ", this.results);
        },
				onDisplayChange (menuItem) {
					switch (menuItem.id) {
						case DISPLAY_ACTIONS.GALLERY:
							currentDisplay = DISPLAY_ACTIONS.GALLERY;
							break;
						case DISPLAY_ACTIONS.LIST:
							currentDisplay = DISPLAY_ACTIONS.LIST;
							break;
					}
					this.results = selectResults(this.$i18n.locale);
					this.gallery = (currentDisplay === DISPLAY_ACTIONS.GALLERY);
				},
        fitTitle (title) {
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
            return value.replace(/\s/g, "_") + '?width=500';
        }
    }
}

const selectResults = (lcl) => {
	let filteredResults = fullResults;
	// if (currentSort[0].includes("birth_year")) filteredResults = filteredResults.filter(x => x.birth_year);
	// if (currentSort[0].includes("death_year")) filteredResults = filteredResults.filter(x => x.death_year);
	const selected = selectTopicResults(filteredResults, currentSort, currentDisplay, lcl, MAX_ITEMS_TO_VIEW);
  currentDisplay = selected.mode;
  return selected.items;
}

</script>

<style scoped>
</style>
