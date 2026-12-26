import Vue from 'vue'
import Router from 'vue-router'
import {VueMasonryPlugin} from 'vue-masonry';
//import VueLayers from 'vuelayers'
//import 'vuelayers/lib/style.css'
import VueScrollTo from 'vue-scrollto'
import axios from 'axios'
import VueAxios from 'vue-axios'

import olmap from '../openlayersplugin/olplugin.js'
import 'ol/ol.css'

import MainPage from '@/components/MainPage'
import LandingPage from '@/components/landing_page/LandingPage'
import devpage from '@/components/landing_page/Developer'
import LivingHeritagePortal from '@/components/portal/LivingHeritagePortal'

Vue.use(Router)
Vue.use(VueMasonryPlugin)
//Vue.use(VueLayers, {
//  dataProjection: 'EPSG:4326',
//})
Vue.use(VueScrollTo)
Vue.use(VueAxios, axios)

Vue.use(olmap)

export default new Router({
  mode: 'history',
  routes: [
    { path: '/portals/living-heritage', name: 'heritage-home', component: LivingHeritagePortal, meta: { heritagePage: 'home' } },
    { path: '/portals/living-heritage/locations', name: 'heritage-locations', component: LivingHeritagePortal, meta: { heritagePage: 'locations' } },
    { path: '/portals/living-heritage/inventories', name: 'heritage-inventories', component: LivingHeritagePortal, meta: { heritagePage: 'inventories' } },
    { path: '/portals/living-heritage/unesco', name: 'heritage-unesco', component: LivingHeritagePortal, meta: { heritagePage: 'unesco' } },
    { path: '/portals/living-heritage/locations/:id', name: 'heritage-location', component: LivingHeritagePortal, meta: { heritagePage: 'location' } },
    { path: '/portals/living-heritage/inventories/:id', name: 'heritage-inventory', component: LivingHeritagePortal, meta: { heritagePage: 'inventory' } },
    { path: '/portals/living-heritage/topic/:wikidata', name: 'heritage-topic', component: MainPage, meta: { heritageTopic: true } },
    { path: '/portals/living-heritage/wikipedia/:language/:topic', name: 'heritage-wikipedia', component: MainPage, meta: { heritageTopic: true } },
    {
      path: '/dev',
      name: 'DevPage',
      component: devpage
    },
    {
      path: '/',
      name: 'LandingPage',
      component: LandingPage
    },
    {
      path: '/wikipedia/:language/:topic',
      component: MainPage
	/*
	redirect: to => {
	  return "/Q5501061"
	}
*/
    },
    {
      path: '/:wikidata/:language?/:topic?',
      name: 'TopicPage',
      component: MainPage
    },
  ]
})
