const port = process.env.API_PORT || 3000
const version = require('../package.json').version
fetch('http://127.0.0.1:' + port + '/api/ready', {
  signal: AbortSignal.timeout(4000),
})
  .then(async (response) => {
    if (!response.ok) throw Error()
    const body = await response.json()
    if (body.status !== 'ready' || body.version !== version) throw Error()
  })
  .catch(() => {
    process.exitCode = 1
  })
