<template>
	<div class="chart-wrapper" :data-chart-theme="palette.theme" :data-chart-axis-color="palette.text" :data-chart-series-color="palette.series">
		<component
			:is="chartComponent"
			:key="palette.theme"
			:data="chartData"
			:options="chartOptions"
		/>
	</div>
</template>

<script setup>
import { computed } from 'vue'
import { Bar, Line } from 'vue-chartjs'
import {
	Chart as ChartJS, CategoryScale, LinearScale, BarElement, PointElement,
	LineElement, Title, Tooltip, Legend, Filler
} from 'chart.js'
import { themeColors } from '../theme'

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, Title, Tooltip, Legend, Filler)

const props = defineProps({
	type: { type: String, required: true, validator: val => ['bar','line'].includes(val) },
	data: { type: Object, required: true },
	options: { type: Object, default: () => ({}) },
})
const palette = computed(themeColors)
const chartComponent = computed(() => props.type === 'bar' ? Bar : Line)
const chartData = computed(() => props.data)

// Preserve nested Chart.js defaults when callers override only legend display.
function merge(base, override) {
	const out = { ...base }
	for (const [k,v] of Object.entries(override || {})) {
		if (['__proto__','prototype','constructor'].includes(k)) continue
		const previous = out[k]
		out[k] = v && typeof v === 'object' && !Array.isArray(v) &&
			previous && typeof previous === 'object' && !Array.isArray(previous)
			? merge(previous,v) : v
	}
	return out
}

const chartOptions = computed(() => {
	const p = palette.value
	const font = size => ({family:p.font,size})
	const scale = () => ({
		ticks:{color:p.text,font:font(11)},
		grid:{color:p.grid},
		border:{color:p.grid,width:p.borderWidth},
	})
	return merge({
		responsive:true,
		maintainAspectRatio:false,
		animation: {duration: 180},
		plugins:{
			legend:{display:true,labels:{color:p.text,font:font(12)}},
			tooltip:{
				backgroundColor:p.tooltip,titleColor:p.accent,bodyColor:p.text,
				borderColor:p.accent,borderWidth:p.borderWidth,
				titleFont:font(13),bodyFont:font(12),
			},
		},
		scales:{x:scale(),y:scale()},
	},props.options)
})
</script>
<style scoped>
.chart-wrapper{
	width:100%;height:100%;position:absolute;
	inset:0;min-width:0;min-height:0;
}
</style>
