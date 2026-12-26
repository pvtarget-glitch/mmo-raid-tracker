<script setup>
import { t } from '../../locale'
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useApi } from '../../composables/useApi'
import './operations.css'
const { get, put, error } = useApi(),
  base = '/guilds/' + useRoute().params.guildId + '/ops/pack',
  rows = ref([]),
  hours = ref(12),
  win = ref(1),
  pick = ref([]),
  message = ref('')
onMounted(async () => (rows.value = await get(base)))
function add() {
  rows.value.push({
    bossName: '',
    displayName: '',
    respawnHours: 12,
    spawnWindowHours: 1,
    category: 'custom',
    disabled: false,
    trackDrop: false,
    dropLabel: 'Drop',
    x: null,
    y: null,
    plan: { mode: 'interval', time: '12:00', days: '' },
  })
}
function bulk() {
  for (const i of pick.value)
    Object.assign(rows.value[i], {
      respawnHours: hours.value,
      spawnWindowHours: win.value,
    })
}
function download() {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ rows: rows.value }, null, 2)], {
      type: 'application/json',
    }),
  )
  a.download = 'raid-pack.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
async function load(e) {
  try {
    const file = e.target.files[0]
    if (file.size > 100000) throw Error()
    const data = JSON.parse(await file.text())
    if (
      !Array.isArray(data.rows) ||
      !data.rows.every((b) => b && typeof b.bossName === 'string')
    )
      throw Error()
    rows.value = data.rows
    pick.value = []
    message.value = 'Preview'
  } catch {
    message.value = 'Invalid JSON'
  }
}
async function save() {
  if (!confirm(t('Apply changes to listed bosses?'))) return
  rows.value = await put(base, { rows: rows.value })
  pick.value = []
  message.value = 'Saved ✓'
}
</script>
<template>
  <section class="ops card" @input="message = ''">
    <h2>{{ $t('Preset builder') }}</h2>
    <p>
      {{
        $t(
          'Import a JSON pack from a server using the same game. Saving merges the listed bosses. Built-in names stay fixed.',
        )
      }}
    </p>
    <p v-if="!rows.length && !error">
      {{ t('Start by adding a boss or importing a JSON pack.') }}
    </p>
    <div class="row">
      <input type="file" accept=".json" @change="load" /><button
        @click="download"
      >
        {{ $t('Export JSON') }}</button
      ><button @click="add">{{ $t('Add boss') }}</button
      ><button @click="save">{{ $t('Save pack') }}</button>
    </div>
    <div class="row">
      {{ $t('Respawn / window (h)')
      }}<input type="number" step=".01" v-model="hours" /><input
        type="number"
        step=".01"
        v-model="win"
      /><button @click="bulk">{{ $t('Apply to selected') }}</button>
    </div>
    <p role="alert">{{ error || t(message) }}</p>
    <article v-for="(b, i) in rows">
      <input
        type="checkbox"
        v-model="pick"
        :value="i"
        :aria-label="$t('Select')"
      /><input v-model="b.bossName" placeholder="ID" /><input
        v-model="b.displayName"
        :placeholder="$t('Name')"
      /><input v-model="b.category" :placeholder="$t('Category')" />
      <label v-for="key in ['respawnHours', 'spawnWindowHours', 'x', 'y']"
        >{{ $t(key) }}
        <input
          style="width: 7em"
          type="number"
          step=".01"
          :value="b[key]"
          @input="
            b[key] =
              $event.target.value === '' ? null : $event.target.valueAsNumber
          "
      /></label>
      <label
        ><input type="checkbox" v-model="b.disabled" />
        {{ $t('Disabled') }}</label
      ><label
        ><input type="checkbox" v-model="b.trackDrop" /> {{ $t('Loot') }}</label
      ><input v-if="b.trackDrop" v-model="b.dropLabel" />
    </article>
  </section>
</template>
