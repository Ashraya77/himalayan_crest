import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { AllowAnonymous, Session } from '@thallesp/nestjs-better-auth';
import { z } from 'zod';
import type { createAuth } from '../auth/config/better-auth.config.js';
import {
  AdminReservationRoutes,
  ApiReservationPage,
} from '../common/reservation-http.js';
import { paginationFields } from '../common/validation/catalog.dto.js';
import {
  ApiZodBody,
  ZodValidation,
} from '../common/validation/zod-validation.js';
import { MediaService } from './media.service.js';

const page = z.strictObject(paginationFields);
const metadata = z
  .strictObject({
    altText: z.string().trim().max(250).nullable().optional(),
    caption: z.string().trim().max(500).nullable().optional(),
  })
  .refine(
    (body) => Object.keys(body).length > 0,
    'Provide metadata to update.',
  );
type UserSession = ReturnType<typeof createAuth>['$Infer']['Session'];

@ApiTags('Media admin')
@AdminReservationRoutes()
@Controller('admin/media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  upload(
    @UploadedFile() file: { buffer: Buffer; originalname: string } | undefined,
    @Session() { user }: UserSession,
  ) {
    return this.media.upload(file, user.id);
  }

  @Get()
  @ApiReservationPage()
  list(@Query(new ZodValidation(page)) query: z.infer<typeof page>) {
    return this.media.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.media.get(id);
  }

  @Patch(':id')
  @ApiZodBody(metadata)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(metadata)) data: z.infer<typeof metadata>,
  ) {
    return this.media.update(id, data);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.media.remove(id);
  }
}

@ApiTags('Public media')
@AllowAnonymous()
@Controller('media')
export class PublicMediaController {
  constructor(private readonly media: MediaService) {}

  @Get(':id/file')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'public, max-age=300')
  @Header('Content-Security-Policy', "default-src 'none'; sandbox")
  file(@Param('id', ParseUUIDPipe) id: string) {
    return this.media.stream(id);
  }
}
