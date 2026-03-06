import '@testing-library/jest-dom'

// Node.js v22+ provides a built-in localStorage that lacks standard methods
// (getItem, setItem, removeItem, clear) when --localstorage-file is not set.
// This polyfill provides a working in-memory Storage implementation for tests.
if (typeof localStorage !== 'undefined' && typeof localStorage.getItem !== 'function') {
  const store = new Map<string, string>()
  const storage: Storage = {
    getItem(key: string) {
      return store.get(key) ?? null
    },
    setItem(key: string, value: string) {
      store.set(key, String(value))
    },
    removeItem(key: string) {
      store.delete(key)
    },
    clear() {
      store.clear()
    },
    key(index: number) {
      return [...store.keys()][index] ?? null
    },
    get length() {
      return store.size
    },
  }
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  })
}
