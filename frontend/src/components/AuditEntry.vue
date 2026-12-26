<template>
	<tr class="audit-entry">
		<td class="mono">{{ formatDate(log.createdAt) }}</td>
		<td>
			<span class="badge badge--blue">{{ log.action }}</span>
		</td>
		<td class="audit-boss">{{ log.targetBoss }}</td>
		<td class="audit-user">{{ log.userTag }}</td>
		<td class="mono audit-changes">{{ formatChanges(log.newValues) }}</td>
	</tr>
</template>

<script setup>
defineProps({
	log: Object,
})

function formatDate(dateString) {
	if (!dateString) return '—'
	const date = new Date(dateString)
	return date.toLocaleString('en-US', {
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
	})
}

function formatChanges(values) {
	if (!values) return '—'
	return JSON.stringify(values)
}
</script>

<style scoped>
.audit-entry:hover td {
	background: var(--bg-hover);
}

.audit-boss {
	font-weight: 700;
}

.audit-user {
	color: var(--text-secondary);
}

.audit-changes {
	max-width: 200px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	font-size: 0.7rem;
}
</style>
