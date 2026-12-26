<template>
	<LoadingSpinner v-if="loading" :text="$t('LOADING DASHBOARD')" />

	<section class="ops card" v-else-if="failed"><p role="alert">{{$t('Unable to load server data.')}}</p><button @click="loadDashboard(guildId)">{{$t('Try again')}}</button></section>
<div v-else class="dashboard-layout">
		<TheSidebar
			:guild-id="guildId"
			:guild-name="guildStore.currentGuild?.name || 'SERVER'"
			:guild-meta="`${guildStore.currentGuild?.memberCount || 0} MEMBERS // ${guildStore.currentGuild?.config?.language || 'EN'}`"
		/>

		<main class="dashboard-content">
			<AdminBar
				v-if="authStore.isBotOwner"
				:title="$t('BOT OWNER')"
				:text="$t('Full access')"
			/>

			<router-view />
		</main>
	</div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AdminBar from '../components/AdminBar.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import TheSidebar from '../components/TheSidebar.vue'
import { useApi } from '../composables/useApi'
import { useAuthStore } from '../stores/authStore'
import { useGuildStore } from '../stores/guildStore'

const route = useRoute()
const authStore = useAuthStore()
const guildStore = useGuildStore()
const { get } = useApi()

const guildId = ref(route.params.guildId)
const loading = ref(true),failed=ref(false)
let sequence=0

async function loadDashboard(id) {
	const seq=++sequence
 failed.value=false
 loading.value = true
	guildStore.clearDashboard()
	try {
		const [guild, bosses, custom, kills, audit] = await Promise.all([
			get(`/guilds/${id}`),
			get(`/guilds/${id}/boss-settings`),
			get(`/guilds/${id}/custom-bosses`),
			get(`/guilds/${id}/kill-logs`),
			get(`/guilds/${id}/audit`),
		])
		if(seq!==sequence)return
 guildStore.setDashboardData({ guild, bosses, custom, kills, audit })
	} catch (e) {
		if(seq!==sequence)return
 failed.value=true
	}
	loading.value = false
}

onMounted(() => loadDashboard(guildId.value))

watch(
	() => route.params.guildId,
	newId => {
		if (newId && newId !== guildId.value) {
			guildId.value = newId
			loadDashboard(newId)
		}
	},
)
</script>

<style scoped>
.dashboard-layout {
	display: flex;
	min-height: calc(100vh - 56px);
}

.dashboard-content {
	flex: 1;
	min-width: 0;
	margin-left: 240px;
	padding: 28px 32px calc(28px + var(--appearance-reserve));
	max-width: 100%;
	overflow-y: auto;
	max-height: calc(100vh - 56px);
}

@media(max-width:768px){.dashboard-layout{flex-direction:column}.dashboard-content{margin-left:0;padding:16px 12px;max-height:none;min-width:0;width:100%;overflow-x:auto;overflow-y:visible}}
@media(max-width:768px){.dashboard-content{max-height:none;overflow-y:visible;padding-bottom:var(--appearance-reserve)!important}}
</style>
