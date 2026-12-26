import { readonly, ref, watch } from 'vue'

export const THEMES = Object.freeze(['clean-dark', 'clean-light', 'brutal'])
export const DEFAULT_THEME = 'clean-dark'
const normalizeTheme = value => THEMES.includes(value) ? value : DEFAULT_THEME

function storedTheme() {
  try { return normalizeTheme(localStorage.getItem('theme')) }
  catch { return DEFAULT_THEME }
}

const selected = ref(storedTheme())
export const theme = readonly(selected)
export function setTheme(value) {
  selected.value = normalizeTheme(value)
}

// Apply synchronously before mounting, including when a stored value is invalid.
watch(selected, value => {
  document.documentElement.dataset.theme = value
  try { localStorage.setItem('theme', value) } catch { /* still apply the theme */ }
}, { immediate: true, flush: 'sync' })

export function themeColors() {
  // Read the reactive theme so Chart.js recomputes when the preference changes.
  const current = theme.value
  const css = getComputedStyle(document.documentElement)
  const value = name => css.getPropertyValue(name).trim()
  return {
    theme: current,
    text: value('--text-primary'),
    accent: value('--yellow'),
    grid: value('--chart-grid'),
    series: value('--chart-series'),
    fill: value('--chart-fill'),
    tooltip: value('--bg-root'),
    font: value('--font-ui'),
    borderWidth: Number.parseFloat(value('--border-w')) || 1,
  }
}
