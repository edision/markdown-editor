import { store } from '../store'

function applyTheme() {
  const root = document.documentElement
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
  if (store.theme === 'dark' || (store.theme === 'system' && dark)) {
    root.dataset.theme = 'dark'
  } else {
    root.dataset.theme = 'light'
  }
  localStorage.setItem('mdstudio:theme', store.theme)
}

function cycleTheme() {
  const order = ['light', 'dark', 'system']
  store.theme = order[(order.indexOf(store.theme) + 1) % order.length]
  applyTheme()
}

export { applyTheme, cycleTheme }
