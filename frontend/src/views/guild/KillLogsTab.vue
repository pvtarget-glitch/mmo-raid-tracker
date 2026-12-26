<template>
	<div class="kill-logs-tab">
		<h2 class="page-title">{{ $t('KILL LOGS') }}</h2>

		<div class="card">
			<EmptyState v-if="!guildStore.killLogs.length" icon="[ ]" :text="$t('No kills yet')" />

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
					<KillLogEntry v-for="log in guildStore.killLogs" :key="log.id" :log="log" />
				</tbody>
			</table>
		</div>
	</div>
</template>

<script setup>
import { useGuildStore } from '../../stores/guildStore'
import EmptyState from '../../components/EmptyState.vue'
import KillLogEntry from '../../components/KillLogEntry.vue'

const guildStore = useGuildStore()
</script>

<style scoped>
.kill-logs-tab {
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
