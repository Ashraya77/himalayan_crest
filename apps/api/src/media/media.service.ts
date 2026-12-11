import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { access, mkdir, open, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  StreamableFile,
} from '@nestjs/common';
import sharp from 'sharp';
import { AUTH_DATABASE } from '../auth/providers/auth-database.provider.js';
import {
  Prisma,
  PrismaClient,
  type Media,
} from '../generated/prisma/client.js';
import { mediaConfig } from './media.config.js';
import { mediaUrl } from './media-reference.js';

function view(row: Media) {
  const {
    id,
    originalFilename,
    mimeType,
    sizeBytes,
    width,
    height,
    altText,
    caption,
    createdAt,
    updatedAt,
  } = row;
  return {
    id,
    originalFilename,
    mimeType,
    sizeBytes,
    width,
    height,
    altText,
    caption,
    createdAt,
    updatedAt,
    url: mediaUrl(id),
  };
}

function detectedFormat(data: Buffer) {
  if (data.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return 'jpeg';
  if (
    data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return 'png';
  if (
    data.toString('ascii', 0, 4) === 'RIFF' &&
    data.toString('ascii', 8, 12) === 'WEBP'
  )
    return 'webp';
  throw new BadRequestException('Upload a JPEG, PNG or WebP image.');
}

@Injectable()
export class MediaService {
  private readonly config = mediaConfig();
  private readonly logger = new Logger(MediaService.name);
  private processing = 0;
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  async checkStorage() {
    await mkdir(this.config.directory, { recursive: true, mode: 0o700 });
    await access(
      this.config.directory,
      constants.R_OK | constants.W_OK | constants.X_OK,
    );
  }

  async upload(
    file: { buffer: Buffer; originalname: string } | undefined,
    uploadedById: string,
  ) {
    if (!file?.buffer.length)
      throw new BadRequestException('An image file is required.');
    if (file.buffer.length > this.config.maxBytes)
      throw new PayloadTooLargeException();
    if (
      !file.originalname ||
      file.originalname.length > 255 ||
      /[\\/]/.test(file.originalname) ||
      Array.from(file.originalname).some(
        (char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127,
      ) ||
      file.originalname === '.' ||
      file.originalname === '..'
    )
      throw new BadRequestException('Invalid image filename.');
    const format = detectedFormat(file.buffer);
    if (this.processing >= 2)
      throw new ConflictException('Image processing is busy. Retry shortly.');
    this.processing++;
    let output: Awaited<ReturnType<typeof encode>>;
    try {
      output = await encode(file.buffer, format, this.config);
    } finally {
      this.processing--;
    }
    if (output.data.length > this.config.maxBytes)
      throw new PayloadTooLargeException(
        'Encoded image exceeds the size limit.',
      );
    const storageKey = randomUUID() + '.' + format;
    const path = join(this.config.directory, storageKey);
    await this.checkStorage();
    try {
      await writeFile(path, output.data, {
        flag: 'wx',
        mode: 0o600,
        flush: true,
      });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST')
        await this.cleanup(path);
      throw error;
    }
    try {
      const media = await this.db.media.create({
        data: {
          originalFilename: file.originalname,
          storageKey,
          uploadedById,
          mimeType: 'image/' + format,
          sizeBytes: output.data.length,
          width: output.info.width,
          height: output.info.height,
        },
      });
      return { media: view(media) };
    } catch (error) {
      // If the database reply was lost after commit, retain the published file.
      const persisted = await this.db.media
        .findUnique({ where: { storageKey }, select: { id: true } })
        .catch(() => undefined);
      if (persisted === null) await this.cleanup(path);
      throw error;
    }
  }

  async list({
    search,
    offset,
    limit,
  }: {
    search?: string;
    offset: number;
    limit: number;
  }) {
    const where = search
      ? {
          OR: [
            { originalFilename: { contains: search } },
            { altText: { contains: search } },
            { caption: { contains: search } },
          ],
        }
      : {};
    const [items, total] = await this.db.$transaction(
      [
        this.db.media.findMany({
          where,
          skip: offset,
          take: limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        }),
        this.db.media.count({ where }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    return { media: items.map(view), total, offset, limit };
  }

  async get(id: string) {
    return { media: view(await this.requireMedia(id)) };
  }

  async update(
    id: string,
    data: { altText?: string | null; caption?: string | null },
  ) {
    try {
      return {
        media: view(await this.db.media.update({ where: { id }, data })),
      };
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  async remove(id: string) {
    try {
      const row = await this.db.media.delete({ where: { id } });
      await this.cleanup(this.path(row.storageKey));
    } catch (error) {
      this.handleWriteError(error);
    }
  }

  async stream(id: string) {
    const row = await this.requireMedia(id);
    try {
      const file = await open(
        this.path(row.storageKey),
        constants.O_RDONLY | constants.O_NOFOLLOW,
      );
      return new StreamableFile(file.createReadStream(), {
        type: row.mimeType,
        length: row.sizeBytes,
        disposition: 'inline',
      });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT')
        throw new NotFoundException('Media file not found.');
      throw error;
    }
  }

  private async requireMedia(id: string) {
    const row = await this.db.media.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Media not found.');
    return row;
  }

  private path(key: string) {
    if (!/^[0-9a-f-]{36}\.(jpeg|png|webp)$/.test(key))
      throw new NotFoundException('Media file not found.');
    return join(this.config.directory, key);
  }

  private async cleanup(path: string) {
    await rm(path, { force: true }).catch(() =>
      this.logger.error('An unreferenced media file needs cleanup.'),
    );
  }

  private handleWriteError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025')
        throw new NotFoundException('Media not found.');
      if (error.code === 'P2003')
        throw new ConflictException(
          'Media is referenced by catalog or content records.',
        );
    }
    throw error;
  }
}

async function encode(
  data: Buffer,
  format: 'jpeg' | 'png' | 'webp',
  limits: ReturnType<typeof mediaConfig>,
) {
  try {
    const image = sharp(data, {
      limitInputPixels: limits.maxPixels,
      failOn: 'warning',
      sequentialRead: true,
    });
    const meta = await image.metadata();
    if (
      meta.format !== format ||
      !meta.width ||
      !meta.height ||
      (meta.pages ?? 1) > 1 ||
      Math.max(meta.width, meta.height) > limits.maxDimension
    )
      throw new Error('Invalid image dimensions or format.');
    return await image
      .rotate()
      .toFormat(format, { quality: 90 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new BadRequestException(
      'Image is invalid, animated or beyond the configured dimensions.',
    );
  }
}
