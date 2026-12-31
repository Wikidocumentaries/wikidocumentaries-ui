<template>
    <DisplayMenu map @doDisplayChange="$emit('doDisplayChange', $event)" />
</template>

<script>
import DisplayMenu from '@/components/menu/DisplayMenu'

export default {
    name: 'ComponentViewModeMenu',
    components: { DisplayMenu }
}
</script>
