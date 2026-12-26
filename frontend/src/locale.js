import { ref, watchEffect } from 'vue'
import ru from './ru.json'
const translations = { ru }
export const language = ref(
  localStorage.getItem('language') ||
    (navigator.language.startsWith('ru') ? 'ru' : 'en'),
)
export function t(key) {
  const dict = translations[language.value]
  return dict && typeof key === 'string' && Object.hasOwn(dict, key)
    ? dict[key]
    : key
}
watchEffect(() => {
  document.documentElement.lang = language.value
  localStorage.setItem('language', language.value)
})
