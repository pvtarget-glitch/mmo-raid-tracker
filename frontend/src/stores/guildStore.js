import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useGuildStore = defineStore('guild', () => {
	const guilds = ref([])
	const guildsLoading = ref(false)

	const currentGuild = ref(null)
	const bossData = ref({ defaults: {}, overrides: [] })
	const customBosses = ref([])
	const killLogs = ref([])
	const auditLogs = ref([])
	const dashboardLoading = ref(false)

	const bossDefaultsList = computed(() =>
		Object.entries(bossData.value.defaults || {}).map(([k, v]) => ({
			name: k,
			...v,
		})),
	)

	const overrideMap = computed(() => {
		const m = {}
		;(bossData.value.overrides || []).forEach(o => (m[o.bossName] = o))
		return m
	})

	function setGuilds(data) {
		guilds.value = data
	}

	function setDashboardData({ guild, bosses, custom, kills, audit }) {
		currentGuild.value = guild
		bossData.value = bosses
		customBosses.value = custom
		killLogs.value = kills
		auditLogs.value = audit
	}

	function clearDashboard() {
		currentGuild.value = null
		bossData.value = { defaults: {}, overrides: [] }
		customBosses.value = []
		killLogs.value = []
		auditLogs.value = []
	}

	return {
		guilds,
		guildsLoading,
		currentGuild,
		bossData,
		customBosses,
		killLogs,
		auditLogs,
		dashboardLoading,
		bossDefaultsList,
		overrideMap,
		setGuilds,
		setDashboardData,
		clearDashboard,
	}
})
