import { createReadStream, promises as fs } from 'fs'
import { join } from 'path'
import { createInterface } from 'readline'
import { redactText } from './redact'
export async function serviceLines(source: 'postgres' | 'redis') {
  const lines: string[] = []
  if (!['postgres', 'redis'].includes(source)) return lines
  const dir = join(process.env.LOG_DIR || 'logs', source)
  try {
    const files = (await fs.readdir(dir))
      .filter((f) => f.endsWith('.log'))
      .sort()
      .slice(-2)
    for (const file of files) {
      const path = join(dir, file),
        stat = await fs.lstat(path)
      if (!stat.isFile()) continue
      const stream = createReadStream(path, {
        start: Math.max(0, stat.size - 1024 * 1024),
      })
      for await (const line of createInterface({ input: stream }))
        lines.push(redactText(line))
    }
  } catch {
    return []
  }
  return lines.slice(-2000)
}
