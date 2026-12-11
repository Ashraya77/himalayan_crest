import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Roles, Session } from '@thallesp/nestjs-better-auth';
import type { createAuth } from '../auth/config/better-auth.config.js';
import { TrustedOriginGuard } from '../auth/guards/trusted-origin.guard.js';
import { ApiReservationPage } from '../common/reservation-http.js';
import {
  ApiZodBody,
  ZodValidation,
} from '../common/validation/zod-validation.js';
import {
  guideIncidentBody,
  incidentQuery,
  operationsPage,
  reportUpdateBody,
  type GuideIncidentInput,
  type IncidentQuery,
  type OperationsPage,
  type UpdateInput,
} from './dto/operations.dto.js';
import { OperationsService } from './operations.service.js';
import { ChecklistService } from './services/checklist.service.js';
import { TripReportsService } from './services/trip-reports.service.js';

type UserSession = ReturnType<typeof createAuth>['$Infer']['Session'];
const ownIncidentQuery = incidentQuery.pick({
  tripId: true,
  offset: true,
  limit: true,
});

@ApiTags('Guide operations')
@ApiCookieAuth('session')
@Roles(['guide'])
@UseGuards(TrustedOriginGuard)
@Controller('guide/operations')
export class GuideOperationsController {
  constructor(
    private readonly operations: OperationsService,
    private readonly checklist: ChecklistService,
    private readonly reports: TripReportsService,
  ) {}

  @Get('trips/:tripId/overview')
  @Header('Cache-Control', 'no-store')
  overview(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Session() { user }: UserSession,
  ) {
    return this.operations.overview(tripId, user.id);
  }

  @Get('trips/:tripId/tasks')
  @Header('Cache-Control', 'no-store')
  tasks(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Session() { user }: UserSession,
  ) {
    return this.operations.guideTasks(tripId, user.id);
  }

  @Post('trips/:tripId/tasks/:id/complete')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  complete(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
  ) {
    return this.checklist.changeStatus(
      tripId,
      id,
      user.id,
      'complete',
      undefined,
      true,
    );
  }

  @Get('trips/:tripId/permits')
  @Header('Cache-Control', 'no-store')
  permits(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Session() { user }: UserSession,
  ) {
    return this.operations.guidePermits(tripId, user.id);
  }

  @Post('trips/:tripId/updates')
  @Header('Cache-Control', 'no-store')
  @ApiZodBody(reportUpdateBody)
  submitUpdate(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(reportUpdateBody)) input: UpdateInput,
  ) {
    return this.reports.submitUpdate(tripId, user.id, input);
  }

  @Get('trips/:tripId/updates')
  @Header('Cache-Control', 'no-store')
  @ApiReservationPage(false)
  updates(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Session() { user }: UserSession,
    @Query(new ZodValidation(operationsPage)) page: OperationsPage,
  ) {
    return this.reports.updates(tripId, page, user.id);
  }

  @Post('trips/:tripId/incidents')
  @Header('Cache-Control', 'no-store')
  @ApiZodBody(guideIncidentBody)
  reportIncident(
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(guideIncidentBody)) input: GuideIncidentInput,
  ) {
    return this.reports.reportIncident(tripId, user.id, input, true);
  }

  @Get('incidents')
  @Header('Cache-Control', 'no-store')
  @ApiReservationPage(false)
  @ApiQuery({ name: 'tripId', required: false })
  incidents(
    @Session() { user }: UserSession,
    @Query(new ZodValidation(ownIncidentQuery)) query: IncidentQuery,
  ) {
    return this.reports.incidents(query, user.id);
  }

  @Get('incidents/:id')
  @Header('Cache-Control', 'no-store')
  incident(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
  ) {
    return this.reports.getIncident(id, user.id);
  }
}
