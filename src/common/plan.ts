import { BadRequestException } from '@nestjs/common'
import { IsIn, Matches, IsString, MaxLength } from 'class-validator'
export class Plan {
  @IsIn(['interval', 'daily', 'weekly', 'calendar']) mode:
    'interval' | 'daily' | 'weekly' | 'calendar'
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) time: string
  @IsString() @MaxLength(2000) days: string
}
export function nextStart(
  plan: Plan | undefined,
  after: Date,
  hours: number,
): Date | null {
  if (!plan || plan.mode === 'interval')
    return new Date(+after + hours * 3600000)
  const days = (plan.days ?? '').split(',').map((d) => d.trim())
  if (plan.mode === 'calendar') {
    const dates = days.map((day) => {
      const d = new Date(day + 'T' + plan.time + ':00Z')
      if (!Number.isFinite(+d) || d.toISOString().slice(0, 10) !== day)
        throw new BadRequestException('YYYY-MM-DD')
      return d
    })
    return dates.sort((a, b) => +a - +b).find((d) => d > after) ?? null
  }
  if (plan.mode === 'weekly' && days.some((d) => !/^[1-7]$/.test(d)))
    throw new BadRequestException('1–7')
  const d = new Date(
    after.toISOString().slice(0, 10) + 'T' + plan.time + ':00Z',
  )
  while (
    d <= after ||
    (plan.mode === 'weekly' && !days.includes(String(d.getUTCDay() || 7)))
  )
    d.setUTCDate(d.getUTCDate() + 1)
  return d
}
export function raidWindow(
  b: { plan?: Plan; respawnHours: number; spawnWindowHours: number },
  tod: Date,
) {
  const start = nextStart(b.plan, tod, b.respawnHours)
  return {
    windowStart: start ?? tod,
    windowEnd: start ? new Date(+start + b.spawnWindowHours * 3600000) : tod,
  }
}
