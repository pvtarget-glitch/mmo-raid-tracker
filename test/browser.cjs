const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const { chromium } = require('playwright')
const sharpModule = require('sharp'), sharp = sharpModule.default || sharpModule

const themes = ['clean-dark', 'clean-light', 'brutal']
const palette = {
  'clean-dark': { root: 'rgb(17, 19, 26)', surface: 'rgb(24, 27, 36)', border: '1px', radius: '8px', series:'#eab308' },
  'clean-light': { root: 'rgb(243, 244, 246)', surface: 'rgb(255, 255, 255)', border: '1px', radius: '8px', series:'#a16207' },
  brutal: { root: 'rgb(10, 10, 10)', surface: 'rgb(17, 17, 17)', border: '3px', radius: '0px', series:'#ffff00' },
}

async function selectTheme(page, theme) {
  await page.getByTestId('theme-select').selectOption(theme)
  await page.waitForFunction(({t,root}) => document.documentElement.dataset.theme === t && localStorage.getItem('theme') === t && getComputedStyle(document.body).backgroundColor === root, {t:theme,root:palette[theme].root})
  const actual = await page.evaluate(() => {
    const css = getComputedStyle(document.documentElement)
    const tools = document.querySelector('.appearance-tools')
    const card = document.querySelector('.card,.login-card,.stat-card,.guild-card')
    return {
      root: getComputedStyle(document.body).backgroundColor,
      border: css.getPropertyValue('--border-w').trim(),
      radius: css.getPropertyValue('--radius').trim(),
      cardRadius: card ? getComputedStyle(card).borderRadius : null,
      tool: getComputedStyle(tools).borderRadius,
      mono: getComputedStyle(document.body).fontFamily,
      scanline: !!document.querySelector('.scanline'),
    }
  })
  assert.equal(actual.root, palette[theme].root)
  assert.equal(actual.border, palette[theme].border)
  assert.equal(actual.radius, palette[theme].radius)
  assert.equal(actual.tool, palette[theme].radius)
  if (actual.cardRadius !== null) assert.equal(actual.cardRadius, palette[theme].radius)
  assert.equal(actual.scanline, theme === 'brutal')
  assert.match(actual.mono, theme === 'brutal' ? /Space Mono/ : /Inter/)
}

// Contrast of displayed text and controls, with actual alpha-composited
// ancestor backgrounds; disabled controls and hidden/transitioning text are exempt.
async function audit(page, label) {
  const result = await page.evaluate(() => {
    const parse = color => {
      const match = color.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/)
      return match && [Number(match[1]), Number(match[2]), Number(match[3]), match[4]===undefined ? 1 : Number(match[4])]
    }
    const blend = (front, back) => front.slice(0,3).map((v,i)=>v*front[3]+back[i]*(1-front[3])).concat(1)
    const luminance = c => c.slice(0,3).map(v=>{ const x=v/255; return x<=.04045?x/12.92:((x+.055)/1.055)**2.4 }).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0)
    const hidden = el => {
      for(let node=el;node;node=node.parentElement){
        const s=getComputedStyle(node)
        if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)<.95)return true
      }
      return false
    }
    const sample=[]
    const selector='h1,h2,h3,h4,label,p,small,button,a,input:not([type=hidden]),select,textarea,time,td,th,.badge,.card-title,.card-desc,.guild-meta,.stat-label,.stat-card__value,.stat-card__sub,.log-level,.log-ts,.log-context,.log-msg,.empty-text,.nav-label'
    for(const el of document.querySelectorAll(selector)){
      const rect=el.getBoundingClientRect(), style=getComputedStyle(el)
      if(!rect.width||!rect.height||hidden(el)||el.disabled||el.closest('[aria-disabled=true]'))continue
      const directText=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())
      const formField=['INPUT','SELECT','TEXTAREA'].includes(el.tagName)&&!['checkbox','radio','color','file','range'].includes(el.type)
      if(!directText&&!formField&&!['BUTTON','A','LABEL','H1','H2','H3','H4'].includes(el.tagName))continue
      if(!el.textContent.trim() && !formField)continue
      let rawColor=style.color
      if(formField&&!el.value&&el.placeholder)rawColor=getComputedStyle(el,'::placeholder').color
      const fg=parse(rawColor)
      if(!fg)continue
      const parents=[];for(let n=el;n;n=n.parentElement)parents.unshift(n)
      let bg=[255,255,255,1]
      for(const parent of parents){const c=parse(getComputedStyle(parent).backgroundColor);if(c)bg=blend(c,bg)}
      const l1=luminance(blend(fg,bg)),l2=luminance(bg)
      const ratio=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05)
      const size=parseFloat(style.fontSize),heavy=parseInt(style.fontWeight,10)>=700
      const required=size>=24||(heavy&&size>=18.66)?3:4.5
      if(ratio+.02<required)sample.push({tag:el.tagName,cls:el.className.toString().slice(0,60),text:(el.textContent.trim()||el.placeholder||'field').slice(0,38),ratio:Math.round(ratio*100)/100,required,color:rawColor,bg:bg.map(v=>Math.round(v))})
    }
    const tools=document.querySelector('.appearance-tools'), theme=document.querySelector('.theme-select'), locale=document.querySelector('.locale')
    const bounds=tools.getBoundingClientRect(), tr=theme.getBoundingClientRect(), lr=locale.getBoundingClientRect()
    const footer=document.querySelector('.appearance-footer').getBoundingClientRect()
    const content=document.querySelector('.app-content').getBoundingClientRect()
    return {
      width:innerWidth, scroll:document.documentElement.scrollWidth, bodyScroll:document.body.scrollWidth,
      contentWidth:document.querySelector('.app-content').clientWidth, contentScroll:document.querySelector('.app-content').scrollWidth,
      controlsFit:bounds.left>=0&&bounds.right<=innerWidth+.5&&bounds.top>=0&&bounds.bottom<=innerHeight+.5&&tr.right<=lr.left+.5&&content.bottom<=footer.top+.5&&bounds.top>=footer.top&&bounds.bottom<=footer.bottom,
      contrast:sample.slice(0,10),
    }
  })
  assert.ok(result.scroll<=result.width+1 && result.bodyScroll<=result.width+1 && result.contentScroll<=result.contentWidth+1, label+' horizontal overflow: '+JSON.stringify(result))
  assert.ok(result.controlsFit, label+' appearance control overlap: '+JSON.stringify(result))
  assert.deepEqual(result.contrast,[],label+' text contrast')
}
async function capture(page, name, width, language) {
  const dir=process.env.RAID_CAPTURE_DIR
  if(!dir||width!==1440||language!=='en')return
  await page.locator('.toast').waitFor({state:'hidden',timeout:12000})
  await page.evaluate(()=>document.querySelector('.app-content').scrollTo(0,0))
  await fs.mkdir(dir,{recursive:true})
  const png=await page.screenshot({animations:'disabled'})
  await sharp(png).webp({quality:88,effort:6}).toFile(path.join(dir,name+'.webp'))
}
async function chartAudit(page, theme) {
  await page.locator('[data-chart-theme] canvas').first().waitFor()
  await page.waitForFunction(({theme,series})=>{
    const wraps=[...document.querySelectorAll('[data-chart-theme]')]
    if(wraps.length!==2||wraps.some(w=>w.dataset.chartTheme!==theme||w.dataset.chartSeriesColor.toLowerCase()!==series))return false
    const canvas=wraps[0].querySelector('canvas'), ctx=canvas?.getContext('2d')
    if(!ctx||canvas.width<10||canvas.height<10)return false
    const rgb=series.slice(1).match(/../g).map(v=>parseInt(v,16))
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data
    let matches=0
    for(let i=0;i<data.length;i+=16){
      if(data[i]===rgb[0]&&data[i+1]===rgb[1]&&data[i+2]===rgb[2]&&data[i+3]>230&&++matches>=10)return true
    }
    return false
  },{theme,series:palette[theme].series},{timeout:20000})
  const axis=await page.locator('[data-chart-theme]').first().getAttribute('data-chart-axis-color')
  assert.equal(axis,await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim()))
}
exports.runBrowser=async ({origin,guildId,ownerToken})=>{
  const browser=await chromium.launch({headless:true})
  const image=await sharp({create:{width:32,height:32,channels:3,background:'#367b8c'}}).png().toBuffer()
  try{
    for(const [language,width,height] of [['en',1440,900],['ru',375,812]]){
      const context=await browser.newContext({viewport:{width,height},locale:language,ignoreHTTPSErrors:true,serviceWorkers:'block',reducedMotion:'reduce'})
      try{
        await context.addInitScript(lang=>{
          localStorage.setItem('language',lang)
          if(!sessionStorage.getItem('checked')){
            localStorage.setItem('scp_jwt','obsolete')
            localStorage.setItem('theme','invalid-test-theme')
            sessionStorage.setItem('checked','yes')
          }
        },language)
        const page=await context.newPage()
        const errors=[]
        page.on('pageerror',err=>errors.push(err.message))
        await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort())

        await page.goto(origin+'/#/login')
        await page.locator('a[href="/api/auth/login"]').waitFor()
        assert.match(await page.title(), /MMO Raid Tracker/)
        assert.equal(await page.locator('.login-logo').textContent(), 'MMO_')
        assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'clean-dark')
        assert.equal(await page.evaluate(()=>localStorage.getItem('theme')),'clean-dark')
        for(const theme of themes){
          await selectTheme(page,theme)
          await audit(page,language+' login '+theme)
          await page.reload()
          await page.locator('a[href="/api/auth/login"]').waitFor()
          assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme)
          assert.equal(await page.getByTestId('theme-select').inputValue(),theme)
        }
        // Confirm both localized controls are rendered, then restore locale.
        await page.getByRole('button',{name:language==='ru'?'Сменить язык':'Switch language'}).click()
        await page.waitForFunction(lang=>document.documentElement.lang!==lang,language)
        await page.getByRole('button',{name:language==='ru'?'Switch language':'Сменить язык'}).click()
        await page.waitForFunction(lang=>document.documentElement.lang===lang,language)

        const login=await context.request.get(origin+'/api/auth/login',{maxRedirects:0})
        const state=new URL(login.headers().location).searchParams.get('state')
        const cb=await context.request.get(origin+'/api/auth/callback?state='+state+'&code=fixture',{maxRedirects:0})
        assert.equal(cb.status(),302)
        assert.ok((await context.cookies()).find(c=>c.name==='raid_session'&&c.httpOnly&&c.secure))
        await page.goto(cb.headers().location)
        await page.locator('.guild-grid').waitFor()
        assert.equal(await page.evaluate(()=>localStorage.getItem('scp_jwt')),null)

        for(const theme of themes){
          await selectTheme(page,theme)
          await audit(page,language+' guilds '+theme)
          await page.goto(origin+'/#/guild/'+guildId+'/bosses')
          const select=page.locator('.boss-settings-tab select').first()
          await select.waitFor()
          await select.selectOption('zaken')
          await audit(page,language+' boss settings '+theme)
          await page.getByRole('button',{name:language==='ru'?'ИЗМЕНИТЬ ПРОФИЛЬ':'EDIT PROFILE',exact:true}).click()
          await page.locator('[role="dialog"]').waitFor()
          // The modal overlays the fixed theme controls rather than being obscured.
          assert.ok(await page.evaluate(()=>Number(getComputedStyle(document.querySelector('.modal-overlay')).zIndex)>Number(getComputedStyle(document.querySelector('.appearance-footer')).zIndex)))
          await audit(page,language+' profile modal '+theme)
          await page.locator('[role="dialog"] input[type=file]').setInputFiles({name:'demo.png',mimeType:'image/png',buffer:image})
          await page.locator('[role="dialog"] img[src^="blob:"]').waitFor()
          await page.getByRole('button',{name:language==='ru'?'ПРИМЕНИТЬ ПРОФИЛЬ':'APPLY PROFILE',exact:true}).click()
          await page.locator('[role="dialog"]').waitFor({state:'hidden'})
          await page.getByRole('button',{name:language==='ru'?'СОХРАНИТЬ ТАЙМЕР':'SAVE OVERRIDE',exact:true}).click()
          await page.waitForFunction(()=>document.querySelector('.boss-settings-tab select').value==='')
          const before=await context.request.get(origin+'/api/guilds/'+guildId+'/boss-settings')
          const row=(await before.json()).overrides.find(x=>x.bossName==='zaken')
          assert.match(row.imageUrl,/^\/uploads\/bosses\//)
          await page.goto(origin+'/#/guild/'+guildId+'/live')
          await page.getByRole('heading',{name:language==='ru'?'Таймеры рейдов':'Live raids',exact:true}).waitFor()
          await page.locator('.ops.card').waitFor()
          await page.locator('.ops article').first().waitFor()
          await audit(page,language+' live timers '+theme)
          if(theme==='clean-light')await capture(page,'clean-light-live',width,language)
          await page.goto(origin+'/#/guild/'+guildId+'/schedule')
          await page.getByRole('heading',{name:language==='ru'?'Расписание появлений · UTC':'Spawn schedule · UTC',exact:true}).waitFor()
          await page.locator('.ops.card select').first().waitFor()
          await page.locator('.ops article').first().waitFor()
          await audit(page,language+' schedule '+theme)
          if(theme==='brutal')await capture(page,'brutal-schedule',width,language)
          await page.goto(origin+'/#/')
          await page.locator('.guild-grid').waitFor()
        }

        const revoke=await context.request.post(origin+'/api/auth/logout',{headers:{Origin:origin}})
        assert.equal(revoke.status(),201)
        await page.reload()
        await page.locator('a[href="/api/auth/login"]').waitFor()

        // Actual backend-issued, synthetic global owner session for the owner-only chart/dashboard routes.
        const host=new URL(origin).hostname
        await context.addCookies([{name:'raid_session',value:ownerToken,domain:host,path:'/api',httpOnly:true,secure:new URL(origin).protocol==='https:',sameSite:'Lax'}])
        const me=await context.request.get(origin+'/api/auth/me')
        assert.equal(me.status(),200)
        assert.equal((await me.json()).isBotOwner,true)
        // New document: the previous store correctly cached a logged-out identity.
        const ownerPage=await context.newPage()
        ownerPage.on('pageerror',err=>errors.push(err.message))
        await ownerPage.goto(origin+'/#/dashboard')
        await ownerPage.locator('.chart-card canvas').first().waitFor()
        const overview=await (await context.request.get(origin+'/api/stats/overview')).json()
        assert.ok(overview.activeGuilds<=overview.totalGuilds,'Active guilds must be a subset of known guilds')
        for(const theme of themes){
          await selectTheme(ownerPage,theme)
          await chartAudit(ownerPage,theme)
          await audit(ownerPage,language+' dashboard chart '+theme)
          if(theme==='clean-dark')await capture(ownerPage,'clean-dark-dashboard',width,language)
          await ownerPage.goto(origin+'/#/commands')
          await ownerPage.locator('.commands-view .commands-header').waitFor()
          await audit(ownerPage,language+' commands '+theme)
          await ownerPage.goto(origin+'/#/dashboard')
          await ownerPage.locator('.chart-card canvas').first().waitFor()
        }
        assert.deepEqual(errors,[])
        console.log('Chromium passed:',language,width,height,'3 themes, persistence, invalid fallback, contrast, controls, chart pixels and upload')
      }finally{await context.close()}
    }
  }finally{await browser.close()}
}
