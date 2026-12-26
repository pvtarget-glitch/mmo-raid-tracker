// Run in the one-shot compose init container, before the unprivileged services.
const fs = require('node:fs/promises')
const path = require('node:path')
const { randomBytes } = require('node:crypto')
async function prepare(p, recursive) {
  const stat = await fs.lstat(p)
  if (stat.isSymbolicLink() || (!stat.isDirectory() && !stat.isFile()))
    throw new Error('Unsupported file type in application volume')
  await fs.chown(p,1000,1000)
  await fs.chmod(p,(stat.mode & 0o777) | (stat.isDirectory() ? 0o700 : 0o600))
  if (stat.isDirectory()) for (const name of await fs.readdir(p)) {
    if (!recursive && ['postgres','redis'].includes(name)) continue
    const child = path.join(p,name)
    const s = await fs.lstat(child)
    if (!recursive && s.isDirectory()) continue
    await prepare(child,recursive)
  }
}
async function privateDir(dir) {
  await fs.mkdir(dir, {recursive:true, mode:0o700})
  if (!(await fs.lstat(dir)).isDirectory()) throw Error('Invalid state directory')
  await fs.chown(dir,1000,1000)
  await fs.chmod(dir,0o700)
}
async function present(file) {
  try {
    const stat=await fs.lstat(file)
    if (!stat.isFile() || stat.nlink!==1) throw Error('Invalid state file')
    return true
  } catch(e) { if(e.code==='ENOENT') return false; throw e }
}
async function credential(file, strictHex=true) {
  if (!await present(file)) {
    const temp=file+'.'+randomBytes(12).toString('hex')+'.tmp'
    const handle=await fs.open(temp,'wx',0o600)
    try { await handle.writeFile(randomBytes(32).toString('hex')+'\n'); await handle.chown(1000,1000); await handle.sync() }
    finally { await handle.close() }
    try { await fs.link(temp,file) } catch(e) { if(e.code!=='EEXIST') throw e } finally { await fs.unlink(temp) }
  }
  if (!await present(file)) throw Error('Missing credential')
  await fs.chown(file,1000,1000)
  await fs.chmod(file,0o600)
  const parent=await fs.open(path.dirname(file),'r');try{await parent.sync()}finally{await parent.close()}
  const value=(await fs.readFile(file,'utf8')).trimEnd()
  if (!(strictHex ? /^[a-f0-9]{64}$/ : /^[A-Za-z0-9_!@#$%^&*+=.,:;?-]{16,128}$/).test(value)) throw Error('Invalid credential')
}
async function initialize() {
  const state='/app/state'
  await privateDir(state)
  await privateDir(path.join(state,'db'))
  await privateDir(path.join(state,'redis'))
  await credential(path.join(state,'db','db-password'),false)
  // Redis uses a generated hex password so the config line cannot be injected.
  await credential(path.join(state,'redis','redis-password'))
  const completed=await present(path.join(state,'setup-completed'))
  if (completed && !await present(path.join(state,'master-key'))) throw Error('Missing original master key')
  await credential(path.join(state,'master-key'))
  if (!completed) await credential(path.join(state,'setup-code'))
  await Promise.all([prepare('/app/logs',false),prepare('/app/uploads',true)])
  const dir=await fs.open(state,'r');try{await dir.sync()}finally{await dir.close()}
}
initialize().then(() => console.log('Private state and application volumes prepared'))
  .catch(() => { console.error('Volume preparation failed; inspect state ownership and restore the matching original credentials if needed');process.exitCode=1 })
