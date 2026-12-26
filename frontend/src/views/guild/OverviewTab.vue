<template>
	<div class="overview-tab">
		<h2 class="page-title">{{ $t('OVERVIEW') }}</h2><section class="ops card" v-if="step<3"><h3>{{ $t('Quick setup') }}</h3><span v-if="step===0">{{ $t('Choose your game below and apply the preset.') }}</span><span v-if="step===1">{{ $t('Use /default to check timers and /setup to adjust intervals.') }}</span><span v-if="step===2">{{ $t('Open Schedule to configure timers and Discord roles.') }}</span><button @click="advance">{{$t(step===2?'Finish':'Next')}}</button></section><ClanSettings/>

		<div class="form-row cols-3">
			<div class="card">
				<div class="card-title">{{ $t('LANGUAGE') }}</div>
				<div style="display: flex; gap: 8px">
					<BrutalButton
						:variant="currentLanguage === 'en' ? 'primary' : 'ghost'"
						size="sm"
						@click="changeLanguage('en')"
					>
						EN
					</BrutalButton>
					<BrutalButton
						:variant="currentLanguage === 'ru' ? 'primary' : 'ghost'"
						size="sm"
						@click="changeLanguage('ru')"
					>
						RU
					</BrutalButton>
				</div>
			</div>

			<StatCard
				:label="$t('BOSSES')"
				:value="bossCount"
				:sub="`${overrideCount} ${$t('overrides')} // ${customCount} ${$t('custom')}`"
				color="yellow"
			/>

			<StatCard :label="$t('KILLS')" :value="killCount" :sub="$t('records')" color="green" />
		</div>

		<div class="card">
			<div class="card-title">{{ $t('LATEST ACTIVITY') }}</div>
			<EmptyState v-if="!recentKills.length" icon="[ ]" :text="$t('No kills yet')" />
			<table v-else>
				<thead>
					<tr>
						<th>{{ $t('Boss') }}</th>
						<th>{{ $t('Killed By') }}</th>
						<th>{{ $t('Drop') }}</th>
						<th>TOD</th>
						<th>{{ $t('Window Start') }}</th>
						<th>{{ $t('Reporter') }}</th>
					</tr>
				</thead>
				<tbody>
					<KillLogEntry v-for="log in recentKills" :key="log.id" :log="log" />
				</tbody>
			</table>
		</div>
	</div>
</template>

<script setup>
import './operations.css'
import {ref as state} from 'vue'
const setupKey='intro:'+useRoute().params.guildId,step=state(Number(localStorage.getItem(setupKey)||0))
function advance(){localStorage.setItem(setupKey,String(++step.value))}

import ClanSettings from '../../components/ClanSettings.vue'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import BrutalButton from '../../components/BrutalButton.vue'
import EmptyState from '../../components/EmptyState.vue'
import KillLogEntry from '../../components/KillLogEntry.vue'
import StatCard from '../../components/StatCard.vue'
import { useApi } from '../../composables/useApi'
import { useGuildStore } from '../../stores/guildStore'
import { useToastStore } from '../../stores/toastStore'

const guildStore = useGuildStore()
const toastStore = useToastStore()
const route = useRoute()
const { put } = useApi()

const currentLanguage = computed(
	() => guildStore.currentGuild?.config?.language || 'en',
)
const bossCount = computed(() => guildStore.bossDefaultsList.length)
const overrideCount = computed(() => guildStore.bossData.overrides?.length || 0)
const customCount = computed(() => guildStore.customBosses.length)
const killCount = computed(() => guildStore.killLogs.length)
const recentKills = computed(() => guildStore.killLogs.slice(0, 8))

async function changeLanguage(lang) {
	try {
		await put(`/guilds/${route.params.guildId}/language`, { language: lang })
		if (guildStore.currentGuild?.config) {
			guildStore.currentGuild.config.language = lang
		}
		toastStore.show('Language updated')
	} catch (e) {
		toastStore.show(e.message, true)
	}
}
</script>

<style scoped>
.overview-tab {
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
</style>
