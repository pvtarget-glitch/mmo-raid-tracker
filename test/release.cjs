const assert = require('node:assert/strict')
const fs = require('node:fs')
const read = (file) => fs.readFileSync(file, 'utf8')
const json = (file) => JSON.parse(read(file))
const { version } = json('package.json')
for (const dir of ['', 'frontend/']) {
  const lock = json(dir + 'package-lock.json')
  assert.equal(
    json(dir + 'package.json').version,
    version,
    dir + 'package.json',
  )
  const expectedName = dir ? 'mmo-raid-tracker-frontend' : 'mmo-raid-tracker'
  assert.equal(json(dir + 'package.json').name, expectedName)
  assert.equal(lock.name, expectedName)
  assert.equal(lock.packages[''].name, expectedName)
  assert.equal(lock.version, version)
  assert.equal(lock.packages[''].version, version)
}
assert.equal(read('README.md').split('\n')[0], '# MMO Raid Tracker ' + version)
assert.equal(read('CHANGELOG.md').split('\n')[0], '# ' + version)
assert.equal(json('frontend/public/app.webmanifest').name, 'MMO Raid Tracker')
assert.match(read('frontend/index.html'), /<title>MMO Raid Tracker<\/title>/)
assert.match(read('docker-compose.prod.yml'), /^name: scp-raid-tracker$/m)
assert.match(read('docker-compose.prod.yml'), /POSTGRES_DB: scp_raid_tracker/)
assert.ok(!/^(?:DISCORD_|TELEGRAM_|DB_PASSWORD|REDIS_PASSWORD|SESSION_SECRET|JWT_SECRET)/m.test(read('.env.example')))
assert.match(read('.gitignore'), /^state\/$/m)
assert.match(read('.dockerignore'), /^state\/$/m)
assert.match(read('docker-compose.prod.yml'), /POSTGRES_PASSWORD_FILE: \/run\/raid-db\/db-password/)
assert.ok(read('docker-compose.prod.yml').includes('PUBLIC_ORIGIN: "${PUBLIC_ORIGIN:-}"'))
assert.ok(read('frontend/src/views/SetupWizardView.vue').includes('setup-public-origin'))
assert.ok(fs.existsSync('src/database/migrations/1792000000010-PublicOrigin.ts'))
assert.ok(fs.existsSync('frontend/src/views/SetupWizardView.vue'))
assert.ok(read('scripts/maintenance.sh').includes('pvtarget-glitch/mmo-raid-tracker.git'))
assert.ok(!read('scripts/maintenance.sh').includes('pvtarget-glitch/SCP-RAID-TRACKER.git'))
assert.deepEqual(fs.readdirSync('src/images'), ['placeholder.svg'])
for (const name of ['clean-dark-dashboard.webp', 'clean-light-live.webp', 'brutal-schedule.webp', 'setup-wizard.webp']) {
  const relative = 'docs/screenshots/' + name
  const image = fs.readFileSync(relative)
  assert.equal(image.toString('ascii', 0, 4), 'RIFF')
  assert.equal(image.toString('ascii', 8, 12), 'WEBP')
  assert.ok(image.length > 10000 && image.length < 500000)
  assert.ok(read('README.md').includes('](' + relative + ')'))
}
const ru = json('frontend/src/ru.json')
const files = fs
  .readdirSync('frontend/src', { recursive: true })
  .filter((file) => file.endsWith('.vue'))
for (const file of files) {
  const page = read('frontend/src/' + file)
  for (const [, key] of page.matchAll(/(?:\$t|\bt)\(\s*'([^']+)'\s*,?\s*\)/g))
    assert.ok(Object.hasOwn(ru, key) && ru[key].trim(), file + ' ' + key)
}
const commands = fs
  .readdirSync('src/discord/commands')
  .filter((name) => name.endsWith('.ts'))
  .flatMap((name) =>
    Array.from(
      read('src/discord/commands/' + name).matchAll(
        /@SlashCommand\(\{\s*name:\s*'([^']+)'/g,
      ),
      (match) => match[1],
    ),
  )
const registry = read('src/api/commands/commands.service.ts').split(
  'constructor(',
)[0]
assert.deepEqual(
  commands.sort(),
  Array.from(registry.matchAll(/name:\s*'([^']+)'/g), (m) => m[1]).sort(),
)
for (const [, description] of registry.matchAll(/description:\s*'([^']+)'/g))
  assert.ok(ru[description], description)
for (const name of commands)
  assert.ok(
    read('src/i18n/en.ts').includes('/' + name) &&
      read('src/i18n/ru.ts').includes('/' + name),
    name,
  )
const presets = read('frontend/src/components/ClanSettings.vue').split(
  '</select>',
)[0]
const keys = Array.from(
  presets.matchAll(/<option value="([^"]+)"/g),
  (m) => m[1],
)
const ts = require('typescript')
const program = ts.createSourceFile(
  'presets.ts',
  read('src/common/game-presets.ts'),
  ts.ScriptTarget.Latest,
)
const declaration = program.statements
  .filter(ts.isVariableStatement)
  .flatMap((s) => s.declarationList.declarations)
  .find((d) => d.name.text === 'presets')
let obj = declaration.initializer
while (obj.expression) obj = obj.expression
assert.deepEqual(keys.sort(), obj.properties.map((p) => p.name.text).sort())
console.log(
  'Release checks passed',
  version,
  commands.length,
  'commands',
  keys.length,
  'presets',
)
