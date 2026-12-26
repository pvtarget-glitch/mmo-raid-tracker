import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useApi } from '../composables/useApi'
import { useToastStore } from './toastStore'

export const useStatsStore = defineStore('stats', () => {
	const api = useApi()
	const toast = useToastStore()

	// State
	const overview = ref(null)
	const chartData = ref(null)
	const currentPeriod = ref('7d')
	const loading = ref(false)
	const autoRefresh = ref(null) // interval ID

	// Computed
	const hasData = computed(() => !!overview.value && !!chartData.value)

	// Actions
	async function fetchOverview() {
		try {
			const data = await api.get('/stats/overview')
			overview.value = data
		} catch (err) {
			console.error('Failed to fetch overview:', err)
			toast.show('Failed to load statistics',true)
			throw err
		}
	}

	async function fetchChartData(period = currentPeriod.value) {
		try {
			const data = await api.get('/stats/chart-data?period=' + period)
			chartData.value = data
			currentPeriod.value = period
		} catch (err) {
			console.error('Failed to fetch chart data:', err)
			toast.show('Failed to load chart data',true)
			throw err
		}
	}

	async function loadAll(period = '7d') {
		loading.value = true
		try {
			await Promise.all([
				fetchOverview(),
				fetchChartData(period)
			])
		} catch (err) {
			console.error('Error loading stats:', err)
		} finally {
			loading.value = false
		}
	}

	async function setPeriod(period) {
		currentPeriod.value = period
		await fetchChartData(period)
	}

	function startAutoRefresh(interval = 30000) { // 30 seconds
		if (autoRefresh.value) {
			clearInterval(autoRefresh.value)
		}
		autoRefresh.value = setInterval(() => {
			fetchOverview()
			fetchChartData()
		}, interval)
	}

	function stopAutoRefresh() {
		if (autoRefresh.value) {
			clearInterval(autoRefresh.value)
			autoRefresh.value = null
		}
	}

	function reset() {
		overview.value = null
		chartData.value = null
		currentPeriod.value = '7d'
		loading.value = false
		stopAutoRefresh()
	}

	return {
		// State
		overview,
		chartData,
		currentPeriod,
		loading,
		// Computed
		hasData,
		// Actions
		fetchOverview,
		fetchChartData,
		loadAll,
		setPeriod,
		startAutoRefresh,
		stopAutoRefresh,
		reset
	}
})
