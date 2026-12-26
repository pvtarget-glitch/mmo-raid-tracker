<template>
	<div class="guilds-page">
		<AdminBar
			v-if="authStore.isBotOwner"
			:title="$t('BOT OWNER MODE')"
			:text="$t('you can see and manage all servers where the bot is installed')"
		/>

		<div class="guilds-toolbar">
			<h1 class="page-title">
				{{ $t(authStore.isBotOwner ? 'ALL SERVERS' : 'YOUR SERVERS' ) }}
			</h1>
			<router-link v-if="authStore.isBotOwner" to="/admin/notify">
				<BrutalButton variant="blurple" size="sm">{{ $t('BROADCAST NOTIFICATION') }}</BrutalButton>
			</router-link>
		</div>

		<LoadingSpinner v-if="loading" :text="$t('LOADING SERVERS')" />

		<EmptyState v-else-if="!guilds.length" icon="[ ]" :text="$t('No servers found')" />

		<div v-else class="guild-grid">
			<GuildCard v-for="g in guilds" :key="g.id" :guild="g" />
		</div>
	</div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useAuthStore } from '../stores/authStore'
import { useApi } from '../composables/useApi'
import BrutalButton from '../components/BrutalButton.vue'
import GuildCard from '../components/GuildCard.vue'
import AdminBar from '../components/AdminBar.vue'
import EmptyState from '../components/EmptyState.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'

const authStore = useAuthStore()
const { get } = useApi()

const guilds = ref([])
const loading = ref(true)

onMounted(async () => {
	try {
		guilds.value = await get('/guilds')
	} catch (e) {
		console.error(e)
	}
	loading.value = false
})
</script>

<style scoped>
.guilds-page {
	padding: 40px 32px;
	max-width: 1000px;
	margin: 0 auto;
}

.guilds-toolbar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 24px;
	flex-wrap: wrap;
	gap: 12px;
}

.guilds-toolbar .page-title {
	margin-bottom: 0;
}

.guild-grid {
	display: grid;
	gap: 14px;
	grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
}
@media(max-width:768px){.guilds-page{padding:20px 14px}}
</style>
