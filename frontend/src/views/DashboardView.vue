<template>
	<div class="dashboard-view">
		<div class="dashboard-header">
			<h1 class="brutal-title">{{ $t('GLOBAL DASHBOARD') }}</h1>
			<div class="header-actions">
				<div class="period-toggle">
					<button
						v-for="period in periods"
						:key="period.value"
						class="period-btn"
						:class="{ active: currentPeriod === period.value }"
						@click="changePeriod(period.value)"
					>
						{{ $t(period.label) }}
					</button>
				</div>
			</div>
		</div>

		<LoadingSpinner v-if="loading" />

		<div v-else-if="hasData" class="dashboard-content">
			<!-- Stats Grid -->
			<div class="stats-grid">
				<StatCard
					:label="$t('TOTAL GUILDS')"
					:value="overview.totalGuilds"
					color="yellow"
				/>
				<StatCard
					:label="$t('ACTIVE GUILDS')"
					:value="overview.activeGuilds"
					color="green"
					:sub="`${((overview.activeGuilds / (overview.totalGuilds||1)) * 100).toFixed(1)}% ${$t('active')}`"
				/>
				<StatCard
					:label="$t('TOTAL KILLS')"
					:value="overview.totalKills"
					color="red"
				/>
				<StatCard
					:label="$t('KILLS TODAY')"
					:value="overview.killsToday"
					color="cyan"
				/>
				<StatCard
					:label="$t('KILLS THIS WEEK')"
					:value="overview.killsThisWeek"
					color="blue"
				/>
				<StatCard
					:label="$t('BOSSES TRACKED')"
					:value="overview.bossesTracked"
					color="yellow"
					:sub="`${overview.totalCustomBosses} ${$t('custom')}`"
				/>
			</div>

			<!-- Charts -->
			<div class="charts-grid">
				<div class="chart-card">
					<h2 class="chart-title">{{ $t('KILLS OVER TIME') }}</h2>
					<div class="chart-wrapper">
						<Chart
							type="bar"
							:data="killsChartData"
							:options="{ plugins: { legend: { display: false } } }"
						/>
					</div>
				</div>

				<div class="chart-card">
					<h2 class="chart-title">{{ $t('ACTIVE BOSSES') }}</h2>
					<div class="chart-wrapper">
						<Chart
							type="line"
							:data="bossesChartData"
							:options="{ plugins: { legend: { display: false } } }"
						/>
					</div>
				</div>
			</div>
		</div>

		<EmptyState v-else :text="$t('No statistics available')" icon="📊" />
	</div>
</template>

<script setup>
import {t} from '../locale'
import { themeColors } from '../theme'
import { computed, onMounted, onUnmounted } from 'vue'
import Chart from '../components/Chart.vue'
import EmptyState from '../components/EmptyState.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import StatCard from '../components/StatCard.vue'
import { useStatsStore } from '../stores/statsStore'

const statsStore = useStatsStore()

const periods = [
	{ label: '7D', value: '7d' },
	{ label: '30D', value: '30d' },
	{ label: '90D', value: '90d' },
]

const loading = computed(() => statsStore.loading)
const hasData = computed(() => statsStore.hasData)
const overview = computed(() => statsStore.overview || {})
const currentPeriod = computed(() => statsStore.currentPeriod)

const chartPalette = computed(themeColors)
const killsChartData = computed(() => {
	if (!statsStore.chartData) return { labels: [], datasets: [] }

	return {
		labels: statsStore.chartData.labels,
		datasets: [
			{
				label: t('Kills'),
				data: statsStore.chartData.killsByDay,
				backgroundColor: chartPalette.value.series,
				borderColor: chartPalette.value.series,
				borderWidth: 2,
			},
		],
	}
})

const bossesChartData = computed(() => {
	if (!statsStore.chartData) return { labels: [], datasets: [] }

	return {
		labels: statsStore.chartData.labels,
		datasets: [
			{
				label: t('Active Bosses'),
				data: statsStore.chartData.activeBosses,
				backgroundColor: chartPalette.value.fill,
				borderColor: chartPalette.value.series,
				borderWidth: 3,
				fill: true,
				tension: 0.3,
			},
		],
	}
})

async function changePeriod(period) {
	await statsStore.setPeriod(period)
}

onMounted(async () => {
	await statsStore.loadAll()
	statsStore.startAutoRefresh() // Auto-refresh every 30s
})

onUnmounted(() => {
	statsStore.stopAutoRefresh()
})
</script>

<style scoped>
.dashboard-view {
	padding: 1.75rem 2rem;
	min-height: 100%;
}

.dashboard-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-bottom: 2rem;
	flex-wrap: wrap;
	gap: 1rem;
}

.brutal-title {
	font-size: 2rem;
	font-weight: 700;
	color: var(--yellow);
	text-transform: uppercase;
	letter-spacing: 2px;
	margin: 0;
}

.period-toggle {
	display: flex;
	gap: 0.5rem;
	border: var(--border-w) solid var(--yellow);
	background: var(--bg-surface);
}

.period-btn {
	padding: 0.5rem 1rem;
	background: transparent;
	color: var(--text-primary);
	border: none;
	font-family: var(--font-ui);
	font-size: 0.9rem;
	font-weight: 600;
	cursor: pointer;
	transition: all 0.2s;
}

.period-btn:not(:last-child) {
	border-right: var(--border-w) solid var(--yellow);
}

.period-btn:hover {
	background: var(--warning-tint);
}

.period-btn.active {
	background: var(--accent-fill);
	color: var(--on-accent);
}

.dashboard-content {
	display: flex;
	flex-direction: column;
	gap: 2rem;
}

.stats-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%,190px), 1fr));
	gap: 1.5rem;
}

.charts-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%,480px), 1fr));
	gap: 1.5rem;
}

.chart-card {
	background: var(--bg-surface);
	border: var(--border-w) solid var(--yellow);
	padding: 1.5rem;
	box-shadow: var(--shadow-card);
	height: 360px;
	display: flex;
	flex-direction: column;
}

.chart-title {
	font-size: 1.2rem;
	font-weight: 700;
	color: var(--yellow);
	text-transform: uppercase;
	margin: 0 0 1rem 0;
	letter-spacing: 1px;
	flex-shrink: 0;
}

.chart-wrapper {
	flex: 1;
	min-height: 0;
	position: relative;
}

@media (max-width: 768px) {
	.dashboard-view {
		padding: 1rem;
	}

	.brutal-title {
		font-size: 1.5rem;
	}

	.stats-grid {
		grid-template-columns: minmax(0,1fr);
	}

	.charts-grid {
		grid-template-columns: 1fr;
	}
}
.dashboard-view,.dashboard-content,.chart-card { min-width:0; }
.period-toggle,.chart-card { border-radius: var(--radius); }
.period-toggle { max-width:100%; flex-wrap:wrap; }
@media(max-width:480px){.chart-card{height:320px;padding:12px}.period-btn{padding:.45rem .7rem}.dashboard-view{padding:12px}}
</style>
