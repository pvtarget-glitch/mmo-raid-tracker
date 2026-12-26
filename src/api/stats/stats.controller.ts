import { BadRequestException } from '@nestjs/common'
import {
  Controller,
  Get,
  Query,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common'
import { SetupConfigService } from '../../setup/setup-config.service'
import { SessionAuthGuard } from '../guards/session-auth.guard'
import { SessionIdentity } from '../auth/session.service'
import { StatsService } from './stats.service'

@Controller('api/stats')
@UseGuards(SessionAuthGuard)
export class StatsController {
  constructor(
    private readonly statsService: StatsService,
    private readonly setup: SetupConfigService,
  ) {}

  private checkBotOwner(user: SessionIdentity) {
    const ownerIds = this.setup.ownerIds
    if (!ownerIds.includes(user.sub)) {
      throw new ForbiddenException('Only bot owners can access statistics')
    }
  }

  @Get('overview')
  async getOverview(@Req() req: any) {
    const user: SessionIdentity = req.user
    this.checkBotOwner(user)
    return this.statsService.getOverview()
  }

  @Get('chart-data')
  async getChartData(
    @Query('period') period?: '7d' | '30d' | '90d',
    @Req() req?: any,
  ) {
    const user: SessionIdentity = req.user
    this.checkBotOwner(user)
    if (period !== undefined && !['7d', '30d', '90d'].includes(period))
      throw new BadRequestException('Invalid period')
    return this.statsService.getChartData(period || '7d')
  }
}
