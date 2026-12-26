<template>
	<tr class="boss-row">
		<td class="boss-name">{{ boss.displayName || boss.name }}</td>
		<td>
			<span class="badge" :class="`badge--${boss.type === 'nobless' ? 'orange' : 'blue'}`">
				{{ boss.type }}
			</span>
		</td>
		<td class="mono">{{ formatHours(effectiveRespawn) }}h</td>
		<td class="mono">{{ formatHours(effectiveWindow) }}h</td>
		<td>
			<span v-if="hasOverride" class="badge badge--green">{{ $t('CUSTOM') }}</span>
			<span v-else class="default-label">{{$t('default')}}</span>
		</td>
		<td>
			<BrutalButton
				v-if="hasOverride"
				variant="danger"
				size="sm"
				@click="$emit('reset', boss.name)"
			>
				{{ $t('RESET') }}
			</BrutalButton>
		</td>
	</tr>
</template>

<script setup>
import { formatHours } from '../composables/hours'
import { computed } from 'vue'
import BrutalButton from './BrutalButton.vue'

const props = defineProps({
	boss: Object,
	override: Object,
})

defineEmits(['reset'])

const hasOverride = computed(() => !!props.override)

const effectiveRespawn = computed(() => {
	return props.override
		? props.override.respawnHours
		: props.boss.respawnHours
})

const effectiveWindow = computed(() => {
	return props.override ? props.override.spawnWindowHours : props.boss.spawnWindowHours
})
</script>

<style scoped>
.boss-row:hover td {
	background: var(--bg-hover);
}

.boss-name {
	font-weight: 700;
}

.default-label {
	color: var(--text-muted);
	font-size: 0.75rem;
	text-transform: uppercase;
	letter-spacing: 0.05em;
}
</style>
