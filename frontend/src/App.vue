<template>
	<div class="app">
		<!-- SCANLINE EFFECT -->
		<div class="scanline"></div>

		<!-- TOAST -->
		<ToastNotification /><button class="locale" @click="language=language==='ru'?'en':'ru'">{{language==='ru'?'EN':'RU'}}</button>

		<!-- HEADER (only when logged in) -->
		<TheHeader v-if="authStore.isLoggedIn" />

		<!-- CONTENT -->
		<router-view v-slot="{ Component }">
			<transition name="brutal" mode="out-in">
				<component :is="Component" :key="$route.path" />
			</transition>
		</router-view>
	</div>
</template>

<script setup>
import {language,t} from './locale'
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
.locale{position:fixed;bottom:12px;right:12px;z-index:1000;cursor:pointer;background:#18181c;color:white;border:1px solid #bbb;padding:.6rem}
.app {
	min-height: 100vh;
	position: relative;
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
