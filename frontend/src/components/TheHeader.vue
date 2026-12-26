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
	position: relative;
	flex-shrink: 0;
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
	background: var(--accent-fill);
	color: var(--on-accent);
	border: 2px solid var(--yellow);
	letter-spacing: 0.08em;
}

.user-avatar {
	width: 28px;
	height: 28px;
	border-radius: var(--radius);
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
	background: var(--warning-tint);
}

.nav-link.active {
	background: var(--accent-fill);
	color: var(--on-accent);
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
.header__bar { min-width: 0; gap: 8px; }
.header__right { min-width: 0; max-width: 100%; flex-wrap: wrap; }
.header__logo { overflow-wrap: anywhere; }
.owner-badge,.header__nav { border-radius: var(--radius); }
.header__nav { min-width: 0; max-width: 100%; }
:root:not([data-theme='brutal']) .header__nav { border-color: var(--border-color); }
:root:not([data-theme='brutal']) .nav-link:not(:last-child) { border-color: var(--border-color); }
@media(max-width: 1050px) { .header__bar {height:auto;min-height:56px;flex-wrap:wrap;} .header__nav {max-width:100%;flex-wrap:wrap;} .nav-link {padding:.45rem .65rem;} }
@media(max-width: 768px) { .header__logo {font-size: .95rem;} .header__right {gap:6px;} .nav-link {font-size:.75rem;min-width:0;} .header__nav {width:100%;} }
</style>
