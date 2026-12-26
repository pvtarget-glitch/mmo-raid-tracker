const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const fs=require('node:fs/promises')
const path=require('node:path')
const mod=require('sharp'),sharp=mod.default||mod
exports.run=async ({origin,backend,f,network})=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']})
  try{
    if(process.env.RAID_CAPTURE_DIR){
      const desktop=await browser.newContext({viewport:{width:1440,height:900},locale:'en-US',reducedMotion:'reduce',ignoreHTTPSErrors:true})
      const screen=await desktop.newPage()
      await screen.goto(origin+'/#/setup')
      await screen.locator('#setup-code').waitFor()
      assert.equal(await screen.locator('#setup-code').inputValue(),'')
      await screen.getByRole('heading',{name:'Initial setup'}).waitFor()
      await screen.locator('#setup-code').fill(f.code)
      await screen.getByRole('button',{name:'Verify host'}).click()
      await screen.locator('#setup-public-origin').fill('https://raid.example.org')
      for(const theme of ['clean-dark','clean-light','brutal']){
        await screen.getByTestId('theme-select').selectOption(theme)
        await screen.waitForFunction(t=>document.documentElement.dataset.theme===t,theme)
        assert.ok(await screen.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('.app-content').scrollWidth<=document.querySelector('.app-content').clientWidth+1))
      }
      await screen.getByTestId('theme-select').selectOption('clean-dark')
      await screen.waitForFunction(()=>document.documentElement.dataset.theme==='clean-dark')
      await screen.evaluate(()=>document.fonts.ready)
      assert.ok(await screen.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await fs.mkdir(process.env.RAID_CAPTURE_DIR,{recursive:true})
      await sharp(await screen.screenshot()).webp({quality:90}).toFile(path.join(process.env.RAID_CAPTURE_DIR,'setup-wizard.webp'))
      await desktop.close()
    }
    const context=await browser.newContext({viewport:{width:375,height:812},locale:'ru-RU',reducedMotion:'reduce',ignoreHTTPSErrors:true})
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',error=>{
      let message=String(error.message||error.name)
      for(const value of [f.code,f.discordToken,f.clientSecret,f.telegramToken,f.telegramChatId])message=message.split(value).join('[redacted]')
      errors.push(message.slice(0,200))
    })
    await page.goto(backend+'/#/guild/'+String(10n**17n)+'/live')
    await page.waitForURL('**/#/setup')
    await page.locator('#setup-code').waitFor()
    for(const theme of ['clean-dark','clean-light','brutal']){
      await page.getByTestId('theme-select').selectOption(theme)
      await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('.app-content').scrollWidth<=document.querySelector('.app-content').clientWidth+1))
    }
    await page.getByTestId('theme-select').selectOption('clean-dark')
    await page.locator('.locale').click()
    await page.getByRole('heading',{name:'Initial setup'}).waitFor()
    await page.locator('#setup-code').fill(f.code)
    await page.getByRole('button',{name:'Verify host'}).click()
    assert.equal(await page.locator('#setup-public-origin').inputValue(),backend)
    for(const theme of ['clean-dark','clean-light','brutal']){
      await page.getByTestId('theme-select').selectOption(theme)
      await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.querySelector('.app-content').scrollWidth<=document.querySelector('.app-content').clientWidth+1))
    }
    await page.getByTestId('theme-select').selectOption('clean-dark')
    await page.locator('.locale').click()
    await page.getByLabel('Публичный адрес сервера').waitFor()
    await page.locator('.locale').click()
    await page.getByLabel('Public server address').waitFor()
    await page.locator('#setup-public-origin').fill(origin)
    await page.getByRole('button',{name:'Confirm address'}).click()
    await page.getByTestId('origin-navigation').waitFor()
    const open=page.getByRole('link',{name:'Open this address'})
    assert.equal(await open.getAttribute('href'),origin+'/#/setup')
    await open.click()
    await page.waitForURL(origin+'/#/setup')
    await page.locator('#setup-code').waitFor()
    await page.locator('.locale').click()
    await page.getByRole('heading',{name:'Initial setup'}).waitFor()
    await page.locator('#setup-code').fill(f.code)
    await page.getByRole('button',{name:'Verify host'}).click()
    assert.equal(await page.locator('#setup-public-origin').inputValue(),origin)
    await page.getByRole('button',{name:'Confirm address'}).click()
    await page.locator('#setup-bot-token').fill(f.discordToken)
    await page.getByRole('button',{name:'Verify bot'}).click()
    await page.getByTestId('setup-bot-review').waitFor()
    await page.getByRole('button',{name:'Continue',exact:true}).click()
    await page.locator('#setup-client-secret').fill(f.clientSecret)
    assert.equal(await page.locator('#setup-callback').inputValue(),origin+'/api/auth/callback')
    assert.equal(await page.locator('#setup-client-id').inputValue(),f.clientId)
    await page.locator('#setup-owners').fill(f.ownerId)
    // Capture only an empty/synthetic view after verification; never show credential inputs or setup code.
    await page.getByRole('button',{name:'Continue',exact:true}).click()
    await page.locator('#setup-tg-token').fill(f.telegramToken)
    await page.locator('#setup-tg-chat').fill(f.telegramChatId)
    await page.getByRole('button',{name:'Check connection'}).click()
    await page.getByText('Telegram verified',{exact:false}).waitFor()
    assert.equal(network.sent(),0)
    await page.getByRole('button',{name:'Send test message'}).click()
    await page.getByText('Telegram verified',{exact:false}).waitFor()
    assert.equal(network.sent(),1)
    await page.getByRole('button',{name:'Continue',exact:true}).click()
    const invite=new URL(await page.getByRole('link',{name:'Invite Discord bot'}).getAttribute('href'))
    assert.equal(invite.hostname,'discord.com');assert.equal(invite.searchParams.get('client_id'),f.clientId)
    assert.equal(BigInt(invite.searchParams.get('permissions'))&8n,0n)
    assert.equal(await page.evaluate(()=>Object.values(localStorage).some(x=>x.includes('raid_setup'))),false)
    const serialized=await page.evaluate(()=>JSON.stringify({local:{...localStorage},session:{...sessionStorage}}))
    for(const secret of [f.code,f.discordToken,f.clientSecret,f.telegramToken,f.telegramChatId])assert.ok(!serialized.includes(secret))
    assert.ok((await context.cookies()).find(c=>c.name==='raid_setup'&&c.httpOnly&&c.sameSite==='Strict'&&c.secure))
    const race=[]
    page.on('response',r=>{if(r.url()===origin+'/api/setup/complete'&&r.request().method()==='POST')race.push(r.status())})
    // Do not intercept the browser network: Chromium adds Fetch Metadata after
    // Playwright routing. Duplicate the native same-origin fetch at its source.
    await page.evaluate(()=>{
      const native=window.fetch.bind(window)
      window.fetch=(input,init)=>{
        if(input!=='/api/setup/complete')return native(input,init)
        window.fetch=native
        const first=native(input,init), second=native(input,init)
        window.__setupRace=Promise.all([first.then(r=>r.status),second.then(r=>r.status)])
        return first
      }
    })
    await page.getByRole('button',{name:'Finish setup and start'}).click()
    try {
      await page.waitForURL('**/#/login',{timeout:45000})
      assert.deepEqual((await page.evaluate(()=>window.__setupRace)).sort((a,b)=>a-b),[200,410])
    } catch (error) {
      // Only safe diagnostic status and the sanitized application error message.
      const message=await page.getByTestId('setup-error').textContent({timeout:1000}).catch(()=>null)
      console.log('Setup finish statuses',race,'message',message)
      throw error
    }
    await page.getByRole('link',{name:'LOGIN WITH DISCORD'}).waitFor()
    assert.deepEqual(race.sort((a,b)=>a-b),[200,410])
    assert.equal(network.sent(),1)
    await page.goto(backend+'/#/login')
    await page.getByTestId('origin-mismatch').waitFor()
    // Locale is origin-local: use the stable link target independently of the current text.
    const configuredHref=await page.getByTestId('origin-mismatch').locator('a').getAttribute('href')
    assert.equal(configuredHref,origin+'/#/login')
    assert.equal((await context.request.get(backend+'/api/auth/login',{maxRedirects:0})).status(),421)
    await page.getByTestId('origin-mismatch').locator('a').click()
    await page.waitForURL(origin+'/#/login')
    await page.goto(origin+'/#/setup')
    await page.waitForURL('**/#/login')
    assert.deepEqual(errors,[])
    await context.close()
    console.log('Chromium six-step wizard, HTTP-to-HTTPS public origin switch behind hostile-header proxy, Secure cookie, RU/EN/three themes, explicit Telegram send, concurrent finish and mismatch recovery passed')
  }finally{await browser.close()}
}
