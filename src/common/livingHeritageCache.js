const PREFIX = 'living-heritage-v1:'
const MAX_ENTRIES = 12

export function readHeritageCache (key) {
  try {
    const value = window.sessionStorage.getItem(PREFIX + key)
    if (value === null) return null
    try {
      return JSON.parse(value)
    } catch (error) {
      console.warn('Living Heritage cache contained invalid data:', error)
      window.sessionStorage.removeItem(PREFIX + key)
      return null
    }
  } catch (error) {
    console.warn('Living Heritage cache could not be read:', error)
    return null
  }
}

export function writeHeritageCache (key, value) {
  try {
    const storage = window.sessionStorage
    const storageKey = PREFIX + key
    const encoded = JSON.stringify(value)
    const keys = Object.keys(storage).filter(entry => entry.startsWith(PREFIX) && entry !== storageKey)
    while (keys.length >= MAX_ENTRIES) storage.removeItem(keys.shift())
    while (true) {
      try {
        storage.setItem(storageKey, encoded)
        return
      } catch (error) {
        if (error.name !== 'QuotaExceededError' || !keys.length) throw error
        storage.removeItem(keys.shift())
      }
    }
  } catch (error) {
    console.warn('Living Heritage cache could not be saved:', error)
  }
}

export function removeHeritageCache (key) {
  try {
    window.sessionStorage.removeItem(PREFIX + key)
  } catch (error) {
    console.warn('Living Heritage cache could not be cleared:', error)
  }
}
