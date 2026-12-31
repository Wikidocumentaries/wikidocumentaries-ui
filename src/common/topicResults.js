import { sortResults } from '@/common/utils'
import { VIEW_MODES } from '@/common/viewModes'

export function selectTopicResults (results, sort, mode, locale, limit) {
  let selected = results
  let selectedMode = mode
  if (selectedMode === VIEW_MODES.GALLERY) {
    if (selected.some(item => item.image)) {
      selected = selected.filter(item => item.image)
    } else {
      selectedMode = VIEW_MODES.LIST
    }
  }
  return {
    items: selected.sort(sortResults(sort, locale)).slice(0, limit),
    mode: selectedMode
  }
}
