<template>
	<tr class="log-entry">
		<td class="log-boss">{{ log.bossName }}</td>
		<td>{{ $t(log.whoKilled) }}</td>
		<td>{{ log.dropResult }}</td>
		<td class="mono">{{ formatDate(log.todUtc) }}</td>
		<td class="mono">{{ log.windowEnd===log.windowStart?$t('No scheduled window'):formatDate(log.windowStart) }}</td>
		<td class="log-reporter">{{ log.reportedByTag }}</td>
	</tr>
</template>

<script setup>
import {language} from '../locale'
defineProps({
	log: Object,
})

function formatDate(dateString) {
	if (!dateString) return '—'
	const date = new Date(dateString)
	return date.toLocaleString(language.value, {
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
	})
}
</script>

<style scoped>
.log-entry:hover td {
	background: var(--bg-hover);
}

.log-boss {
	font-weight: 700;
}

.log-reporter {
	color: var(--text-secondary);
}
</style>
