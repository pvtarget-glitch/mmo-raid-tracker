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
// The test-only HTTPS client trusts only the disposable fixture CA and keeps an explicit Host header.
async function fixtureFetch(url, options, certificate){
  const request=new Request(url,options)
  const headers=Object.fromEntries(request.headers)
  const body=request.body?Buffer.from(await request.arrayBuffer()):null
  if(body)headers['content-length']=String(body.length)
  return new Promise((resolve,reject)=>{
    const req=require('node:https').request(url,{method:request.method,headers,ca:certificate,servername:'localhost',signal:request.signal},res=>{
      const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.once('error',reject);res.once('end',()=>{
        const responseHeaders=new Headers();for(let i=0;i<res.rawHeaders.length;i+=2)responseHeaders.append(res.rawHeaders[i],res.rawHeaders[i+1])
        resolve(new Response([204,205,304].includes(res.statusCode)||request.method==='HEAD'?null:Buffer.concat(chunks),{status:res.statusCode,headers:responseHeaders}))
      })
    })
    req.setTimeout(30000,()=>req.destroy(new Error('Fixture HTTP timeout')));req.on('error',reject);req.end(body||undefined)
  })
}
exports.mockFetch=function(origin, f, backend, certificate) {
  const original=global.fetch
  let flags=1<<14, sends=0
  global.fetch=async (input,opts={})=>{
    const url=String(input)
    if(url.startsWith(origin+'/'))return fixtureFetch(url,opts,certificate)
    if(url.startsWith(backend+'/'))return original(input,opts)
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
  const {publicOrigin,parsePublicOrigin,requestOrigin,hostMatches,sessionSecret}=require('../dist/api/auth/origin')
  const {deriveKey,secretFile}=require('../dist/setup/state')
  const {sealSecrets,unsealSecrets}=require('../dist/setup/crypto')
  assert.equal(publicOrigin({}).redirect,'http://localhost:3000/api/auth/callback')
  assert.equal(publicOrigin({PUBLIC_ORIGIN:'https://raids.example.org'}).secure,true)
  for(const value of ['http://example.org','http://192.168.1.30:3000','http://127.1','http://2130706433','https://foo.example/a','https://user:pass@example.org','https://example.org/#bad','https://example.org?','https://example.org#','https://example.org:0','https://example.org:','https://example.org\\\\@evil.invalid','https://example.org%2f','javascript:alert(1)','https://example.org\\r\\nX-Header:bad','https://<script>.example'])
    assert.throws(()=>publicOrigin({PUBLIC_ORIGIN:value}))
  assert.equal(parsePublicOrigin('https://EXAMPLE.org:443/').origin,'https://example.org')
  assert.equal(parsePublicOrigin('http://[::1]:3000').origin,'http://[::1]:3000')
  assert.equal(requestOrigin('https://example.org/'),undefined)
  assert.equal(hostMatches(parsePublicOrigin('https://example.org'),'EXAMPLE.org:443'),true)
  assert.equal(hostMatches(parsePublicOrigin('https://example.org'),'evil.example.org'),false)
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
exports.runSetup=async function({origin,backend,f,network,app}){
  const post=(route,data,cookie,requestOrigin=origin,site='same-origin',extra={})=>fetch(origin+'/api/setup/'+route,{method:'POST',
    headers:{Origin:requestOrigin,'Sec-Fetch-Site':site,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...extra},body:JSON.stringify(data)})
  const status=()=>fetch(origin+'/api/setup/status').then(r=>r.json())
  assert.deepEqual(await status(),{isCompleted:false,publicOrigin:null,callbackUrl:null,overrideActive:false})
  assert.equal((await fetch(origin+'/api/ready')).status,200)
  assert.equal((await fetch(origin+'/api/ready').then(r=>r.json())).status,'setup-required')
  assert.equal((await fetch(origin+'/api/auth/login',{redirect:'manual'})).status,503)
  assert.equal((await fetch(origin+'/api/guilds')).status,503)
  assert.equal((await post('verify-bot',{token:f.discordToken})).status,401)
  assert.equal((await post('verify-host',{code:f.code},undefined,'https://foreign.example','cross-site')).status,403)
  assert.equal((await fetch(origin+'/API/SETUP/verify-host',{method:'POST',headers:{Origin:'https://foreign.example','Sec-Fetch-Site':'cross-site','Content-Type':'application/json'},body:JSON.stringify({code:f.code})})).status,403)
  assert.equal((await post('verify-host',{code:'0'.repeat(64)})).status,401)
  assert.equal((await post('verify-host',{code:f.code,admin:true})).status,400)
  const host=await post('verify-host',{code:f.code})
  assert.equal(host.status,200)
  const raw=host.headers.get('set-cookie')
  assert.match(raw,/HttpOnly/i);assert.match(raw,/SameSite=Strict/i);assert.match(raw,/Path=\/api\/setup/i)
  assert.match(raw,/Max-Age=900/i)
  assert.ok(!(await host.text()).includes(f.code))
  assert.match(raw,/Secure/i)
  assert.equal(host.headers.get('access-control-allow-origin'),null)
  const cookie=raw.split(';')[0]
  const cache=app.get(require('../dist/cache/redis-cache.service').RedisCacheService)
  const sessionKey='setup:auth:'+crypto.createHmac('sha256',require('../dist/setup/state').deriveKey('setup-session')).update(cookie.split('=')[1]).digest('hex')
  const firstTtl=await cache.redis.ttl(sessionKey);assert.ok(firstTtl>0&&firstTtl<=900)
  const preflight=await fetch(origin+'/api/setup/verify-host',{method:'OPTIONS',headers:{Origin:'https://foreign.example','Access-Control-Request-Method':'POST'}})
  assert.equal(preflight.status,403);assert.equal(preflight.headers.get('access-control-allow-origin'),null)
  assert.equal((await post('verify-bot',{token:f.discordToken},cookie)).status,400)
  assert.equal((await post('complete',f.payload,cookie)).status,400)
  assert.equal((await post('verify-origin',{publicOrigin:origin},cookie,'https://foreign.example')).status,403)
  const forbidden=await post('verify-origin',{publicOrigin:'https://evil.invalid/anything'},cookie)
  assert.equal(forbidden.status,400)
  for(const candidate of ['https://user:pass@evil.invalid','http://192.168.0.5','javascript:alert(1)','https://evil.invalid\r\nX-Bad:1']) {
    assert.equal((await post('verify-origin',{publicOrigin:candidate},cookie)).status,400)
  }
  const different=await post('verify-origin',{publicOrigin:'https://other.example.invalid/'},cookie)
  assert.deepEqual(await different.json(),{confirmed:false,publicOrigin:'https://other.example.invalid',callbackUrl:null,requiresNavigation:true})
  assert.equal((await post('verify-origin',{publicOrigin:origin},cookie,origin,'same-origin',{Host:'hostile.example.invalid'})).status,400)
  const confirmed=await post('verify-origin',{publicOrigin:origin},cookie,origin,'same-origin',{
    'X-Forwarded-Host':'hostile.example.invalid','X-Forwarded-Proto':'http'})
  assert.equal(confirmed.status,200)
  assert.deepEqual(await confirmed.json(),{confirmed:true,publicOrigin:origin,callbackUrl:origin+'/api/auth/callback',requiresNavigation:false})
  assert.deepEqual(JSON.parse(await cache.redis.get(sessionKey)),{origin,confirmed:true})
  const remaining=await cache.redis.ttl(sessionKey);assert.ok(remaining>0&&remaining<=firstTtl)
  const unsupported=await post('verify-bot',{token:f.discordToken},cookie)
  assert.equal(unsupported.status,200)
  assert.deepEqual((await unsupported.json()).intents,{members:true,messages:false})
  assert.equal((await post('complete',f.payload,cookie)).status,400)
  network.enableIntents()
  assert.equal((await post('complete',{...f.payload,clientId:String(10n**17n+44n)},cookie)).status,400)
  assert.equal((await post('verify-telegram',{token:f.telegramToken,chatId:f.telegramChatId,sendTest:false},cookie)).status,200)
  assert.equal(network.sent(),0)
  if(process.env.RAID_BROWSER_TEST==='1'){
    await require('./setup-browser.cjs').run({origin,backend,f,network})
  }else{
    const responses=await Promise.all([post('complete',f.payload,cookie),post('complete',f.payload,cookie)])
    assert.deepEqual(responses.map(r=>r.status).sort(),[200,410])
  }
  assert.deepEqual(await status(),{isCompleted:true,publicOrigin:origin,callbackUrl:origin+'/api/auth/callback',overrideActive:false})
  const cors=await fetch(origin+'/api/setup/status',{headers:{Origin:origin}})
  assert.equal(cors.headers.get('access-control-allow-origin'),origin)
  assert.equal(cors.headers.get('access-control-allow-credentials'),'true')
  const wrong=await fetch(origin+'/api/setup/status',{headers:{Origin:'https://foreign.example'}})
  assert.equal(wrong.status,200);assert.equal(wrong.headers.get('access-control-allow-origin'),null)
  assert.equal((await fetch(origin+'/api/auth/login',{redirect:'manual',headers:{Host:'hostile.example.invalid'}})).status,421)
  const login=await fetch(origin+'/api/auth/login',{redirect:'manual',headers:{'X-Forwarded-Host':'hostile.example.invalid','X-Forwarded-Proto':'http'}})
  assert.equal(new URL(login.headers.get('location')).searchParams.get('redirect_uri'),origin+'/api/auth/callback')
  assert.match(login.headers.get('set-cookie'),/Secure/i)
  for(const [endpoint,body] of [['verify-host',{code:f.code}],['verify-origin',{publicOrigin:origin}],['verify-bot',{token:f.discordToken}],['verify-telegram',{token:f.telegramToken,chatId:f.telegramChatId,sendTest:true}],['complete',f.payload]])
    assert.equal((await post(endpoint,body,cookie)).status,410,endpoint)
  await assert.rejects(fs.stat(path.join(f.dir,'setup-code')),e=>e.code==='ENOENT')
  assert.ok((await fs.stat(path.join(f.dir,'setup-completed'))).isFile())
  const {DataSource}=require('typeorm')
  const [row]=await app.get(DataSource).query('SELECT * FROM setup_config WHERE id=1')
  assert.equal(row.is_completed,true);assert.equal(row.client_id,f.clientId);assert.deepEqual(row.owner_ids,[f.ownerId]);assert.equal(row.public_origin,origin)
  assert.ok(!row.encrypted_secrets.includes(f.discordToken));assert.ok(!row.encrypted_secrets.includes(f.clientSecret))
  assert.equal(require('../dist/setup/crypto').unsealSecrets(row.encrypted_secrets).telegramToken,f.telegramToken)
  console.log('Origin-bound setup, URL injection rejection, CORS/CSRF, hostile proxy headers, one-winner completion, encrypted persistence and replay lockout passed')
}

exports.runOriginMigrationChecks=async function(ds,origin){
  const q=ds.createQueryRunner(), prior=process.env.PUBLIC_ORIGIN, priorPort=process.env.API_PORT
  await q.connect();await q.startTransaction()
  try{
    // Shadow the real singleton with a disposable old-format temporary table.
    await q.query('CREATE TEMP TABLE setup_config (id int PRIMARY KEY,is_completed boolean NOT NULL,encrypted_secrets text) ON COMMIT DROP')
    await q.query("INSERT INTO setup_config VALUES(1,true,'fixture-encrypted'),(2,false,NULL)")
    const migration=new (require('../dist/database/migrations/1792000000010-PublicOrigin').PublicOrigin1792000000010)()
    process.env.PUBLIC_ORIGIN=origin
    await migration.up(q)
    let rows=await q.query('SELECT * FROM setup_config ORDER BY id')
    assert.equal(rows[0].public_origin,origin);assert.equal(rows[0].encrypted_secrets,'fixture-encrypted');assert.equal(rows[1].public_origin,null)
    await migration.down(q)
    delete process.env.PUBLIC_ORIGIN;process.env.API_PORT='31415'
    await migration.up(q)
    rows=await q.query('SELECT * FROM setup_config ORDER BY id')
    assert.equal(rows[0].public_origin,'http://localhost:31415');assert.equal(rows[1].public_origin,null)
    console.log('5.1.0 completed configuration origin backfill (explicit and localhost fallback) passed, incomplete setup preserved')
  }finally{
    await q.rollbackTransaction();await q.release()
    if(prior===undefined)delete process.env.PUBLIC_ORIGIN;else process.env.PUBLIC_ORIGIN=prior
    if(priorPort===undefined)delete process.env.API_PORT;else process.env.API_PORT=priorPort
  }
}
