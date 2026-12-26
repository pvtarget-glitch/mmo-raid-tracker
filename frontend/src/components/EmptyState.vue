<template>
	<div class="empty-state">
		<div class="empty-icon">{{ icon }}</div>
		<div class="empty-text">{{ $t(text) }}</div>
	</div>
</template>

<script setup>
defineProps({
	icon: { type: String, default: '---' },
	text: { type: String, default: 'No data found' },
})
</script>

<style scoped>
.empty-state {
	text-align: center;
	padding: 40px 20px;
}

.empty-icon {
	font-size: 1.5rem;
	margin-bottom: 8px;
	color: var(--text-muted);
	font-family: var(--font-mono);
	font-weight: 700;
}

.empty-text {
	font-size: 0.8rem;
	color: var(--text-muted);
	text-transform: uppercase;
	letter-spacing: 0.1em;
}
</style>
