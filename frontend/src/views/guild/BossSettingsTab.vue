<template>
	<div class="boss-settings-tab">
		<h2 class="page-title">{{ $t('BOSS SETTINGS') }}</h2>

		<div class="card">
			<div class="card-title">{{ $t('ADD / EDIT OVERRIDE') }}</div>
			<div class="card-desc">{{ $t('Override default respawn timers for this server') }}</div>

			<div class="form-row cols-3" style="margin-bottom: 12px">
				<div class="form-group">
					<label>{{ $t('Boss') }}</label>
					<select v-model="form.bossName">
						<option value="">{{ $t('Select...') }}</option>
						<option v-for="b in guildStore.bossDefaultsList" :key="b.name" :value="b.name">
							{{ b.displayName || b.name }}
						</option>
					</select>
				</div>
				<div class="form-group">
					<label>{{ $t('Respawn (hours)') }}</label>
					<input type="number" v-model.number="form.respawnHours" min="0" step="0.01" />
				</div>
				<div class="form-group">
					<label>{{ $t('Window (hours)') }}</label>
					<input type="number" v-model.number="form.spawnWindowHours" min="0.01" step="0.01" />
				</div>
			</div>

			<RaidFields :form="form"/>
<BrutalButton variant="primary" :disabled="!form.bossName" @click="saveOverride">
				{{ $t('SAVE OVERRIDE') }}
			</BrutalButton>
		</div>

		<div class="card">
			<div class="card-title">{{ $t('ALL BOSSES') }}</div>
			<table>
				<thead>
					<tr>
						<th>{{ $t('Boss') }}</th>
						<th>{{ $t('Type') }}</th>
						<th>{{ $t('Respawn') }}</th>
						<th>{{ $t('Window') }}</th>
						<th>{{ $t('Status') }}</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					<BossRow
						v-for="boss in guildStore.bossDefaultsList"
						:key="boss.name"
						:boss="boss"
						:override="guildStore.overrideMap[boss.name]"
						@reset="resetOverride"
					/>
				</tbody>
			</table>
		</div>
	</div>
</template>

<script setup>
import RaidFields from '../../components/RaidFields.vue'
import {profile as loot} from "../../composables/profile"
import { reactive } from 'vue'
import { useRoute } from 'vue-router'
import { useGuildStore } from '../../stores/guildStore'
import { useToastStore } from '../../stores/toastStore'
import { useApi } from '../../composables/useApi'
import BrutalButton from '../../components/BrutalButton.vue'
import BossRow from '../../components/BossRow.vue'

const route = useRoute()
const guildStore = useGuildStore()
const toastStore = useToastStore()
const { put, del, get } = useApi()

const form = reactive({ ...loot(),
	bossName: '',
	respawnHours: 24,
	spawnWindowHours: 4,
})

import {watch} from 'vue'
watch(()=>form.bossName,name=>{
const b=guildStore.overrideMap[name]??guildStore.bossData.defaults[name]
if(b)Object.assign(form,loot(b),{respawnHours:b.respawnHours,spawnWindowHours:b.spawnWindowHours})
})
async function saveOverride() {
	if (!form.bossName) return
	try {
		await put(`/guilds/${route.params.guildId}/boss-settings`, {
			bossName: form.bossName,
			respawnHours: form.respawnHours,
			spawnWindowHours: form.spawnWindowHours,...loot(form),
		})
		const updated = await get(`/guilds/${route.params.guildId}/boss-settings`)
		guildStore.bossData = updated
		form.bossName = ''
		toastStore.show('Boss settings saved')
	} catch (e) {
		toastStore.show(e.message, true)
	}
}

async function resetOverride(bossName) {
	try {
		await del(`/guilds/${route.params.guildId}/boss-settings/${bossName}`)
		const updated = await get(`/guilds/${route.params.guildId}/boss-settings`)
		guildStore.bossData = updated
		toastStore.show('Override removed')
	} catch (e) {
		toastStore.show(e.message, true)
	}
}
</script>

<style scoped>
.boss-settings-tab {
	animation: fadeIn 0.2s ease;
}

@keyframes fadeIn {
	from {
		opacity: 0;
	}
	to {
		opacity: 1;
	}
}
@media(max-width:768px){.boss-settings-tab .card{max-width:100%;overflow-x:auto}.boss-settings-tab .form-row{grid-template-columns:1fr}}
</style>
