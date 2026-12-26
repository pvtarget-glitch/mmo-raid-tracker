<template>
<h2 class="page-title">{{ $t('ATTENDANCE') }}</h2>
<div class="card">
<div style="display:flex;gap:8px;flex-wrap:wrap">
<BrutalButton v-for="p in ['7d','30d','all']" :key="p" :variant="period===p?'primary':'ghost'" @click="period=p">{{$t(p.toUpperCase())}}</BrutalButton>
<BrutalButton variant="green" :disabled="!rows.length" @click="download">{{ $t('EXPORT CSV') }}</BrutalButton>
</div>
<p class="card-desc">{{ $t('Attendance is the share of raid windows you joined during the selected period.') }}</p>
<div style="overflow:auto">
<table><thead><tr><th>{{ $t('Player') }}</th><th>{{ $t('Check-ins') }}</th><th>{{ $t('Reports') }}</th><th>{{ $t('Attendance') }}</th></tr></thead>
<tbody><tr v-for="r in rows" :key="r.id"><td>{{r.player}}</td><td>{{r.visits}}</td><td>{{r.reports}}</td><td>{{r.percent}}%</td></tr></tbody></table>
<p v-if="!rows.length">{{$t(status)}}</p>
</div>
</div>
</template>
<script setup>
import {ref,watch} from 'vue'
import {useRoute} from 'vue-router'
import {useApi} from '../../composables/useApi'
import BrutalButton from '../../components/BrutalButton.vue'
const period=ref('30d'),rows=ref([]),status=ref(''),route=useRoute(),{get}=useApi()
watch(period,async(p,_,cleanup)=>{
 let active=true
 cleanup(()=>active=false)
 rows.value=[]
 status.value='Loading…'
 try{
 const data=await get('/guilds/'+route.params.guildId+'/attendance?period='+p)
 if(active){rows.value=data;status.value='No raids recorded yet.'}
 }catch{if(active)status.value='Unable to load attendance.'}
},{immediate:true})
function download(){
 const lines=['Player,Check-ins,Reports,Attendance (%)']
 for(const r of rows.value){
 const name=r.player.replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')
 lines.push(['"'+name+'"',r.visits,r.reports,r.percent].join(','))
 }
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}))
 a.download='attendance-'+period.value+'.csv'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
</script>
