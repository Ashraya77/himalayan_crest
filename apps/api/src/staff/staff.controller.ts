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
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Roles, Session } from '@thallesp/nestjs-better-auth';
import type { createAuth } from '../auth/config/better-auth.config.js';
import { EmploymentType, StaffType } from '../generated/prisma/enums.js';
import {
  availabilityBody,
  createStaffBody,
  guideLoginBody,
  listStaffQuery,
  setStaffStatusBody,
  updateOwnStaffBody,
  updateStaffBody,
  type AvailabilityInput,
  type CreateStaffInput,
  type GuideLoginInput,
  type ListStaffInput,
  type StaffStatusInput,
  type UpdateOwnStaffInput,
  type UpdateStaffInput,
} from './dto/staff.dto.js';
import { TrustedOriginGuard } from '../auth/guards/trusted-origin.guard.js';
import {
  ApiZodBody,
  ZodValidation,
} from '../common/validation/zod-validation.js';
import { StaffService } from './staff.service.js';

type UserSession = ReturnType<typeof createAuth>['$Infer']['Session'];

@ApiTags('Staff')
@ApiCookieAuth('session')
@Controller('staff')
@UseGuards(TrustedOriginGuard)
export class StaffController {
  constructor(private readonly staff: StaffService) {}

  @Post()
  @Roles(['admin'])
  @ApiOperation({ summary: 'Create a staff profile' })
  @ApiZodBody(createStaffBody)
  create(@Body(new ZodValidation(createStaffBody)) input: CreateStaffInput) {
    return this.staff.create(input);
  }

  @Get()
  @Roles(['admin'])
  @ApiOperation({ summary: 'List staff profiles' })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'type', required: false, enum: StaffType })
  @ApiQuery({ name: 'employmentType', required: false, enum: EmploymentType })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  list(@Query(new ZodValidation(listStaffQuery)) query: ListStaffInput) {
    return this.staff.list(query);
  }

  @Get('me')
  @Roles(['guide'])
  @ApiOperation({ summary: 'Read your own guide profile' })
  getOwn(@Session() { user }: UserSession) {
    return this.staff.get({ userId: user.id });
  }

  @Patch('me')
  @Roles(['guide'])
  @ApiOperation({
    summary: 'Update your own guide contact and profile details',
  })
  @ApiZodBody(updateOwnStaffBody)
  updateOwn(
    @Session() { user }: UserSession,
    @Body(new ZodValidation(updateOwnStaffBody)) input: UpdateOwnStaffInput,
  ) {
    return this.staff.updateOwn(user.id, input);
  }

  @Get('me/availability')
  @Roles(['guide'])
  @ApiOperation({ summary: 'List your own unavailable periods' })
  listOwnAvailability(@Session() { user }: UserSession) {
    return this.staff.listAvailability({ userId: user.id });
  }

  @Post('me/availability')
  @Roles(['guide'])
  @ApiOperation({ summary: 'Add your own unavailable period' })
  @ApiZodBody(availabilityBody)
  addOwnAvailability(
    @Session() { user }: UserSession,
    @Body(new ZodValidation(availabilityBody)) input: AvailabilityInput,
  ) {
    return this.staff.addAvailability({ userId: user.id }, input);
  }

  @Delete('me/availability/:availabilityId')
  @HttpCode(204)
  @Roles(['guide'])
  @ApiOperation({ summary: 'Remove your own unavailable period' })
  removeOwnAvailability(
    @Session() { user }: UserSession,
    @Param('availabilityId', ParseUUIDPipe) availabilityId: string,
  ) {
    return this.staff.removeAvailability({ userId: user.id }, availabilityId);
  }

  @Get(':id')
  @Roles(['admin'])
  @ApiOperation({ summary: 'Read a staff profile' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.staff.get({ id });
  }

  @Patch(':id')
  @Roles(['admin'])
  @ApiOperation({ summary: 'Update a staff profile' })
  @ApiZodBody(updateStaffBody)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(updateStaffBody)) input: UpdateStaffInput,
  ) {
    return this.staff.update(id, input);
  }

  @Patch(':id/status')
  @Roles(['admin'])
  @ApiOperation({ summary: 'Activate or deactivate a staff profile' })
  @ApiZodBody(setStaffStatusBody)
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(setStaffStatusBody)) input: StaffStatusInput,
    @Session() { session }: UserSession,
  ) {
    return this.staff.setStatus(id, input.isActive, session);
  }

  @Post(':id/guide-login')
  @Header('Cache-Control', 'no-store')
  @Roles(['admin'])
  @ApiOperation({ summary: 'Provision or link a guide login' })
  @ApiZodBody(guideLoginBody)
  setGuideLogin(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(guideLoginBody)) input: GuideLoginInput,
    @Session() { session }: UserSession,
  ) {
    return this.staff.setGuideLogin(id, input, session);
  }

  @Get(':id/availability')
  @Roles(['admin'])
  @ApiOperation({ summary: 'List a staff member’s unavailable periods' })
  listAvailability(@Param('id', ParseUUIDPipe) id: string) {
    return this.staff.listAvailability({ id });
  }

  @Post(':id/availability')
  @Roles(['admin'])
  @ApiOperation({ summary: 'Add a staff member’s unavailable period' })
  @ApiZodBody(availabilityBody)
  addAvailability(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(availabilityBody)) input: AvailabilityInput,
  ) {
    return this.staff.addAvailability({ id }, input);
  }

  @Delete(':id/availability/:availabilityId')
  @HttpCode(204)
  @Roles(['admin'])
  @ApiOperation({ summary: 'Remove a staff member’s unavailable period' })
  removeAvailability(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('availabilityId', ParseUUIDPipe) availabilityId: string,
  ) {
    return this.staff.removeAvailability({ id }, availabilityId);
  }
}
