<template>
<div v-if="results.length">
	<div class="gallery-component">
		<div class="toolbar">
            <h1 class="header-title">{{ $t('topic_page.Depicted.headerTitle') }}</h1>
						<DisplayMenu @doDisplayChange="onDisplayChange"></DisplayMenu>
            <ToolbarMenu icon="wikiglyph-sort" :tooltip="$t('topic_page.Depicted.sortMenu.tooltip')" :items="toolbarActionMenuItems" @doMenuItemAction="onDoMenuItemAction">
                <div slot="menu-title">{{ $t('topic_page.Depicted.sortMenu.title') }}</div>
            </ToolbarMenu>
        </div>
        <div class="intro">{{ $t('topic_page.Depicted.intro') }}</div>
        <TopicResults :items="results" :mode="gallery ? 0 : 1" entity-key="depicted" :item-url="getItemURL" :image-url="getImageLink">
        <template slot="gallery" slot-scope="{ item }">
          <div class="thumb-image-info">
                    <div class="thumb-credit over">{{ item.typeLabel }}</div>
                    <div class="gallery-title">{{ item.depicted.label }}</div>
                    <div class="thumb-credit">{{ item.creatorLabel }} {{ item.time }} </div>
                </div>
        </template>
        <template slot="list" slot-scope="{ item }">
          <b>{{ item.depicted.label }}</b> {{ item.typeLabel }} {{ item.time}}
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
    BY_TIME: 1,
    SORT_REVERSE: 2,
    SORT_CLEAR: 3
}

const DISPLAY_ACTIONS = {
	GALLERY: 0,
	LIST: 1,
}

const MAX_ITEMS_TO_VIEW = 50;
const DEFAULT_SORT = ["depicted.label"];

let fullResults, currentSort, currentDisplay;

export default {
    name: 'Depicted',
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
	              text: 'menus.sortMenu.optionAlpha'
	          },
            {
                id: SORT_ACTIONS.BY_TIME,
                text: 'menus.sortMenu.optionTime'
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
        const statements = this.$store.state.wikidocumentaries.wikidata.statements
        let sparql;
        sparql = `
SELECT ?depicted ?depictedLabel (GROUP_CONCAT(DISTINCT ?creatorLabel_; separator=", ") as ?creatorLabel) (sample(?image) as ?image) (GROUP_CONCAT(DISTINCT ?time_; separator="/") AS ?time) (GROUP_CONCAT(DISTINCT ?typeLabel_; separator=", ") as ?typeLabel) WHERE {
  {
      {
        ?depicted wdt:P180|wdt:P921|wdt:P1740|wdt:P915|wdt:P840 wd:Q72 .
      }
      UNION
      {
        wd:Q72 wdt:P1343|wdt:P1441 ?depicted .
      }
    }
    OPTIONAL { ?pi wdt:P1647* wd:P170 .
              ?pi wikibase:directClaim ?p .
              ?depicted ?p ?creator. 
              ?creator rdfs:label ?creatorLabel_ .
              FILTER(LANG(?creatorLabel_)="fi") }
    OPTIONAL { ?depicted wdt:P18 ?image. }
    OPTIONAL { ?depicted wdt:P31 ?type.  
             ?type rdfs:label ?typeLabel_ .
              FILTER(LANG(?typeLabel_)="fi") }
    OPTIONAL { ?depicted wdt:P571 ?creation_date. }
    OPTIONAL { ?depicted wdt:P577 ?publishing_date. }
		BIND(STR(YEAR(COALESCE(?creation_date, ?publishing_date))) AS ?time_)
  SERVICE wikibase:label { bd:serviceParam wikibase:language "[AUTO_LANGUAGE],fi,sv,en,de,fr,it,es,no,nb,et,nl,pl,ca,se,sms,is,da,ru,et". }
}
GROUP BY ?depicted ?depictedLabel
LIMIT 1000
        `.replace(/Q72/g, this.$store.state.wikidocumentaries.wikidataId)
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
								currentSort = ["depicted.label"];
	              break;
            case SORT_ACTIONS.BY_TIME:
								currentSort = ["time"];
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
	if (currentSort[0].includes("time")) filteredResults = filteredResults.filter(x => x.time);
	const selected = selectTopicResults(filteredResults, currentSort, currentDisplay, lcl, MAX_ITEMS_TO_VIEW);
  currentDisplay = selected.mode;
  return selected.items;
}

</script>

<style scoped>

</style>
