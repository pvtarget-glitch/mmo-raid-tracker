import { Query } from '@nestjs/common'
import { Type } from 'class-transformer'
import {
  IsNumber,
  IsBoolean,
  IsArray,
  ArrayMaxSize,
  ValidateNested,
  Matches,
  IsOptional,
  IsObject,
  IsDefined,
} from 'class-validator'
import { reserved } from '../../common/game-presets'
import { Plan as PackPlan } from '../../common/plan'
import { randomBytes } from 'crypto'
import { raidWindow } from '../../common/plan'
import { IsIn, IsInt, Min, Max, IsString, MaxLength } from 'class-validator'
import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Param,
  UseGuards,
  Req,
  BadRequestException,
} from '@nestjs/common'
import { DataSource } from 'typeorm'
import { BossService } from '../../boss/boss.service'
import { KillLogService } from '../../kill-log/kill-log.service'
import { SessionAuthGuard } from '../guards/session-auth.guard'
import { GuildOwnerGuard } from '../guards/guild-owner.guard'
import { Plan, nextStart } from '../../common/plan'
class Entry {
  @Matches(/^[a-z0-9][a-z0-9_-]{0,63}$/) bossName: string
  @IsString() @MaxLength(128) displayName: string
  @IsNumber() @Min(0) @Max(8760) respawnHours: number
  @IsNumber() @Min(0.01) @Max(8760) spawnWindowHours: number
  @IsBoolean() trackDrop: boolean
  @IsString() @MaxLength(64) dropLabel: string
  @IsString() @MaxLength(48) category: string
  @IsBoolean() disabled: boolean
  @IsOptional() @IsNumber() @Min(0) @Max(100) x?: number
  @IsOptional() @IsNumber() @Min(0) @Max(100) y?: number
  @IsObject()
  @IsDefined()
  @ValidateNested()
  @Type(() => PackPlan)
  plan: PackPlan
}
class Pack {
  @IsArray()
  @ArrayMaxSize(250)
  @ValidateNested({ each: true })
  @Type(() => Entry)
  rows: Entry[]
}

import { IsUUID } from 'class-validator'
class Award {
  @IsUUID() request: string
  @Matches(/^[0-9]{1,20}$/) user: string
  @IsString() @MaxLength(128) item: string
  @IsInt() @Min(0) @Max(1000000) cost: number
}
class WebReport {
  @IsIn(['Ally', 'Enemy']) side: string
  @IsString() @MaxLength(128) loot: string
  @IsInt() @Min(0) @Max(10080) minutes: number
}

@Controller('api/guilds/:guildId/ops')
@UseGuards(SessionAuthGuard, GuildOwnerGuard)
export class OperationsController {
  constructor(
    private db: DataSource,
    private bosses: BossService,
    private kills: KillLogService,
  ) {}
  @Get() list(@Param('guildId') id: string) {
    return this.bosses.getGuildBossPool(id)
  }
  @Put('schedule/:name') async schedule(
    @Param('guildId') id: string,
    @Param('name') name: string,
    @Body() plan: Plan,
  ) {
    if (!(await this.list(id)).some((b) => b.bossName === name))
      throw new BadRequestException()
    nextStart(plan, new Date(), 1)
    await this.db.transaction(async (em) => {
      await em.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        id + ':' + name,
      ])
      await em.query(
        'INSERT INTO raid_plans VALUES($1,$2,$3) ON CONFLICT(guild_id,boss_name) DO UPDATE SET plan=excluded.plan',
        [id, name, plan],
      )
      await em.query(
        "UPDATE kill_logs SET closed_at=now() WHERE guild_id=$1 AND boss_name=$2 AND who_killed='Scheduled' AND closed_at IS NULL",
        [id, name],
      )
    })
    return plan
  }
  @Get('roles') roles(@Param('guildId') id: string) {
    return this.db.query(
      'SELECT role_id,level FROM raid_roles WHERE guild_id=$1',
      [id],
    )
  }
  @Put('roles/:role') async role(
    @Param('guildId') id: string,
    @Param('role') role: string,
    @Body('level') level: number,
  ) {
    if (
      !/^\d{1,20}$/.test(role) ||
      !Number.isInteger(level) ||
      level < -1 ||
      level > 3
    )
      throw new BadRequestException()
    if (level === -1)
      await this.db.query(
        'DELETE FROM raid_roles WHERE guild_id=$1 AND role_id=$2',
        [id, role],
      )
    else
      await this.db.query(
        'INSERT INTO raid_roles VALUES($1,$2,$3) ON CONFLICT(guild_id,role_id) DO UPDATE SET level=excluded.level',
        [id, role, level],
      )
    return this.roles(id)
  }
  @Put('correct/:name') async correct(
    @Param('guildId') id: string,
    @Param('name') name: string,
    @Req() req: { user: { sub: string } },
    @Body('id') logId: number,
    @Body('time') time?: string,
  ) {
    const b = (await this.list(id)).find((x) => x.bossName === name)
    if (!b || (time !== undefined && typeof time !== 'string'))
      throw new BadRequestException()
    return this.kills.correct(
      id,
      b,
      logId,
      req.user.sub,
      time === undefined ? undefined : new Date(time),
    )
  }
  @Put('share') async share(
    @Param('guildId') id: string,
    @Body('enabled') enabled: boolean,
  ) {
    if (typeof enabled !== 'boolean') throw new BadRequestException()
    if (!enabled) {
      await this.db.query('DELETE FROM public_boards WHERE guild_id=$1', [id])
      return { token: null }
    }
    const token = randomBytes(32).toString('hex')
    await this.db.query(
      'INSERT INTO public_boards VALUES($1,$2) ON CONFLICT(guild_id) DO UPDATE SET token=excluded.token',
      [id, token],
    )
    return { token }
  }
  @Put('report/:name') async report(
    @Param('guildId') id: string,
    @Param('name') name: string,
    @Req() req: { user: { sub: string; username: string } },
    @Body() data: WebReport,
  ) {
    const b = (await this.list(id)).find((x) => x.bossName === name)
    if (!b || (b.trackDrop && !data.loot.trim()))
      throw new BadRequestException('Check boss and loot')
    const todUtc = new Date(Date.now() - data.minutes * 60000)
    const [guild] = await this.db.query(
      'SELECT guild_name FROM guild_configs WHERE guild_id=$1',
      [id],
    )
    return this.kills.create({
      guildId: id,
      guildName: guild?.guild_name ?? id,
      bossName: name,
      whoKilled: data.side,
      dropResult: b.trackDrop ? data.loot.trim() : '',
      todUtc,
      ...raidWindow(b, todUtc),
      offsetMinutes: data.minutes,
      respawnHours: b.respawnHours,
      reportedById: req.user.sub,
      reportedByTag: req.user.username,
    })
  }
  @Get('pack') async pack(@Param('guildId') id: string) {
    return (await this.bosses.getGuildBossPool(id, true)).map((b) => ({
      bossName: b.bossName,
      displayName: b.displayName,
      respawnHours: b.respawnHours,
      spawnWindowHours: b.spawnWindowHours,
      trackDrop: b.trackDrop,
      dropLabel: b.dropLabel,
      category: b.category || b.type,
      disabled: !!b.disabled,
      x: b.x ?? null,
      y: b.y ?? null,
      plan: b.plan ?? { mode: 'interval', time: '12:00', days: '' },
    }))
  }
  @Put('pack') async install(
    @Param('guildId') id: string,
    @Body() pack: Pack,
    @Req() req: { user: { sub: string; username: string } },
  ) {
    const built = await this.bosses.defaults(id)
    if (new Set(pack.rows.map((r) => r.bossName)).size !== pack.rows.length)
      throw new BadRequestException('Duplicate boss')
    await this.db.transaction(async (em) => {
      for (const b of [...pack.rows].sort((a, b) =>
        a.bossName.localeCompare(b.bossName),
      )) {
        const key = b.bossName
        nextStart(b.plan, new Date(), 1)
        if (
          !b.displayName.trim() ||
          ['boss-timers', 'bot-config', 'custom-bosses'].includes(key) ||
          (reserved.has(key) && !Object.hasOwnProperty.call(built, key))
        )
          throw new BadRequestException('Check active game and boss name')
        await em.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
          id + ':' + key,
        ])
        const args = [
          id,
          key,
          b.respawnHours,
          b.spawnWindowHours,
          b.trackDrop,
          b.dropLabel,
        ]
        if (Object.hasOwnProperty.call(built, key))
          await em.query(
            `INSERT INTO boss_settings(guild_id,boss_name,respawn_timer_hours,spawn_window_hours,track_drop,drop_label) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(guild_id,boss_name) DO UPDATE SET respawn_timer_hours=$3,spawn_window_hours=$4,track_drop=$5,drop_label=$6,last_updated=now()`,
            args,
          )
        else
          await em.query(
            `INSERT INTO custom_bosses(guild_id,boss_name,respawn_hours,spawn_window_hours,track_drop,drop_label,display_name,created_by_id,created_by_tag) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(guild_id,boss_name) DO UPDATE SET respawn_hours=$3,spawn_window_hours=$4,track_drop=$5,drop_label=$6,display_name=$7,updated_at=now()`,
            [...args, b.displayName, req.user.sub, req.user.username],
          )
        await em.query(
          'INSERT INTO boss_pack VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(guild_id,boss_name) DO UPDATE SET category=$3,disabled=$4,x=$5,y=$6',
          [id, key, b.category, b.disabled, b.x, b.y],
        )
        await em.query(
          "UPDATE kill_logs SET closed_at=now() WHERE guild_id=$1 AND boss_name=$2 AND who_killed='Scheduled' AND closed_at IS NULL AND (NOT EXISTS(SELECT 1 FROM raid_plans WHERE guild_id=$1 AND boss_name=$2 AND plan=$3::jsonb) OR $4 OR abs(extract(epoch from window_end-window_start)/3600-$5)>0.0001)",
          [id, key, b.plan, b.disabled, b.spawnWindowHours],
        )
        await em.query(
          'INSERT INTO raid_plans VALUES($1,$2,$3) ON CONFLICT(guild_id,boss_name) DO UPDATE SET plan=$3',
          [id, key, b.plan],
        )
      }
    })
    return this.pack(id)
  }
  @Put('seen/:log') async seen(
    @Param('guildId') id: string,
    @Param('log') log: string,
  ) {
    const result = await this.db.query(
      `WITH changed AS (UPDATE kill_logs SET seen_at=now() WHERE guild_id=$1 AND id=$2 AND closed_at IS NULL AND undone_at IS NULL AND seen_at IS NULL AND now() BETWEEN window_start AND window_end RETURNING id) SELECT * FROM changed`,
      [id, log],
    )
    if (!result.length)
      throw new BadRequestException('Window closed or already observed')
    return result[0]
  }
  @Get('stats') async stats(
    @Param('guildId') id: string,
    @Query('boss') boss = '',
  ) {
    const query = (sql: string) =>
      this.db.query(
        `WITH reports AS (SELECT *,tod_utc AT TIME ZONE 'UTC' AS utc FROM kill_logs WHERE guild_id=$1 AND ($2='' OR boss_name=$2) AND undone_at IS NULL AND who_killed IN ('Ally','Enemy')) ` +
          sql,
        [id, boss],
      )
    const [summary, loot, activity, history, days, hours] = await Promise.all([
      query(
        `SELECT boss_name,count(*) FILTER(WHERE who_killed='Ally')::int AS ally,count(*) FILTER(WHERE who_killed='Enemy')::int AS enemy,round(avg(extract(epoch from seen_at-tod_utc)/3600) FILTER(WHERE seen_at>=tod_utc),2) AS mean_hours,count(seen_at)::int AS samples FROM reports GROUP BY boss_name ORDER BY count(*) DESC`,
      ),
      query(
        `SELECT drop_result AS label,count(*)::int AS total FROM reports WHERE trim(drop_result)<>'' GROUP BY drop_result ORDER BY total DESC LIMIT 100`,
      ),
      query(
        `SELECT reported_by_id,(array_agg(reported_by_tag ORDER BY id DESC))[1] AS label,count(*)::int AS total FROM reports GROUP BY reported_by_id ORDER BY total DESC LIMIT 20`,
      ),
      query(
        'SELECT boss_name,tod_utc,who_killed,drop_result,reported_by_tag FROM reports ORDER BY tod_utc DESC LIMIT 100',
      ),
      ...['isodow', 'hour'].map((unit) =>
        query(
          'SELECT extract(' +
            unit +
            ' from utc)::int AS label,count(*)::int AS total FROM reports GROUP BY 1 ORDER BY 1',
        ),
      ),
    ])
    return { summary, loot, activity, history, days, hours }
  }
  @Get('team') async team(@Param('guildId') id: string) {
    const [players, loot, roster] = await Promise.all([
      this.db.query(
        'SELECT * FROM dkp_balance WHERE guild_id=$1 ORDER BY balance DESC',
        [id],
      ),
      this.db.query(
        'SELECT * FROM loot_awards WHERE guild_id=$1 ORDER BY created_at DESC LIMIT 100',
        [id],
      ),
      this.db.query(
        'SELECT r.tag,r.job,k.boss_name,k.window_start FROM raid_roster r JOIN kill_logs k ON k.id=r.log_id AND r.guild_id=k.guild_id WHERE r.guild_id=$1 AND k.closed_at IS NULL AND k.window_end>now() ORDER BY k.window_start',
        [id],
      ),
    ])
    return { players, loot, roster }
  }
  @Put('award') async award(
    @Param('guildId') id: string,
    @Body() data: Award,
    @Req() req: { user: { sub: string } },
  ) {
    await this.db.transaction(async (em) => {
      await em.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        'dkp:' + id,
      ])
      const [existing] = await em.query(
        'SELECT * FROM loot_awards WHERE guild_id=$1 AND request_id=$2',
        [id, data.request],
      )
      if (existing) {
        if (
          existing.user_id !== data.user ||
          existing.cost !== data.cost ||
          existing.item !== data.item
        )
          throw new BadRequestException()
        return
      }
      const [account] = await em.query(
        'SELECT balance FROM dkp_balance WHERE guild_id=$1 AND user_id=$2',
        [id, data.user],
      )
      if (!account || Number(account.balance) < data.cost || !data.item.trim())
        throw new BadRequestException('Check balance and item')
      await em.query(
        'INSERT INTO loot_awards(guild_id,request_id,user_id,item,cost,actor) VALUES($1,$2,$3,$4,$5,$6)',
        [id, data.request, data.user, data.item, data.cost, req.user.sub],
      )
    })
    return this.team(id)
  }
}
