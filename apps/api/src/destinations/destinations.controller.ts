import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import {
  ApiZodBody,
  ZodValidation,
} from '../common/validation/zod-validation.js';
import { DestinationsService } from './destinations.service.js';
import {
  adminDestinationsQuery,
  createDestinationBody,
  destinationStatusBody,
  publicDestinationsQuery,
  updateDestinationBody,
  type CreateDestinationInput,
  type DestinationStatusInput,
  type ListDestinationsInput,
  type UpdateDestinationInput,
} from './dto/destination.dto.js';

function ApiDestinationQuery() {
  return (
    target: object,
    key: string | symbol,
    descriptor: PropertyDescriptor,
  ) => {
    for (const options of [
      { name: 'offset', type: Number },
      { name: 'limit', type: Number },
      { name: 'search', type: String },
      { name: 'sortBy', enum: ['name', 'createdAt'] },
      { name: 'direction', enum: ['asc', 'desc'] },
    ]) {
      ApiQuery({ ...options, required: false })(target, key, descriptor);
    }
  };
}

@ApiTags('Public catalog')
@AllowAnonymous()
@Controller('destinations')
export class PublicDestinationsController {
  constructor(private readonly destinations: DestinationsService) {}

  @Get()
  @ApiOperation({ summary: 'List active destinations' })
  @ApiDestinationQuery()
  list(
    @Query(new ZodValidation(publicDestinationsQuery))
    query: ListDestinationsInput,
  ) {
    return this.destinations.list(query, true);
  }
}

@ApiTags('Admin destinations')
@ApiCookieAuth('session')
@Roles(['admin'])
@UseGuards(TrustedOriginGuard)
@Controller('admin/destinations')
export class DestinationsController {
  constructor(private readonly destinations: DestinationsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a destination' })
  @ApiZodBody(createDestinationBody)
  create(
    @Body(new ZodValidation(createDestinationBody))
    input: CreateDestinationInput,
  ) {
    return this.destinations.create(input);
  }

  @Get()
  @ApiOperation({ summary: 'List destinations' })
  @ApiDestinationQuery()
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  list(
    @Query(new ZodValidation(adminDestinationsQuery))
    query: ListDestinationsInput,
  ) {
    return this.destinations.list(query, false);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Read a destination' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.destinations.get(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a destination' })
  @ApiZodBody(updateDestinationBody)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(updateDestinationBody))
    input: UpdateDestinationInput,
  ) {
    return this.destinations.update(id, input);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Activate or deactivate a destination' })
  @ApiZodBody(destinationStatusBody)
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(destinationStatusBody))
    input: DestinationStatusInput,
  ) {
    return this.destinations.update(id, input);
  }
}
