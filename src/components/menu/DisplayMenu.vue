<template>
    <ToolbarMenu icon="wikiglyph-display" :tooltip="$t('topic_page.Works.displayMenuTooltip')" :items="toolbarActionMenuItems" @doMenuItemAction="onDoMenuItemAction">
        <div slot="menu-title">{{ $t('topic_page.Works.displayMenuTitle') }}</div>
    </ToolbarMenu>
</template>

<script>

import ToolbarMenu from '@/components/menu/ToolbarMenu'
import { VIEW_MODES } from '@/common/viewModes'

export default {
    name: 'DisplayMenu',
    props: {
      doDisplayChange: Function,
      map: { type: Boolean, default: false },
      cardGrid: { type: Boolean, default: false }
    },
    computed: {
        toolbarActionMenuItems () {
            const items = [
                {
                    id: VIEW_MODES.GALLERY,
                    text: 'topic_page.Works.displayMenuOptionGallery'
                },
                {
                    id: VIEW_MODES.LIST,
                    text: 'topic_page.Works.displayMenuOptionList'
                }
            ]
            if (this.map) {
                items.push({
                    id: VIEW_MODES.MAP,
                    text: 'topic_page.Works.displayMenuOptionMap'
                })
            }
            if (this.cardGrid) {
                items.push({
                    id: VIEW_MODES.CARD_GRID,
                    text: 'LivingHeritage.cardGrid'
                })
            }
            return items
        }
    },
    components: {
        ToolbarMenu,
    },
    methods: {
        onDoMenuItemAction (menuItem) {
            this.$emit('doDisplayChange', menuItem);
        }
    }
}
</script>

<!-- Add "scoped" attribute to limit CSS to this component only -->
<style scoped>


</style>
