import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { Session } from '@thallesp/nestjs-better-auth';
import type { createAuth } from '../auth/config/better-auth.config.js';
import {
  AdminReservationRoutes,
  ApiReservationPage,
} from '../common/reservation-http.js';
import {
  ApiZodBody,
  ZodValidation,
} from '../common/validation/zod-validation.js';
import {
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
} from '../generated/prisma/enums.js';
import { TripsService } from '../trips/trips.service.js';
import {
  adminIncidentBody,
  editPermitBody,
  editTaskBody,
  incidentQuery,
  operationsPage,
  permitBody,
  reasonBody,
  taskBody,
  type IncidentInput,
  type IncidentQuery,
  type OperationsPage,
  type PermitEdit,
  type PermitInput,
  type TaskEdit,
  type TaskInput,
} from './dto/operations.dto.js';
import { ChecklistService } from './services/checklist.service.js';
import { PermitsService } from './services/permits.service.js';
import { TripReportsService } from './services/trip-reports.service.js';

type UserSession = ReturnType<typeof createAuth>['$Infer']['Session'];

@ApiTags('Trip operations')
@AdminReservationRoutes()
@Controller('admin/operations')
export class OperationsController {
  constructor(
    private readonly trips: TripsService,
    private readonly checklist: ChecklistService,
    private readonly permits: PermitsService,
    private readonly reports: TripReportsService,
  ) {}

  @Get('trips/:tripId/readiness')
  readiness(@Param('tripId', ParseUUIDPipe) tripId: string) {
    return this.trips.departureReadiness(tripId);
  }

  @Post('trips/:tripId/checklist/initialize')
  @HttpCode(200)
  initialize(@Param('tripId', ParseUUIDPipe) tripId: string) {
    return this.checklist.initialize(tripId);
  }

  @Get('trips/:tripId/tasks')
  tasks(@Param('tripId', ParseUUIDPipe) tripId: string) {
    return this.checklist.list(tripId);
  }

  @Post('trips/:tripId/tasks')
  @ApiZodBody(taskBody)
  task(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Body(new ZodValidation(taskBody)) input: TaskInput,
  ) {
    return this.checklist.create(tripId, input);
  }

  @Patch('trips/:tripId/tasks/:id')
  @ApiZodBody(editTaskBody)
  editTask(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(editTaskBody)) input: TaskEdit,
  ) {
    return this.checklist.edit(tripId, id, input);
  }

  @Post('trips/:tripId/tasks/:id/complete')
  @HttpCode(200)
  complete(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
  ) {
    return this.checklist.changeStatus(tripId, id, user.id, 'complete');
  }

  @Post('trips/:tripId/tasks/:id/not-applicable')
  @HttpCode(200)
  @ApiZodBody(reasonBody)
  exempt(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(reasonBody)) { reason }: { reason: string },
  ) {
    return this.checklist.changeStatus(tripId, id, user.id, 'exempt', reason);
  }

  @Post('trips/:tripId/tasks/:id/reopen')
  @HttpCode(200)
  reopen(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
  ) {
    return this.checklist.changeStatus(tripId, id, user.id, 'reopen');
  }

  @Get('trips/:tripId/permits')
  listPermits(@Param('tripId', ParseUUIDPipe) tripId: string) {
    return this.permits.list(tripId);
  }

  @Post('trips/:tripId/permits')
  @ApiZodBody(permitBody)
  createPermit(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Body(new ZodValidation(permitBody)) input: PermitInput,
  ) {
    return this.permits.create(tripId, input);
  }

  @Patch('trips/:tripId/permits/:id')
  @ApiZodBody(editPermitBody)
  editPermit(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(editPermitBody)) input: PermitEdit,
  ) {
    return this.permits.update(tripId, id, input);
  }

  @Get('trips/:tripId/updates')
  @ApiReservationPage(false)
  updates(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Query(new ZodValidation(operationsPage)) page: OperationsPage,
  ) {
    return this.reports.updates(tripId, page);
  }

  @Post('trips/:tripId/incidents')
  @ApiZodBody(adminIncidentBody)
  reportIncident(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(adminIncidentBody)) input: IncidentInput,
  ) {
    return this.reports.reportIncident(tripId, user.id, input);
  }

  @Get('incidents')
  @ApiReservationPage(false)
  @ApiQuery({ name: 'tripId', required: false })
  @ApiQuery({ name: 'severity', required: false, enum: IncidentSeverity })
  @ApiQuery({ name: 'status', required: false, enum: IncidentStatus })
  @ApiQuery({ name: 'category', required: false, enum: IncidentCategory })
  incidents(@Query(new ZodValidation(incidentQuery)) query: IncidentQuery) {
    return this.reports.incidents(query);
  }

  @Get('incidents/:id')
  incident(@Param('id', ParseUUIDPipe) id: string) {
    return this.reports.getIncident(id);
  }

  @Post('incidents/:id/resolve')
  @HttpCode(200)
  @ApiZodBody(reasonBody)
  resolve(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(reasonBody)) { reason }: { reason: string },
  ) {
    return this.reports.resolve(id, user.id, reason);
  }
}
