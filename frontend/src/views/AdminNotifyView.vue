<template>
	<div class="admin-notify-page">
		<div class="notify-toolbar">
			<router-link to="/">
				<BrutalButton variant="ghost" size="sm">← {{ $t('Servers') }}</BrutalButton>
			</router-link>
			<h1 class="page-title">{{ $t('BROADCAST NOTIFICATION') }}</h1>
		</div>

		<div class="card">
			<div class="card-desc">
				{{ $t('Only the bot owner can send announcements to #bot-notifications.') }}
			</div>

			<div class="form-row cols-2" style="margin-bottom: 12px">
				<div class="form-group">
					<label>{{ $t('Title') }}</label>
					<input maxlength="250" v-model="form.title" :placeholder="$t('Scheduled maintenance')" />
				</div>
				<div class="form-group">
					<label>{{ $t('Type') }}</label>
					<select v-model="form.type">
						<option value="info">ℹ️ {{$t('Info')}}</option>
						<option value="warning">⚠️ {{$t('Warning')}}</option>
						<option value="maintenance">🔧 {{$t('Maintenance')}}</option>
						<option value="update">🚀 {{$t('Update')}}</option>
					</select>
				</div>
			</div>

			<div class="form-group">
				<label>{{ $t('Message') }}</label>
				<textarea
					maxlength="4096" v-model="form.message"
					rows="4"
					:placeholder="$t('Describe the changes and expected downtime')"
				></textarea>
			</div>

			<div class="form-row cols-2" style="margin-bottom: 12px">
				<div class="form-group">
					<label>{{ $t('Mention User IDs (comma-separated, optional)') }}</label>
					<input v-model="form.userIds" :placeholder="$t('Discord user IDs separated by commas')" />
				</div>
				<div class="form-group">
					<label>{{ $t('Scope') }}</label>
					<select v-model="form.scope">
						<option value="all">📢 {{$t('All servers')}}</option>
						<option value="selected">🎯 {{$t('Selected servers')}}</option>
					</select>
				</div>
			</div>

			<div
				v-if="form.scope === 'selected'"
				class="card"
				style="background: var(--bg-root); margin-bottom: 16px; max-height: 200px; overflow-y: auto"
			>
				<div
					v-for="g in guilds"
					:key="g.id"
					@click="toggleGuild(g.id)"
					class="guild-checkbox"
					:class="{ selected: selectedGuilds.includes(g.id) }"
				>
					<input
						type="checkbox"
						:checked="selectedGuilds.includes(g.id)"
						style="width: auto; accent-color: var(--yellow)"
					/>
					<span style="font-size: 0.85rem">{{ g.name }}</span>
					<span class="mono" style="color: var(--text-muted); font-size: 0.7rem; margin-left: auto">
						{{ g.memberCount }} {{ $t('members') }}
					</span>
				</div>
			</div>

			<p v-if="form.scope==='selected'&&!selectedGuilds.length">{{t('Choose at least one server.')}}</p>
<BrutalButton
 variant="primary"
				:disabled="!form.title.trim() || !form.message.trim() || (form.scope==='selected'&&!selectedGuilds.length)" :loading="sending"
				@click="sendNotification"
			>
				{{ $t('SEND NOTIFICATION') }}
			</BrutalButton>
		</div>

		<div class="card" v-if="history.length">
			<div class="card-title">{{ $t('NOTIFICATION HISTORY') }}</div>
			<table>
				<thead>
					<tr>
						<th>{{ $t('Time') }}</th>
						<th>{{ $t('Type') }}</th>
						<th>{{ $t('Title') }}</th>
						<th>{{ $t('Message') }}</th>
						<th>{{ $t('Reached') }}</th>
					</tr>
				</thead>
				<tbody>
					<tr v-for="n in history" :key="n.id">
						<td class="mono">{{ formatDate(n.createdAt) }}</td>
						<td>
							<span class="badge" :class="`badge--${badgeColor(n.type)}`">{{ n.type }}</span>
						</td>
						<td style="font-weight: 700">{{ n.title }}</td>
						<td class="notif-message">{{ n.message }}</td>
						<td class="mono">{{ n.guildsReached }}</td>
					</tr>
				</tbody>
			</table>
		</div>
	</div>
</template>

<script setup>
import {t} from '../locale'
const sending=ref(false)
import { reactive, ref, onMounted } from 'vue'
import { useToastStore } from '../stores/toastStore'
import { useApi } from '../composables/useApi'
import BrutalButton from '../components/BrutalButton.vue'

const toastStore = useToastStore()
const { get, post } = useApi()

const form = reactive({
	title: '',
	message: '',
	type: 'info',
	userIds: '',
	scope: 'selected',
})

const history = ref([])
const guilds = ref([])
const selectedGuilds = ref([])
const loading = ref(true)

onMounted(async () => {
	try {
		const [h, g] = await Promise.all([get('/notifications'), get('/guilds')])
		history.value = h
		guilds.value = g
	} catch (e) {
		toastStore.show(e.message, true)
	}
	loading.value = false
})

async function sendNotification() {
	if(sending.value||!form.title.trim()||!form.message.trim()||(form.scope==='selected'&&!selectedGuilds.value.length))return
sending.value=true
	const userIds = form.userIds
		.split(',')
		.map(s => s.trim())
		.filter(Boolean)
	const guildIds = form.scope === 'selected' ? selectedGuilds.value : undefined

	try {
		const result = await post('/notifications', {
			title: form.title,
			message: form.message,
			type: form.type,
			guildIds,
			userIds,
		})
		if(!result.guildsReached){toastStore.show('No servers received the announcement',true);return}
toastStore.show(t('Servers reached')+' · '+result.guildsReached)
		form.title = ''
		form.message = ''
		form.userIds = ''
		history.value = await get('/notifications')
	} catch (e) {
		toastStore.show(e.response?.data?.message?.toString()||'Failed to send announcement',true)
 }finally{sending.value=false}
}
function toggleGuild(id) {
	const idx = selectedGuilds.value.indexOf(id)
	if (idx === -1) {
		selectedGuilds.value.push(id)
	} else {
		selectedGuilds.value.splice(idx, 1)
	}
}

function formatDate(dateString) {
	if (!dateString) return '—'
	return new Date(dateString).toLocaleString()
}

function badgeColor(type) {
	const map = {
		info: 'blue',
		warning: 'orange',
		maintenance: 'red',
		update: 'green',
	}
	return map[type] || 'blue'
}
</script>

<style scoped>
.admin-notify-page {
	padding: 40px 32px;
	max-width: 900px;
	margin: 0 auto;
}

.notify-toolbar {
	display: flex;
	align-items: center;
	gap: 12px;
	margin-bottom: 24px;
}

.notify-toolbar .page-title {
	margin-bottom: 0;
}

.guild-checkbox {
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 8px 10px;
	cursor: pointer;
	border-radius: var(--radius);
	transition: background 0.1s;
}

.guild-checkbox:hover {
	background: var(--bg-surface);
}

.guild-checkbox.selected {
	background: var(--bg-elevated);
	border-left: 3px solid var(--yellow);
}

.notif-message {
	max-width: 300px;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	color: var(--text-secondary);
}
@media(max-width:480px){.admin-notify-page{padding:12px}.notify-toolbar{flex-wrap:wrap}.notif-message{max-width:100%}}
</style>
