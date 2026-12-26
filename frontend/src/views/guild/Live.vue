<script setup>
import { t } from '../../locale'
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { useApi } from '../../composables/useApi'
import './operations.css'
const { get, put, error } = useApi(),
  route = useRoute(),
  token = route.params.token,
  base = '/guilds/' + route.params.guildId + '/ops'
const loaded = ref(false),
  pool = ref([]),
  clock = ref(Date.now()),
  filter = ref(''),
  category = ref(''),
  link = ref(''),
  selected = ref(),
  minutes = ref(0),
  side = ref('Ally'),
  loot = ref(''),
  alerts = ref(false),
  seen = new Set(),
  busy = ref(false)
const status = (b) =>
  !b.log || Date.parse(b.log.windowEnd) <= clock.value
    ? 'Idle'
    : Date.parse(b.log.windowStart) <= clock.value
      ? 'Open'
      : 'Waiting'
const target = (b) =>
  b.log?.[status(b) === 'Open' ? 'windowEnd' : 'windowStart']
const list = computed(() =>
  pool.value
    .filter(
      (b) =>
        (!filter.value || status(b) === filter.value) &&
        (!category.value || category.value === (b.category || b.type)),
    )
    .sort(
      (a, b) =>
        (Date.parse(target(a)) || Infinity) -
        (Date.parse(target(b)) || Infinity),
    ),
)
function left(b) {
  let s = Math.ceil((Date.parse(target(b)) - clock.value) / 1000)
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
let tick,
  poll,
  seq = 0
async function refresh() {
  const id = ++seq
  try {
    const data = await get(token ? '/board/' + token : base)
    if (id === seq) pool.value = data
  } catch (e) {
    if (id === seq) {
      pool.value = []
      selected.value = null
      if (token && e.response?.status === 404)
        error.value = 'This board link is invalid or has been revoked.'
    }
  } finally {
    if (id === seq) loaded.value = true
  }
}
onMounted(() => {
  refresh()
  poll = setInterval(refresh, 15000)
  tick = setInterval(() => {
    clock.value = Date.now()
    if (alerts.value)
      for (const b of pool.value) {
        const key = b.bossName + b.log?.windowStart
        if (status(b) === 'Open' && !seen.has(key)) {
          seen.add(key)
          navigator.serviceWorker.ready.then((r) =>
            r.showNotification(b.displayName, {
              body: t('Open'),
              tag: key,
              data: { clientUrl: location.href },
            }),
          )
        }
      }
  }, 1000)
})
onUnmounted(() => {
  clearInterval(tick)
  clearInterval(poll)
})
async function notify() {
  if (alerts.value) {
    alerts.value = false
    return
  }
  if (
    !window.Notification ||
    !navigator.serviceWorker ||
    (await Notification.requestPermission()) !== 'granted'
  )
    return alert(t('Notifications unavailable'))
  alerts.value = true
}
async function share(enabled) {
  if (
    !confirm(
      enabled ? t('Replace existing public link?') : t('Revoke public link?'),
    )
  )
    return
  const r = await put(base + '/share', { enabled })
  link.value = r.token ? location.origin + '/#/board/' + r.token : ''
}
function select(b) {
  selected.value = b
  minutes.value = 0
  loot.value = ''
}
async function submit(mode) {
  const b = selected.value
  if (!confirm(t(mode) + ' · ' + b.displayName + '?')) return
  busy.value = true
  try {
    await put(
      base + (mode === 'Report' ? '/report/' : '/correct/') + b.bossName,
      mode === 'Report'
        ? { minutes: minutes.value, loot: loot.value, side: side.value }
        : {
            id: b.log.id,
            time:
              mode === 'Undo'
                ? undefined
                : new Date(Date.now() - minutes.value * 60000).toISOString(),
          },
    )
    selected.value = null
    await refresh()
  } finally {
    busy.value = false
  }
}
async function observe(b) {
  await put(base + '/seen/' + b.log.id, {})
  await refresh()
}
</script>
<template>
  <section class="ops card">
    <h2>{{ $t('Live raids') }}</h2>
    <div class="row">
      <select v-model="filter" :aria-label="$t('Status')">
        <option value="">{{ $t('All statuses') }}</option>
        <option value="Open">{{ $t('Open') }}</option>
        <option value="Waiting">{{ $t('Waiting') }}</option>
        <option value="Idle">{{ $t('Idle') }}</option>
      </select>
      <select v-model="category" :aria-label="$t('Category')">
        <option value="">{{ $t('All categories') }}</option>
        <option v-for="c in new Set(pool.map((b) => b.category || b.type))">
          {{ c }}
        </option>
      </select>
      <button @click="notify">
        {{ $t('Alerts') }} {{ alerts ? '✓' : '–' }}
      </button>
      <template v-if="!token"
        ><button @click="share(true)">{{ $t('Create public link') }}</button
        ><button @click="share(false)">
          {{ $t('Revoke link') }}
        </button></template
      >
    </div>
    <input v-if="link" readonly :value="link" @click="$event.target.select()" />
    <div v-if="list.some((b) => b.x != null && b.y != null)" class="gridmap">
      <button
        v-for="b in list.filter((b) => b.x != null && b.y != null)"
        :style="{ left: b.x + '%', top: b.y + '%' }"
        @click="select(b)"
      >
        {{ b.displayName }}
      </button>
    </div>
    <p v-if="error" role="alert">{{ $t(error) }}</p>
    <p v-else-if="!loaded">{{ $t('Loading…') }}</p>
    <p v-else-if="!pool.length">
      {{ $t('No active bosses.') }}
      <span v-if="!token">{{
        $t('Choose a game in Overview or add a custom boss.')
      }}</span>
    </p>
    <p v-else-if="!list.length">{{ $t('No bosses match the filters.') }}</p>
    <form v-if="selected && !token" @submit.prevent="submit('Report')">
      <strong>{{ selected.displayName }}</strong><label
        >{{ $t('Minutes ago') }}
        <input type="number" min="0" max="10080" required v-model="minutes"
      /></label>
      <select v-model="side">
        <option value="Ally">{{ $t('Ally') }}</option>
        <option value="Enemy">{{ $t('Enemy') }}</option></select
      ><input
        v-if="selected.trackDrop"
        v-model="loot"
        :placeholder="selected.dropLabel"
        maxlength="128"
        required
      />
      <button :disabled="busy">{{ $t('Report') }}</button><template
        v-if="selected.log && selected.log.whoKilled !== 'Scheduled'"
        ><button type="button" :disabled="busy" @click="submit('Edit')">
          {{ $t('Edit time') }}</button
        ><button type="button" :disabled="busy" @click="submit('Undo')">
          {{ $t('Undo') }}
        </button></template
      ><button type="button" @click="selected = null">×</button>
    </form>
    <article v-for="b in list" :key="b.bossName">
      <strong>{{ b.displayName }}</strong>{{ $t(status(b)) }}
      <time v-if="status(b) !== 'Idle'"
        >{{ new Date(target(b)).toLocaleString() }} · {{ left(b) }}</time
      ><button v-if="!token && status(b) === 'Open'" @click="observe(b)">
        {{ $t('Seen now') }}</button
      ><button v-if="!token" @click="select(b)">TOD</button>
    </article>
  </section>
</template>
