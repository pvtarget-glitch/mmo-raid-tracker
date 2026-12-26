<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useApi } from '../../composables/useApi'
import './operations.css'
const { get, error } = useApi(),
  base = '/guilds/' + useRoute().params.guildId + '/ops/stats',
  stats = ref(),
  names = ref([]),
  boss = ref('')
async function refresh() {
  stats.value = await get(base + '?boss=' + encodeURIComponent(boss.value))
  if (!boss.value) names.value = stats.value.summary.map((b) => b.boss_name)
}
onMounted(refresh)
</script>
<template>
  <section class="ops card">
    <h2>{{ $t('Raid analytics') }}</h2>
    <select v-model="boss" @change="refresh">
      <option value="">{{ $t('All bosses') }}</option>
      <option v-for="name in names">{{ name }}</option>
    </select>
    <p role="alert">{{ $t(error) }}</p>
    <template v-if="stats"
      ><p v-if="!stats.summary.length">{{$t('No kills yet')}}</p><article v-for="s in stats.summary">
        <strong>{{ s.boss_name }}</strong
        >{{ $t('Ally') }} {{ s.ally }} · {{$t('Enemy')}} {{ s.enemy }} · Ø
        {{ s.mean_hours ?? '—' }} h ({{ s.samples }})
      </article>
      <section v-for="key in ['days', 'hours', 'loot', 'activity']">
        <h3>
          {{
            $t(
              {
                days: 'Weekday UTC · Mon = 1',
                hours: 'Hour UTC',
                loot: 'Loot reports',
                activity: 'Top reporters',
              }[key],
            )
          }}
        </h3>
        <div class="row" v-for="r in stats[key]">
          <strong>{{ r.label }}</strong
          ><meter
            :max="Math.max(...stats[key].map((x) => x.total))"
            :value="r.total"
          ></meter
          >{{ r.total }}
        </div>
      </section>
      <h3>{{ $t('Recent kills') }}</h3>
      <article v-for="r in stats.history">
        <time>{{ new Date(r.tod_utc).toLocaleString() }}</time
        >{{ r.boss_name }} · {{ $t(r.who_killed) }} · {{ r.drop_result }} ·
        {{ r.reported_by_tag }}
      </article></template
    >
  </section>
</template>
