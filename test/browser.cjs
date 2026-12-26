const assert=require('node:assert/strict')
const { chromium }=require('playwright')
const sharpModule = require('sharp'), sharp = sharpModule.default || sharpModule
exports.runBrowser=async ({origin,guildId})=>{
 const browser=await chromium.launch({headless:true})
 const image=await sharp({create:{width:32,height:32,channels:3,background:'#367b8c'}}).png().toBuffer()
 try{
  for(const [language,width,height] of [['en',1440,900],['ru',375,812]]){
   const context=await browser.newContext({viewport:{width,height},locale:language,serviceWorkers:'block'})
   try{
    await context.addInitScript(lang=>{localStorage.setItem('language',lang);if(!sessionStorage.getItem('checked')){localStorage.setItem('scp_jwt','obsolete');sessionStorage.setItem('checked','yes')}},language)
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort())
    await page.goto(origin+'/#/login')
    await page.locator('a[href="/api/auth/login"]').waitFor()
    assert.match(await page.title(), /MMO Raid Tracker/)
    assert.equal(await page.locator('.login-logo').textContent(), 'MMO_')
    const login=await context.request.get(origin+'/api/auth/login',{maxRedirects:0})
    const state=new URL(login.headers().location).searchParams.get('state')
    const cb=await context.request.get(origin+'/api/auth/callback?state='+state+'&code=fixture',{maxRedirects:0})
    assert.equal(cb.status(),302)
    assert.ok((await context.cookies()).find(c=>c.name==='raid_session'&&c.httpOnly))
    await page.goto(cb.headers().location)
    await page.locator('.guild-grid').waitFor()
    assert.equal(await page.evaluate(()=>localStorage.getItem('scp_jwt')),null)
    await page.goto(origin+'/#/guild/'+guildId+'/bosses')
    const select=page.locator('.boss-settings-tab select').first()
    await select.waitFor()
    await select.selectOption('zaken')
    await page.getByRole('button',{name:language==='ru'?'ИЗМЕНИТЬ ПРОФИЛЬ':'EDIT PROFILE',exact:true}).click()
    await page.locator('[role="dialog"]').waitFor()
    await page.locator('[role="dialog"] input[type=file]').setInputFiles({name:'demo.png',mimeType:'image/png',buffer:image})
    await page.locator('[role="dialog"] img[src^="blob:"]').waitFor()
    await page.getByRole('button',{name:language==='ru'?'ПРИМЕНИТЬ ПРОФИЛЬ':'APPLY PROFILE',exact:true}).click()
    await page.locator('[role="dialog"]').waitFor({state:'hidden'})
    await page.getByRole('button',{name:language==='ru'?'СОХРАНИТЬ ТАЙМЕР':'SAVE OVERRIDE',exact:true}).click()
    await page.waitForFunction(()=>document.querySelector('.boss-settings-tab select').value==='')
    const geometry=await page.evaluate(()=>({w:innerWidth,scroll:document.documentElement.scrollWidth}))
    assert.ok(geometry.scroll<=geometry.w+1,JSON.stringify(geometry))
    assert.deepEqual(errors,[])
    const before=await context.request.get(origin+'/api/guilds/'+guildId+'/boss-settings')
    const row=(await before.json()).overrides.find(x=>x.bossName==='zaken')
    assert.match(row.imageUrl,/^\/uploads\/bosses\//)
    const revoke=await context.request.post(origin+'/api/auth/logout',{headers:{Origin:origin}})
    assert.equal(revoke.status(),201)
    await page.reload()
    await page.locator('a[href="/api/auth/login"]').waitFor()
    console.log('Chromium passed:',language,width,height)
   }finally{await context.close()}
  }
 }finally{await browser.close()}
}
