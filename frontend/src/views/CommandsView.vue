<template>
	<div class="commands-view">
		<p v-if="error" role="alert">{{$t('Check command permissions and try again.')}}</p><div class="commands-header">
			<h1 class="brutal-title">{{ $t('COMMANDS') }}</h1>
			<div class="header-controls">
				<!-- Guild Selector -->
				<select v-model="selectedGuildId" class="guild-selector">
					<option value="">{{ $t('SELECT SERVER') }}</option>
					<option v-for="guild in guilds" :key="guild.id" :value="guild.id">
						{{ guild.name }}
					</option>
				</select>

				<!-- Category Filter -->
				<div class="filters">
					<button
						v-for="cat in categories"
						:key="cat"
						class="filter-btn"
						:class="{ active: selectedCategory === cat }"
						@click="selectedCategory = cat"
					>
						{{ $t(cat) }}
					</button>
				</div>
			</div>
		</div>

		<div v-if="!selectedGuildId" class="empty-state-box">
			<p class="empty-text">{{ $t('Choose a server to manage commands.') }}</p>
		</div>

		<LoadingSpinner v-else-if="loading" />

		<div v-else-if="filteredCommands.length > 0" class="commands-list">
			<div class="commands-table">
				<div class="table-header">
					<div class="col-name">{{ $t('COMMAND') }}</div>
					<div class="col-category">{{ $t('CATEGORY') }}</div>
					<div class="col-description">{{ $t('DESCRIPTION') }}</div>
					<div class="col-status">{{ $t('STATUS') }}</div>
				</div>
				<div v-for="cmd in filteredCommands" :key="cmd.name" class="table-row">
					<div class="col-name">
						<code class="command-name">/{{ cmd.name }}</code>
					</div>
					<div class="col-category">
						<span
							class="category-badge"
							:class="`badge-${cmd.category.toLowerCase()}`"
						>
							{{ $t(cmd.category) }}
						</span>
					</div>
					<div class="col-description">{{ $t(cmd.description) }}</div>
					<div class="col-status">
						<button
							class="toggle-btn"
							:class="{
								enabled: isCommandEnabled(cmd.name),
								disabled: !isCommandEnabled(cmd.name),
							}"
							@click="toggleCommand(cmd.name, !isCommandEnabled(cmd.name))"
							:disabled="!!toggling || !commandStatuses[selectedGuildId]"
						>
							{{ $t(isCommandEnabled(cmd.name) ? 'ENABLED' : 'DISABLED' ) }}
						</button>
					</div>
				</div>
			</div>
		</div>

		<EmptyState v-else :text="$t('No commands found')" icon="⚙️" />
	</div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import EmptyState from '../components/EmptyState.vue'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import { useApi } from '../composables/useApi'

const { get, put,error } = useApi()

const commands = ref([])
const guilds = ref([])
const commandStatuses = ref({}) // { guildId: { commandName: enabled } }
const loading = ref(false)
const selectedGuildId = ref('')
const selectedCategory = ref('ALL')
const toggling = ref(null)

const categories = computed(() => {
	const cats = new Set(['ALL'])
	commands.value.forEach(cmd => cats.add(cmd.category))
	return Array.from(cats)
})

const filteredCommands = computed(() => {
	if (selectedCategory.value === 'ALL') {
		return commands.value
	}
	return commands.value.filter(cmd => cmd.category === selectedCategory.value)
})

function isCommandEnabled(commandName) {
	if (!selectedGuildId.value) return true
	const guildStatuses = commandStatuses.value[selectedGuildId.value] || {}
	return guildStatuses[commandName] !== false // Default to enabled
}

async function loadGuilds() {
	try {
		guilds.value = await get('/guilds')
	} catch (err) {
		console.error('Failed to load guilds:', err)
	}
}

async function loadCommands() {
	loading.value = true
	try {
		commands.value = await get('/commands')
	} catch (err) {
		console.error('Failed to load commands:', err)
	} finally {
		loading.value = false
	}
}

async function loadCommandStatuses() {
 const id=selectedGuildId.value
	if (!selectedGuildId.value) return

	loading.value = true
	try {
		const statuses = await get(`/commands/guild/${id}`)
		// Convert array to map: { commandName: enabled }
		const statusMap = {}
		statuses.forEach(s => {
			statusMap[s.commandName] = s.enabled
		})
		commandStatuses.value[id] = statusMap
	} catch (err) {
		console.error('Failed to load command statuses:', err)
	} finally {
		loading.value = false
	}
}

async function toggleCommand(name, enabled) {
	if (!selectedGuildId.value) return

	const id=selectedGuildId.value
 toggling.value = name
	try {
		await put(`/commands/${name}/toggle`, {
			enabled,
			guildId: id,
		})

		// Update local state
		if (!commandStatuses.value[id]) {
			commandStatuses.value[id] = {}
		}
		commandStatuses.value[id][name] = enabled
	} catch (err) {
		console.error('Failed to toggle command:', err)
	} finally {
		toggling.value = null
	}
}

watch(selectedGuildId, () => {
	if (selectedGuildId.value) {
		loadCommandStatuses()
	}
})

onMounted(() => {
	loadGuilds()
	loadCommands()
})
</script>

<style scoped>
.commands-view {
	padding: 2rem;
	height: 100%;
}

.commands-header {
	display: flex;
	flex-direction: column;
	gap: 1rem;
	margin-bottom: 2rem;
}

.brutal-title {
	font-size: 2rem;
	font-weight: 900;
	color: var(--yellow);
	letter-spacing: 0.1em;
	text-transform: uppercase;
	margin: 0;
}

.header-controls {
	display: flex;
	gap: 1rem;
	flex-wrap: wrap;
	align-items: center;
}

.guild-selector {
	padding: 0.6rem 1rem;
	background: var(--bg-surface);
	border: var(--border-w) solid var(--yellow);
	color: var(--text-primary);
	font-family: var(--font-display);
	font-size: 0.85rem;
	font-weight: 700;
	letter-spacing: 0.05em;
	cursor: pointer;
	min-width: 200px;
}

.guild-selector:focus {
	outline: none;
	outline: 2px solid var(--focus-ring);
}

.filters {
	display: flex;
	gap: 0;
	border: var(--border-w) solid var(--yellow);
	background: var(--bg-surface);
}

.filter-btn {
	padding: 0.5rem 1rem;
	background: transparent;
	border: none;
	border-right: var(--border-w) solid var(--yellow);
	color: var(--text-primary);
	font-family: var(--font-display);
	font-size: 0.8rem;
	font-weight: 700;
	letter-spacing: 0.05em;
	cursor: pointer;
	transition: all 0.2s;
}

.filter-btn:last-child {
	border-right: none;
}

.filter-btn:hover {
	background: var(--warning-tint);
}

.filter-btn.active {
	background: var(--accent-fill);
	color: var(--on-accent);
}

.empty-state-box {
	padding: 4rem 2rem;
	text-align: center;
	background: var(--bg-surface);
	border: var(--border-w) solid var(--yellow);
	box-shadow: var(--shadow-card);
}

.empty-text {
	font-size: 1.2rem;
	color: var(--yellow);
	margin: 0;
}

.commands-list {
	background: var(--bg-surface);
	border: var(--border-w) solid var(--yellow);
	box-shadow: var(--shadow-card);
}

.commands-table {
	display: flex;
	flex-direction: column;
}

.table-header,
.table-row {
	display: grid;
	grid-template-columns: 2fr 1fr 3fr 1.5fr;
	gap: 1rem;
	padding: 1rem;
	align-items: center;
}

.table-header {
	background: var(--warning-tint);
	border-bottom: var(--border-w) solid var(--yellow);
	font-size: 0.7rem;
	font-weight: 700;
	letter-spacing: 0.1em;
	color: var(--yellow);
}

.table-row {
	border-bottom: 1px solid var(--border-color);
}

.table-row:last-child {
	border-bottom: none;
}

.table-row:hover {
	background: var(--warning-tint);
}

.command-name {
	background: var(--bg-root);
	padding: 0.25rem 0.5rem;
	border: 1px solid var(--yellow);
	font-family: var(--font-mono);
	font-size: 0.9rem;
	color: var(--yellow);
}

.category-badge {
	display: inline-block;
	padding: 0.25rem 0.5rem;
	font-size: 0.65rem;
	font-weight: 700;
	letter-spacing: 0.05em;
	border: 2px solid;
}

.badge-raid {
	color: var(--red);
	border-color: var(--red);
	background: var(--error-tint);
}

.badge-custom {
	color: var(--cyan);
	border-color: var(--cyan);
	background: var(--info-tint);
}

.badge-settings {
	color: var(--green);
	border-color: var(--green);
	background: var(--success-tint);
}

.badge-audit {
	color: var(--yellow);
	border-color: var(--yellow);
	background: var(--warning-tint);
}

.col-description {
	color: var(--text-secondary);
	font-size: 0.85rem;
}

.usage-count {
	font-weight: 700;
	color: var(--text-primary);
}

.usage-none {
	color: var(--text-muted);
}

.toggle-btn {
	padding: 0.4rem 0.8rem;
	border: 2px solid;
	font-family: var(--font-display);
	font-size: 0.75rem;
	font-weight: 700;
	letter-spacing: 0.05em;
	cursor: pointer;
	transition: all 0.2s;
	width: 100%;
}

.toggle-btn.enabled {
	background: var(--success-fill);
	color: var(--on-success);
	border-color: var(--green);
}

.toggle-btn.enabled:hover {
	background: transparent;
	color: var(--green);
}

.toggle-btn.disabled {
	background: var(--danger-fill);
	color: var(--on-danger);
	border-color: var(--red);
}

.toggle-btn.disabled:hover {
	background: transparent;
	color: var(--red);
}

.toggle-btn:disabled {
	opacity: 0.5;
	cursor: not-allowed;
}

@media (max-width: 1024px) {
	.table-header,
	.table-row {
		grid-template-columns: 1.5fr 1fr 2fr 1.2fr;
	}

	.col-description {
		font-size: 0.75rem;
	}
}

@media (max-width: 768px) {
	.commands-view {
		padding: 1rem;
	}

	.brutal-title {
		font-size: 1.5rem;
	}

	.header-controls {
		flex-direction: column;
		align-items: stretch;
	}

	.guild-selector {
		width: 100%;
	}

	.table-header {
		display: none;
	}

	.table-row {
		grid-template-columns: 1fr;
		gap: 0.5rem;
		padding: 1rem;
	}

	.col-name,
	.col-category,
	.col-description,
	.col-usage,
	.col-status {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.col-name::before {
		content: 'Command:';
		font-weight: 700;
		color: var(--yellow);
	}

	.col-category::before {
		content: 'Category:';
		font-weight: 700;
		color: var(--yellow);
	}

	.col-usage::before {
		content: 'Usage:';
		font-weight: 700;
		color: var(--yellow);
	}
}
.filters,.guild-selector,.empty-state-box,.commands-list,.command-name,.category-badge { border-radius:var(--radius); }
.commands-view,.table-row,.col-description { min-width: 0; overflow-wrap:anywhere; }
.filters { max-width:100%;flex-wrap:wrap; }
.toggle-btn.enabled {border-color:var(--success-fill)}
.toggle-btn.disabled {border-color:var(--danger-fill)}
@media(max-width:480px){.filter-btn{padding:.45rem .65rem}.guild-selector{min-width:0}.commands-view{padding:12px}}
</style>
