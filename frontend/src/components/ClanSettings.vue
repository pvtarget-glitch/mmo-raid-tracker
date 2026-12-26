<template>
<div class="card">
<h3 class="card-title">{{ $t('GAME PRESET') }}</h3>
<div class="form-row cols-2">
<select v-model="preset" aria-label="Game preset">
  <option value="lineage2">Lineage 2</option>
  <option value="throne-and-liberty">Throne and Liberty</option>
  <option value="aion-classic">Aion Classic</option>
  <option value="ragnarok-online">Ragnarok Online</option>
  <option value="rf-online">RF Online</option>
  <option value="black-desert">Black Desert</option>
  <option value="albion-online">Albion Online</option>
  <option value="archeage">ArcheAge</option>
  <option value="wow-classic">WoW Classic</option>
  <option value="custom">{{ $t('Custom') }}</option>
</select>
<BrutalButton variant="primary" @click="savePreset">{{ $t('APPLY PRESET') }}</BrutalButton>
</div>
<p class="card-desc">{{ $t('Custom bosses stay active. Check server timers after switching games.') }}</p>
</div>
<div class="card">
<h3 class="card-title">{{ $t('CLAN TELEGRAM') }}</h3>
<div class="form-row cols-2">
<label class="form-group">{{ $t('Chat ID') }}<input v-model.trim="chat" placeholder="-100…"></label>
<label class="form-group">{{ $t('Topic ID (optional)') }}<input type="number" min="1" v-model.number="topic"></label>
</div>
<p class="card-desc">{{ $t('Uses the system bot. Clear the chat ID and save to disconnect.') }}</p>
<div style="display:flex;flex-wrap:wrap;gap:8px">
<BrutalButton variant="primary" @click="save(false)">{{ $t('SAVE') }}</BrutalButton>
<BrutalButton variant="ghost" :disabled="!chat" @click="save(true)">{{ $t('TEST CONNECTION') }}</BrutalButton>
</div>
</div>
</template>
<script setup>
import {ref} from 'vue'
import {useRoute} from 'vue-router'
import {useGuildStore} from '../stores/guildStore'
import {useApi} from '../composables/useApi'
import {useToastStore} from '../stores/toastStore'
import BrutalButton from './BrutalButton.vue'
const store=useGuildStore(),toast=useToastStore(),{get,put,post}=useApi()
const base='/guilds/'+useRoute().params.guildId
const cfg=store.currentGuild?.config??{}
const preset=ref(cfg.gamePreset),chat=ref(cfg.telegramChatId??''),topic=ref(cfg.telegramThreadId??'')
async function savePreset(){
 try{
 await put(base+'/preset',{gamePreset:preset.value})
 cfg.gamePreset=preset.value
 store.bossData=await get(base+'/boss-settings')
 toast.show('Preset applied')
 }catch{toast.show('Preset update failed','error')}
}
async function save(test){
 try{
 const data={telegramChatId:chat.value||null,telegramThreadId:chat.value&&topic.value?topic.value:null}
 await put(base+'/telegram',data)
 Object.assign(cfg,data)
 if(test)await post(base+'/telegram/test',{})
 toast.show(test?'Test message sent':'Chat settings saved')
 }catch{toast.show('Check the bot, chat ID and topic','error')}
}
</script>
