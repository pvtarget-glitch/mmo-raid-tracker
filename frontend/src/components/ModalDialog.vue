<template>
	<Teleport to="body">
		<Transition name="modal">
			<div class="modal-overlay" v-if="show" @click.self="$emit('close')">
				<div class="modal" :style="{ maxWidth }" role="dialog" aria-modal="true" :aria-label="title">
					<div class="modal__header">
						<h3>{{ title }}</h3>
						<button class="modal__close" @click="$emit('close')">x</button>
					</div>
					<div class="modal__body">
						<slot />
					</div>
					<div class="modal__footer" v-if="$slots.footer">
						<slot name="footer" />
					</div>
				</div>
			</div>
		</Transition>
	</Teleport>
</template>

<script setup>
defineProps({
	show: Boolean,
	title: { type: String, default: 'MODAL' },
	maxWidth: { type: String, default: '500px' },
})

defineEmits(['close'])
</script>

<style scoped>
.modal-overlay {
	position: fixed;
	inset: 0;
	background: rgba(0, 0, 0, 0.8);
	display: flex;
	align-items: center;
	justify-content: center;
	z-index: 1000;
	padding: 20px;
}

.modal {
 max-height:94dvh; display:flex; flex-direction:column;
	width: 100%;
	background: var(--bg-surface);
	border: var(--border-w) solid var(--yellow);
	box-shadow: var(--shadow-hover);
}

.modal__header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 14px 20px;
	background: var(--bg-root);
	color: var(--yellow);
	border-bottom: var(--border-w) solid var(--yellow);
}

.modal__header h3 {
	font-size: 1rem;
	letter-spacing: 0.1em;
}

.modal__close {
	width: 32px;
	height: 32px;
	border: 2px solid var(--yellow);
	background: transparent;
	color: var(--yellow);
	font-size: 1rem;
	font-family: var(--font-ui);
	font-weight: 700;
	cursor: pointer;
	display: flex;
	align-items: center;
	justify-content: center;
}

.modal__close:hover {
	background: var(--accent-fill);
	color: var(--on-accent);
}

.modal__body {
 overflow:auto; min-height:0;
	padding: 20px;
}

.modal__footer {
 flex-wrap:wrap;
	padding: 14px 20px;
	border-top: var(--border-w) solid var(--border-color);
	display: flex;
	justify-content: flex-end;
	gap: 10px;
	background: var(--bg-root);
}

/* TRANSITION */
.modal-enter-active {
	transition: all 0.15s ease;
}
.modal-leave-active {
	transition: all 0.1s ease;
}
.modal-enter-from {
	opacity: 0;
}
.modal-enter-from .modal {
	transform: scale(0.95) translateY(10px);
}
.modal-leave-to {
	opacity: 0;
}
.modal { border-radius: var(--radius); overflow: hidden; box-shadow: var(--shadow-hover); }
.modal__close { flex-shrink: 0; border-radius: var(--radius); }
@media(max-width: 480px) { .modal-overlay {padding: 12px;} .modal__header,.modal__body,.modal__footer {padding:12px;} }
</style>
