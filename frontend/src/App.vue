<template>
	<div class="app">
		<!-- SCANLINE EFFECT -->
		<div v-if="theme==='brutal'" class="scanline" aria-hidden="true"></div>

		<!-- TOAST -->
		<ToastNotification />


		<!-- HEADER (only when logged in) -->
		<TheHeader v-if="authStore.isLoggedIn" />

		<!-- CONTENT -->
		<div class="app-content">
		<router-view v-slot="{ Component }">
			<transition name="brutal" mode="out-in">
				<component :is="Component" :key="$route.path" />
			</transition>
		</router-view>
        </div>
        <footer class="appearance-footer"><div class="appearance-tools" :aria-label="$t('Appearance')">
          <select class="theme-select" data-testid="theme-select" :value="theme" :aria-label="$t('Theme')" :title="$t('Theme')" @change="setTheme($event.target.value)">
            <option value="clean-dark">{{ $t('Clean Dark') }}</option>
            <option value="clean-light">{{ $t('Clean Light') }}</option>
            <option value="brutal">{{ $t('Brutal') }}</option>
          </select>
          <button type="button" class="locale" :aria-label="$t('Switch language')" :title="$t('Switch language')" @click="language=language==='ru'?'en':'ru'">{{language==='ru'?'EN':'RU'}}</button>
        </div>
        </footer>
	</div>
</template>

<script setup>
import {language,t} from './locale'
import { theme, setTheme } from './theme'
import {watchEffect} from 'vue'
import {useRoute} from 'vue-router'
const route=useRoute()
watchEffect(()=>{document.title=[t(route.meta.title),'MMO Raid Tracker'].filter(Boolean).join(' · ')})
import { useAuthStore } from './stores/authStore'
import TheHeader from './components/TheHeader.vue'
import ToastNotification from './components/ToastNotification.vue'

const authStore = useAuthStore()
</script>

<style scoped>
.appearance-tools {
	position: relative;
	display: flex;
	align-items: center;
	gap: 6px;
	max-width: calc(100vw - 24px);
	padding: 4px;
	border: var(--border-w) solid var(--border-accent);
	border-radius: var(--radius);
	background: var(--bg-surface);
	box-shadow: var(--shadow-card);
}
.theme-select,.locale {
	height: 36px;
	font-family: var(--font-ui);
	font-size: 0.8rem;
	font-weight: 600;
	color: var(--text-primary);
	background-color: var(--bg-elevated);
	border: 1px solid var(--border-accent);
	border-radius: var(--radius);
}
.theme-select { width: 146px; max-width: 46vw; padding: 5px 26px 5px 8px; background-position: right 8px center; }
.locale { flex-shrink: 0; min-width: 42px; padding: 5px 8px; cursor: pointer; }
.locale:hover { background: var(--bg-hover); }
@media (max-width: 380px) {
	.appearance-tools { gap: 4px; padding: 3px; }
	.theme-select { width: 140px; }
}
.app {
	height: 100dvh;
	min-height: 0;
	position: relative;
	display: flex;
	flex-direction: column;
	overflow: hidden;
}

.app-content { flex: 1; min-height: 0; min-width: 0; overflow: auto; position: relative; }
.appearance-footer {
	flex-shrink: 0;
	display: flex;
	justify-content: flex-end;
	align-items: center;
	background: var(--bg-root);
	border-top: var(--border-w) solid var(--border-color);
	padding: 6px max(12px, env(safe-area-inset-right)) max(6px, env(safe-area-inset-bottom)) 12px;
	z-index: 90;
}
/* SCANLINE OVERLAY */
.scanline {
	position: fixed;
	top: 0;
	left: 0;
	width: 100%;
	height: 100%;
	pointer-events: none;
	z-index: 9999;
	background: repeating-linear-gradient(
		0deg,
		rgba(255, 255, 255, 0.015) 0px,
		rgba(255, 255, 255, 0.015) 1px,
		transparent 1px,
		transparent 3px
	);
}

/* PAGE TRANSITION */
.brutal-enter-active {
	transition: all 0.15s ease;
}
.brutal-leave-active {
	transition: all 0.1s ease;
}
.brutal-enter-from {
	opacity: 0;
	transform: translateY(10px);
}
.brutal-leave-to {
	opacity: 0;
	transform: translateX(-10px);
}
</style>
