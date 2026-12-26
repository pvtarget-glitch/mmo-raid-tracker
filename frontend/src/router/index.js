import { createRouter, createWebHashHistory } from 'vue-router'
import { useAuthStore } from '../stores/authStore'
import { setupInterceptors } from '../composables/useApi'

const routes = [
  { path: '/setup', name: 'setup', component: () => import('../views/SetupWizardView.vue'), meta: { title: 'Initial setup' } },
  {
    path: '/board/:token',
    component: () => import('../views/guild/Live.vue'),
    meta: { title: 'LIVE' },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView.vue'),
    meta: { title: 'LOGIN', guest: true },
  },
  {
    path: '/auth/callback',
    name: 'auth-callback',
    component: () => import('../views/AuthCallbackView.vue'),
    meta: { title: 'AUTHENTICATING', guest: true },
  },
  {
    path: '/',
    name: 'guilds',
    component: () => import('../views/GuildSelectorView.vue'),
    meta: { title: 'SERVERS', auth: true },
  },
  {
    path: '/dashboard',
    name: 'dashboard',
    component: () => import('../views/DashboardView.vue'),
    meta: { title: 'DASHBOARD', auth: true, botOwnerOnly: true },
  },
  {
    path: '/commands',
    name: 'commands',
    component: () => import('../views/CommandsView.vue'),
    meta: { title: 'COMMANDS', auth: true, botOwnerOnly: true },
  },
  {
    path: '/guild/:guildId',
    component: () => import('../views/GuildDashboardView.vue'),
    meta: { auth: true },
    children: [
      {
        path: '',
        redirect: (to) => `/guild/${to.params.guildId}/overview`,
      },
      {
        path: 'overview',
        name: 'guild-overview',
        component: () => import('../views/guild/OverviewTab.vue'),
        meta: { title: 'OVERVIEW', tab: 'overview' },
      },
      {
        path: 'bosses',
        name: 'guild-bosses',
        component: () => import('../views/guild/BossSettingsTab.vue'),
        meta: { title: 'BOSS SETTINGS', tab: 'bosses' },
      },
      {
        path: 'custom',
        name: 'guild-custom',
        component: () => import('../views/guild/CustomBossesTab.vue'),
        meta: { title: 'CUSTOM BOSSES', tab: 'custom' },
      },
      {
        path: 'logs',
        name: 'guild-logs',
        component: () => import('../views/guild/KillLogsTab.vue'),
        meta: { title: 'KILL LOGS', tab: 'logs' },
      },
      {
        path: 'attendance',
        name: 'guild-attendance',
        component: () => import('../views/guild/AttendanceTab.vue'),
        meta: { title: 'ATTENDANCE', tab: 'attendance' },
      },
      {
        path: 'schedule',
        name: 'guild-schedule',
        component: () => import('../views/guild/Schedule.vue'),
        meta: { title: 'SCHEDULE', tab: 'schedule' },
      },
      {
        path: 'live',
        name: 'guild-live',
        component: () => import('../views/guild/Live.vue'),
        meta: { title: 'LIVE', tab: 'live' },
      },
      {
        path: 'pack',
        name: 'guild-pack',
        component: () => import('../views/guild/Pack.vue'),
        meta: { title: 'PRESETS', tab: 'pack' },
      },
      {
        path: 'stats',
        name: 'guild-stats',
        component: () => import('../views/guild/Stats.vue'),
        meta: { title: 'ANALYTICS', tab: 'stats' },
      },
      {
        path: 'team',
        name: 'guild-team',
        component: () => import('../views/guild/Team.vue'),
        meta: { title: 'TEAM & DKP', tab: 'team' },
      },
      {
        path: 'audit',
        name: 'guild-audit',
        component: () => import('../views/guild/AuditTab.vue'),
        meta: { title: 'AUDIT', tab: 'audit' },
      },
    ],
  },
  {
    path: '/admin/notify',
    name: 'admin-notify',
    component: () => import('../views/AdminNotifyView.vue'),
    meta: { title: 'BROADCAST', auth: true, botOwnerOnly: true },
  },
  {
    path: '/admin/logs',
    name: 'admin-logs',
    component: () => import('../views/AdminLogsView.vue'),
    meta: { title: 'SYSTEM LOGS', auth: true, botOwnerOnly: true },
  },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore()
  // Ask the server instead of trusting browser storage or a stale authentication state.
  let completed, addressMismatch=false
  try {
    const response=await fetch('/api/setup/status',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)})
    if(!response.ok)throw Error()
    const status=await response.json()
    completed=status.isCompleted
    addressMismatch=!!status.publicOrigin && status.publicOrigin!==window.location.origin
  } catch { completed=false }
  if(completed!==true || addressMismatch){
    authStore.clear()
    if(to.name!=='setup')return {name:'setup'}
    return true
  }
  if(to.name==='setup')return {name:'login'}
  authStore.checkExpiry()
  if (to.meta.auth || to.meta.guest) await authStore.load(to.name === 'auth-callback')

  if (to.meta.auth && !authStore.isLoggedIn) {
    return { name: 'login' }
  }
  if (to.meta.guest && authStore.isLoggedIn) {
    return { name: 'guilds' }
  }
  if (to.meta.botOwnerOnly && !authStore.isBotOwner) {
    return { name: 'guilds' }
  }
})

setupInterceptors(router)

export default router
