<template>
	<router-link :to="`/guild/${guild.id}`" class="guild-card">
		<div class="guild-card__icon">
			<img
				v-if="guild.icon"
				:src="`https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=96`"
				:alt="guild.name"
			/>
			<div v-else class="guild-placeholder">{{ guild.name[0] }}</div>
		</div>
		<div class="guild-card__info">
			<div class="guild-name">{{ guild.name }}</div>
			<div class="guild-meta">
				{{ guild.memberCount || 0 }} {{ $t('MEMBERS //') }}
				{{ $t(guild.owner ? 'OWNER' : guild.isBotOwnerView ? 'BOT OWNER' : 'ADMIN' ) }}
			</div>
		</div>
	</router-link>
</template>

<script setup>
defineProps({ guild: Object })
</script>

<style scoped>
.guild-card {
	display: flex;
	align-items: center;
	gap: 14px;
	padding: 16px;
	background: var(--bg-surface);
	border: var(--border-w) solid var(--border-color);
	cursor: pointer;
	transition: all 0.15s ease;
	text-decoration: none;
	color: inherit;
	box-shadow: var(--shadow-card);
}

.guild-card:hover {
	border-color: var(--yellow);
	transform: var(--hover-transform);
	box-shadow: var(--shadow-hover);
}

.guild-card:active {
	transform: var(--active-transform);
	box-shadow: var(--shadow-active);
}

.guild-card__icon img {
	width: 48px;
	height: 48px;
	display: block;
	border: 2px solid var(--border-color);
}

.guild-placeholder {
	width: 48px;
	height: 48px;
	background: var(--bg-elevated);
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 1.2rem;
	font-weight: 700;
	color: var(--yellow);
	border: 2px solid var(--border-color);
}

.guild-name {
	font-weight: 700;
	font-size: 0.9rem;
	letter-spacing: 0.03em;
}

.guild-meta {
	font-size: 0.7rem;
	color: var(--text-muted);
	letter-spacing: 0.08em;
	margin-top: 2px;
}
.guild-card { border-radius: var(--radius); min-width: 0; }
.guild-card__icon { flex-shrink: 0; }
.guild-card__icon img,.guild-placeholder { border-radius: var(--radius); border-width: var(--border-w); }
.guild-name,.guild-meta { overflow-wrap: anywhere; }
</style>
