<template>
	<div class="logs-view"><Maintenance/>
		<div class="logs-header">
			<h1 class="brutal-title">{{ $t('SYSTEM LOGS') }}</h1>
			<div class="header-actions">
				<button
					class="auto-refresh-btn"
					:class="{ active: autoRefresh }"
					@click="toggleAutoRefresh"
				>
					{{ $t(autoRefresh ? '⏸ AUTO' : '▶ AUTO' ) }}
				</button>
				<button class="brutal-btn" @click="copyErrors" :title="$t('Copy ERROR lines')">
					{{ $t('COPY ERRORS') }}
				</button>
				<button class="brutal-btn" @click="fetchLogs()">↻ {{ $t('Refresh') }}</button>
			</div>
		</div>

		<!-- Source tabs -->
		<div class="source-tabs">
			<button
				v-for="tab in sources"
				:key="tab.value"
				class="source-tab"
				:class="{ active: source === tab.value }"
				@click="selectSource(tab.value)"
			>
				{{ tab.label }}
				<span v-if="(errorCounts[tab.value] || 0) > 0" class="error-badge">
					{{ errorCounts[tab.value] || 0 }}
				</span>
			</button>
		</div>

		<!-- Filters -->
		<div class="filters">
			<select v-model="level" class="level-select" @change="onFilterChange">
				<option value="all">{{ $t('ALL LEVELS') }}</option>
				<option value="error">ERROR</option>
				<option value="warn">WARN</option>
				<option value="log">{{ $t('LOG') }}</option>
				<option value="debug">DEBUG</option>
			</select>
			<input
				v-model="search"
				class="search-input"
				:placeholder="$t('Search...')"
				@input="onSearchInput"
			/>
			<span class="total-count">{{ total }} {{ $t('entries') }}</span>
		</div>

		<!-- Log entries -->
		<div class="log-container" ref="logContainer">
			<LoadingSpinner v-if="loading && (!entries || entries.length === 0)" />

			<div v-else-if="!entries || entries.length === 0" class="empty-logs">
				<span class="empty-icon">📋</span>
				<span>{{ $t('No logs found') }}</span>
				<span v-if="source !== 'bot'" class="empty-hint">
					{{ $t('Make sure the log file is mounted (see docker-compose.prod.yml)') }}
				</span>
			</div>

			<div v-else class="log-list">
				<div
					v-for="(entry, i) in entries"
					:key="`${entry.timestamp}-${i}`"
					class="log-entry"
					:class="`level-${entry.level}`"
				>
					<span class="log-ts">{{ formatTime(entry.timestamp) }}</span>
					<span class="log-level">{{ entry.level.toUpperCase() }}</span>
					<span class="log-context">[{{ entry.context }}]</span>
					<span class="log-msg">{{ entry.message }}</span>
					<pre v-if="entry.stack" class="log-stack">{{ entry.stack }}</pre>
				</div>
			</div>

			<div v-if="hasMore" class="load-more">
				<button class="brutal-btn" :disabled="loading" @click="loadMore">
					{{ $t(loading ? 'LOADING...' : 'LOAD MORE' ) }}
				</button>
			</div>
		</div>
	</div>
</template>

<script setup>
import Maintenance from '../components/Maintenance.vue'
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useApi } from '../composables/useApi'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { useToastStore } from '../stores/toastStore'

const api = useApi()
const toast = useToastStore()

const sources = [
	{ value: 'bot', label: 'BOT' },
	{ value: 'postgres', label: 'POSTGRES' },
	{ value: 'redis', label: 'REDIS' },
]

const source = ref('bot')
const level = ref('all')
const search = ref('')
const entries = ref([])
const total = ref(0)
const loading = ref(false)
const autoRefresh = ref(false)
const offset = ref(0)
const LIMIT = 200
const errorCounts = ref({ bot: 0, postgres: 0, redis: 0 })

let autoRefreshTimer = null
let searchDebounce = null

const hasMore = computed(() => entries.value.length < total.value)

async function fetchLogs(append = false) {
	loading.value = true
	try {
		const params = new URLSearchParams({
			source: source.value,
			level: level.value,
			limit: LIMIT,
			offset: append ? offset.value : 0,
			_t: Date.now(),
		})
		if (search.value) params.set('search', search.value)

		const data = await api.get(`/logs?${params}`)
		const newEntries = data?.entries || []
		const newTotal = data?.total ?? 0
		
		if (append) {
			entries.value.push(...newEntries)
		} else {
			entries.value = newEntries
			offset.value = 0
		}
		total.value = newTotal
		if (append) offset.value += newEntries.length
	} catch (e) {
		toast.show('Failed to load logs', 'error')
		entries.value = []
		total.value = 0
	} finally {
		loading.value = false
	}
}

async function fetchErrorCounts() {
	for (const s of ['bot', 'postgres', 'redis']) {
		try {
			const data = await api.get(`/logs?source=${s}&level=error&limit=1&offset=0`)
			errorCounts.value[s] = data?.total ?? 0
		} catch {
			errorCounts.value[s] = 0
		}
	}
}

function selectSource(s) {
	source.value = s
	offset.value = 0
	fetchLogs()
}

function onFilterChange() {
	offset.value = 0
	fetchLogs()
}

function onSearchInput() {
	clearTimeout(searchDebounce)
	searchDebounce = setTimeout(() => {
		offset.value = 0
		fetchLogs()
	}, 400)
}

function loadMore() {
	offset.value = entries.value.length
	fetchLogs(true)
}

function toggleAutoRefresh() {
	autoRefresh.value = !autoRefresh.value
	if (autoRefresh.value) {
		autoRefreshTimer = setInterval(fetchLogs, 30_000)
	} else {
		clearInterval(autoRefreshTimer)
	}
}

function copyErrors() {
	const errorLines = entries.value
		.filter(e => e.level === 'error')
		.map(e => `[${formatTime(e.timestamp)}] [${e.context}] ${e.message}`)
		.join('\n')

	if (!errorLines.length) {
		toast.show('No errors to copy', 'warn')
		return
	}
	navigator.clipboard.writeText(errorLines)
	toast.show('Errors copied to clipboard', 'success')
}

function formatTime(ts) {
	if (!ts) return ''
	const d = new Date(ts)
	return d.toLocaleTimeString('ru-RU', {
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		day: '2-digit',
		month: '2-digit',
	})
}

onMounted(async () => {
	await fetchLogs()
	await fetchErrorCounts()
})

onUnmounted(() => {
	clearInterval(autoRefreshTimer)
	clearTimeout(searchDebounce)
})
</script>

<style scoped>
.logs-view {
	padding: 2rem;
	height: 100%;
	display: flex;
	flex-direction: column;
	gap: 1rem;
}

.logs-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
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

.header-actions {
	display: flex;
	gap: 0.5rem;
	align-items: center;
}

.brutal-btn {
	padding: 0.4rem 1rem;
	background: transparent;
	color: var(--text-primary);
	border: var(--border-w) solid var(--yellow);
	font-family: 'Space Mono', monospace;
	font-size: 0.8rem;
	font-weight: 700;
	cursor: pointer;
	transition: all 0.15s;
	text-transform: uppercase;
}

.brutal-btn:hover {
	background: var(--warning-tint);
}

.brutal-btn:disabled {
	opacity: 0.4;
	cursor: not-allowed;
}

.auto-refresh-btn {
	padding: 0.4rem 1rem;
	background: transparent;
	color: var(--text-primary);
	border: var(--border-w) solid var(--border-color);
	font-family: 'Space Mono', monospace;
	font-size: 0.8rem;
	font-weight: 700;
	cursor: pointer;
	text-transform: uppercase;
	transition: all 0.15s;
}

.auto-refresh-btn.active {
	border-color: var(--green);
	color: var(--green);
}

/* Source tabs */
.source-tabs {
	display: flex;
	border: var(--border-w) solid var(--yellow);
	background: var(--bg-surface);
	width: fit-content;
}

.source-tab {
	padding: 0.5rem 1.5rem;
	background: transparent;
	color: var(--text-primary);
	border: none;
	font-family: 'Space Mono', monospace;
	font-size: 0.85rem;
	font-weight: 700;
	cursor: pointer;
	transition: all 0.15s;
	display: flex;
	align-items: center;
	gap: 0.5rem;
	position: relative;
}

.source-tab:not(:last-child) {
	border-right: var(--border-w) solid var(--yellow);
}

.source-tab:hover {
	background: var(--warning-tint);
}

.source-tab.active {
	background: var(--accent-fill);
	color: var(--on-accent);
}

.error-badge {
	background: var(--danger-fill);
	color: var(--on-danger);
	font-size: 0.65rem;
	padding: 1px 5px;
	border-radius: 2px;
	font-weight: 700;
}

.source-tab.active .error-badge {
	background: var(--danger-fill);
}

/* Filters */
.filters {
	display: flex;
	gap: 0.75rem;
	align-items: center;
	flex-wrap: wrap;
}

.level-select {
	padding: 0.4rem 0.75rem;
	background: var(--bg-surface);
	color: var(--text-primary);
	border: var(--border-w) solid var(--border-color);
	font-family: 'Space Mono', monospace;
	font-size: 0.8rem;
	font-weight: 700;
	cursor: pointer;
	outline: none;
}

.level-select:focus {
	border-color: var(--yellow);
}

.search-input {
	padding: 0.4rem 0.75rem;
	background: var(--bg-surface);
	color: var(--text-primary);
	border: var(--border-w) solid var(--border-color);
	font-family: 'Space Mono', monospace;
	font-size: 0.8rem;
	outline: none;
	min-width: 200px;
}

.search-input:focus {
	border-color: var(--yellow);
}

.total-count {
	font-size: 0.75rem;
	color: var(--text-secondary, #888);
	margin-left: auto;
}

/* Log container */
.log-container {
	flex: 1;
	background: var(--bg-surface);
	border: var(--border-w) solid var(--border-color);
	overflow-y: auto;
	min-height: 400px;
}

.empty-logs {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: 3rem;
	gap: 0.5rem;
	color: var(--text-secondary, #888);
	font-size: 0.9rem;
}

.empty-icon {
	font-size: 2rem;
}

.empty-hint {
	font-size: 0.75rem;
	color: var(--text-muted);
}

.log-list {
	font-family: 'Space Mono', monospace;
	font-size: 0.78rem;
}

.log-entry {
	display: flex;
	gap: 0.5rem;
	padding: 0.3rem 0.75rem;
	border-bottom: 1px solid var(--border-color);
	align-items: baseline;
	flex-wrap: wrap;
	line-height: 1.5;
}

.log-entry:hover {
	background: var(--bg-hover);
}

/* Level colors */
.log-entry.level-error {
	background: var(--error-tint);
	border-left: 3px solid var(--red);
}

.log-entry.level-warn {
	background: var(--warning-tint);
	border-left: 3px solid var(--yellow);
}

.log-entry.level-log {
	border-left: 3px solid transparent;
}

.log-entry.level-debug {
	border-left: 3px solid transparent;
}

.log-entry.level-verbose {
	border-left: 3px solid transparent;
}

.log-ts {
	color: var(--text-muted);
	min-width: 140px;
	flex-shrink: 0;
}

.log-level {
	min-width: 56px;
	font-weight: 700;
	flex-shrink: 0;
}

.level-error .log-level {
	color: var(--red);
}

.level-warn .log-level {
	color: var(--yellow);
}

.level-log .log-level {
	color: var(--green);
}

.level-debug .log-level {
	color: var(--text-secondary);
}

.level-verbose .log-level {
	color: var(--text-muted);
}

.log-context {
	color: var(--blue);
	min-width: 140px;
	flex-shrink: 0;
}

.log-msg {
	color: var(--text-primary);
	flex: 1;
	word-break: break-word;
}

.log-stack {
	width: 100%;
	margin: 0.25rem 0 0 156px;
	padding: 0.5rem;
	background: var(--error-tint);
	color: var(--red);
	font-size: 0.7rem;
	white-space: pre-wrap;
	word-break: break-word;
	border: none;
}

.load-more {
	padding: 1rem;
	text-align: center;
}

@media (max-width: 768px) {
	.logs-view {
		padding: 1rem;
	}

	.brutal-title {
		font-size: 1.5rem;
	}

	.log-ts {
		min-width: auto;
	}

	.log-context {
		min-width: auto;
	}

	.log-stack {
		margin-left: 0;
	}
}
.source-tabs,.log-container,.level-select,.search-input,.log-stack {border-radius:var(--radius);}
.source-tabs {max-width:100%;flex-wrap:wrap}
.log-msg {min-width:0;overflow-wrap:anywhere}
.log-stack {max-width:calc(100% - 156px)}
@media(max-width:768px){.source-tab{padding:.45rem .65rem}.search-input{min-width:0}.log-stack{max-width:100%}.logs-view{min-width:0}.header-actions{flex-wrap:wrap}}
</style>
