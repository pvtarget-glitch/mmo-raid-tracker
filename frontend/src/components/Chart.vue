<template>
	<div class="chart-wrapper">
		<component
			:is="chartComponent"
			:data="chartData"
			:options="chartOptions"
		/>
	</div>
</template>

<script setup>
import { computed } from 'vue'
import { Bar, Line } from 'vue-chartjs'
import {
	Chart as ChartJS,
	CategoryScale,
	LinearScale,
	BarElement,
	PointElement,
	LineElement,
	Title,
	Tooltip,
	Legend,
	Filler
} from 'chart.js'

// Register Chart.js components
ChartJS.register(
	CategoryScale,
	LinearScale,
	BarElement,
	PointElement,
	LineElement,
	Title,
	Tooltip,
	Legend,
	Filler
)

const props = defineProps({
	type: {
		type: String,
		required: true,
		validator: (val) => ['bar', 'line'].includes(val)
	},
	data: {
		type: Object,
		required: true
	},
	options: {
		type: Object,
		default: () => ({})
	}
})

const chartComponent = computed(() => {
	return props.type === 'bar' ? Bar : Line
})

const chartData = computed(() => props.data)

const chartOptions = computed(() => ({
	responsive: true,
	maintainAspectRatio: false,
	plugins: {
		legend: {
			display: true,
			labels: {
				color: '#e0e0e0',
				font: {
					family: "'Space Mono', monospace",
					size: 12
				}
			}
		},
		tooltip: {
			backgroundColor: '#0a0a0a',
			titleColor: '#ffff00',
			bodyColor: '#e0e0e0',
			borderColor: '#ffff00',
			borderWidth: 2,
			titleFont: {
				family: "'Space Mono', monospace",
				size: 13
			},
			bodyFont: {
				family: "'Space Mono', monospace",
				size: 12
			}
		}
	},
	scales: {
		x: {
			ticks: {
				color: '#e0e0e0',
				font: {
					family: "'Space Mono', monospace",
					size: 11
				}
			},
			grid: {
				color: '#333333',
				borderColor: '#ffff00',
				borderWidth: 2
			}
		},
		y: {
			ticks: {
				color: '#e0e0e0',
				font: {
					family: "'Space Mono', monospace",
					size: 11
				}
			},
			grid: {
				color: '#333333',
				borderColor: '#ffff00',
				borderWidth: 2
			}
		}
	},
	...props.options
}))
</script>

<style scoped>
.chart-wrapper {
	width: 100%;
	height: 100%;
	position: absolute;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
}
</style>
