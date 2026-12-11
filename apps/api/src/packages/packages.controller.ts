import {
  applyDecorators,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { AllowAnonymous, Roles } from '@thallesp/nestjs-better-auth';
import { TrustedOriginGuard } from '../auth/guards/trusted-origin.guard.js';
import { slugInput } from '../common/validation/catalog.dto.js';
import {
  ApiZodBody,
  ZodValidation,
} from '../common/validation/zod-validation.js';
import {
  Difficulty,
  PackageStatus,
  PackageType,
} from '../generated/prisma/enums.js';
import {
  createDayBody,
  createImageBody,
  reorderBody,
  replacementItineraryBody,
  updateDayBody,
  updateImageBody,
  type CreateDayInput,
  type CreateImageInput,
  type ReorderInput,
  type ReplaceItineraryInput,
  type UpdateDayInput,
  type UpdateImageInput,
} from './dto/package-content.dto.js';
import {
  adminPackagesQuery,
  createPackageBody,
  packageFeaturedBody,
  packageStatusBody,
  publicPackagesQuery,
  updatePackageBody,
  type AdminPackagesInput,
  type CreatePackageInput,
  type PublicPackagesInput,
  type UpdatePackageInput,
} from './dto/package.dto.js';
import { PackagesService } from './packages.service.js';
import { PackageContentService } from './services/package-content.service.js';

function ApiPackageQuery() {
  return applyDecorators(
    ApiQuery({ name: 'offset', required: false, type: Number }),
    ApiQuery({ name: 'limit', required: false, type: Number }),
    ApiQuery({ name: 'search', required: false, type: String }),
    ApiQuery({ name: 'type', required: false, enum: PackageType }),
    ApiQuery({ name: 'difficulty', required: false, enum: Difficulty }),
    ApiQuery({ name: 'minDurationDays', required: false, type: Number }),
    ApiQuery({ name: 'maxDurationDays', required: false, type: Number }),
    ApiQuery({
      name: 'sortBy',
      required: false,
      enum: ['title', 'durationDays', 'createdAt', 'publishedAt'],
    }),
    ApiQuery({ name: 'direction', required: false, enum: ['asc', 'desc'] }),
  );
}

@ApiTags('Public catalog')
@AllowAnonymous()
@Controller('packages')
export class PublicPackagesController {
  constructor(private readonly packages: PackagesService) {}

  @Get()
  @ApiOperation({ summary: 'List published packages' })
  @ApiPackageQuery()
  @ApiQuery({
    name: 'destination',
    required: false,
    type: String,
    description: 'Destination slug',
  })
  list(
    @Query(new ZodValidation(publicPackagesQuery)) query: PublicPackagesInput,
  ) {
    return this.packages.list(query, true);
  }

  @Get('featured')
  @ApiOperation({ summary: 'List featured published packages' })
  @ApiPackageQuery()
  @ApiQuery({
    name: 'destination',
    required: false,
    type: String,
    description: 'Destination slug',
  })
  featured(
    @Query(new ZodValidation(publicPackagesQuery)) query: PublicPackagesInput,
  ) {
    return this.packages.list(query, true, true);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Read a published package, itinerary and gallery' })
  get(@Param('slug', new ZodValidation(slugInput)) slug: string) {
    return this.packages.getPublic(slug);
  }
}

@ApiTags('Admin packages')
@ApiCookieAuth('session')
@Roles(['admin'])
@UseGuards(TrustedOriginGuard)
@Controller('admin/packages')
export class PackagesController {
  constructor(
    private readonly packages: PackagesService,
    private readonly content: PackageContentService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a draft package' })
  @ApiZodBody(createPackageBody)
  create(
    @Body(new ZodValidation(createPackageBody)) input: CreatePackageInput,
  ) {
    return this.packages.create(input);
  }

  @Get()
  @ApiOperation({ summary: 'List packages of any status' })
  @ApiPackageQuery()
  @ApiQuery({ name: 'destinationId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: PackageStatus })
  @ApiQuery({ name: 'isFeatured', required: false, type: Boolean })
  list(
    @Query(new ZodValidation(adminPackagesQuery)) query: AdminPackagesInput,
  ) {
    return this.packages.list(query, false);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Read a package by ID' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.packages.get(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update package details' })
  @ApiZodBody(updatePackageBody)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(updatePackageBody)) input: UpdatePackageInput,
  ) {
    return this.packages.update(id, input);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Publish, unpublish or archive a package' })
  @ApiZodBody(packageStatusBody)
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(packageStatusBody))
    input: { status: PackageStatus },
  ) {
    return this.packages.setStatus(id, input.status);
  }

  @Patch(':id/featured')
  @ApiOperation({ summary: 'Set the featured flag' })
  @ApiZodBody(packageFeaturedBody)
  setFeatured(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(packageFeaturedBody))
    input: { isFeatured: boolean },
  ) {
    return this.packages.setFeatured(id, input.isFeatured);
  }

  @Get(':id/itinerary')
  @ApiOperation({ summary: 'List itinerary days in order' })
  listDays(@Param('id', ParseUUIDPipe) id: string) {
    return this.content.listDays(id);
  }

  @Post(':id/itinerary')
  @ApiOperation({ summary: 'Add an itinerary day to a draft' })
  @ApiZodBody(createDayBody)
  addDay(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(createDayBody)) input: CreateDayInput,
  ) {
    return this.content.addDay(id, input);
  }

  @Put(':id/itinerary')
  @ApiOperation({ summary: 'Replace the complete itinerary atomically' })
  @ApiZodBody(replacementItineraryBody)
  replaceDays(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(replacementItineraryBody))
    input: ReplaceItineraryInput,
  ) {
    return this.content.replaceDays(id, input.days);
  }

  @Patch(':id/itinerary/order')
  @ApiOperation({ summary: 'Reorder all itinerary days by ID' })
  @ApiZodBody(reorderBody)
  reorderDays(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(reorderBody)) input: ReorderInput,
  ) {
    return this.content.reorderDays(id, input.ids);
  }

  @Patch(':id/itinerary/:dayId')
  @ApiOperation({ summary: 'Update an itinerary day' })
  @ApiZodBody(updateDayBody)
  updateDay(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('dayId', ParseUUIDPipe) dayId: string,
    @Body(new ZodValidation(updateDayBody)) input: UpdateDayInput,
  ) {
    return this.content.updateDay(id, dayId, input);
  }

  @Delete(':id/itinerary/:dayId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove an itinerary day from a draft' })
  removeDay(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('dayId', ParseUUIDPipe) dayId: string,
  ) {
    return this.content.removeDay(id, dayId);
  }

  @Get(':id/images')
  @ApiOperation({ summary: 'List gallery images in order' })
  listImages(@Param('id', ParseUUIDPipe) id: string) {
    return this.content.listImages(id);
  }

  @Post(':id/images')
  @ApiOperation({ summary: 'Add an image URL to the gallery' })
  @ApiZodBody(createImageBody)
  addImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(createImageBody)) input: CreateImageInput,
  ) {
    return this.content.addImage(id, input);
  }

  @Patch(':id/images/order')
  @ApiOperation({ summary: 'Reorder all gallery images by ID' })
  @ApiZodBody(reorderBody)
  reorderImages(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(reorderBody)) input: ReorderInput,
  ) {
    return this.content.reorderImages(id, input.ids);
  }

  @Patch(':id/images/:imageId')
  @ApiOperation({ summary: 'Update an image reference or metadata' })
  @ApiZodBody(updateImageBody)
  updateImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
    @Body(new ZodValidation(updateImageBody)) input: UpdateImageInput,
  ) {
    return this.content.updateImage(id, imageId, input);
  }

  @Delete(':id/images/:imageId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a gallery image reference' })
  removeImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ) {
    return this.content.removeImage(id, imageId);
  }
}
