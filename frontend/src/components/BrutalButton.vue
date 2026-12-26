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
	font-family: var(--font-ui);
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
	box-shadow: var(--shadow-card);
}

.brutal-btn:hover:not(:disabled) {
	transform: var(--hover-transform);
	box-shadow: var(--shadow-hover);
}

.brutal-btn:active:not(:disabled) {
	transform: var(--active-transform);
	box-shadow: var(--shadow-active);
}

.brutal-btn:disabled {
	opacity: 0.5;
	cursor: not-allowed;
}

/* VARIANTS */
.brutal-btn--primary {
	background: var(--accent-fill);
	color: var(--on-accent);
	border-color: var(--yellow);
}

.brutal-btn--primary:hover:not(:disabled) {
	background: var(--bg-elevated);
	color: var(--text-primary);
}

.brutal-btn--danger {
	background: var(--danger-fill);
	color: var(--on-danger);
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
	background: var(--success-fill);
	color: var(--on-success);
	border-color: var(--green);
}

.brutal-btn--blurple {
	background: var(--discord-blurple);
	color: var(--on-blurple);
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
.brutal-btn { border-radius: var(--radius); max-width: 100%; overflow-wrap: anywhere; }
.brutal-btn--danger { border-color: var(--danger-fill); }
.brutal-btn--green { border-color: var(--success-fill); }
.brutal-btn--primary { border-color: var(--accent-fill); }
:root:not([data-theme='brutal']) .brutal-btn { letter-spacing: .01em; text-transform: none; }
</style>
