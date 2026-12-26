<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { useApi } from '../../composables/useApi'
import './operations.css'
const { get, put, error, loading } = useApi(),
  base = '/guilds/' + useRoute().params.guildId + '/ops'
const pool = ref([]),
  name = ref(''),
  saved = ref(false)
const boss = computed(() => pool.value.find((b) => b.bossName === name.value))
onMounted(async () => {
  pool.value = (await get(base)).map((b) => ({
    ...b,
    plan: b.plan ?? { mode: 'interval', time: '12:00', days: '' },
  }))
  name.value = pool.value[0]?.bossName
})
async function save() {
  saved.value = false
  await put(base + '/schedule/' + name.value, boss.value.plan)
  saved.value = true
}
const roles = ref([]),
  role = ref(''),
  level = ref(1),
  levels = ['Viewer', 'Member', 'Reporter', 'Raid Leader']
onMounted(async () => (roles.value = await get(base + '/roles')))
async function change(id, n) {
  roles.value = await put(base + '/roles/' + id, { level: n })
}
</script>
<template>
  <section class="ops card" @input="saved = false">
    <h2>{{ $t('Spawn schedule · UTC') }}</h2>
    <p v-if="!pool.length && !loading && !error">
      {{ $t('Choose a game in Overview or add a custom boss.') }}
    </p>
    <select v-else-if="pool.length" v-model="name" :aria-label="$t('Boss')">
      <option v-for="b in pool" :value="b.bossName">{{ b.displayName }}</option>
    </select>
    <form v-if="boss" @submit.prevent="save">
      <select v-model="boss.plan.mode" :aria-label="$t('Mode')">
        <option value="interval">{{ $t('interval') }}</option>
        <option value="daily">{{ $t('daily') }}</option>
        <option value="weekly">{{ $t('weekly') }}</option>
        <option value="calendar">{{ $t('calendar') }}</option>
      </select>
      <label v-if="boss.plan.mode !== 'interval'"
        >UTC <input type="time" required v-model="boss.plan.time" /> →
        {{
          new Date(
            new Date().toISOString().slice(0, 10) + 'T' + boss.plan.time + 'Z',
          ).toLocaleTimeString()
        }}
        {{ $t('local (today)') }}</label
      >
      <label v-if="['weekly', 'calendar'].includes(boss.plan.mode)"
        >{{
          boss.plan.mode === 'weekly'
            ? $t('Mon 1 … Sun 7 (1,3,7)')
            : $t('YYYY-MM-DD, YYYY-MM-DD')
        }}
        <input required v-model="boss.plan.days"
      /></label>
      <button>{{ $t('Save schedule') }}</button><span v-if="saved">{{
        $t('Saved ✓')
      }}</span>
    </form>
    <h2>{{ $t('Discord roles') }}</h2>
    <p>
      {{
        $t(
          'Without rules everyone can report. With rules unmatched users can only view. Administrators retain full access.',
        )
      }}
    </p>
    <form @submit.prevent="change(role, level)">
      <input
        required
        pattern="[0-9]{1,20}"
        :placeholder="$t('Discord role ID')"
        v-model="role"
      /><select v-model="level">
        <option v-for="(label, i) in levels" :value="i">
          {{ $t(label) }}
        </option></select
      ><button>{{ $t('Save role') }}</button>
    </form>
    <article v-for="r in roles">
      {{ r.role_id }} · {{ $t(levels[r.level])
      }}<button @click="change(r.role_id, -1)">{{ $t('Remove') }}</button>
    </article>
    <p role="alert">{{ $t(error) }}</p>
  </section>
</template>
