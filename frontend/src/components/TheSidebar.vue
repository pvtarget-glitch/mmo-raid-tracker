<template>
	<aside class="sidebar">
		<router-link to="/" class="back-link">← {{ $t('Servers') }}</router-link>

		<div class="sidebar__guild">
			<div class="guild-name">{{ guildName }}</div>
			<div class="guild-meta">{{ guildMeta }}</div>
		</div>

		<nav class="sidebar__nav">
			<router-link
				v-for="item in navItems"
				:key="item.to"
				:to="item.to"
				class="nav-item"
				:class="{ active: currentTab === item.tab }"
			>
				<span class="nav-icon">{{ item.icon }}</span>
				<span class="nav-label">{{ $t(item.label ) }}</span>
			</router-link>
		</nav>

		<div class="sidebar__bottom">
			<div class="version">MMO RAID TRACKER v{{$version}}</div>
		</div>
	</aside>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const props = defineProps({
	guildId: String,
	guildName: { type: String, default: 'SERVER' },
	guildMeta: { type: String, default: '' },
})

const route = useRoute()
const currentTab = computed(() => route.meta.tab)

const navItems = computed(() => [
	{
		to: `/guild/${props.guildId}/overview`,
		label: 'OVERVIEW',
		icon: '⌂',
		tab: 'overview',
	},
	{
		to: `/guild/${props.guildId}/bosses`,
		label: 'BOSS SETTINGS',
		icon: '⚙',
		tab: 'bosses',
	},
	{
		to: `/guild/${props.guildId}/custom`,
		label: 'CUSTOM BOSSES',
		icon: '⊕',
		tab: 'custom',
	},
	{
		to: `/guild/${props.guildId}/logs`,
		label: 'KILL LOGS',
		icon: '☷',
		tab: 'logs',
	},
	{
		to:`/guild/${props.guildId}/attendance`,label:'ATTENDANCE',icon:'%',tab:'attendance'},
 {to: `/guild/${props.guildId}/schedule`,label:'SCHEDULE',icon:'◷',tab:'schedule'}, {to: `/guild/${props.guildId}/live`,label:'LIVE',icon:'◉',tab:'live'}, {to: `/guild/${props.guildId}/pack`,label:'PRESETS',icon:'{}',tab:'pack'}, {to: `/guild/${props.guildId}/stats`,label:'ANALYTICS',icon:'∑',tab:'stats'}, {to: `/guild/${props.guildId}/team`,label:'TEAM & DKP',icon:'+',tab:'team'}, {to: `/guild/${props.guildId}/audit`,
		label: 'AUDIT',
		icon: '≡',
		tab: 'audit',
	},
])
</script>

<style scoped>
.sidebar {
	position: sticky;
	top: 0;
	align-self: flex-start;
	flex-shrink: 0;
	width: 240px;
	height: calc(100dvh - 56px - var(--appearance-reserve));
	background: var(--bg-root);
	color: var(--text-primary);
	display: flex;
	flex-direction: column;
	z-index: 50;
	border-right: var(--border-w) solid var(--border-color);
	overflow: hidden;
}

/* BACK LINK */
.back-link {
	display: block;
	padding: 12px 16px;
	font-size: 0.72rem;
	font-weight: 700;
	color: var(--text-muted);
	text-decoration: none;
	border-bottom: 1px solid var(--border-color);
	letter-spacing: 0.05em;
	transition: all 0.1s ease;
}

.back-link:hover {
	color: var(--yellow);
	background: var(--bg-surface);
}

/* GUILD INFO */
.sidebar__guild {
	padding: 16px;
	border-bottom: var(--border-w) solid var(--border-color);
}

.guild-name {
	font-weight: 700;
	font-size: 0.95rem;
	letter-spacing: 0.03em;
	margin-bottom: 2px;
}

.guild-meta {
	font-size: 0.7rem;
	color: var(--text-muted);
	letter-spacing: 0.08em;
}

/* NAV */
.sidebar__nav {
	flex: 1;
	padding: 8px 0;
	overflow-y: auto;
}

.nav-item {
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 12px 16px;
	color: var(--text-secondary);
	font-size: 0.78rem;
	font-weight: 700;
	letter-spacing: 0.08em;
	text-decoration: none;
	border-left: 4px solid transparent;
	transition: all 0.1s ease;
}

.nav-item:hover {
	color: var(--text-primary);
	background: var(--bg-surface);
	border-left-color: var(--yellow);
}

.nav-item.active {
	color: var(--on-accent);
	background: var(--accent-fill);
	border-left-color: var(--on-accent);
}

.nav-icon {
	font-size: 0.7rem;
	width: 24px;
	text-align: center;
	flex-shrink: 0;
	font-family: var(--font-mono);
}

/* BOTTOM */
.sidebar__bottom {
	padding: 12px 16px;
	border-top: var(--border-w) solid var(--border-color);
}

.version {
	font-size: 0.65rem;
	color: var(--text-muted);
	letter-spacing: 0.1em;
}

@media(max-width:1050px){.sidebar{position:static;width:100%;height:auto;overflow:visible;border-right:0;border-bottom:1px solid var(--border-color)}.sidebar__guild{padding:8px 12px}.sidebar__nav{display:flex;flex-direction:row;overflow-x:auto;overflow-y:hidden;white-space:nowrap;gap:4px;padding:4px 8px;max-width:100%}.nav-item{flex:none;padding:8px;gap:5px;border-left:0;border-bottom:2px solid transparent}.nav-item.active{border-bottom-color:var(--on-accent)}.sidebar__bottom{display:none}}
.guild-name { overflow-wrap: anywhere; }
:root:not([data-theme='brutal']) .nav-item { border-radius: var(--radius); margin: 3px 8px; }
:root:not([data-theme='brutal']) .sidebar { background:var(--bg-surface); }
</style>
