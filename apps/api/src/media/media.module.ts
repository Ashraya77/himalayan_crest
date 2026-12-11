import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { MediaController, PublicMediaController } from './media.controller.js';
import { mediaConfig } from './media.config.js';
import { MediaService } from './media.service.js';

@Module({
  imports: [
    MulterModule.registerAsync({
      useFactory: () => ({
        limits: {
          fileSize: mediaConfig().maxBytes,
          files: 1,
          fields: 0,
          parts: 2,
        },
        preservePath: true,
      }),
    }),
  ],
  controllers: [MediaController, PublicMediaController],
  providers: [MediaService],
  exports: [MediaService],
})
export class MediaModule {}
