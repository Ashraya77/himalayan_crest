import {
  Controller,
  Get,
  Header,
  Inject,
  Module,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { AUTH_DATABASE } from '../auth/providers/auth-database.provider.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { MediaModule } from '../media/media.module.js';
import { MediaService } from '../media/media.service.js';

@ApiTags('Health')
@AllowAnonymous()
@Controller('health')
export class HealthController {
  constructor(
    @Inject(AUTH_DATABASE) private readonly db: PrismaClient,
    private readonly media: MediaService,
  ) {}

  @Get('live')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ schema: { example: { status: 'ok' } } })
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ schema: { example: { status: 'ok' } } })
  @ApiServiceUnavailableResponse({
    description: 'A required dependency is unavailable',
  })
  async ready() {
    try {
      await Promise.all([
        this.db.$transaction(
          async (tx) => {
            await tx.$queryRaw`SELECT 1`;
          },
          { maxWait: 1000, timeout: 2000 },
        ),
        this.media.checkStorage(),
      ]);
    } catch {
      throw new ServiceUnavailableException({ status: 'unavailable' });
    }
    return { status: 'ok' };
  }
}

@Module({ imports: [MediaModule], controllers: [HealthController] })
export class SystemModule {}
