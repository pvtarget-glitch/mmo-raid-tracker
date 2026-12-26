<template>
	<div class="audit-tab">
		<h2 class="page-title">{{ $t('SETTINGS AUDIT') }}</h2>

		<div class="card">
			<EmptyState v-if="!guildStore.auditLogs.length" icon="[ ]" :text="$t('No audit records')" />

			<table v-else>
				<thead>
					<tr>
						<th>{{ $t('Time') }}</th>
						<th>{{ $t('Action') }}</th>
						<th>{{ $t('Boss') }}</th>
						<th>{{ $t('User') }}</th>
						<th>{{ $t('Changes') }}</th>
					</tr>
				</thead>
				<tbody>
					<AuditEntry v-for="log in guildStore.auditLogs" :key="log.id" :log="log" />
				</tbody>
			</table>
		</div>
	</div>
</template>

<script setup>
import { useGuildStore } from '../../stores/guildStore'
import EmptyState from '../../components/EmptyState.vue'
import AuditEntry from '../../components/AuditEntry.vue'

const guildStore = useGuildStore()
</script>

<style scoped>
.audit-tab {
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
