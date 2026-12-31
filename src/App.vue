<template>
  <div id="app" :key="$route.fullPath">
    <router-view/>
  </div>
</template>

<script>
export default {
    name: "App",
    created () {
        var langParamMatch = window.location.search.match(/(\?|&)language=([^&]*)/);
        var langParam = langParamMatch && langParamMatch[2] && decodeURIComponent(langParamMatch[2].replace(/\+/g, ' '));

        if (langParam) {
            this.$i18n.locale = langParam.split('-')[0];
        }
    },
};
</script>

<style>
:root {
  --main-txt-color: #333;
  --main-dimmed: #777;
  --main-dark: #555;
  --main-link-color: #00a3cc;
  --main-transp-gray: #7777;
  --main-modal-color: #ececec;
  --main-yellow: #ffd76e;
  --main-orange: #ea8e43;
  --main-red: #ce492a;
  --main-purple: #a74e77;
  --main-blue: #008aad;
  --main-green: #69a656;
  --color-blend-image-opacity: 1;
  --main-red-dim: #e6cbc6;
  --main-blue-dim: #c0d9df;
  --main-yellow-dim: #f1e8d3;
  --main-shadow: 2px 2px 8px 0px rgba(0, 0, 0, 0.3);
  --main-font-size: 11pt;
  --main-line-height: 1.5;
  --title-font-size: 3.5rem;
  --subtitle-font-size: 1.7rem;
  --subsubtitle-font-size: 1.3rem;
}

html,
body {
  margin: 0px;
  padding: 0px;
  height: 100%;
}

html {
  scrollbar-gutter: stable;
}

#app {
  height: 100%;
}

.main-page {
}

a.external.text {
  padding-left: 0px;
}

body {
  font-family: "Helvetica Neue", "Helvetica", "Arial", sans-serif;
  font-size: var(--main-font-size);
  line-height: var(--main-line-height);
  color: var(--main-txt-color);
  font-weight: 400;
}

.menu-title,
.header-title {
/*   font-family: "Barlow Condensed", sans-serif; */
  color: var(--main-txt-color);
/*   text-transform: uppercase; */
}

h1,
h2 {
  font-weight: bold;
}

a {
  text-decoration: none;
  color: var(--main-link-color);
  transition: color 80ms ease-in, box-shadow 130ms ease-in-out,
    -webkit-box-shadow 130ms ease-in-out;
}

a:hover {
  text-decoration: none;
  color: var(--main-txt-color);
  box-shadow: inset 0 0 0 rgba(0, 0, 0, 0), 0 3px 0 rgba(0, 0, 0, 1);
  outline: 0;
}

.title {
  font-size: var(--title-font-size);
  font-weight: bold;
  line-height: 1em;
  margin-right: 0.2em;
  position: relative;
  /*cursor: pointer;*/
}

.subtitle {
  font-size: var(--subtitle-font-size);
  font-weight: bold;
  line-height: 1.2em;
  margin: 3px 0.2em 0 0;
  position: relative;
  /*cursor: pointer;*/
}

.sub {
  font-size: var(--subsubtitle-font-size);
  margin-top: 1em;
}

.title::first-letter,
.subtitle::first-letter {
  text-transform: capitalize;
}

.left-align {
  display: flex;
  height: 100%;
  align-items: center;
}

.right-align {
  display: flex;
  height: 100%;
  align-items: center;
  float: right;
  clear: both;
}

.button-ok,
.button-cancel {
  font-weight: bold;
  min-width: 120px;
  margin-left: 10px;
  min-height: 35px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  cursor: pointer;
  box-sizing: border-box;
  font-size: 0.85em;
  border-color: var(--main-link-color);
}

.button-ok {
  background: var(--main-link-color);
  color: white;
}

.button-cancel {
  color: var(--main-blue);
  background: white;
}

.button-cancel:hover {
  border: 1px solid var(--main-blue);
}

.toolbar {
  display: flex;
  color: #333;
  padding: 0 20px;
  min-height: 45px; /* Normal height, but line wrap can grow this */
  align-items: flex-start; /* We want multiple lines to align to the top */
  line-height: 1.2;
}

.portal-content .gallery-component > .toolbar,
.home-page .gallery-component > .toolbar,
.home-page .images-component > .toolbar,
.home-page .wikipedia > .toolbar,
.home-page .Wikidata > .toolbar {
  position: sticky;
  top: var(--site-sticky-offset, 0px);
  z-index: 20;
  background: white;
  padding-right: 0;
  flex-wrap: wrap;
  justify-content: flex-end;
  transition: top 220ms ease;
}

.portal-content .gallery-component > .toolbar .header-title,
.home-page .gallery-component > .toolbar .header-title,
.home-page .images-component > .toolbar .header-title,
.home-page .wikipedia > .toolbar .header-title,
.home-page .Wikidata > .toolbar .header-title {
  min-width: 0;
  overflow-wrap: anywhere;
}

.portal-content .gallery-component > .toolbar::before,
.home-page .gallery-component > .toolbar::before,
.home-page .images-component > .toolbar::before,
.home-page .wikipedia > .toolbar::before,
.home-page .Wikidata > .toolbar::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: var(--site-viewport-width, 100vw);
  transform: translateX(-50%);
  background: white;
  z-index: -1;
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  .portal-content .gallery-component > .toolbar,
  .home-page .gallery-component > .toolbar,
  .home-page .images-component > .toolbar,
  .home-page .wikipedia > .toolbar,
  .home-page .Wikidata > .toolbar {
    transition: none;
  }
}

.toolbar-item {
  height: 100%;
  position: relative;
  text-align: left;
}

.toolbar-item a {
  display: flex;
  transition: color 80ms ease-in, background 80ms ease-in;
  justify-content: center;
  cursor: pointer;
  width: 45px;
  line-height: 45px;
}

.toolbar-item-a {
  color: #333;
}

.neg > a > i {
  color: white;
}

.neg:hover > a > i {
  color: var(--main-txt-color);
}

.toolbar-item:hover {
  background: var(--main-txt-color);
}

.neg:hover {
  background: white;
}

.toolbar-item:hover .tooltip {
  visibility: visible;
  opacity: 1;
}

.tooltip {
  visibility: hidden;
  position: absolute;
  z-index: 1;
  background-color: black;
  color: white;
  right: 0;
  white-space: nowrap;
  padding: 5px 7px;
  font-size: 0.85rem;
  top: 115%;
  opacity: 0;
  transition: opacity 0.3s;
  transition-delay: 1s;
  width: max-content;
  line-height: 1;
  font-weight: initial;
}

.tooltip::after {
  content: " ";
  position: absolute;
  bottom: 100%; /* At the top of the tooltip */
  right: 18px;
  margin-left: -5px;
  border-width: 5px;
  border-style: solid;
  border-color: transparent transparent black transparent;
}

.toolbar-item:hover > a {
  color: white;
}

.toolbar-item-a:hover {
  box-shadow: none;
  outline: none;
}

.toolbar-link {
  flex-grow: 10;
  text-align: right;
}

.header {
  display: flex;
}

.header-title {
  flex-grow: 90;
  font-size: 1.5em;
  margin: 0;
  padding-top: 9px; /* To adjust baseline to a good position */
  padding-bottom: 9px; /* For symmetry */
}

.header-link {
  flex-grow: 10;
  text-align: right;
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.header-link a {
  color: var(--main-txt-color);
}

.header-link a:hover {
  box-shadow: none;
  outline: none;
}

.yellow {
  background: var(--main-yellow);
  flex: 1 1 16.67%;
}

.orange {
  background: var(--main-orange);
  flex: 1 1 16.67%;
}

.red {
  background: var(--main-red);
  flex: 1 1 16.67%;
}

.purple {
  background: var(--main-purple);
  flex: 1 1 16.67%;
}

.turquoise {
  background: var(--main-blue);
  flex: 1 1 16.67%;
}

.green {
  background: var(--main-green);
  flex: 1 1 16.67%;
}

.turquoisebar {
  height: 10px;
  background-color: var(--main-blue);
}

.redbar {
  height: 10px;
  background-color: var(--main-red);
}

.greenbar {
  height: 10px;
  background-color: var(--main-green);
}

.haze {
  position: absolute;
  bottom: 0px;
  height: 45px;
  width: 100%;
  background: rgba(255, 255, 255, 0.95);
  text-align: center;
  vertical-align: middle;
}

.text {
  padding-left: 20px;
  padding-right: 20px;
}

.one {
  position: relative;
}

.two {
  background: var(--main-modal-color);
}

.notexpanded figure {
  margin-right: 40px;
  margin-left: 20px;
  float: left;
  width: min-content;
  clear: both;
}

@media all and (max-width: 992px) {
  .column {
    display: block;
  }

  #wiki {
    display: none;
  }

  .row {
    position: relative;
  }

  .data {
    column-width: 350px;
    column-gap: 20px;
  }

  .text-container {
    max-height: 260px;
  }

  figure {
    margin-right: 40px;
    margin-left: 0px;
    float: left;
    width: min-content;
    clear: both;
  }
}

@media all and (max-width: 600px) {
  figure {
    margin: 1em 0;
    width: 100%;
  }

  figure > a > img {
  width: 100%;
  height: auto;
  }
}

@media all and (min-width: 980px) {
  .column {
    flex-direction: column;
  }

  .row {
    display: flex;
    position: relative;
    flex-direction: row;
    overflow-y: hidden;
    /* padding-bottom: 45px; */
    max-height: 350px;
  }

  .row.expanded {
    flex-direction: column;
    overflow: visible;
  }

  .expanded .text-container {
    overflow:visible;
  }

  .expanded .wikipedia {
    width: 900px;
    margin: auto;
    overflow:visible;
  }

  .expanded .data {
    column-width: 350px;
    column-gap: 20px;
  }

  .expanded > figure, .expanded > figure-inline {
    display:initial;
  }

  figure > a > img {
    width: 400px;
    height: auto;
  }

  .excerpt figure > a > img {
    width: 200px;
    height: auto;
  }

  figure {
    margin-right: 50px;
    margin-left: -100px;
    float: left;
    width: min-content;
    clear: both;
  }

  .one {
    flex: 1 1 auto;
  }

  .two {
    flex: 0 0 auto;
    width: 380px;
  }

  .expanded .two {
    width:unset;
  }

  #wiki {
    display: unset;
  }

  #wp,
  #wd {
    display: none;
  }

  .text-container {
    max-height: unset;
  }
}

figure > a:hover, figure-inline > a:hover {
  box-shadow: none;
}

figcaption {
  font-size: 0.85em;
}

table {
  background: none !important;
  border:0 !important;
  border-spacing: 0;
  width: 100%;
  border-collapse: collapse;
}

caption {
  font-size: 1.25em;
  font-weight: bold;
}

tr {
  background: none !important;
  border-bottom: 1px solid var(--main-modal-color);
}

td, th {
  background: none !important;
  padding: 5px;
}

td figure {
  margin-right:0;
  margin-left:0;
}

td figure > a > img {
  width: initial;
  height: auto;
}

.excerpt table {
  display:none;
}

.text-container {
  overflow: hidden;
  padding-bottom: 45px;
}

.topic-reading-section {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: 350px;
}

.topic-reading-section.is-expanded {
  max-height: none;
}

.topic-reading-section > .toolbar {
  flex: 0 0 auto;
}

.topic-reading-section > .text-container {
  flex: 1 1 auto;
  min-height: 0;
  max-height: none;
  overflow: hidden;
}

.topic-reading-section.is-expanded > .text-container {
  overflow: visible;
}

.section-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 45px;
  height: 45px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.toolbar-item:hover > .section-toggle {
  color: white;
}

.toolbar-item:focus-within .tooltip {
  visibility: visible;
  opacity: 1;
}

.mw-reflink-text {
  font-size: 70%;
  vertical-align: top;
}

.dark {
  background: var(--main-modal-color);
}

.expanded {
  max-height: unset;
}

.expanded + .haze,
.expanded > .haze {
  background: unset;
}

.text p {
  margin: 12px 0;
}

.text * ::selection {
  background-color: var(--main-txt-color);
  color: white;
}

i.wikiglyph {
  font-size: 24px;
}

.noprint {
  background-color: white !important;
  color: #333;
  font-size: 95%;
  padding-left: 10px !important;
  margin-bottom: 1em !important;
  border: none !important;
  border-left: 10px solid var(--main-yellow) !important;
}

.thumb-image-header {
  position: absolute;
  display: flex;
  top: 0;
  left: 0;
  width: 100%;
  padding: 0 0 20px;
  box-sizing: border-box;
  background: linear-gradient(
    360deg,
    rgba(0, 0, 0, 0) 0%,
    rgba(0, 0, 0, 0.3) 100%
  );
  opacity: 0;
  transition: opacity 80ms ease-in;
  align-items: center;
  justify-content: space-between;
}

.thumb-image-info {
  position: absolute;
  bottom: 0;
  background: linear-gradient(
    360deg,
    rgba(0, 0, 0, 0.35) 0%,
    rgba(0, 0, 0, 0.25) 50%,
    rgba(0, 0, 0, 0) 100%
  );
  color: white;
  padding: 30px 10px 10px 10px;
  width: 100%;
  box-sizing: border-box;
  line-height: 1.2em;
  opacity: 0;
  transition: opacity 80ms ease-in;
  max-height: 12rem;
}

.thumb-image-info-plain {
  position: absolute;
  bottom: 0;
  color: white;
  padding: 30px 10px 10px 10px;
  width: 100%;
  box-sizing: border-box;
  line-height: 1.2em;
  opacity: 0;
  transition: opacity 80ms ease-in;
}

.thumb-title {
  line-height: 1.1rem;
  max-height: 11.6em;
  overflow: hidden;
}

.thumb-credit {
  line-height: 1.1rem;
}

.over {
  padding-bottom: 0.1em;
}

.gallery-title {
/*   font-family: barlow condensed; */
/*   text-transform: uppercase; */
  font-size: 1.2em;
  font-weight: 600;
}

.gallery {
  height: 40vh;
  display: flex;
  padding: 0 0 10px 10px;
  overflow-x: auto;
  overflow-y: hidden;
}

.gallery-item {
  height: 100%;
  width: fit-content;
  margin-right: 10px;
  box-sizing: border-box;
  position: relative;
  cursor: pointer;
  background: var(--main-blue);
  isolation: isolate;
}

.gallery-item * {
  opacity: 1;
  transition: opacity 80ms ease-in;
}

.gallery-item > img {
  height: 100%;
  background: white;
  max-width: 400px;
  object-fit: cover;
}

.gallery-item:hover .gallery-image,
.gallery-item:focus-within .gallery-image {
  -webkit-filter: grayscale(100%) brightness(1.5);
  filter: grayscale(100%) brightness(1.5);
  mix-blend-mode: multiply;
  opacity: var(--color-blend-image-opacity);
}

.gallery-item:hover * {
  transition: opacity 80ms ease-in;
}

.appearing {
  height: 0;
  opacity: 0;
  transition: height 80ms ease-in;
  padding-bottom: 0;
}

.gallery-item:hover .appearing {
  height: unset;
  opacity: 1;
  padding: 3px 0 0 0;
}

.list {
  columns: 350px;
  margin: 0 10px 0;
  padding: 15px 10px;
}

.listrow {
  padding-bottom: 0.5em;
  line-height: 1.3em;
  -webkit-column-break-inside: avoid;
}

.data-select {
  display: block;
  background: var(--main-red);
  color: white;
  padding: 0 7px;
  border-radius: 1em;
  line-height: 1.25;
  cursor: pointer;
  margin-right: 3px;
  /* transition: background 80ms ease-in, color 80ms ease-in; */
}

.data-button {
  display: inline-block;
  position: absolute;
  right: 0;
  margin: 7px;
  background: var(--main-dimmed);
  color: white;
  padding: 0 7px;
  border-radius: 1em;
  line-height: 1.25;
  cursor: pointer;
}

.data-select::after {
  font-family: "WikiFont-Glyphs";
  font-weight: 400;
  content: " \e061";
  font-size: 0.7em;
}

.data-select:hover,
.ner:hover,
.data-button:hover,
.key > .data-select:hover,
.action > .data-select:hover {
  background: black;
  /* border-radius: 0;*/
  color: white;
  box-shadow: none;
}

.unedited {
  color: var(--main-red);
}

.unedited:hover {
  color: black;
  cursor: pointer;
}

.linked {
  color: var(--main-link-color);
  background: white;
}

.action,
.action > .data-select {
  color: #999;
  background: white;
}

.active-term {
  background: var(--main-txt-color);
  border-radius: 0;
}

.block {
  display: inline-block;
}

.intro {
  padding: 0 20px 10px 20px;
  color: var(--main-dimmed);
}

.key > .data-select {
  border-bottom-right-radius: 0;
  border-top-right-radius: 0;
  background: var(--main-dimmed);
  margin-right: 1px;
}

.value > .data-select {
  border-bottom-left-radius: 0;
  border-top-left-radius: 0;
}

.compound {
  display: inline-flex;
}

.lds-heart {
  display: inline-block;
  position: relative;
  width: 64px;
  height: 64px;
  transform: rotate(45deg);
  transform-origin: 32px 32px;
}
.lds-heart div {
  top: 23px;
  left: 19px;
  position: absolute;
  width: 26px;
  height: 26px;
  background: var(--main-red);
  animation: lds-heart 1.2s infinite cubic-bezier(0.215, 0.61, 0.355, 1);
}
.lds-heart div:after,
.lds-heart div:before {
  content: " ";
  position: absolute;
  display: block;
  width: 26px;
  height: 26px;
  background: var(--main-red);
}
.lds-heart div:before {
  left: -17px;
  border-radius: 50% 0 0 50%;
}
.lds-heart div:after {
  top: -17px;
  border-radius: 50% 50% 0 0;
}
@keyframes lds-heart {
  0% {
    transform: scale(0.95);
  }
  5% {
    transform: scale(1.1);
  }
  39% {
    transform: scale(0.85);
  }
  45% {
    transform: scale(1);
  }
  60% {
    transform: scale(0.95);
  }
  100% {
    transform: scale(0.9);
  }
}

.header-marks {
  position: absolute;
  right: 0;
  display: flex;
  align-items: start;
  margin: 20px 20px 0 0;
}

.header-coa {
  max-height: 35vh;
  max-width: 200px;
  margin-left: 20px;
}

.header-neg {
  filter: invert(100%);
  max-height: 35vh;
  max-width: 200px;
  margin-left: 20px;
}

.header-logo {
  filter: drop-shadow(0 0 15px rgba(255,255,255,1)) drop-shadow(0 0 20px rgba(255,255,255,1)) drop-shadow(0 0 40px rgba(255,255,255,1));
  max-height: 35vh;
  max-width: 200px;
  margin-left: 20px;
}

.bottomshade {
  position: absolute;
  width: 100%;
  left: 0px;
  right: 0px;
  bottom: 0px;
  background: linear-gradient(
    360deg,
    rgba(0, 0, 0, 0.4) 0%,
    rgba(0, 0, 0, 0.17) 50%,
    rgba(0, 0, 0, 0) 100%
  );
  padding-top: 35px;
}

.noshade {
  position: absolute;
  width: 100%;
  left: 0px;
  right: 0px;
  bottom: 0px;
  padding-top: 35px;
}

.titlebox {
  position: relative;
  color: #fff;
  margin: 0 20px;
  bottom: 20px;
}

.line {
  display: flex;
}

.line-type {
  margin-right: 3px;
}

.info-cubes {
  margin-top: 1em;
  display: -webkit-box;
  display: -ms-flexbox;
  display: flex;
  flex-wrap: wrap;
}

.info-cube {
  flex: 1 1 300px;
  padding-right: 1rem;
}

.subfirst {
  padding-top: 0;
  font-size: var(--subsubtitle-font-size);
  margin: 0;
}

.icon {
    width: 20px;
}

/* Image grid styles used in ImageGrid and BaseMapDialog */

.header-item {
  line-height: 1;
  height: 30px;
  width: 30px;
}

.header-item a {
  height: 100%;
  display: flex;
  align-items: center;
  transition: color 80ms ease-in, background 80ms ease-in;
  justify-content: center;
  cursor: pointer;
  box-shadow: none;
  color: white;
}

.header-item:hover {
  background: white;
}

.header-item:hover a {
  color: var(--main-txt-color);
}

.icon-image {
  width: 50px;
}

.icon-flag {
  height: 20px;
}

.grid-items {
  display: flex;
  flex-wrap: wrap;
  margin-left: 3px;
}

.grid-item {
  cursor: pointer;
  position: relative;
  margin: 0 3px 3px 0;
  flex: auto;
  display: flex;
  flex-direction: column;
}

.grid-items > .grid-item {
  isolation: isolate;
}

.grid-items > .grid-item:hover, .grid-items > .grid-item:focus-within {
  background: var(--main-blue);
}

.grid-items > .grid-item:hover .thumb-image, .grid-items > .grid-item:focus-within .thumb-image {
  filter: grayscale(100%) brightness(1.5);
  mix-blend-mode: multiply;
  opacity: var(--color-blend-image-opacity);
}

.grid-item:hover * {
  opacity: 1;
  transition: opacity 80ms ease-in;
}

.thumb-image {
  height: 13rem;
  object-fit: cover;
}

.menu-link {
    color: var(--main-red) !important;
    font-weight: bold;
}

.menu-link:hover {
    color:white !important;
}

.maplibregl-popup-content {
  padding: 0px;
}

.popup-body {
  display: flex;
  transition: 80ms;
}

.popup-body:hover {
  background-color: rgba(0,0,0,.05);
}

.popup-image {
  width: 75px;
  object-fit: cover;
}

.popup-txt {
  padding:8px;
}

a .popup-txt {
  color: var(--main-txt-color);
}

a:hover .popup-txt {
  color: black;
}

.listblock {
  padding:0.5em 0;
  display: flex;
  cursor: pointer;
}

.listblock .icon {
  width:75px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.listblock .content {
  display: flex;
  justify-content: center;
  flex-direction: column;
}

.listblock:hover {
  background-color: var(--main-modal-color);
}

.listblock a {
  color: var(--main-txt-color);
}

.listblock a:hover {
  box-shadow:none;
}

</style>
