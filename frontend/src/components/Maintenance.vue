<script setup>
import { onMounted, ref } from 'vue'
import { useApi } from '../composables/useApi'
import { t } from '../locale'
import '../views/guild/operations.css'
const { get, put, error } = useApi(),
  data = ref()
async function load() {
  data.value = await get('/maintenance')
}
async function run(kind) {
  if (confirm(t(kind) + '?')) {
    await put('/maintenance/' + kind, {})
    await load()
  }
}
onMounted(load)
</script>
<template>
  <section class="ops card">
    <h2>{{ t('Maintenance') }}</h2>
    <p role="alert">{{ $t(error) }}</p>
    <div v-if="data" class="row">
      <span v-for="(ok, name) in data.services"
        >{{ name }} {{ ok == null ? '—' : ok ? '✓' : '×' }}</span
      >
      <button @click="load">↻</button
      ><button @click="run('backup')">{{ t('backup') }}</button
      ><button @click="run('update')">{{ t('update') }}</button>
    </div>
    <small>{{ t('Requires host worker') }}</small>
    <div v-for="j in data?.jobs">
      {{ t(j.kind) }} · {{ t(j.state) }} ·
      {{ new Date(j.requested_at).toLocaleString() }}
    </div>
  </section>
</template>
