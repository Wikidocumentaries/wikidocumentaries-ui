<template>
     <div class="main-page">
         <SiteChrome v-if="wikidocumentariesDataState == WIKI.STATES.READY || wikidocumentariesDataState == WIKI.STATES.LOADING_IMAGES_EXTERNAL" class="main-content">
            <template v-if="$route.meta.heritageTopic" #navigation>
                <nav class="portal-context" :aria-label="$t('LivingHeritage.name')">
                    <router-link :to="portalReturn">{{ $t('LivingHeritage.backToCollection') }}</router-link>
                    <router-link :to="{ name: 'heritage-home', query: { language: $i18n.locale } }">{{ $t('LivingHeritage.name') }}</router-link>
                    <router-link :to="{ name: 'TopicPage', params: { wikidata: $route.params.wikidata }, query: { language: $i18n.locale } }" v-if="$route.params.wikidata">{{ $t('LivingHeritage.openWikidocumentaries') }}</router-link>
                </nav>
            </template>
          <component
              v-bind:is="currentTabComponentName"
              class="tab">
          </component>
        </SiteChrome>
        <div v-else-if="wikidocumentariesDataState == WIKI.STATES.FAIL_WIKI_EXTERNAL" class="user-notify">
            {{ $t('MainPage.wikiTopicErrorMessage') }}
            <a href="/">{{ $t('MainPage.returnToHomeMessage') }}</a>.
        </div>
        <div v-else class="user-notify">
            <WaitPage></WaitPage>
        </div>
    </div>
</template>

<script>
import store from '@/store/store'
import WIKI from '../store/constants'

import TopicPage from '@/components/topic_page/HomePage'
import WaitPage from '@/components/WaitPage'
import SiteChrome from '@/components/menu/SiteChrome'
import { portalReturnPath } from '@/common/portalNavigation'

function routeParams(to) {
    return {
        topic: to.params.topic,
        wikidata: to.params.wikidata,
        language: (to.query.language != undefined ? to.query.language : (to.params.language || 'fi'))
    }
}

function isCanonicalNavigation(to, from) {
    return (from.path.indexOf('/wikipedia/') === 0 || from.name === 'heritage-wikipedia') &&
        (to.name === 'TopicPage' || to.name === 'heritage-topic') &&
        to.params.wikidata === store.state.wikidocumentaries.wikidataId &&
        routeParams(to).language === routeParams(from).language;
}

export default {
    name: 'MainPage',
    props: ['topic'],
    data () {
        return {
            currentTabComponentName: 'TopicPage',
            tabs: [
                {
                    name: 'MainPage.topicPageName',
                    componentName: 'TopicPage'
                },
            ],
            WIKI: WIKI,
        }
    },
    computed: {
        wikidocumentariesDataState () {
            return this.$store.state.wikidocumentariesDataState;
        },
        portalReturn () {
            const path = portalReturnPath(this.$route.query.from)
            return path === '/portals/living-heritage'
                ? { name: 'heritage-home', query: { language: this.$i18n.locale } }
                : path
        },
    },
    components: {
        TopicPage,
        WaitPage,
        SiteChrome
    },
    beforeRouteEnter (to, from, next) {
        if (isCanonicalNavigation(to, from)) {
            next();
            return;
        }
        const params = routeParams(to);
        const loading = store.dispatch('updateWikidocumentaries', params);
        next(vm => vm.canonicalizeWikipediaRoute(to, params.language, loading));
    },
    beforeRouteUpdate (to, from, next) {
        if (isCanonicalNavigation(to, from)) {
            next();
            return;
        }

        const params = routeParams(to);
        const loading = store.dispatch('updateWikidocumentaries', params);
        next();
        this.canonicalizeWikipediaRoute(to, params.language, loading);
    },
    methods: {
        canonicalizeWikipediaRoute(to, language, loading) {
            if (to.path.indexOf('/wikipedia/') !== 0 && to.name !== 'heritage-wikipedia') return;
            loading.then(data => {
                if (!data || !data.wikidata || this.$route.fullPath !== to.fullPath) return;
                this.$router.replace({
                    name: to.name === 'heritage-wikipedia' ? 'heritage-topic' : 'TopicPage',
                    params: { wikidata: data.wikidata.id },
                    query: Object.assign({}, to.query, { language }),
                    hash: to.hash
                }, undefined, error => console.error('Could not navigate to the Wikidata topic:', error));
            });
        }
    }
}
</script>

<!-- Add "scoped" attribute to limit CSS to this component only -->
<style scoped>

.portal-context {
    display: flex;
    flex-wrap: wrap;
    gap: 1.2em;
    padding: 12px 20px;
    background: rgba(255, 255, 255, 0.92);
}

.tab-button {
    padding: 6px 12px;
    border-top-left-radius: 3px;
    border-top-right-radius: 3px;
    cursor: pointer;
    font-family: 'Barlow Condensed', sans-serif;
    background-color: #8e8e8e;
    color: white;
    text-transform: uppercase;
    font-size: 1.4em;
    margin-bottom: -1px;
    margin-right: -1px;
}
.tab-button:hover {
    background: #a7a7a7a6;
}
.tab-button.active {
    background: #be3030;
}
.tab {
    /*border: 1px solid #ccc;*/
    padding: 0px;
}

/*. main-toolbar-buttons {
     flex: 1 1 60%;
    -webkit-box-flex: 1;
    -ms-flex: 1 1 60%;
    -ms-flex-item-align: end;
    margin-left: 25px;
   font-size: 22px;
    font-weight: bold;
} */

.language-bar {
    flex: 1 1 180px;
    margin-left: 20px;
    align-self: flex-end;
    background-color: gray;
}

</style>
