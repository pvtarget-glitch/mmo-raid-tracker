import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common'
import { Request, Response } from 'express'
import { redactText } from './redact'

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp()
    const response = ctx.getResponse<Response>()
    const request = ctx.getRequest<Request>()

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR

    const message =
      exception instanceof HttpException
        ? exception.message
        : 'Internal server error'

    const requestPath = redactText(request.route?.path || '[unmatched route]', 180)
    console.error(
      `[HttpExceptionFilter] ${status} ${request.method} ${requestPath}`,
      {
        message: redactText(message),
        stack: exception instanceof Error ? redactText(exception.stack) : undefined,
      },
    )

    response.status(status).json({
      statusCode: status,
      message: redactText(message),
      path: requestPath,
    })
  }
}
