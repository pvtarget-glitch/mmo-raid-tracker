<template>
  <main class="setup-shell" data-testid="setup-shell">
    <article class="setup-card">
      <header class="setup-heading">
        <p class="setup-brand">MMO RAID TRACKER · v{{ $version }}</p>
        <h1>{{ $t('Initial setup') }}</h1>
        <p>{{ $t('Connect your own Discord application. Credentials stay on this server.') }}</p>
      </header>
      <p v-if="statusLoading" role="status">{{ $t('Checking setup status…') }}</p>
      <div v-else-if="!status" class="setup-error" role="alert">
        <p>{{ $t('Setup service unavailable. Check the server and retry.') }}</p>
        <button type="button" class="setup-secondary" @click="loadStatus">{{ $t('Retry') }}</button>
      </div>
      <div v-else-if="wrongAddress" class="setup-notice" role="alert" data-testid="origin-mismatch">
        <h2>{{ $t('Open the configured public address') }}</h2>
        <p>{{ $t('This server is configured for a different address. Credentials and sign-in are available only at the configured origin.') }}</p>
        <code>{{ status.publicOrigin }}</code>
        <a v-if="configuredLink" class="setup-link" :href="configuredLink" rel="noreferrer">{{ $t('Open configured address') }} ↗</a>
        <p class="setup-note">{{ $t('If the address is unavailable, check your reverse proxy or the documented PUBLIC_ORIGIN recovery override.') }}</p>
      </div>
      <div v-else-if="!browserAddress" class="setup-error" role="alert" data-testid="insecure-origin">
        <h2>{{ $t('HTTPS is required on a network') }}</h2>
        <p>{{ $t('HTTP is allowed only on localhost, 127.0.0.1 or ::1. Configure HTTPS on your reverse proxy before entering the setup code.') }}</p>
      </div>
      <template v-else>
        <ol class="setup-steps" :aria-label="$t('Setup steps')">
          <li v-for="(label,index) in steps" :key="label" :aria-current="step===index+1?'step':undefined" :class="{active:step===index+1,done:step>index+1}">
            <span class="step-number">{{ index+1 }}</span><span>{{ $t(label) }}</span>
          </li>
        </ol>
        <h2 data-testid="setup-step-title">{{ $t(steps[step-1]) }}</h2>
        <p v-if="error" class="setup-error" role="alert" data-testid="setup-error">{{ $t(error) }}</p>
        <form v-if="step===1" @submit.prevent="checkHost">
          <p>{{ $t('Read the one-time setup code in the terminal on your server. It is not printed in logs.') }}</p>
          <div class="setup-copy"><code>docker compose exec -T app cat /app/state/setup-code</code></div>
          <label for="setup-code">{{ $t('Host setup code') }}</label>
          <input id="setup-code" v-model.trim="code" type="password" autocomplete="off" spellcheck="false" maxlength="64" required>
          <div class="setup-actions"><button :disabled="busy || !code" class="setup-primary" type="submit">{{ $t('Verify host') }}</button></div>
        </form>
        <form v-else-if="step===2" @submit.prevent="checkAddress">
          <p>{{ $t('Choose the exact address you will use to open this dashboard. HTTPS is required outside loopback.') }}</p>
          <label for="setup-public-origin">{{ $t('Public server address') }}</label>
          <input id="setup-public-origin" v-model.trim="proposedOrigin" type="url" autocomplete="off" spellcheck="false" maxlength="512" :readonly="status.overrideActive" required @input="navigationTarget=null">
          <p v-if="status.overrideActive" class="setup-note">{{ $t('PUBLIC_ORIGIN is set on the server and takes precedence.') }}</p>
          <p v-else class="setup-note">{{ $t('The current browser address is suggested. Use your HTTPS domain for a public installation.') }}</p>
          <div v-if="navigationTarget" class="setup-notice" role="status" data-testid="origin-navigation">
            <p>{{ $t('To confirm a different address, open it and enter the host code again. No credentials will be transferred.') }}</p>
            <code>{{ navigationTarget }}</code>
            <a class="setup-link" :href="navigationTarget+'/#/setup'" rel="noreferrer" @click="clearForm">{{ $t('Open this address') }} ↗</a>
            <p class="setup-note">{{ $t('Configure DNS and HTTPS reverse proxy first. Preserve the public Host header.') }}</p>
          </div>
          <div class="setup-actions">
            <button type="button" class="setup-secondary" :disabled="busy" @click="back">{{ $t('Back') }}</button>
            <button v-if="!status.overrideActive" type="button" class="setup-secondary" :disabled="busy" @click="useCurrentAddress">{{ $t('Use current address') }}</button>
            <button type="submit" class="setup-primary" :disabled="busy || !proposedOrigin">{{ $t('Confirm address') }}</button>
          </div>
        </form>
        <form v-else-if="step===3" @submit.prevent="checkBot">
          <p>{{ $t('Create an application in Discord Developer Portal, open Bot and enable Server Members Intent and Message Content Intent.') }}</p>
          <a class="setup-link" href="https://discord.com/developers/applications" target="_blank" rel="noopener noreferrer">{{ $t('Open Discord Developer Portal') }} ↗</a>
          <label for="setup-bot-token">{{ $t('Discord bot token') }}</label>
          <input id="setup-bot-token" v-model.trim="form.discordToken" :type="'password'" autocomplete="off" spellcheck="false" maxlength="256" required @input="bot=null">
          <div v-if="bot" class="setup-review" data-testid="setup-bot-review">
            <img v-if="bot.avatar" :src="bot.avatar" alt="" width="44" height="44">
            <strong>{{ bot.name }}</strong>
            <p :class="bot.intents.members?'setup-ok':'setup-error'">{{ bot.intents.members?'✓':'×' }} Server Members Intent</p>
            <p :class="bot.intents.messages?'setup-ok':'setup-error'">{{ bot.intents.messages?'✓':'×' }} Message Content Intent</p>
          </div>
          <div class="setup-actions">
            <button type="button" class="setup-secondary" :disabled="busy" @click="back">{{ $t('Back') }}</button>
            <button type="submit" class="setup-secondary" :disabled="busy || !form.discordToken">{{ $t('Verify bot') }}</button>
            <button type="button" class="setup-primary" :disabled="busy || !botReady" @click="next">{{ $t('Continue') }}</button>
          </div>
        </form>
        <form v-else-if="step===4" @submit.prevent="next">
          <p>{{ $t('In OAuth2, register the exact redirect URL below and copy your application credentials. Owners have global web administration access.') }}</p>
          <label for="setup-callback">{{ $t('OAuth2 callback URL') }}</label>
          <div class="setup-copy"><input id="setup-callback" :value="callbackUrl" readonly><button type="button" class="setup-secondary" @click="copyCallback">{{ $t(copied?'Copied':'Copy') }}</button></div>
          <label for="setup-client-id">{{ $t('Discord application ID') }}</label>
          <input id="setup-client-id" v-model.trim="form.clientId" inputmode="numeric" pattern="[0-9]{16,20}" maxlength="20" required>
          <label for="setup-client-secret">{{ $t('Discord client secret') }}</label>
          <input id="setup-client-secret" v-model.trim="form.clientSecret" type="password" autocomplete="off" maxlength="256" required>
          <label for="setup-owners">{{ $t('Owner user IDs (optional, comma separated)') }}</label>
          <input id="setup-owners" v-model.trim="ownerText" autocomplete="off" maxlength="440" :placeholder="$t('Discord user IDs')">
          <p class="setup-note">{{ $t('Enable Developer Mode in Discord and use Copy User ID. Leave empty to allow only guild administrators.') }}</p>
          <div class="setup-actions">
            <button type="button" class="setup-secondary" :disabled="busy" @click="back">{{ $t('Back') }}</button>
            <button type="submit" class="setup-primary" :disabled="busy || !form.clientId || !form.clientSecret">{{ $t('Continue') }}</button>
          </div>
        </form>
        <form v-else-if="step===5" @submit.prevent="checkTelegram(false)">
          <p>{{ $t('Optional Telegram integration for raid messages and operator alerts. Skip if not needed.') }}</p>
          <label for="setup-tg-token">{{ $t('Telegram bot token') }}</label>
          <input id="setup-tg-token" v-model.trim="form.telegramToken" type="password" autocomplete="off" maxlength="150" @input="tg=null">
          <label for="setup-tg-chat">{{ $t('Telegram chat ID') }}</label>
          <input id="setup-tg-chat" v-model.trim="form.telegramChatId" inputmode="text" maxlength="21" @input="tg=null">
          <p v-if="tg" class="setup-ok" role="status">✓ {{ $t('Telegram verified') }} · {{ tg.name }}</p>
          <div class="setup-actions">
            <button type="button" class="setup-secondary" :disabled="busy" @click="back">{{ $t('Back') }}</button>
            <button type="button" class="setup-secondary" :disabled="busy || !form.telegramToken || !form.telegramChatId" @click="checkTelegram(true)">{{ $t('Send test message') }}</button>
            <button type="submit" class="setup-secondary" :disabled="busy || !form.telegramToken || !form.telegramChatId">{{ $t('Check connection') }}</button>
            <button type="button" class="setup-secondary" :disabled="busy" @click="skipTelegram">{{ $t('Skip Telegram') }}</button>
            <button type="button" class="setup-primary" :disabled="busy || !tg" @click="next">{{ $t('Continue') }}</button>
          </div>
        </form>
        <form v-else @submit.prevent="finish">
          <div class="setup-review">
            <img v-if="bot?.avatar" :src="bot.avatar" alt="" width="44" height="44">
            <strong>{{ bot?.name }}</strong>
            <p>✓ {{ $t('Discord credentials entered') }}</p>
            <p>{{ $t('Public server address') }}: {{ confirmedOrigin }}</p>
            <p>{{ $t('Global owners') }}: {{ owners.length }}</p>
            <p>Telegram: {{ $t(tg?'Configured':'Skipped') }}</p>
          </div>
          <p>{{ $t('Invite your bot to a test server. The link requests the permissions used by raid channels and reminders, not Administrator.') }}</p>
          <a v-if="bot?.inviteUrl" class="setup-link" :href="bot.inviteUrl" target="_blank" rel="noopener noreferrer">{{ $t('Invite Discord bot') }} ↗</a>
          <p class="setup-note">{{ $t('Finish saves encrypted credentials and starts the bot without restarting the container. Setup closes permanently.') }}</p>
          <div class="setup-actions">
            <button type="button" class="setup-secondary" :disabled="busy" @click="back">{{ $t('Back') }}</button>
            <button type="submit" class="setup-primary" :disabled="busy">{{ $t(busy?'Starting…':'Finish setup and start') }}</button>
          </div>
        </form>
        <p v-if="busy" role="status" class="setup-note">{{ $t('Checking credentials…') }}</p>
      </template>
    </article>
  </main>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
const router=useRouter()
const steps=['Host authorization','Public address','Discord bot','OAuth2 and owners','Telegram (optional)','Invite and start']
const step=ref(1), status=ref(null), statusLoading=ref(false), code=ref(''), busy=ref(false), error=ref(''), bot=ref(null), tg=ref(null), copied=ref(false), ownerText=ref('')
const proposedOrigin=ref(window.location.origin), confirmedOrigin=ref(''), callbackUrl=ref(''), navigationTarget=ref(null)
function safeOrigin(value){try{const u=new URL(value);return u.origin===value && (u.protocol==='https:' || (u.protocol==='http:' && ['localhost','127.0.0.1','[::1]'].includes(u.hostname))) ? u.origin:null}catch{return null}}
const browserAddress=safeOrigin(window.location.origin)
const wrongAddress=computed(()=>!!status.value?.publicOrigin && status.value.publicOrigin!==window.location.origin)
const configuredLink=computed(()=>{const address=safeOrigin(status.value?.publicOrigin); return address?address+(status.value.isCompleted?'/#/login':'/#/setup'):null})
const form=reactive({discordToken:'',clientId:'',clientSecret:'',telegramToken:'',telegramChatId:''})
const owners=computed(()=>[...new Set(ownerText.value.split(',').map(s=>s.trim()).filter(Boolean))])
const botReady=computed(()=>bot.value?.intents?.members && bot.value?.intents?.messages)
const knownErrors=new Set(['Invalid setup code','Invalid request origin','Invalid public origin','Setup session belongs to another origin','Confirm the public address first','Public address is fixed by PUBLIC_ORIGIN','Reverse proxy must preserve the public Host header','Setup authorization expired','Initial setup is already complete','Discord credentials or permissions rejected','Discord verification unavailable','Discord bot verification failed','Discord OAuth2 credentials or permissions rejected','Discord OAuth2 verification unavailable','Discord OAuth2 credentials rejected','Discord application ID does not match the bot','Enable required Discord privileged intents','Invalid Discord bot token','Invalid Discord application ID','Invalid Discord client secret','Invalid owner IDs','Invalid Telegram token','Invalid Telegram chat ID','Telegram credentials or permissions rejected','Telegram verification unavailable','Telegram test message failed','Telegram bot verification failed','Telegram chat verification failed','Too many requests','Session store unavailable'])
function clearForm(){code.value='';for(const key of Object.keys(form))form[key]='';ownerText.value='';bot.value=null;tg.value=null;confirmedOrigin.value='';callbackUrl.value=''}
onBeforeUnmount(clearForm)
async function request(path, body) {
  const response=await fetch('/api/setup/'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',
    ...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),signal:AbortSignal.timeout(path==='complete'?45000:18000)})
  if(!response.ok){
    let message='Setup request failed. Check your entries and retry.'
    const info=await response.json().catch(()=>null)
    if(knownErrors.has(info?.message))message=info.message
    if(response.status===410){ clearForm(); await router.replace({name:'login'}); throw new Error('Initial setup is already complete') }
    if(response.status===401 && path!=='verify-host'){clearForm();step.value=1;message='Setup authorization expired'}
    throw new Error(message)
  }
  return response.json()
}
async function loadStatus(){
  statusLoading.value=true
  try {const value=await request('status');status.value=value;proposedOrigin.value=value.publicOrigin||window.location.origin;if(value.isCompleted&&!wrongAddress.value){clearForm();await router.replace({name:'login'})}}
  catch {status.value=null}
  finally {statusLoading.value=false}
}
onMounted(loadStatus)
async function perform(fn){if(busy.value)return;busy.value=true;error.value='';try{await fn()}catch(e){error.value=knownErrors.has(e.message)?e.message:'Setup request failed. Check your entries and retry.'}finally{busy.value=false}}
function back(){error.value='';if(step.value>1)step.value--}
function next(){
  error.value=''
  if(step.value===3 && !botReady.value)return
  if(step.value===4 && (form.clientId!==bot.value?.clientId || !/^[A-Za-z0-9_-]{20,256}$/.test(form.clientSecret) || owners.value.length>20 || owners.value.some(id=>!/^\d{16,20}$/.test(id)))){
    error.value='Check application ID, client secret and owner IDs.';return
  }
  if(step.value===5 && !tg.value)return
  step.value++
}
async function checkHost(){await perform(async()=>{await request('verify-host',{code:code.value});code.value='';proposedOrigin.value=status.value.publicOrigin||window.location.origin;navigationTarget.value=null;step.value=2})}
function useCurrentAddress(){proposedOrigin.value=window.location.origin;navigationTarget.value=null;error.value=''}
async function checkAddress(){await perform(async()=>{
  const result=await request('verify-origin',{publicOrigin:proposedOrigin.value});const address=safeOrigin(result.publicOrigin)
  if(!address)throw new Error('Invalid public origin')
  proposedOrigin.value=address
  if(!result.confirmed){navigationTarget.value=address;confirmedOrigin.value='';callbackUrl.value='';return}
  if(address!==window.location.origin||result.callbackUrl!==address+'/api/auth/callback')throw new Error('Invalid public origin')
  confirmedOrigin.value=address;callbackUrl.value=result.callbackUrl;navigationTarget.value=null;step.value=3
})}
async function checkBot(){await perform(async()=>{bot.value=null;bot.value=await request('verify-bot',{token:form.discordToken});form.clientId=bot.value.clientId})}
async function copyCallback(){
  try{await navigator.clipboard.writeText(callbackUrl.value);copied.value=true}
  catch {document.getElementById('setup-callback')?.select()}
}
async function checkTelegram(sendTest){await perform(async()=>{tg.value=null;tg.value=await request('verify-telegram',{token:form.telegramToken,chatId:form.telegramChatId,sendTest})})}
function skipTelegram(){form.telegramToken='';form.telegramChatId='';tg.value=null;error.value='';step.value++}
async function finish(){await perform(async()=>{
  const payload={discordToken:form.discordToken,clientId:form.clientId,clientSecret:form.clientSecret,ownerIds:owners.value,
    ...(tg.value?{telegramToken:form.telegramToken,telegramChatId:form.telegramChatId}:{})}
  await request('complete',payload)
  clearForm()
  await router.replace({name:'login'})
})}
</script>

<style scoped>
.setup-shell { padding: clamp(12px,4vw,36px); min-height:100%; display:flex; justify-content:center; align-items:flex-start }
.setup-card { width:min(760px,100%); min-width:0; border:var(--border-w) solid var(--border-accent); border-radius:var(--radius); background:var(--bg-surface); padding:clamp(16px,4vw,32px); box-shadow:var(--shadow-card) }
.setup-heading { margin-bottom:22px; color:var(--text-secondary) }
.setup-brand { color:var(--yellow); font-weight:700; font-size:.8rem; letter-spacing:.08em }
h1 { font-size:clamp(1.4rem,4vw,2rem); color:var(--text-primary); margin:4px 0 8px }
h2 { font-size:clamp(1.15rem,3vw,1.45rem); margin:16px 0 12px;color:var(--text-primary) }
.setup-steps { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:8px; list-style:none; padding:0; margin-bottom:18px }
.setup-steps li { color:var(--text-muted); display:flex; flex-direction:column; gap:5px; border-bottom:2px solid var(--border-color); padding:4px 0 8px; font-size:.78rem; min-width:0 }
.step-number { background:var(--bg-elevated); color:var(--text-primary); font-size:.85rem; width:28px;height:28px;display:inline-flex; align-items:center;justify-content:center; flex-shrink:0;border-radius:var(--radius) }
.setup-steps li.active,.setup-steps li.done { border-color:var(--yellow);color:var(--text-primary) }
.setup-steps li.active .step-number { background:var(--accent-fill);color:var(--on-accent) }
.setup-card form { display:flex; flex-direction:column;gap:12px }
.setup-card label { display:block;font-weight:600 }
.setup-card p { overflow-wrap:anywhere }
.setup-copy { display:flex; align-items:center;gap:8px; min-width:0; }
.setup-copy input { min-width:0; flex:1; font-family:var(--font-mono) }
.setup-copy code { display:block; white-space:pre-wrap;overflow-wrap:anywhere; width:100%;padding:12px;background:var(--bg-elevated);border-radius:var(--radius);font: .85rem var(--font-mono) }
.setup-note { color:var(--text-secondary); font-size:.85rem }
.setup-review { background:var(--bg-elevated);border:var(--border-w) solid var(--border-color);border-radius:var(--radius);padding:12px;display:grid;gap:6px; justify-items:start }
.setup-notice { display:grid; gap:10px; padding:12px; border:var(--border-w) solid var(--border-accent); border-radius:var(--radius);background:var(--bg-elevated) }
.setup-notice code { overflow-wrap:anywhere; color:var(--text-primary) }
.setup-review img { border-radius:50% }
.setup-error { color:var(--red);background:var(--error-tint); padding:10px;border-radius:var(--radius);margin:8px 0;overflow-wrap:anywhere }
.setup-ok { color:var(--green) }
.setup-link { text-decoration:underline;font-weight:600 }
.setup-actions { display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin-top:8px }
.setup-actions button,.setup-secondary { padding:10px 14px;min-height:42px;border-radius:var(--radius);font-family:var(--font-ui);font-size:.875rem;font-weight:700;cursor:pointer }
.setup-primary { background:var(--accent-fill);color:var(--on-accent);border:var(--border-w) solid var(--yellow) }
.setup-secondary { background:var(--bg-elevated);color:var(--text-primary);border:var(--border-w) solid var(--border-accent) }
.setup-card button:disabled { opacity:.65;cursor:not-allowed }
@media(max-width:540px){.setup-steps{gap:4px}.setup-steps li>span:last-child{display:none}.setup-steps li.active>span:last-child{display:block;font-size:.7rem}.setup-actions button{flex:1 1 125px}.setup-copy{flex-wrap:wrap}.setup-copy input{flex-basis:100%}}
</style>
