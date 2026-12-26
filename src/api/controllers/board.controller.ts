import {
  Controller,
  Get,
  Param,
  NotFoundException,
  Header,
} from '@nestjs/common'
import { BossService } from '../../boss/boss.service'
import { DataSource } from 'typeorm'
@Controller('api/board')
export class BoardController {
  constructor(
    private db: DataSource,
    private bosses: BossService,
  ) {}
  @Get(':token') @Header('Cache-Control', 'no-store') async board(
    @Param('token') token: string,
  ) {
    if (!/^[a-f0-9]{64}$/.test(token)) throw new NotFoundException()
    const [row] = await this.db.query(
      'SELECT guild_id FROM public_boards WHERE token=$1',
      [token],
    )
    if (!row) throw new NotFoundException()
    return (await this.bosses.getGuildBossPool(row.guild_id)).map(
      ({ bossName, displayName, category, type, log }) => ({
        bossName,
        displayName,
        type,
        category,
        log: log && { windowStart: log.windowStart, windowEnd: log.windowEnd },
      }),
    )
  }
}
