import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useAuthStore = defineStore('auth', () => {
  // Remove obsolete bearer credentials from older dashboard versions.
  try { localStorage.removeItem('scp_jwt') } catch {}
  const user = ref(null)
  const isLoggedIn = computed(() => !!user.value)
  const isBotOwner = computed(() => !!user.value?.isBotOwner)
  let loaded = false, pending = null, lastCheck = 0

  function clear() { user.value = null; loaded = true }
  function checkExpiry() {
    if (user.value?.expiresAt && Date.now() / 1000 >= user.value.expiresAt) clear()
  }

  async function load(force = false) {
    checkExpiry()
    if (pending) return pending
    if (loaded && !force && Date.now() - lastCheck < 60000) return user.value
    pending = (async () => {
      try {
        const response = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(10000) })
        if (!response.ok) { clear(); return null }
        const identity = await response.json()
        if (!identity || typeof identity.sub !== 'string' || typeof identity.username !== 'string' ||
            !Number.isSafeInteger(identity.expiresAt) || identity.expiresAt <= Date.now() / 1000) {
          clear(); return null
        }
        user.value = identity
        return identity
      } catch {
        clear(); return null
      } finally {
        loaded = true; lastCheck = Date.now(); pending = null
      }
    })()
    return pending
  }

  async function logout() {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(10000) })
      if (!response.ok && response.status !== 401) return false
      clear(); lastCheck = Date.now(); return true
    } catch { return false }
  }

  return { user, isLoggedIn, isBotOwner, load, logout, clear, checkExpiry }
})
