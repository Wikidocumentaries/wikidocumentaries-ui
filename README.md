# wikidocumentaries-ui

> Basic page template for the Wikidocumentaries UI

For more info, see the project page: https://wikidocumentaries.wmcloud.org

Image-grid thumbnails use browser-native lazy loading. Image metadata is still
requested when a topic opens because other topic-page features use it too.

Topic sections use `TopicResults` for their gallery and list layouts, supplying
section-specific content through scoped slots. Map-enabled sections also use
`TopicResultsMap`, providing their own popup content and bounds padding. Sections
own their queries, sort choices, filters and limits; `selectTopicResults` applies
the shared sorting and image-based gallery fallback. Display modes are defined in
`src/common/viewModes.js`; the shared display menu offers the map option only to
sections that support it.

On the landing page, topic pages and Living Heritage portal, the color stripe
stays fixed while navigation hides on downward scrolling and returns on upward
scrolling. Section toolbars stick within their sections beneath the navigation.
Their white backgrounds span the page while their controls remain aligned with
the section content. The page reserves space for classic scrollbars.
The image viewer keeps its separate controls and scrolling behavior.
On topic pages, the article and facts appear one after the other and can be
expanded independently.

Topic maps use MapLibre GL JS and OpenStreetMap's standard raster tiles, with
visible attribution. The tile service is best-effort and intended for light use;
production deployments must follow the [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/)
or configure an appropriate tile provider in `src/common/baseMapStyle.js`.

## Living Heritage Box

The portal is available at `/portals/living-heritage`. Its locations, inventories,
and UNESCO lists use live Wikidata queries across the world; results reflect the
available Wikidata statements and may be incomplete. Large collections load
progressively. List, Gallery and Cards views are available. Cards include
available collection details. Gallery and Cards images show Commons
attribution when attribution metadata is available. Card grids adapt to
different card heights while keeping the result order.
The Living Heritage Box inventory, location and UNESCO queries use WDQS v2
(`query-next.wikidata.org`).
Inventory list counts show distinct elements recorded in Wikidata using the
same criteria as the individual inventory pages.

Complete results and available image metadata are cached in the browser tab
to speed up return visits. Use Refresh to fetch updated results. Failed or
incomplete results are not cached, so a load interrupted by navigation starts
again. The cache is limited and may evict entries when storage fills. Closing
the tab ends its session.

The directories and collection pages use the topic toolbar and shared List and
Gallery layouts. The toolbar search filters the loaded results, sorting orders
them alphabetically or in reverse, Show more reveals the next batch, and Show
all reveals all matching results. Inventory directory country groups use
responsive columns in List view.
Inventory directory country groups and their contents are sorted separately.
The Inventory of Intangible Cultural Heritage Netherlands appears under the
Netherlands rather than both Netherlands and the Kingdom when both are recorded.
Inventory thumbnails prefer the Wikidata logo (P154), falling back to image (P18).
Locations are grouped by unambiguous administrative paths under Sovereign states;
if there is no administrative parent, a single recorded country can be used.
State headings show available Wikidata flags with Commons attribution links and
links to the corresponding Wikidata items.
The directory flows across rows, and a caret expands available subdivisions.
Wikidata's states with limited recognition are listed separately. Other areas
are grouped by their direct
Wikidata instance-of statements into continents, historical, cultural and
geographical areas; an area can appear in more than one group. Unmatched areas
remain under Other or unclear. Country pages include heritage associated with
the listed subdivisions. UNESCO results can be grouped by UNESCO list,
inscription country or recorded inscription year. Individual
inventory and location pages open in Cards view; the directories and UNESCO page
open in List view.
Location, inventory and UNESCO collection lists show names,
descriptions and recorded countries; Cards retains fuller collection details.
List entries show available square thumbnails and include a Wikidata link that
opens in a new tab. The locations directory does not display location images.
The monochrome Wikidata icon is adapted from [Wikidata.svg on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Wikidata.svg),
which is public domain and subject to Wikimedia trademark policy.
For UNESCO lists, countries come only from the UNESCO inscription qualifiers.

Links from a collection keep its portal context on topic pages; the navigation
also offers a return to the collection and a link to ordinary Wikidocumentaries.
Portal data is fetched directly from Wikidata and Commons; topic pages also
require the Wikidocumentaries API described below.

### Portal translations

Interface messages use Vue I18n and the `LivingHeritage` keys in
`src/store/translation/en.json`; translator context belongs in the matching
`qqq.json` keys. Wikidata labels and descriptions are separate from interface
translations. See the [translation workflow](https://github.com/Wikidocumentaries/wikidocumentaries-ui/wiki/Translations)
for Translatewiki and the remaining localization work.

## Build Setup

Node.js 22.12 or later is required.

``` bash
# install dependencies
npm install

# serve with hot reload at localhost:8080
npm run dev

# serve with hot reload at localhost:8080
# and use a local wikidocumentaries-api instead of the production one
API_URL=http://localhost:3000/ npm run dev

# build for production with minification
npm run build

# build for production and save a bundle analysis report to dist/report.html
npm run build --report

# run unit tests
npm run unit

# run all tests
npm test
```

The UI uses Vite for development and production builds.
