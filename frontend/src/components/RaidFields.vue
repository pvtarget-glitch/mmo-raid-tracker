<template>
 <BrutalButton variant="ghost" style="margin-bottom:16px" :disabled="!form.bossName" @click="open">{{ $t('EDIT PROFILE') }}</BrutalButton>
 <ModalDialog :show="visible" :title="$t('BOSS PROFILE')" max-width="950px" @close="visible=false">
 <div class="profile">
 <section>
 <div class="drop" @dragover.prevent @drop.prevent="pick($event.dataTransfer.files[0])">
 <label>{{ $t('Drop an image or choose a file') }}
 <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" @change="pick($event.target.files[0])">
 </label>
 <small>PNG / JPEG / GIF / WEBP · 2 MiB</small>
 <small>{{ $t('Upload only images you own or have permission to use.') }}</small>
 </div>
 <label>{{ $t('Image URL') }}<input :value="draft.imageUrl" @input="change($event.target.value.trim())" placeholder="https://…"></label>
 <BrutalButton v-if="draft.imageUrl||file" variant="ghost" @click="change('')">{{ $t('Remove image') }}</BrutalButton>
 <div class="pair">
 <label>{{ $t('Layout') }}<select v-model="draft.imageDisplayMode"><option value="thumbnail">{{ $t('Thumbnail') }}</option><option value="banner">{{ $t('Banner') }}</option></select></label>
 <label>{{ $t('Color') }} {{draft.embedColor}}<input type="color" v-model="draft.embedColor"></label>
 </div>
 <label>{{ $t('Location') }}<input maxlength="200" v-model.trim="draft.location"></label>
 <label>{{ $t('Tactics') }}<textarea rows="3" maxlength="900" v-model.trim="draft.notes"></textarea></label>
 <div class="pair">
 <label>{{ $t('Track drop') }}<input style="width:24px" type="checkbox" v-model="draft.trackDrop"></label>
 <label>{{ $t('Loot label') }}<input maxlength="45" v-model.trim="draft.dropLabel" :disabled="!draft.trackDrop"></label>
 </div>
 <label>{{ $t('Mention role') }}<select v-model="draft.mentionRoleId">
 <option :value="null">{{ $t('No ping') }}</option>
 <option v-for="r in roles" :key="r.id" :value="r.id">{{r.name}}</option>
 </select></label>
 </section>
 <aside>
 <h4>{{ $t('DISCORD EMBED LIVE PREVIEW') }}</h4>
 <article :style="{borderColor:draft.embedColor}">
 <img v-if="preview&&!broken&&draft.imageDisplayMode==='thumbnail'" class="thumb" :src="preview" referrerpolicy="no-referrer" @error="broken=true" alt="">
 <strong>{{form.displayName||form.bossName}}</strong>
 <p>{{ $t('Window opens in 15 minutes') }}</p>
 <template v-if="draft.location"><b>{{ $t('Location') }}</b><p>{{draft.location}}</p></template>
 <template v-if="draft.notes"><b>{{ $t('Tactics') }}</b><p>{{draft.notes}}</p></template>
 <template v-if="draft.trackDrop"><b>{{draft.dropLabel}}</b><p>—</p></template>
 <img v-if="preview&&!broken&&draft.imageDisplayMode==='banner'" class="banner" :src="preview" referrerpolicy="no-referrer" @error="broken=true" alt="">
 </article>
 <div v-if="!preview||broken" class="empty-art"><img :src="'/images/placeholder.svg'" alt=""><span>{{ $t(broken?'Preview unavailable':'No image configured') }}</span></div>
 <p>{{ $t('Apply this profile, then save the boss.') }}</p>
 <p v-if="error" role="alert">{{$t(error)}}</p>
 </aside>
 </div>
 <template #footer>
 <BrutalButton variant="ghost" @click="visible=false">{{ $t('CANCEL') }}</BrutalButton>
 <BrutalButton variant="primary" :disabled="busy" @click="apply">{{ $t('APPLY PROFILE') }}</BrutalButton>
 </template>
 </ModalDialog>
</template>
<script setup>
import {computed,ref,onUnmounted,watch} from 'vue'
import {useRoute} from 'vue-router'
import {useApi} from '../composables/useApi'
import {profile} from '../composables/profile'
import ModalDialog from './ModalDialog.vue'
import BrutalButton from './BrutalButton.vue'
const props=defineProps({form:Object})
const {get,post}=useApi(),route=useRoute(),roles=ref([])
const draft=ref({}),visible=ref(false),busy=ref(false),broken=ref(false),error=ref(''),file=ref(null),blob=ref('')
const base='/guilds/'+route.params.guildId
const preview=computed(()=>blob.value||(/^(https:\/\/|\/uploads\/bosses\/)/.test(draft.value.imageUrl)?draft.value.imageUrl:''))
watch(preview,()=>broken.value=false)
function release(){if(blob.value)URL.revokeObjectURL(blob.value);blob.value='';file.value=null}
onUnmounted(release)
watch(visible,v=>{if(!v)release()})
function change(url){release();draft.value.imageUrl=url;error.value=''}
async function open(){
 release();draft.value=profile(props.form);visible.value=true;error.value='';broken.value=false
 try{roles.value=await get(base+'/roles')}catch{error.value='Could not load roles.'}
}
function pick(f){
 if(!f)return
 if(f.size>2097152||!['image/png','image/jpeg','image/webp','image/gif'].includes(f.type)){error.value='Choose a supported image up to 2 MB.';return}
 change('');file.value=f;blob.value=URL.createObjectURL(f)
}
async function apply(){
 if(draft.value.imageUrl&&!preview.value){error.value='Use an HTTPS URL.';return}
 busy.value=true
 try{
 if(file.value){
 const data=new FormData();data.append('image',file.value)
 const result=await post(base+'/bosses/'+encodeURIComponent(props.form.bossName)+'/image',data)
 draft.value.imageUrl=result.imageUrl
 }
 Object.assign(props.form,profile(draft.value));visible.value=false;release()
 }catch{error.value='Upload failed. Check image format, size and boss name.'}
 finally{busy.value=false}
}
</script>
<style scoped>
.profile{display:grid;grid-template-columns:1fr 1fr;gap:22px}
.profile>*{min-width:0}
section,label{display:grid;gap:6px;min-width:0}
section{gap:12px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}
input[type=color]{height:40px;padding:3px}
.drop{border:var(--border-w) dashed var(--border-accent);border-radius:var(--radius);padding:12px}
input,textarea,select{width:100%;min-width:0}
aside{background:var(--bg-elevated);color:var(--text-primary);border-radius:var(--radius);padding:16px;font-size:13px;overflow-wrap:anywhere}
article{margin:16px 0;padding:16px;background:#2b2d31;color:#f2f3f5;border-left:5px solid;border-radius:4px;font:15px/1.45 Arial,sans-serif;display:flow-root}
p{white-space:pre-wrap;margin:4px 0 15px}
.thumb{float:right;width:78px;max-height:90px;object-fit:contain}
.banner{width:100%;max-height:240px;object-fit:contain}
.empty-art{display:flex;align-items:center;gap:12px;padding:8px;color:var(--text-secondary)}.empty-art img{width:100px;height:40px;object-fit:cover;border-radius:4px}
[role=alert]{color:var(--red)}
@media(max-width:720px){.profile{grid-template-columns:1fr}}
input[type=checkbox]{width:18px!important;height:18px;padding:0;accent-color:var(--accent-fill)}
.pair{grid-template-columns:repeat(2,minmax(0,1fr))}
@media(max-width:480px){.pair{grid-template-columns:1fr}.profile{gap:12px}.drop{padding:10px}}
</style>
