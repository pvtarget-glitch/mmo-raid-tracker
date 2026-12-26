<template>
	<div class="loading">
		<span class="loading-text">{{ $t(text) }}<span class="blink">_</span></span>
	</div>
</template>

<script setup>
defineProps({
	text: { type: String, default: 'LOADING' },
})
</script>

<style scoped>
.loading {
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 60px;
}

.loading-text {
	font-family: var(--font-mono);
	font-size: 1rem;
	font-weight: 700;
	color: var(--yellow);
	letter-spacing: 0.1em;
}
</style>
