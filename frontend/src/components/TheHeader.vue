<template>
	<header class="header">
		<div class="header__bar">
			<router-link to="/" class="header__logo">
				MMO<span class="logo-accent">_</span> RAID TRACKER
			</router-link>

			<nav v-if="authStore.isBotOwner" class="header__nav">
				<router-link to="/dashboard" class="nav-link" active-class="active">
					{{ $t('DASHBOARD') }}
				</router-link>
				<router-link to="/" class="nav-link" active-class="active">
					{{ $t('GUILDS') }}
				</router-link>
				<router-link to="/commands" class="nav-link" active-class="active">
					{{ $t('COMMANDS') }}
				</router-link>
				<router-link to="/admin/notify" class="nav-link" active-class="active">
					{{ $t('BROADCAST') }}
				</router-link>
				<router-link to="/admin/logs" class="nav-link" active-class="active">
					{{ $t('LOGS') }}
				</router-link>
			</nav>

			<div class="header__right">
				<span v-if="authStore.isBotOwner" class="owner-badge">{{ $t('BOT OWNER') }}</span>
				<img
					v-if="authStore.user?.avatar"
					:src="authStore.user.avatar"
					class="user-avatar"
				/>
				<span class="user-name">{{ authStore.user?.username }}</span>
				<BrutalButton variant="ghost" size="sm" @click="handleLogout">
					{{ $t('LOGOUT') }}
				</BrutalButton>
			</div>
		</div>
	</header>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/authStore'
import { useToastStore } from '../stores/toastStore'
import BrutalButton from './BrutalButton.vue'

const authStore = useAuthStore()
const router = useRouter()

const toast = useToastStore()
async function handleLogout() {
 if(await authStore.logout()) router.replace({ name: 'login' })
 else toast.show('Could not confirm sign-out. Try again.',true)
}
</script>

<style scoped>
.header {
	position: sticky;
	top: 0;
	z-index: 100;
	background: var(--bg-surface);
	border-bottom: var(--border-w) solid var(--border-color);
}

.header__bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 0 24px;
	height: 56px;
}

.header__logo {
	font-family: var(--font-display);
	font-weight: 900;
	font-size: 1.1rem;
	letter-spacing: 0.05em;
	color: var(--text-primary);
	text-decoration: none;
	text-transform: uppercase;
}

.header__logo:hover {
	color: var(--yellow);
}

.logo-accent {
	color: var(--yellow);
}

.header__right {
	display: flex;
	align-items: center;
	gap: 12px;
}

.owner-badge {
	font-size: 0.65rem;
	font-weight: 700;
	padding: 3px 10px;
	background: var(--yellow);
	color: var(--black);
	border: 2px solid var(--yellow);
	letter-spacing: 0.08em;
}

.user-avatar {
	width: 28px;
	height: 28px;
	border-radius: 0;
	border: 2px solid var(--border-color);
}

.user-name {
	font-size: 0.8rem;
	font-weight: 700;
	letter-spacing: 0.05em;
}

.header__nav {
	display: flex;
	align-items: center;
	gap: 0;
	border: var(--border-w) solid var(--yellow);
	background: var(--bg-surface);
}

.nav-link {
	padding: 0.5rem 1rem;
	font-family: var(--font-display);
	font-size: 0.85rem;
	font-weight: 700;
	letter-spacing: 0.05em;
	color: var(--text-primary);
	text-decoration: none;
	text-transform: uppercase;
	transition: all 0.2s;
}

.nav-link:not(:last-child) {
	border-right: var(--border-w) solid var(--yellow);
}

.nav-link:hover {
	background: rgba(255, 255, 0, 0.1);
}

.nav-link.active {
	background: var(--yellow);
	color: var(--bg-root);
}

@media (max-width: 768px) {
	.header__bar {
		flex-wrap: wrap;
		height: auto;
		padding: 12px;
	}

	.header__nav {
		order: 3;
		width: 100%;
		margin-top: 12px;
	}

	.nav-link {
		flex: 1;
		text-align: center;
	}
}
</style>
