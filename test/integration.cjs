const assert = require('node:assert/strict')
const { Client: Pg } = require('pg')
const { randomBytes } = require('node:crypto')
const { Client } = require('discord.js')
const { NestFactory } = require('@nestjs/core')
const { ValidationPipe } = require('@nestjs/common')
const { DataSource } = require('typeorm')
const { BossService } = require('../dist/boss/boss.service')
const { KillLogService } = require('../dist/kill-log/kill-log.service')
const { GuildService } = require('../dist/guild/guild.service')
const { CustomBossService } = require('../dist/custom-boss/custom-boss.service')
const { CommandsService } = require('../dist/api/commands/commands.service')
const { RaidController } = require('../dist/api/controllers/raid.controller')
const { Attendance } = require('../dist/raid/raid.entity')
const { stage } = require('../dist/spawn-notifier/spawn-notifier.service')
const { UpsertBossSettingsDto } = require('../dist/api/dto')
const { RedisCacheService } = require('../dist/cache/redis-cache.service')
const { SessionService, SESSION_COOKIE } = require('../dist/api/auth/session.service')
const { applyHttpSecurity } = require('../dist/common/http-security')
const net = require('node:net')
async function freePort(){const srv=net.createServer();await new Promise(r=>srv.listen(0,'127.0.0.1',r));const port=srv.address().port;await new Promise(r=>srv.close(r));return port}
async function run() {
  const setupTest=require('./setup.cjs')
  const fixture=await setupTest.createFixture()
  process.env.RAID_STATE_DIR=fixture.dir
  await setupTest.runCryptoChecks(fixture)
  const stateFs=require('node:fs/promises'), statePath=require('node:path')
  let network,proxy
  const name = 'raid_test_' + randomBytes(6).toString('hex')
  const pg = new Pg({
    host: '127.0.0.1',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME || 'postgres',
    database: 'postgres',
    password: process.env.DB_PASSWORD,
  })
  await pg.connect()
  await pg.query('CREATE DATABASE ' + name)
  let app
  const port = await freePort(), backend = 'http://127.0.0.1:' + port
  proxy=await require('./https-proxy.cjs').createProxy(port,fixture.dir)
  const origin=proxy.origin
  try {
    Object.assign(process.env, {
      DB_NAME: name,
      DB_HOST: '127.0.0.1',
      NODE_ENV: 'production',
      REDIS_PORT: process.env.REDIS_PORT || '6379',
       REDIS_DB: '15',
       PUBLIC_ORIGIN: '',
      REDIS_HOST: '127.0.0.1',
    })
    network=setupTest.mockFetch(origin,fixture,backend,proxy.certificate)
    let loginCalls=0
    Client.prototype.login = async (token) => { assert.equal(token,fixture.discordToken); loginCalls++; return 'offline' }
    const db = new DataSource({
      type: 'postgres',
      host: '127.0.0.1',
      port: Number(process.env.DB_PORT || 5432),
      username: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD,
      database: name,
    })
    await db.initialize()
    try {
      const Base =
        require('../dist/database/migrations/1780000000000-Base').Base1780000000000
      const runner = db.createQueryRunner()
      await new Base().up(runner)
      await runner.query(
        "INSERT INTO kill_logs (guild_id,guild_name,boss_name,who_killed,drop_result,respawn_hours,tod_utc,window_start,window_end,reported_by_id,reported_by_tag) VALUES ('old','old','core','Ally','legacy',1,now(),now(),now(),'1','user')",
      )
      await runner.release()
    } finally {
      await db.destroy()
    }
    const { AppModule } = require('../dist/app.module')
    const pipe = new ValidationPipe({whitelist:true,forbidNonWhitelisted:true,transform:true})
    async function launch(){
      const instance=await NestFactory.create(AppModule,{logger:false,abortOnError:false})
      applyHttpSecurity(instance)
      instance.useGlobalPipes(pipe)
      await instance.listen(port,'127.0.0.1')
      const cache=instance.get(RedisCacheService)
      for(let i=0;i<50 && !(await cache.healthy());i++)await new Promise(r=>setTimeout(r,100))
      assert.equal(await cache.healthy(),true)
      return instance
    }
    app=await launch()
    assert.equal(loginCalls,0,'Discord login before setup')
    await setupTest.runSetup({origin,backend,f:fixture,network,app})
    for(let i=0;i<30 && loginCalls<1;i++)await new Promise(r=>setTimeout(r,100))
    assert.equal(loginCalls,1)
    await app.close(); app=undefined
    app=await launch()
    for(let i=0;i<30 && loginCalls<2;i++)await new Promise(r=>setTimeout(r,100))
    assert.equal(loginCalls,2)
    assert.deepEqual(await fetch(origin+'/api/setup/status').then(r=>r.json()),{isCompleted:true,publicOrigin:origin,callbackUrl:origin+'/api/auth/callback',overrideActive:false})
    assert.equal((await fetch(origin+'/api/setup/verify-host',{method:'POST',headers:{Origin:origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},body:JSON.stringify({code:fixture.code})})).status,410)
    // Even the completed host-code endpoint is rate-limited; the status route remains available.
    const hostProbe=()=>fetch(origin+'/api/setup/verify-host',{method:'POST',headers:{Origin:origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},body:JSON.stringify({code:fixture.code})})
    for(let i=0;i<7;i++)assert.equal((await hostProbe()).status,410)
    assert.equal((await hostProbe()).status,429)
    console.log('Restart loaded encrypted configuration, refused setup replay, rate-limited host attempts and started gateway once')
    const oldOriginSession=await app.get(SessionService).issue({sub:fixture.ownerId,username:'Origin fixture',avatar:null,isBotOwner:true,guilds:[]})
    const oldOriginRequest={headers:{cookie:SESSION_COOKIE+'='+oldOriginSession.token}}
    assert.equal((await app.get(SessionService).read(oldOriginRequest)).sub,fixture.ownerId)
    // Test the explicit override on a real restart; the database origin is never overwritten.
    await app.close(); app=undefined
    const override='https://recovery.example.invalid'
    process.env.PUBLIC_ORIGIN=override
    app=await launch()
    assert.deepEqual(await fetch(origin+'/api/setup/status').then(r=>r.json()),{isCompleted:true,publicOrigin:override,callbackUrl:override+'/api/auth/callback',overrideActive:true})
    const overrideLogin=await fetch(origin+'/api/auth/login',{redirect:'manual',headers:{Host:new URL(override).host}})
    assert.equal(new URL(overrideLogin.headers.get('location')).searchParams.get('redirect_uri'),override+'/api/auth/callback')
    assert.equal((await app.get(DataSource).query('SELECT public_origin FROM setup_config WHERE id=1'))[0].public_origin,origin)
    await assert.rejects(app.get(SessionService).read(oldOriginRequest),error=>error.getStatus()===401)
    await app.close(); app=undefined
    delete process.env.PUBLIC_ORIGIN
    app=await launch()
    assert.equal((await fetch(origin+'/api/setup/status').then(r=>r.json())).publicOrigin,origin)
    await app.get(SessionService).revoke(oldOriginRequest)
    console.log('Stored origin persisted across restart and emergency override; removal restored the confirmed origin')
    const ds = app.get(DataSource)
    await setupTest.runOriginMigrationChecks(ds,origin)
    assert.equal(
      (await ds.query('select drop_result from kill_logs'))[0].drop_result,
      'legacy',
    )
    assert.equal(await ds.showMigrations(), false)
    const cache = app.get(RedisCacheService)
    for (let i=0; i<40 && !(await cache.healthy()); i++) await new Promise(r=>setTimeout(r,100))
    assert.equal(await cache.healthy(),true)
    const lockKey = 'test:'+randomBytes(8).toString('hex')
    assert.equal(await cache.setNX(lockKey,'1',60),true)
    assert.equal(await cache.setNX(lockKey,'1',60),false)
    await assert.rejects(
      pipe.transform(
        { bossName: 'core', respawnHours: 1, spawnWindowHours: 2, admin: true },
        { type: 'body', metatype: UpsertBossSettingsDto },
      ),
    )
    const guildId = '123456789012345678',
      bossName = 'alpha',
      userId = '55'
    const guilds = app.get(GuildService),
      bosses = app.get(BossService),
      kills = app.get(KillLogService),
      cmd = app.get(CommandsService)
    await guilds.findOrCreate(guildId, 'Test')
    const {
      DefaultCommand,
    } = require('../dist/discord/commands/default.command')
    const {
      SettingsCommand,
    } = require('../dist/discord/commands/settings.command')
    const { TodCommand } = require('../dist/discord/commands/tod.command')
    const {
      buildWelcomeEmbed,
    } = require('../dist/discord/embeds/embed-builders')
    const { eventCover } = require('../dist/discord/helpers/event-cover')
    const { I18nService } = require('../dist/i18n/i18n.service')
    const {
      RaidAutocomplete,
    } = require('../dist/discord/commands/raid.autocomplete')
    assert.deepEqual(
      cmd.getCommandNames().filter((n) => n.includes('tod') || n === 'nobless'),
      ['tod'],
    )
    const render = async (command) => {
      const messages = []
      const reply = async (payload) => messages.push(JSON.stringify(payload))
      await app.get(command).handle([
        {
          guildId,
          guild: { id: guildId },
          deferReply: async () => {},
          editReply: reply,
          followUp: reply,
        },
      ])
      return messages.join(' ')
    }
    const { nextStart } = require('../dist/common/plan')
    const d = new Date('2026-12-27T12:00Z')
    assert.equal(
      nextStart(
        { mode: 'weekly', days: '1,5', time: '11:00' },
        d,
      ).toISOString(),
      '2026-12-28T11:00:00.000Z',
    )
    assert.equal(
      nextStart({ mode: 'daily', time: '12:00' }, d).getUTCDate(),
      28,
    )
    assert.equal(
      nextStart({ mode: 'calendar', days: '2026-12-27', time: '12:00' }, d),
      null,
    )
    assert.throws(() =>
      nextStart({ mode: 'calendar', days: '2026-02-31', time: '12:00' }, d),
    )
    let admin = true
    const guildCache = app.get(Client).guilds.cache
    guildCache.set(guildId, {
      id: guildId,
      name: 'Test',
      icon: null, iconURL: () => null, ownerId: userId, memberCount: 1,
      roles: { cache: new (require('discord.js').Collection)() },
      members: { fetch: async () => ({ permissions: { has: () => admin } }) },
    })
    const sessions = app.get(SessionService)
    const identity = {sub:userId,username:'user',avatar:null,isBotOwner:false,guilds:[{id:guildId,name:'Test',icon:null,owner:true,permissions:'8'}]}
    const {token} = await sessions.issue(identity)
    // Test a rotated service instance against the real Redis session store.
    const activeSecret = require('../dist/api/auth/origin').sessionSecret()
    const originalRequest = { headers: { cookie: SESSION_COOKIE + '=' + token } }
    const originalKey = 'auth:session:v2:' + require('node:crypto').createHmac('sha256', activeSecret).update(origin+'\0'+token).digest('hex')
    const ttl = await cache.redis.ttl(originalKey)
    assert.ok(ttl > 0 && ttl <= 8 * 60 * 60)
    try {
      await stateFs.writeFile(statePath.join(fixture.dir,'master-key'),randomBytes(32).toString('hex')+'\n',{mode:0o600})
      const rotated = new SessionService(cache)
      await assert.rejects(rotated.read(originalRequest), error => error.getStatus() === 401)
      const renewed = await rotated.issue(identity)
      const renewedRequest = {headers:{cookie:SESSION_COOKIE+'='+renewed.token}}
      assert.equal((await rotated.read(renewedRequest)).sub, userId)
      await rotated.revoke(renewedRequest)
      await assert.rejects(rotated.read(renewedRequest), error => error.getStatus() === 401)
      // No cache-wide flush: the old record is still accessible using its old HMAC until expiry.
      assert.equal((await sessions.read(originalRequest)).sub, userId)
      assert.ok(await cache.redis.ttl(originalKey) > 0)
    } finally { await stateFs.writeFile(statePath.join(fixture.dir,'master-key'),fixture.master+'\n',{mode:0o600}) }
    console.log('Redis HMAC session rotation passed')
    const ownerIdentity = {sub:setupTest.ownerId,username:'owner',avatar:null,isBotOwner:true,guilds:[]}
    const headers = token => ({Cookie:SESSION_COOKIE+'='+token, Origin:origin})
    const url = origin + '/api/guilds/' + guildId
    assert.equal((await fetch(url + '/roles')).status, 401)
    assert.equal((await fetch(url + '/roles',{headers:{Authorization:'Bearer '+token}})).status,401)
    assert.equal((await fetch(url+'/preset',{method:'PUT',headers:{Cookie:SESSION_COOKIE+'='+token,'Content-Type':'application/json'},body:JSON.stringify({gamePreset:'custom'})})).status,403)
    assert.equal((await fetch(url+'/preset',{method:'PUT',headers:{...headers(token),Origin:'https://example.invalid','Content-Type':'application/json'},body:JSON.stringify({gamePreset:'custom'})})).status,403)
    const put = (path, data) =>
      fetch(url + path, {
        method: 'PUT',
        headers: {
          ...headers(token),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })
    assert.equal((await put('/preset', { gamePreset: 'unknown' })).status, 400)
    admin = false
    assert.equal((await put('/preset', { gamePreset: 'custom' })).status, 403)
    assert.deepEqual(await (await fetch(origin+'/api/guilds',{headers:headers(token)})).json(),[])
    admin = true
    const counts = {
      lineage2: 13,
      'throne-and-liberty': 15,
      'aion-classic': 7,
      'ragnarok-online': 14,
      'rf-online': 7,
      'black-desert': 5,
      'albion-online': 7,
      archeage: 5,
      'wow-classic': 6,
      custom: 0,
    }
    const examples = {
      'aion-classic': ['bakarma', 'Commander Bakarma', 12, 2],
      'ragnarok-online': ['gtb', 'Golden Thief Bug', 1, 0.17],
      'rf-online': ['rock-jaw', 'Rock Jaw', 8, 1],
      'black-desert': ['giant-mudster', 'Giant Mudster', 12, 7],
      'albion-online': ['aspect-earth', 'Aspect of Earth', 6, 1],
      archeage: ['anthallon', 'Anthalon', 24, 3],
    }
    const { presets } = require('../dist/common/game-presets')
    assert.deepEqual(Object.keys(presets), Object.keys(counts))
    for (const [gamePreset, size] of Object.entries(counts)) {
      const response = await put('/preset', { gamePreset })
      assert.equal(response.status, 200, gamePreset)
      assert.equal((await response.json()).gamePreset, gamePreset)
      const pool = await bosses.getGuildBossPool(guildId)
      assert.equal(pool.length, size)
      if (examples[gamePreset]) {
        const [slug, name, respawn, window] = examples[gamePreset]
        const selected = pool.find((b) => b.bossName === slug)
        assert.deepEqual(
          [
            selected.displayName,
            selected.respawnHours,
            selected.spawnWindowHours,
          ],
          [name, respawn, window],
        )
        assert.ok(
          pool.every(
            (b) => b.type === 'raid' && b.trackDrop && b.dropLabel === 'Drop',
          ),
        )
        let choices
        await app.get(RaidAutocomplete).transformOptions({
          guildId,
          options: { getFocused: () => name },
          respond: async (rows) => {
            choices = rows
          },
        })
        assert.ok(choices.some((r) => r.name === name && r.value === slug))
      }
      if (gamePreset === 'ragnarok-online') {
        assert.ok(pool.every((b) => b.spawnWindowHours === 0.17))
        assert.equal(
          (
            await put('/boss-settings', {
              bossName: 'gtb',
              respawnHours: 1,
              spawnWindowHours: 0.170000001,
            })
          ).status,
          200,
        )
      }
      for (const lang of ['ru', 'en']) {
        await guilds.setLanguage(guildId, lang)
        const t = app.get(I18nService).t(lang)
        const welcome = JSON.stringify(buildWelcomeEmbed(t))
        for (const name of cmd.getCommandNames())
          assert.ok(welcome.includes('/' + name), name)
        assert.ok(welcome.includes('v' + require('../package.json').version))
        assert.doesNotMatch(welcome, /custom-tod|nobless|epic|baium/i)
        const defaults = await render(DefaultCommand),
          current = await render(SettingsCommand)
        assert.ok(defaults.includes(t.defaultTitle))
        if (examples[gamePreset]) {
          for (const message of [current, defaults]) {
            assert.ok(message.includes(examples[gamePreset][1]))
            if (gamePreset === 'ragnarok-online') {
              assert.equal(
                message.split(lang === 'ru' ? '0.17ч' : '0.17h').length - 1,
                14,
              )
            }
          }
        }
        if (gamePreset === 'lineage2') {
          assert.match(defaults, /Nobless/)
          assert.match(current, /Nobless/)
        } else {
          assert.doesNotMatch(defaults + current, /Epic|Nobless/i)
          assert.ok(
            current.includes(size ? t.settingsRaidTitle : t.settingsNone),
          )
          if (!size) assert.ok(defaults.includes(t.defaultEmpty))
        }
      }
    }
    await app.get(CustomBossService).create({
      guildId,
      bossName,
      displayName: 'Alpha',
      respawnHours: 1,
      spawnWindowHours: 2,
      createdById: userId,
      createdByTag: 'user',
      trackDrop: false,
    })
    await guilds.update(guildId, { gamePreset: 'wow-classic' })
    const reports = []
    const testTod = new TodCommand(
      bosses,
      {
        allowed: kills.allowed.bind(kills),
        create: async (data) => reports.push(data),
      },
      guilds,
      app.get(I18nService),
      {
        bossCategory: async () => ({}),
        findOrCreateVoiceChannel: async () => ({}),
        findOrCreateTextChannel: async () => ({ permissionsFor: () => null }),
      },
      { user: {} },
    )
    const interaction = {
      guild: {
        id: guildId,
        name: 'Test',
        scheduledEvents: { fetch: async () => [], create: async () => {} },
      },
      user: { id: userId, tag: 'test' },
      deferReply: async () => {},
      editReply: async () => {},
      deleteReply: async () => {},
    }
    await testTod.handle([interaction], {
      bossName: 'azuregos',
      whoKilled: 'Ally',
    })
    assert.equal(reports.length, 0)
    await testTod.handle([interaction], {
      bossName: 'azuregos',
      whoKilled: 'Ally',
      drop: 'Sword',
    })
    await testTod.handle([interaction], { bossName, whoKilled: 'Enemy' })
    assert.deepEqual(
      reports.map((r) => r.dropResult),
      ['Sword', ''],
    )
    await guilds.update(guildId, { gamePreset: 'ragnarok-online' })
    await testTod.handle([interaction], {
      bossName: 'dark-lord',
      whoKilled: 'Ally',
      drop: 'Card',
    })
    const report = reports.at(-1)
    assert.equal(report.bossName, 'dark-lord')
    assert.equal(+report.windowStart - +report.todUtc, 3600000)
    assert.equal(+report.windowEnd - +report.windowStart, 612000)
    await guilds.update(guildId, { gamePreset: 'wow-classic' })
    const mixed = await render(SettingsCommand)
    assert.match(mixed, /Raid Boss Settings/)
    assert.match(mixed, /Custom Boss Settings/)
    assert.match(mixed, /Alpha/)
    assert.doesNotMatch(await render(DefaultCommand), /Alpha/)
    await app.get(RaidAutocomplete).transformOptions({
      guildId,
      options: { getFocused: () => '' },
      respond: async (rows) => {
        assert.ok(
          rows.some((r) => r.value === 'azuregos') &&
            rows.some((r) => r.value === bossName),
        )
      },
    })
    await guilds.update(guildId, { gamePreset: 'custom' })
    const dto = {
      guildId,
      bossName,
      guildName: 'Test',
      whoKilled: 'Ally',
      dropResult: '',
      respawnHours: 1,
      todUtc: new Date(Date.now() - 3600000),
      windowStart: new Date(),
      windowEnd: new Date(Date.now() + 3600000),
      reportedById: userId,
      reportedByTag: 'user',
    }
    const concurrent = await Promise.allSettled([
      kills.create(dto),
      kills.create(dto),
    ])
    assert.equal(concurrent.filter((x) => x.status === 'fulfilled').length, 1)
    const log = concurrent.find((x) => x.status === 'fulfilled').value
    assert.equal(stage(log), 0)
    assert.equal(stage(log, +log.windowStart - 900000), 15)
    assert.equal(stage(log, +log.windowEnd), -1)
    assert.equal((await bosses.getGuildBossPool(guildId))[0].log.id, log.id)
    const check = {
      guildId,
      userId,
      bossName,
      userTag: 'user',
      killLogId: log.id,
    }
    await ds.getRepository(Attendance).insert(check)
    await assert.rejects(ds.getRepository(Attendance).insert(check))
    const rows = await app.get(RaidController).attendance(guildId, '7d')
    assert.equal(rows[0].percent, 100)
    const results = await Promise.allSettled([
      kills.create(dto, log.id),
      kills.create(dto, log.id),
    ])
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
    await Promise.all(Array.from({ length: 5 }, () => cmd.recordUsage('tod')))
    assert.equal(
      (await cmd.getCommandStats()).find((x) => x.name === 'tod').usageCount,
      5,
    )
    assert.equal((await put('/preset', { gamePreset: 'lineage2' })).status, 200)
    assert.equal(
      (
        await put('/boss-settings', {
          bossName: 'zaken',
          respawnHours: 24,
          spawnWindowHours: 4,
          trackDrop: false,
        })
      ).status,
      200,
    )
    assert.equal((await bosses.getSettings(guildId, 'zaken')).trackDrop, false)
    const upload = async (bytes, type) => {
      const data = new FormData()
      data.append('image', new Blob([bytes], { type }), 'file')
      return fetch(url + '/bosses/zaken/image', {
        method: 'POST',
        headers: { ...headers(token) },
        body: data,
      })
    }
    const sharpModule = require('sharp'), sharp = sharpModule.default || sharpModule
    const fs = require('node:fs/promises')
    const { applyProfile } = require('../dist/discord/embeds/embed-builders')
    const fallback = await eventCover(guildId, 'unknown')
    const builtin = await eventCover(guildId, 'zaken')
    assert.ok(builtin && fallback && builtin === fallback)
    assert.equal((await sharp(Buffer.from(builtin.split(',')[1],'base64')).metadata()).width,800)
    assert.equal((await fs.readdir('dist/images')).filter(n=>n.endsWith('.jpg')).length,0)
    assert.equal((await fetch(origin+'/images/zaken.jpg',{redirect:'manual'})).headers.get('location'),'/images/placeholder.svg')
    assert.equal(
      await eventCover(guildId, 'zaken', 'https://example.org/a.jpg'),
      builtin,
    )
    assert.equal(
      await eventCover(
        guildId,
        'zaken',
        '/uploads/bosses/' +
          guildId +
          '/' +
          require('crypto').randomUUID() +
          '.png',
      ),
      builtin,
    )
    const source = await fs.readFile('src/images/placeholder.svg')
    assert.deepEqual(await fs.readFile('dist/images/placeholder.svg'), source)
    const dimensions = await sharp(source).metadata()
    assert.deepEqual([dimensions.width, dimensions.height], [800, 320])
    for (const format of ['jpeg', 'webp', 'gif', 'png']) {
      const bytes = await sharp({
        create: { width: 10, height: 10, channels: 3, background: 'red' },
      })
        .toFormat(format)
        .toBuffer()
      const res = await upload(bytes, 'image/' + format)
      assert.equal(res.status, 201)
      const { imageUrl } = await res.json()
      try {
        assert.equal((await fetch(origin + imageUrl)).status, 200)
        const profile = {
          bossName: 'zaken',
          respawnHours: 24,
          spawnWindowHours: 4,
          imageUrl,
          location: 'Tower',
          notes: 'Watch out',
          embedColor: '#111222',
          imageDisplayMode: 'banner',
        }
        assert.equal((await put('/boss-settings', profile)).status, 200)
        const row = await bosses.getSettings(guildId, 'zaken')
        assert.equal(row.imageUrl, imageUrl)
        const uploaded = await eventCover(guildId, 'zaken', imageUrl)
        assert.ok(uploaded && uploaded !== builtin && uploaded !== fallback)
        assert.equal(
          await eventCover('987654321012345678', 'zaken', imageUrl),
          builtin,
        )
        const dayjs = require('dayjs')
        let payload
        const guild = {
          id: guildId,
          scheduledEvents: {
            fetch: async () => [],
            create: async (p) => {
              payload = p
            },
          },
        }
        await app
          .get(TodCommand)
          .manageEvent(
            guild,
            'zaken',
            dayjs(),
            dayjs().add(1, 'hour'),
            {},
            imageUrl,
          )
        assert.equal(payload.image, uploaded)
        process.env.PUBLIC_ORIGIN = 'https://example.org'
        const embed = applyProfile(
          new (require('discord.js').EmbedBuilder)(),
          row,
          true,
          guildId,
        ).toJSON()
        assert.equal(embed.color, 0x111222)
        assert.equal(embed.image.url, 'https://example.org' + imageUrl)
        assert.equal(embed.fields[0].value, 'Tower')
        delete process.env.PUBLIC_ORIGIN
      } finally {
        await fs.unlink('.' + imageUrl)
      }
    }
    assert.equal((await upload('fake', 'image/png')).status, 400)
    const validPng=await sharp({create:{width:8,height:8,channels:3,background:'blue'}}).png().toBuffer()
    assert.equal((await upload(validPng,'image/jpeg')).status,400)
    const oversizedPixels=await sharp({create:{width:4097,height:1,channels:3,background:'blue'}}).png().toBuffer()
    assert.equal((await upload(oversizedPixels,'image/png')).status,400)
    assert.equal((await put('/boss-settings',{bossName:'zaken',respawnHours:24,spawnWindowHours:4,imageUrl:origin+'/uploads/bosses/987654321012345678/12345678-1234-1234-1234-123456789012.png'})).status,400)
    assert.equal((await put('/boss-settings',{bossName:'zaken',respawnHours:24,spawnWindowHours:4,imageUrl:'/images/zaken.jpg'})).status,200)
    assert.equal((await bosses.getSettings(guildId,'zaken')).imageUrl,null)
    assert.equal((await upload(Buffer.alloc(2097153), 'image/png')).status, 413)
    assert.equal(
      (
        await put('/boss-settings', {
          bossName: 'zaken',
          respawnHours: 2,
          spawnWindowHours: 1,
          imageUrl: 'http://localhost/',
        })
      ).status,
      400,
    )
    assert.equal(
      (
        await put('/boss-settings', {
          bossName: 'zaken',
          respawnHours: 2,
          spawnWindowHours: 1,
          imageUrl:
            '/uploads/bosses/987654321012345678/12345678-1234-1234-1234-123456789012.png',
        })
      ).status,
      400,
    )
    const {
      SpawnNotifierService,
    } = require('../dist/spawn-notifier/spawn-notifier.service')
    const notifier = app.get(SpawnNotifierService)
    const current = (await bosses.getGuildBossPool(guildId)).find(
      (b) => b.bossName === bossName,
    ).log
    const mock = (action, modal = false) => ({
      guild: { id: guildId, name: 'Test' },
      user: { id: '77', tag: 'Tester' },
      locale: 'en',
      isButton: () => !modal,
      isModalSubmit: () => modal,
      customId: 'raid:' + action + ':' + current.id,
      deferReply() {
        this.deferred = true
      },
      async editReply(text) {
        this.replied = true
        this.text = text
      },
      async showModal(m) {
        this.dialog = m.toJSON()
      },
      fields: { getTextInputValue: () => '0' },
    })
    const dm = mock('dm')
    await notifier.handle([dm])
    assert.equal(dm.text, 'Reminders enabled')
    const join = mock('join')
    await notifier.handle([join])
    assert.equal(join.text, 'Recorded')
    const ally = mock('Ally')
    await notifier.handle([ally])
    assert.equal(ally.dialog.components.length, 1)
    const submit = mock('Ally', true)
    await notifier.handle([submit])
    assert.equal(submit.text, 'Recorded')
    const stale = mock('Enemy', true)
    await notifier.handle([stale])
    assert.match(stale.text, /closed/)
    assert.equal((await put('/ops/roles/123', { level: 3 })).status, 200)
    assert.equal(await kills.allowed(join, 1), false)
    assert.equal(
      await kills.allowed({ ...join, member: { roles: ['123'] } }, 3),
      true,
    )
    assert.equal((await put('/ops/roles/456', { level: 2 })).status, 200)
    assert.equal(await kills.allowed({ ...join, member: { roles: ['456'] } }, 3), false)
    assert.equal(await kills.allowed({ ...join, member: { roles: ['456'] } }, 2), true)
    assert.equal(await kills.allowed({ ...join, user: { id: setupTest.ownerId }, member: { roles: [] } }, 3), false)
    assert.equal(await kills.allowed({ ...join, memberPermissions: { has: () => true } }, 3), true)

    // Being a raid leader does not grant guild web-admin rights.
    admin = false
    assert.equal((await fetch(url + '/ops/roles', {headers:headers(token)})).status,403)
    const webOwner = (await sessions.issue(ownerIdentity)).token
    assert.equal((await fetch(url + '/ops/roles', {headers:headers(webOwner)})).status,200)
    assert.equal((await fetch(origin+'/api/guilds/987654321012345678/ops/roles', {headers:headers(webOwner)})).status,403)
    admin = true

    const { SetupCommand } = require('../dist/discord/commands/setup.command')
    const { SettingsLogService } = require('../dist/settings-log/settings-log.service')
    const setup = new SetupCommand(kills, app.get(CustomBossService), bosses, guilds, app.get(I18nService),
      app.get(SettingsLogService), {bossCategory:async()=>null,findOrCreateTextChannel:async()=>({permissionsFor:()=>null})}, app.get(Client))
    const officer = () => ({
      guild:{id:guildId,name:'Test'}, guildId, user:{id:userId,tag:'user'}, locale:'en',
      member:{roles:['123']}, memberPermissions:{has:()=>false},
      async reply(payload){this.text=payload.content},
      async deferReply(){this.deferred=true},
      async editReply(payload){this.text=typeof payload==='string'?payload:payload.content},
      async deleteReply(){},
    })
    const deniedMention=officer(), allowedSetup=officer()
    const previousSettings=await bosses.getSettings(guildId,'zaken')
    await setup.handle([deniedMention],{bossName:'zaken',respawnTimerInHours:23,spawnWindowInHours:4,mentionRole:{id:'456',managed:false}})
    assert.equal(deniedMention.deferred,undefined)
    assert.equal(deniedMention.text,app.get(I18nService).t(await guilds.getLanguage(guildId)).adminOnly)
    assert.equal((await bosses.getSettings(guildId,'zaken')).respawnHours,previousSettings.respawnHours)
    await setup.handle([allowedSetup],{bossName:'zaken',respawnTimerInHours:23,spawnWindowInHours:4})
    assert.equal(allowedSetup.deferred,true)
    assert.equal((await bosses.getSettings(guildId,'zaken')).respawnHours,23)
    const b = (await bosses.getGuildBossPool(guildId)).find(
      (x) => x.bossName === current.bossName,
    )
    const latest = (await kills.getRecentByBoss(guildId, b.bossName))[0]
    await assert.rejects(kills.correct(guildId, b, current.id, userId))
    const { UndoCommand } = require('../dist/discord/commands/undo.command')
    const undo = new UndoCommand(bosses,kills)
    const ownerWithoutRaidRole = {...officer(),user:{id:setupTest.ownerId},member:{roles:[]},createdTimestamp:Date.now()}
    await undo.handle([ownerWithoutRaidRole], {boss:b.bossName})
    assert.equal(ownerWithoutRaidRole.text,'Raid leader required')
    const leaderUndo = {...officer(),createdTimestamp:Date.now()}
    await undo.handle([leaderUndo],{boss:b.bossName})
    assert.match(leaderUndo.text,/Updated /)
    console.log('Raid Leader slash command and web role separation passed')
    assert.equal(
      (await kills.getRecentByBoss(guildId, b.bossName))[0].id,
      current.id,
    )
    const share = await (await put('/ops/share', { enabled: true })).json()
    const boardUrl = origin + '/api/board/' + share.token
    const publicData = await (await fetch(boardUrl)).json()
    assert.ok(
      publicData.length && !JSON.stringify(publicData).includes('reportedBy'),
    )
    await put('/ops/share', { enabled: false })
    assert.equal((await fetch(boardUrl)).status, 404)
    assert.equal(
      (
        await put('/ops/report/baium', {
          side: 'Ally',
          loot: 'test',
          minutes: 0,
        })
      ).status,
      200,
    )
    const pack = {
      rows: [
        {
          bossName: 'delta',
          displayName: 'Delta',
          category: 'Fields',
          disabled: false,
          respawnHours: 1,
          spawnWindowHours: 0.17,
          trackDrop: false,
          dropLabel: 'Drop',
          plan: { mode: 'daily', time: '00:00', days: '' },
        },
      ],
    }
    const installed = await put('/ops/pack', pack)
    assert.equal(installed.status, 200)
    const packRows = await installed.json()
    assert.equal((await put('/ops/pack', { rows: packRows })).status, 200)
    pack.rows[0].disabled = true
    assert.equal((await put('/ops/pack', pack)).status, 200)
    assert.ok(
      !(await bosses.getGuildBossPool(guildId)).some(
        (b) => b.bossName === 'delta',
      ),
    )
    const authGet = async (path) =>
      (
        await fetch(url + path, {
          headers: { ...headers(token) },
        })
      ).json()
    const analytics = await authGet('/ops/stats?boss=baium')
    assert.equal(analytics.summary[0].ally, 1)
    assert.equal(analytics.summary[0].samples, 0)
    assert.equal(analytics.loot[0].label, 'test')
    const award = {
      user: '77',
      request: require('crypto').randomUUID(),
      cost: 1,
      item: 'Ring',
    }
    const payouts = await Promise.all([
      put('/ops/award', award),
      put('/ops/award', award),
    ])
    assert.deepEqual(
      payouts.map((r) => r.status),
      [200, 200],
    )
    assert.equal((await authGet('/ops/team')).loot.length, 1)
    assert.equal(
      (
        await put('/ops/award', {
          ...award,
          request: require('crypto').randomUUID(),
          cost: 1000,
        })
      ).status,
      400,
    )
    const maintain = async (jwt) =>
      fetch(origin + '/api/maintenance/backup', {
        method: 'PUT',
        headers: { ...headers(jwt) },
      })
    assert.equal((await maintain(token)).status, 403)
    assert.equal(
      (
        await maintain(
          (await sessions.issue(ownerIdentity)).token,
        )
      ).status,
      200,
    )
    assert.equal(
      (
        await put('/ops/schedule/baium', {
          mode: 'weekly',
          time: '23:00',
          days: '8',
        })
      ).status,
      400,
    )
    assert.equal(
      (
        await put('/ops/schedule/baium', {
          mode: 'weekly',
          time: '23:00',
          days: '2,5',
        })
      ).status,
      200,
    )
    const latestBaium = (await kills.getRecentByBoss(guildId, 'baium'))[0]
    const revisedTime = new Date(Date.now() - 120000)
    assert.equal(
      (
        await put('/ops/correct/baium', {
          id: latestBaium.id,
          time: revisedTime.toISOString(),
        })
      ).status,
      200,
    )
    const corrected = (await kills.getRecentByBoss(guildId, 'baium'))[0]
    assert.equal(+corrected.todUtc, +revisedTime)
    assert.ok([2, 5].includes(corrected.windowStart.getUTCDay()))
    assert.equal(corrected.windowStart.getUTCHours(), 23)
    const { SignupCommand } = require('../dist/discord/commands/signup.command')
    const signup = app.get(SignupCommand)
    const applicant = { ...join, guildId, member: { roles: ['123'] } }
    await signup.run([applicant], { boss: 'baium', action: 'Tank' })
    assert.equal((await authGet('/ops/team')).roster[0].job, 'Tank')
    await signup.run([applicant], { boss: 'baium', action: 'Leave' })
    assert.equal((await authGet('/ops/team')).roster.length, 0)
    const nextSession = await kills.create({
      guildId,
      guildName: 'Test',
      bossName: 'scheduled-test',
      whoKilled: 'Scheduled',
      reportedById: 'system',
      reportedByTag: 'Schedule',
      dropResult: '',
      todUtc: new Date(),
      windowStart: new Date(Date.now() - 60000),
      windowEnd: new Date(Date.now() + 60000),
      respawnHours: 1,
      offsetMinutes: 0,
    })
    assert.equal((await put('/ops/seen/' + nextSession.id, {})).status, 200)
    assert.equal((await put('/ops/seen/' + nextSession.id, {})).status, 400)
    assert.ok(
      !(await kills.getRecentByGuild(guildId)).some(
        (l) => l.whoKilled === 'Scheduled',
      ),
    )
    const apiBase = origin + '/api'
    const ownerToken = (await sessions.issue(ownerIdentity)).token
    const ownerHeaders = {
      ...headers(ownerToken),
      'Content-Type': 'application/json',
    }
    assert.equal((await fetch(apiBase + '/auth/me')).status, 401)
    const me = await (
      await fetch(apiBase + '/auth/me', { headers: ownerHeaders })
    ).json()
    assert.equal(me.sub, setupTest.ownerId)
    assert.ok(!('guilds' in me))
    const invalidBroadcast = await fetch(apiBase + '/notifications', {
      method: 'POST',
      headers: ownerHeaders,
      body: JSON.stringify({
        title: 'Offline test',
        message: 'Not delivered',
        guildIds: [],
      }),
    })
    assert.equal(invalidBroadcast.status, 400)
    const chart = await (
      await fetch(apiBase + '/stats/chart-data?period=90d', {
        headers: ownerHeaders,
      })
    ).json()
    assert.equal(chart.labels.length, 90)
    const [countRow] = await ds.query(
      "SELECT COUNT(*) AS n FROM kill_logs WHERE undone_at IS NULL AND who_killed<>'Scheduled' AND tod_utc >= $1",
      [chart.labels[0] + 'T00:00:00Z'],
    )
    assert.equal(
      chart.killsByDay.reduce((a, b) => a + b, 0),
      Number(countRow.n),
    )
    assert.equal(
      (
        await fetch(apiBase + '/stats/chart-data?period=42d', {
          headers: ownerHeaders,
        })
      ).status,
      400,
    )
    const discord = app.get(Client)
    const prior = discord.isReady
    try {
      discord.isReady = () => false
      assert.equal((await fetch(apiBase + '/ready')).status, 503)
      discord.isReady = () => true
      assert.deepEqual(await (await fetch(apiBase + '/ready')).json(), {
        status: 'ready',
        version: require('../package.json').version,
      })
    } finally {
      discord.isReady = prior
    }
    const {
      CustomBossCommands,
    } = require('../dist/discord/commands/custom-boss.commands')
    const pages = []
    const customCommand = new CustomBossCommands(
      {
        findByGuild: async () =>
          Array.from({ length: 95 }, (_, i) => ({
            displayName: 'Storm Guardian ' + i + ' ' + 'X'.repeat(65),
            bossName: 'guardian-' + i,
            respawnHours: 24,
            spawnWindowHours: 0.17,
          })),
      },
      guilds,
      app.get(I18nService),
    )
    const collect = async ({ embeds }) =>
      pages.push(embeds[0].toJSON().description)
    await customCommand.listBosses([
      {
        guild: { id: guildId },
        deferReply: async () => {},
        editReply: collect,
        followUp: collect,
      },
    ])
    assert.ok(pages.length > 1 && pages.every((p) => p.length <= 4096))
    assert.ok(pages.at(-1).includes('guardian-94'))
    // OAuth redirect, cookie/session storage, stale permissions and revocation.
    const realFetch=global.fetch
    const oauthUser='123456789012345682'
    global.fetch=async (input,opts)=>{
      if(String(input)==='https://discord.com/api/oauth2/token')return Response.json({access_token:randomBytes(24).toString('hex')})
      if(String(input)==='https://discord.com/api/users/@me')return Response.json({id:oauthUser,username:'Demo player',avatar:null})
      if(String(input)==='https://discord.com/api/users/@me/guilds')return Response.json([{id:guildId,name:'Test',owner:true,permissions:'8'}])
      if(String(input).startsWith(origin))return realFetch(input,opts)
      throw Error('External network prohibited in integration fixture')
    }
    try {
      const login=await fetch(apiBase+'/auth/login',{redirect:'manual'})
      const state=new URL(login.headers.get('location')).searchParams.get('state')
      const oauthCookie=login.headers.get('set-cookie').split(';')[0]
      assert.match(login.headers.get('set-cookie'),/HttpOnly/i)
      assert.equal((await fetch(apiBase+'/auth/callback?state=bad&code=fixture',{headers:{Cookie:oauthCookie},redirect:'manual'})).status,401)
      const callback=await fetch(apiBase+'/auth/callback?state='+state+'&code=fixture',{headers:{Cookie:oauthCookie},redirect:'manual'})
      assert.equal(callback.status,302)
      assert.equal(callback.headers.get('location'),origin+'/#/auth/callback')
      const sessionCookie=callback.headers.getSetCookie().find(v=>v.startsWith(SESSION_COOKIE+'='))
      assert.match(sessionCookie,/HttpOnly/i)
      assert.match(sessionCookie,/SameSite=Lax/i)
      assert.match(sessionCookie,/Max-Age=28800/i)
      assert.match(sessionCookie,/Path=\/api/i)
      const oauthToken=sessionCookie.split(';')[0].split('=')[1]
      assert.equal((await (await fetch(apiBase+'/auth/me',{headers:headers(oauthToken)})).json()).sub,oauthUser)
      assert.equal((await fetch(apiBase+'/auth/logout',{method:'POST',headers:headers(oauthToken)})).status,201)
      assert.equal((await fetch(apiBase+'/auth/me',{headers:headers(oauthToken)})).status,401)
      if(process.env.RAID_BROWSER_TEST==='1') {
        const ownerFixture=await sessions.issue({...ownerIdentity,username:'Demo operator'})
        // Synthetic fixture only: use a descriptive guild name in captures.
        guildCache.get(guildId).name='Demo Guild'
        await require('./browser.cjs').runBrowser({origin,guildId,ownerToken:ownerFixture.token})
        await sessions.revoke({headers:{cookie:SESSION_COOKIE+'='+ownerFixture.token}})
      }
    } finally {global.fetch=realFetch}
    const {redactText}=require('../dist/logger/redact')
    const synthetic=fixture.master
    assert.ok(!redactText('secret '+synthetic).includes(synthetic))
    cache.redis.disconnect()
    assert.equal((await fetch(apiBase+'/auth/me',{headers:headers(token)})).status,503)
    guildCache.delete(guildId)
    console.log('Integration passed')
  } finally {
    if (app) await app.close()
    await pg.query('DROP DATABASE ' + name + ' WITH (FORCE)')
    await pg.end()
    network?.restore()
    await proxy?.close()
    await stateFs.rm(fixture.dir,{recursive:true,force:true})
  }
}
run().catch((e) => {
  console.error(e)
  process.exit(1)
})
