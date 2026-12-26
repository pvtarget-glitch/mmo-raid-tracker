<script setup>
import { onMounted, ref } from 'vue'
import { useApi } from '../../composables/useApi'
import { useRoute } from 'vue-router'
import './operations.css'
const { get, put, error, loading } = useApi(),
  base = '/guilds/' + useRoute().params.guildId + '/ops',
  team = ref(),
  user = ref(''),
  item = ref(''),
  cost = ref(1)
const request = ref()
onMounted(async () => (team.value = await get(base + '/team')))
async function award() {
  if (!confirm(item.value + ' → ' + user.value + ' · ' + cost.value + ' DKP?'))
    return
  request.value ??= crypto.randomUUID()
  team.value = await put(base + '/award', {
    request: request.value,
    user: user.value,
    item: item.value,
    cost: cost.value,
  })
  item.value = ''
  request.value = null
}
</script>
<template>
  <section class="ops card">
    <h2>{{ $t('Raid roster · /signup') }}</h2>
    <p role="alert">{{ $t(error) }}</p>
    <template v-if="team">
      <p v-if="!team.roster.length">{{$t('No signups yet. Use /signup in Discord.')}}</p><article v-for="r in team.roster">
        {{ new Date(r.window_start).toLocaleString() }} · {{ r.boss_name }} ·
        {{ r.tag }} · {{ r.job }}
      </article>
      <h2>{{ $t('DKP · 1 per check-in') }}</h2>
      <article v-for="p in team.players">
        <strong>{{ p.tag }}</strong
        >{{ p.balance }} / {{ p.earned }} DKP
      </article>
      <p v-if="!team.players.length">{{$t('Check in on a raid card to earn DKP.')}}</p><form v-else @submit.prevent="award"  @input="request = null">
        <select required v-model="user">
          <option v-for="p in team.players" :value="p.user_id">
            {{ p.tag }}
          </option></select
        ><input
          :placeholder="$t('Item')"
          required
          maxlength="128"
          v-model="item"
        /><input type="number" required min="0" v-model="cost" /><button
          :disabled="loading"
        >
          {{ $t('Award loot') }}
        </button>
      </form>
      <article v-for="r in team.loot">
        {{ new Date(r.created_at).toLocaleString() }} · {{ r.item }} →
        {{
          team.players.find((p) => p.user_id === r.user_id)?.tag || r.user_id
        }}
        · −{{ r.cost }} DKP
      </article></template
    >
  </section>
</template>
