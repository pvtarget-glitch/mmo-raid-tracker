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
	background: var(--yellow);
	color: var(--black);
	font-family: var(--font-mono);
	font-weight: 700;
	font-size: 0.8rem;
	text-transform: uppercase;
	letter-spacing: 0.05em;
	border: var(--border-w) solid var(--black);
	box-shadow: var(--shadow-offset) var(--shadow-offset) 0px var(--black);
	animation: slideIn 0.3s ease;
}

.toast--error {
	background: var(--red);
	color: var(--white);
	border-color: var(--red);
	box-shadow: var(--shadow-offset) var(--shadow-offset) 0px rgba(255, 0, 0, 0.4);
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
</style>
