import { SendNotificationDto } from '../dto'
import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Req,
  ForbiddenException,
  Logger,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

import { SessionAuthGuard } from '../guards/session-auth.guard'
import { SessionIdentity } from '../auth/session.service'
import { NotificationService } from '../notifications/notification.service'

@Controller('api/notifications')
@UseGuards(SessionAuthGuard)
export class NotificationsController {
  private readonly logger = new Logger(NotificationsController.name)

  constructor(
    private readonly notificationService: NotificationService,
    private readonly cfg: ConfigService,
  ) {}

  private checkBotOwner(user: SessionIdentity) {
    const ownerIds = (this.cfg.get('BOT_OWNER_IDS', '') as string)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (!ownerIds.includes(user.sub)) {
      throw new ForbiddenException('Only bot owners can send notifications')
    }
  }

  /** Отправить уведомление (только bot owner) */
  @Post()
  async send(@Body() body: SendNotificationDto, @Req() req: any) {
    const user: SessionIdentity = req.user
    this.checkBotOwner(user)

    const result = await this.notificationService.send({
      title: body.title,
      message: body.message,
      type: body.type || 'info',
      sentById: user.sub,
      sentByTag: user.username,
      guildIds: body.guildIds,
      userIds: body.userIds,
    })

    return { success: true, guildsReached: result.guildsReached, id: result.id }
  }

  /** История уведомлений (только bot owner) */
  @Get()
  async getRecent(@Req() req: any) {
    const user: SessionIdentity = req.user
    this.checkBotOwner(user)
    return this.notificationService.getRecent(30)
  }
}
