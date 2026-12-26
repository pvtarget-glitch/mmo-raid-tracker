// Run only in the one-shot compose init container, before the unprivileged app.
const fs = require('node:fs/promises')
const path = require('node:path')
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
Promise.all([prepare('/app/logs',false),prepare('/app/uploads',true)])
  .then(() => console.log('Application volumes writable by uid 1000'))
  .catch(() => { console.error('Volume preparation failed; inspect ownership and remove unsupported symlinks manually');process.exitCode=1 })
