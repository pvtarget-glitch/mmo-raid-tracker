<template>
	<div class="callback-page">
		<div class="loader-text">{{ $t('AUTHENTICATING') }}<span class="blink">_</span></div>
	</div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/authStore'

const router = useRouter()
const authStore = useAuthStore()

onMounted(async () => {
  await authStore.load(true)
  router.replace({ name: authStore.isLoggedIn ? 'guilds' : 'login' })
})
</script>

<style scoped>
.callback-page {
	display: flex;
	align-items: center;
	justify-content: center;
	min-height: 100vh;
}

.loader-text {
	font-family: var(--font-mono);
	font-size: 1.2rem;
	font-weight: 700;
	color: var(--yellow);
	letter-spacing: 0.1em;
}
</style>
