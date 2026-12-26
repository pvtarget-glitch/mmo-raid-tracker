<template>
	<div class="stat-card" :class="[`stat-card--${color}`]">
		<div class="stat-card__header">
			<span class="stat-label">{{ label }}</span>
		</div>
		<div class="stat-card__value">{{ formattedValue }}</div>
		<div class="stat-card__sub" v-if="sub">{{ sub }}</div>
		<div class="stat-card__decoration"></div>
	</div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
	label: String,
	value: [Number, String],
	sub: { type: String, default: '' },
	color: { type: String, default: 'yellow' },
})

const formattedValue = computed(() => {
	if (typeof props.value === 'number') {
		return props.value.toLocaleString()
	}
	return props.value
})
</script>

<style scoped>
.stat-card {
	border: var(--border-w) solid var(--border-color);
	padding: 20px;
	background: var(--bg-surface);
	position: relative;
	overflow: hidden;
	box-shadow: var(--shadow-card);
	transition: all 0.15s ease;
}

.stat-card:hover {
	transform: var(--hover-transform);
	box-shadow: var(--shadow-hover);
}

.stat-card__header {
	margin-bottom: 12px;
}

.stat-label {
	font-size: 0.7rem;
	font-weight: 700;
	letter-spacing: 0.12em;
	text-transform: uppercase;
	color: var(--text-primary);
}

.stat-card__value {
	font-family: var(--font-display);
	font-size: 2.2rem;
	font-weight: 900;
	line-height: 1;
	margin-bottom: 4px;
}

.stat-card__sub {
	font-size: 0.72rem;
	color: var(--text-secondary);
}

/* DECORATION LINE */
.stat-card__decoration {
	position: absolute;
	top: 0;
	right: 0;
	width: 6px;
	height: 100%;
}

.stat-card--yellow .stat-card__decoration {
	background: var(--yellow);
}
.stat-card--yellow .stat-card__value {
	color: var(--yellow);
}
.stat-card--red .stat-card__decoration {
	background: var(--red);
}
.stat-card--red .stat-card__value {
	color: var(--red);
}
.stat-card--green .stat-card__decoration {
	background: var(--green);
}
.stat-card--green .stat-card__value {
	color: var(--green);
}
.stat-card--blue .stat-card__decoration {
	background: var(--blue);
}
.stat-card--blue .stat-card__value {
	color: var(--blue);
}
.stat-card--cyan .stat-card__decoration {
	background: var(--cyan);
}
.stat-card--cyan .stat-card__value {
	color: var(--cyan);
}
.stat-card { min-width: 0; border-radius: var(--radius); }
.stat-card__value { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
</style>
