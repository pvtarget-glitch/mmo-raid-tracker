<template>
	<Transition name="toast">
		<div v-if="toast.message" class="toast" :class="{ 'toast--error': toast.isError }">
			{{ $t(toast.message ) }}
		</div>
	</Transition>
</template>

<script setup>
import { useToastStore } from '../stores/toastStore'

const toast = useToastStore()
</script>

<style scoped>
.toast {
	position: fixed;
	top: 20px;
	right: 20px;
	z-index: 9999;
	padding: 12px 20px;
	background: var(--accent-fill);
	color: var(--on-accent);
	font-family: var(--font-ui);
	font-weight: 700;
	font-size: 0.8rem;
	text-transform: uppercase;
	letter-spacing: 0.05em;
	border: var(--border-w) solid var(--black);
	box-shadow: var(--shadow-card);
	animation: slideIn 0.3s ease;
}

.toast--error {
	background: var(--danger-fill);
	color: var(--on-danger);
	border-color: var(--danger-fill);
	box-shadow: var(--shadow-card);
}

.toast-enter-active {
	transition: all 0.3s ease;
}
.toast-leave-active {
	transition: all 0.2s ease;
}
.toast-enter-from {
	transform: translateX(100px);
	opacity: 0;
}
.toast-leave-to {
	opacity: 0;
	transform: translateY(-10px);
}
.toast { max-width: calc(100vw - 32px); right: 16px; border-radius: var(--radius); overflow-wrap: anywhere; }
</style>
