const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const crypto = require('node:crypto')
const path = require('node:path')
const os = require('node:os')
const ownerId = String(10n ** 17n + 43n)
const clientId = String(10n ** 17n + 42n)

exports.ownerId=ownerId
exports.createFixture=async function() {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'raid-setup-'))
  await fs.chmod(dir,0o700)
  const code=crypto.randomBytes(32).toString('hex')
  const master=crypto.randomBytes(32).toString('hex')
  const discordToken=crypto.randomBytes(32).toString('hex')
  const clientSecret=crypto.randomBytes(32).toString('hex')
  const telegramToken=String(10**8+42)+':'+crypto.randomBytes(24).toString('base64url')
  const telegramChatId=String(-123456789)
  const files={'setup-code':code,'master-key':master,'db/db-password':process.env.DB_PASSWORD,'redis/redis-password':process.env.REDIS_PASSWORD}
  for(const [name,value] of Object.entries(files)){
    assert.ok(typeof value==='string' && value.length>=16, 'disposable DB and Redis passwords required')
    const file=path.join(dir,name)
    await fs.mkdir(path.dirname(file),{recursive:true,mode:0o700})
    await fs.writeFile(file,value+'\n',{mode:0o600})
  }
  return {dir,code,master,discordToken,clientSecret,telegramToken,telegramChatId,clientId,ownerId,
    payload:{discordToken,clientSecret,clientId,ownerIds:[ownerId],telegramToken,telegramChatId}}
}
exports.mockFetch=function(origin, f) {
  const original=global.fetch
  let flags=1<<14, sends=0
  global.fetch=async (input,opts={})=>{
    const url=String(input)
    if(url.startsWith(origin+'/'))return original(input,opts)
    if(url==='https://discord.com/api/v10/users/@me') {
      assert.equal(opts.headers.Authorization,'Bot '+f.discordToken)
      return Response.json({id:clientId,bot:true,username:'Demo Raid Bot',avatar:null})
    }
    if(url==='https://discord.com/api/v10/oauth2/applications/@me')return Response.json({id:clientId,flags})
    if(url==='https://discord.com/api/v10/oauth2/token'){
      assert.equal(opts.body.get('grant_type'),'client_credentials')
      assert.equal(opts.headers.Authorization,'Basic '+Buffer.from(clientId+':'+f.clientSecret).toString('base64'))
      return Response.json({access_token:crypto.randomBytes(24).toString('hex')})
    }
    if(url==='https://api.telegram.org/bot'+f.telegramToken+'/getMe')return Response.json({ok:true,result:{is_bot:true,username:'demo_raid_bot'}})
    if(url==='https://api.telegram.org/bot'+f.telegramToken+'/getChat')return Response.json({ok:true,result:{id:Number(f.telegramChatId)}})
    if(url==='https://api.telegram.org/bot'+f.telegramToken+'/sendMessage'){
      assert.equal(JSON.parse(opts.body).chat_id,f.telegramChatId);sends++
      return Response.json({ok:true,result:{message_id:1}})
    }
    throw Error('External network prohibited in setup fixture')
  }
  return { enableIntents(){flags=(1<<15)|(1<<19)}, sent:()=>sends, restore(){global.fetch=original} }
}
exports.runCryptoChecks=async function(f){
  const {publicOrigin,sessionSecret}=require('../dist/api/auth/origin')
  const {deriveKey,secretFile}=require('../dist/setup/state')
  const {sealSecrets,unsealSecrets}=require('../dist/setup/crypto')
  assert.equal(publicOrigin({}).redirect,'http://localhost:3000/api/auth/callback')
  assert.equal(publicOrigin({PUBLIC_ORIGIN:'https://raids.example.org'}).secure,true)
  for(const value of ['http://example.org','https://foo.example/a','https://user:pass@example.org','https://example.org/#bad'])
    assert.throws(()=>publicOrigin({PUBLIC_ORIGIN:value}))
  assert.notDeepEqual(deriveKey('session'),deriveKey('setup-session'))
  assert.notDeepEqual(deriveKey('session'),deriveKey('secrets'))
  assert.deepEqual(sessionSecret(),deriveKey('session'))
  assert.equal(secretFile('master'),f.master)
  const secrets={discordToken:f.discordToken,clientSecret:f.clientSecret,telegramToken:f.telegramToken,telegramChatId:f.telegramChatId}
  const sealed=sealSecrets(secrets)
  assert.ok(!sealed.includes(f.discordToken))
  assert.ok(!sealed.includes(f.clientSecret))
  assert.notEqual(sealed,sealSecrets(secrets))
  assert.deepEqual(unsealSecrets(sealed),secrets)
  const envelope=JSON.parse(sealed)
  envelope.tag=(envelope.tag[0]==='0'?'1':'0')+envelope.tag.slice(1)
  assert.throws(()=>unsealSecrets(JSON.stringify(envelope)),/could not be decrypted/)
  await fs.chmod(path.join(f.dir,'master-key'),0o644)
  try {assert.throws(()=>sessionSecret())}finally{await fs.chmod(path.join(f.dir,'master-key'),0o600)}
  console.log('Private state, independent HKDF keys, authenticated encryption and origin checks passed')
}
exports.runSetup=async function({origin,f,network,app}){
  const post=(route,data,cookie,requestOrigin=origin)=>fetch(origin+'/api/setup/'+route,{method:'POST',
    headers:{Origin:requestOrigin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(data)})
  const status=()=>fetch(origin+'/api/setup/status').then(r=>r.json())
  assert.deepEqual(await status(),{isCompleted:false,callbackUrl:origin+'/api/auth/callback'})
  assert.equal((await fetch(origin+'/api/ready')).status,200)
  assert.equal((await fetch(origin+'/api/ready').then(r=>r.json())).status,'setup-required')
  assert.equal((await fetch(origin+'/api/auth/login',{redirect:'manual'})).status,503)
  assert.equal((await fetch(origin+'/api/guilds')).status,503)
  assert.equal((await post('verify-bot',{token:f.discordToken})).status,401)
  assert.equal((await post('verify-host',{code:f.code},undefined,'https://foreign.example')).status,403)
  assert.equal((await fetch(origin+'/API/SETUP/verify-host',{method:'POST',headers:{Origin:'https://foreign.example','Content-Type':'application/json'},body:JSON.stringify({code:f.code})})).status,403)
  assert.equal((await post('verify-host',{code:'0'.repeat(64)})).status,401)
  assert.equal((await post('verify-host',{code:f.code,admin:true})).status,400)
  const host=await post('verify-host',{code:f.code})
  assert.equal(host.status,200)
  const raw=host.headers.get('set-cookie')
  assert.match(raw,/HttpOnly/i);assert.match(raw,/SameSite=Strict/i);assert.match(raw,/Path=\/api\/setup/i)
  assert.match(raw,/Max-Age=900/i)
  assert.ok(!(await host.text()).includes(f.code))
  const cookie=raw.split(';')[0]
  const unsupported=await post('verify-bot',{token:f.discordToken},cookie)
  assert.equal(unsupported.status,200)
  assert.deepEqual((await unsupported.json()).intents,{members:true,messages:false})
  assert.equal((await post('complete',f.payload,cookie)).status,400)
  network.enableIntents()
  assert.equal((await post('complete',{...f.payload,clientId:String(10n**17n+44n)},cookie)).status,400)
  assert.equal((await post('verify-telegram',{token:f.telegramToken,chatId:f.telegramChatId,sendTest:false},cookie)).status,200)
  assert.equal(network.sent(),0)
  if(process.env.RAID_BROWSER_TEST==='1'){
    await require('./setup-browser.cjs').run({origin,f,network})
  }else{
    const responses=await Promise.all([post('complete',f.payload,cookie),post('complete',f.payload,cookie)])
    assert.deepEqual(responses.map(r=>r.status).sort(),[200,410])
  }
  assert.equal((await status()).isCompleted,true)
  for(const [endpoint,body] of [['verify-host',{code:f.code}],['verify-bot',{token:f.discordToken}],['verify-telegram',{token:f.telegramToken,chatId:f.telegramChatId,sendTest:true}],['complete',f.payload]])
    assert.equal((await post(endpoint,body,cookie)).status,410,endpoint)
  await assert.rejects(fs.stat(path.join(f.dir,'setup-code')),e=>e.code==='ENOENT')
  assert.ok((await fs.stat(path.join(f.dir,'setup-completed'))).isFile())
  const {DataSource}=require('typeorm')
  const [row]=await app.get(DataSource).query('SELECT * FROM setup_config WHERE id=1')
  assert.equal(row.is_completed,true);assert.equal(row.client_id,f.clientId);assert.deepEqual(row.owner_ids,[f.ownerId])
  assert.ok(!row.encrypted_secrets.includes(f.discordToken));assert.ok(!row.encrypted_secrets.includes(f.clientSecret))
  assert.equal(require('../dist/setup/crypto').unsealSecrets(row.encrypted_secrets).telegramToken,f.telegramToken)
  console.log('Setup authorization, intent validation, CSRF, transactional one-winner completion, encrypted persistence and replay lockout passed')
}
