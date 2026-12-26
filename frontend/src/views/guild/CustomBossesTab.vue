<template>
	<div class="custom-bosses-tab">
		<h2 class="page-title">{{ $t('CUSTOM BOSSES') }}</h2>

		<div class="card">
			<div class="card-title">
				{{ $t(editingBoss ? 'EDIT CUSTOM BOSS' : 'ADD CUSTOM BOSS' ) }}
			</div>

			<div class="form-row cols-4" style="margin-bottom: 12px">
				<div class="form-group">
					<label>{{ $t('Slug') }}</label>
					<input
						v-model="form.bossName"
						placeholder="storm-guardian"
						:disabled="editingBoss"
					/>
				</div>
				<div class="form-group">
					<label>{{ $t('Display Name') }}</label>
					<input v-model="form.displayName" :placeholder="$t('Storm Guardian')" />
				</div>
				<div class="form-group">
					<label>{{ $t('Respawn (h)') }}</label>
					<input type="number" v-model.number="form.respawnHours" min="0" step="0.01" />
				</div>
				<div class="form-group">
					<label>{{ $t('Window (h)') }}</label>
					<input type="number" v-model.number="form.spawnWindowHours" min="0.01" step="0.01" />
				</div>
			</div>

			<RaidFields :form="form"/>
<div style="display: flex; gap: 8px">
				<BrutalButton
					:variant="editingBoss ? 'primary' : 'green'"
					:disabled="!form.bossName || !form.displayName"
					@click="editingBoss ? updateCustomBoss() : addCustomBoss()"
				>
					{{ $t(editingBoss ? 'UPDATE BOSS' : 'ADD BOSS' ) }}
				</BrutalButton>
				<BrutalButton
					v-if="editingBoss"
					variant="secondary"
					@click="cancelEdit"
				>
					{{ $t('CANCEL') }}
				</BrutalButton>
			</div>
		</div>

		<div class="card">
			<EmptyState
				v-if="!guildStore.customBosses.length"
				icon="[ ]"
				:text="$t('No custom bosses')"
			/>

			<table v-else>
				<thead>
					<tr>
						<th>{{ $t('Slug') }}</th>
						<th>{{ $t('Display Name') }}</th>
						<th>{{ $t('Respawn') }}</th>
						<th>{{ $t('Window') }}</th>
						<th>{{ $t('Created By') }}</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					<tr v-for="boss in guildStore.customBosses" :key="boss.bossName">
						<td class="mono">{{ boss.bossName }}</td>
						<td style="font-weight: 700">{{ boss.displayName }}</td>
						<td class="mono">{{ formatHours(boss.respawnHours) }}h</td>
						<td class="mono">{{ formatHours(boss.spawnWindowHours) }}h</td>
						<td style="color: var(--text-secondary)">
							{{ boss.createdByTag }}
						</td>
						<td>
							<div style="display: flex; gap: 8px">
								<BrutalButton
									variant="primary"
									size="sm"
									@click="editCustomBoss(boss)"
								>
									{{ $t('EDIT') }}
								</BrutalButton>
								<BrutalButton
									variant="danger"
									size="sm"
									@click="deleteCustomBoss(boss.bossName)"
								>
									{{ $t('DELETE') }}
								</BrutalButton>
							</div>
						</td>
					</tr>
				</tbody>
			</table>
		</div>
	</div>
</template>

<script setup>
import { formatHours } from '../../composables/hours'
import RaidFields from '../../components/RaidFields.vue'
import {profile as loot} from "../../composables/profile"
import { reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import BrutalButton from '../../components/BrutalButton.vue'
import EmptyState from '../../components/EmptyState.vue'
import { useApi } from '../../composables/useApi'
import { useGuildStore } from '../../stores/guildStore'
import { useToastStore } from '../../stores/toastStore'

const route = useRoute()
const guildStore = useGuildStore()
const toastStore = useToastStore()
const { post, del, get, put } = useApi()

const form = reactive({ ...loot(),
	bossName: '',
	displayName: '',
	respawnHours: 12,
	spawnWindowHours: 4,
})

const editingBoss = ref(null)

async function addCustomBoss() {
	if (!form.bossName || !form.displayName) return
	try {
		await post(`/guilds/${route.params.guildId}/custom-bosses`, {
			bossName: form.bossName,
			displayName: form.displayName,
			respawnHours: form.respawnHours,
			spawnWindowHours: form.spawnWindowHours,...loot(form),
		})
		guildStore.customBosses = await get(
			`/guilds/${route.params.guildId}/custom-bosses`,
		)
		form.bossName = ''
		form.displayName = ''
		form.respawnHours = 12
		form.spawnWindowHours = 4;Object.assign(form,loot())
		toastStore.show('Custom boss added')
	} catch (e) {
		toastStore.show(e.message, true)
	}
}

function editCustomBoss(boss) {
	editingBoss.value = boss.bossName
	Object.assign(form,loot(boss));form.bossName = boss.bossName
	form.displayName = boss.displayName
	form.respawnHours = boss.respawnHours
	form.spawnWindowHours = boss.spawnWindowHours
}

function cancelEdit() {
	editingBoss.value = null
	form.bossName = ''
	form.displayName = ''
	form.respawnHours = 12
	form.spawnWindowHours = 4;Object.assign(form,loot())
}

async function updateCustomBoss() {
	if (!form.bossName || !form.displayName) return
	try {
		await put(
			`/guilds/${route.params.guildId}/custom-bosses/${editingBoss.value}`,
			{
				displayName: form.displayName,
				respawnHours: form.respawnHours,
				spawnWindowHours: form.spawnWindowHours,...loot(form),
			},
		)
		guildStore.customBosses = await get(
			`/guilds/${route.params.guildId}/custom-bosses`,
		)
		cancelEdit()
		toastStore.show('Custom boss updated')
	} catch (e) {
		toastStore.show(e.message, true)
	}
}

async function deleteCustomBoss(bossName) {
	try {
		await del(`/guilds/${route.params.guildId}/custom-bosses/${bossName}`)
		guildStore.customBosses = await get(
			`/guilds/${route.params.guildId}/custom-bosses`,
		)
		toastStore.show('Custom boss deleted')
	} catch (e) {
		toastStore.show(e.message, true)
	}
}
</script>

<style scoped>
.custom-bosses-tab {
	animation: fadeIn 0.2s ease;
}

@keyframes fadeIn {
	from {
		opacity: 0;
	}
	to {
		opacity: 1;
	}
}
</style>
