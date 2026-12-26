<template>
	<div class="admin-bar">
		<span class="ab-icon">*</span>
		<span class="ab-text">
			<strong>{{ title }}</strong> &mdash; {{ text }}
		</span>
	</div>
</template>

<script setup>
defineProps({
	title: { type: String, default: 'BOT OWNER' },
	text: { type: String, default: 'full access to all settings' },
})
</script>

<style scoped>
.admin-bar {
	background: var(--bg-surface);
	border: var(--border-w) solid var(--yellow);
	padding: 14px 20px;
	margin-bottom: 20px;
	display: flex;
	align-items: center;
	gap: 12px;
	box-shadow: var(--shadow-card);
}

.ab-icon {
	font-size: 1.2rem;
	color: var(--yellow);
	font-weight: 700;
}

.ab-text {
	font-size: 0.8rem;
	color: var(--text-secondary);
	letter-spacing: 0.03em;
}

.ab-text strong {
	color: var(--yellow);
	text-transform: uppercase;
	letter-spacing: 0.08em;
}
.admin-bar { border-radius: var(--radius); min-width: 0; }
.ab-text { overflow-wrap: anywhere; }
</style>
