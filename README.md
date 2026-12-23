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

Topic maps use MapLibre GL JS and OpenStreetMap's standard raster tiles, with
visible attribution. The tile service is best-effort and intended for light use;
production deployments must follow the [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/)
or configure an appropriate tile provider in `src/common/baseMapStyle.js`.


## Build Setup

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

# build for production and view the bundle analyzer report
npm run build --report

# run unit tests
npm run unit

# run all tests
npm test
```

For a detailed explanation on how things work, check out the [guide](http://vuejs-templates.github.io/webpack/) and [docs for vue-loader](http://vuejs.github.io/vue-loader).
