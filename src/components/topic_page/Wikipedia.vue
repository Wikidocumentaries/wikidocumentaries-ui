<template>
  <div class="wikipedia topic-reading-section" :class="{ 'is-expanded': isExpanded }">
    <div class="toolbar">
      <h1 class="header-title">{{ $t('topic_page.Wikipedia.headerTitle') }}</h1>
      <ArticleLanguageMenu
        class="language-menu"
        :currentLanguage="language"
        :translateLink="translateLink"
        @doLanguageChange="onLanguageChange"
      ></ArticleLanguageMenu>
      <HeaderLink
        v-if="wikipedia.wikipediaURL"
        class="toolbar-item"
        :tooltip="$t('topic_page.Wikipedia.extLink.linkTitleWP')"
        :link="wikipedia.wikipediaURL"
        icon="wikiglyph-new-window"
      ></HeaderLink>
      <HeaderLink
        v-else
        class="toolbar-item"
        :tooltip="$t('topic_page.Wikipedia.addLink.linkTitleWP')"
        :link="newArticleLink"
        icon="wikiglyph-plus"
      ></HeaderLink>
    </div>
    <div id="article-content" :class="[isExpanded ? 'expanded' : '']" class="text-container">
      <div v-if="wikipedia.wikipediaURL" class="text wiki-html" @click="onArticleLinkClick">
        <div class="excerpt" v-html="articleHtml(wikipedia.excerptHTML)"></div>
        <div class="remain" v-html="articleHtml(wikipedia.remainingHTML)"></div>
      </div>
      <div v-else class="text wiki-html">
        <p>{{ $t('topic_page.Wikipedia.missingArticle') }}</p>
      </div>
<!--       <Links 
    class="wplinks" 
    :currentLanguage="this.language"
    ></Links> -->
    </div>
    <div class="haze">
      <div class="toolbar-item block">
        <button type="button" class="section-toggle toolbar-item-a" :aria-expanded="isExpanded.toString()" aria-controls="article-content" :aria-label="$t(isExpanded ? 'general.collapse' : 'general.expand')" @click="isExpanded = !isExpanded">
          <i
            class="wikiglyph"
            :class="[isExpanded ? 'wikiglyph-caret-up' : 'wikiglyph-caret-down']"
          ></i>
        </button>
        <span v-if="isExpanded == false" class="tooltip">{{ $t('general.expand') }}</span>
        <span v-else class="tooltip">{{ $t('general.collapse') }}</span>
      </div>
    </div>
  </div>
</template>

<script>
import axios from "axios";
import HeaderLink from "@/components/HeaderLink";
import ArticleLanguageMenu from "@/components/menu/ArticleLanguageMenu";
import Links from "@/components/topic_page/Links";
import { portalArticleHtml, withPortalContext } from '@/common/portalNavigation'
export default {
  name: "WikipediaArticle",
  props: {},
  computed: {
    getSelected() {
      if (window.getSelection) {
        return window.getSelection();
      } else if (document.getSelection) {
        return document.getSelection();
      } else {
        var selection = document.selection && document.selection.createRange();
        if (selection.text) {
          return selection.text;
        }
        return false;
      }
    },
    doSelection() {
      var selection = getSelected();
      if (selection) {
        alert(selection);
      }
    },
    translateLink() {
      const site = this.$store.state.wikidocumentaries.wikidata.sitelinks.filter(
        sitelink => sitelink.site == this.language + "wiki"
      );
      if (!site.length) {
        return null;
      }
      const title = site[0].title;
      const url =
        "https://" +
        this.$i18n.locale +
        ".wikipedia.org/wiki/Special:ContentTranslation?page=" +
        title +
        "&from=" +
        this.language +
        "&to=" +
        this.$i18n.locale +
        "&targettitle=&version=2&campaign=Wikidocumentaries";
      return url;
    },
    newArticleLink() {
      const title = this.$store.state.wikidocumentaries.wikidata.title;
      const url =
        "https://" +
        this.$i18n.locale +
        ".wikipedia.org/w/index.php?title=" +
        title +
        "&action=edit";
      return url;
    }
  },
  data() {
    return {
      isExpanded: false,
      language: this.$i18n.locale,
      wikipedia: this.$store.state.wikidocumentaries.wikipedia
    };
  },
  components: {
    HeaderLink,
    ArticleLanguageMenu,
    Links
  },
  methods: {
    articleHtml(html) {
      return portalArticleHtml(html, this.$route);
    },
    onArticleLinkClick(event) {
      if (event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      let link = event.target;
      while (link && link !== event.currentTarget && link.tagName !== 'A') {
        link = link.parentElement;
      }
      if (!link || link === event.currentTarget ||
          (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
      const href = link.getAttribute('href');
      if (!href || (href.indexOf('/wikipedia/') !== 0 &&
          href.indexOf('/portals/living-heritage/wikipedia/') !== 0)) return;
      event.preventDefault();
      this.$router.push(withPortalContext(href, this.$route), undefined, error => console.error('Could not open the Wikipedia topic:', error));
    },
    onLanguageChange(language) {
      this.language = language;

      var requestConfig = {
        baseURL: this.$store.state.BASE_URL,
        url: "/wiki",
        method: "get",
        params: {
          wikidata: this.$store.state.wikidocumentaries.wikidataId,
          language: language
        }
      };
      axios.request(requestConfig).then(response => {
        if (response.data.wikidata == null) {
          console.log("response.data.wikipedia == null");
          context.commit(
            "setWikidocumentariesDataState",
            WIKI.STATES.FAIL_WIKI_EXTERNAL
          );
        } else {
          this.wikipedia.excerptHTML = response.data.wikipediaExcerptHTML;
          this.wikipedia.remainingHTML = response.data.wikipediaRemainingHTML;
          this.wikipedia.wikipediaURL =
            response.data.wikipedia.content_urls.desktop.page;
        }
      });
    }
  }
};
</script>

<!-- Add "scoped" attribute to limit CSS to this component only -->
<style scoped>
.wikipedia {
  max-width: 900px;
  margin: auto;
}

@media (min-width: 980px) {
  .text-container:not(.expanded) >>> figure {
    margin-left: 20px;
  }
}

.expander {
  width: 100%;
  padding-top: 0;
  padding-right: 12px;
  margin-top: -10px;
  text-align: right;
  border: none;
  cursor: pointer;
  background-color: #ffffff;
}

.expander:hover {
  outline: 0;
}

.expander:focus {
  outline: 0;
}

.top-exander {
  margin-bottom: -10px;
  padding-right: 0px;
}

.expanded-html >>> .h2:first-of-type {
  margin-top: -10px;
}

.wiki-html >>> .h2 {
  font-size: 2em;
}

.wiki-html >>> .h3 {
  font-size: 1.5em;
}

.wiki-html >>> .h4 {
  font-size: 1.25em;
}

.wiki-html >>> .h5 {
  font-size: 1em;
}

.wiki-html >>> span > p:nth-child(1) {
  margin-top: 0;
}

/* .remain {
  display:none;
} */

.expanded .remain {
  display:initial;
}

</style>
