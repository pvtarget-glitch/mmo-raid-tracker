<template>
	<button
		class="brutal-btn"
		:class="[
			`brutal-btn--${variant}`,
			`brutal-btn--${size}`,
			{ 'brutal-btn--loading': loading },
		]"
		:disabled="disabled || loading"
		@click="$emit('click')"
	>
		<span class="btn-content" v-if="!loading">
			<slot />
		</span>
		<span class="btn-loader" v-else>{{ $t('LOADING_') }}</span>
	</button>
</template>

<script setup>
defineProps({
	variant: { type: String, default: 'primary' },
	size: { type: String, default: 'md' },
	loading: { type: Boolean, default: false },
	disabled: { type: Boolean, default: false },
})

defineEmits(['click'])
</script>

<style scoped>
.brutal-btn {
	font-family: var(--font-mono);
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.08em;
	border: var(--border-w) solid var(--border-color);
	cursor: pointer;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	position: relative;
	transition: all 0.1s ease;
	box-shadow: var(--shadow-offset) var(--shadow-offset) 0 var(--black);
}

.brutal-btn:hover:not(:disabled) {
	transform: translate(-2px, -2px);
	box-shadow: 8px 8px 0 var(--black);
}

.brutal-btn:active:not(:disabled) {
	transform: translate(3px, 3px);
	box-shadow: 0 0 0 var(--black);
}

.brutal-btn:disabled {
	opacity: 0.5;
	cursor: not-allowed;
}

/* VARIANTS */
.brutal-btn--primary {
	background: var(--yellow);
	color: var(--black);
	border-color: var(--yellow);
}

.brutal-btn--primary:hover:not(:disabled) {
	background: var(--white);
	color: var(--black);
}

.brutal-btn--danger {
	background: var(--red);
	color: var(--white);
	border-color: var(--red);
}

.brutal-btn--ghost {
	background: transparent;
	color: var(--text-secondary);
	border-color: var(--border-color);
	box-shadow: none;
}

.brutal-btn--ghost:hover:not(:disabled) {
	color: var(--yellow);
	border-color: var(--yellow);
	box-shadow: none;
	transform: none;
}

.brutal-btn--green {
	background: var(--green);
	color: var(--black);
	border-color: var(--green);
}

.brutal-btn--blurple {
	background: var(--discord-blurple);
	color: var(--white);
	border-color: var(--discord-blurple);
}

/* SIZES */
.brutal-btn--sm {
	padding: 6px 12px;
	font-size: 0.7rem;
}

.brutal-btn--md {
	padding: 10px 20px;
	font-size: 0.8rem;
}

.brutal-btn--lg {
	padding: 14px 28px;
	font-size: 0.9rem;
}

/* LOADING */
.btn-loader {
	animation: blink 0.8s step-end infinite;
}
</style>
