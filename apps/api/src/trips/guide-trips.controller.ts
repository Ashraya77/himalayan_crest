import {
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
import { ZodValidation } from '../common/validation/zod-validation.js';
import {
  guideAssignmentQuery,
  type GuideAssignmentInput,
} from './dto/trip.dto.js';
import { GuideTripsService } from './services/guide-trips.service.js';

type UserSession = ReturnType<typeof createAuth>['$Infer']['Session'];

@ApiTags('Guide trips')
@ApiCookieAuth('session')
@Roles(['guide'])
@UseGuards(TrustedOriginGuard)
@Controller('guide')
export class GuideTripsController {
  constructor(private readonly trips: GuideTripsService) {}

  @Get('assignments')
  @Header('Cache-Control', 'no-store')
  @ApiReservationPage(false)
  @ApiQuery({
    name: 'period',
    required: false,
    enum: ['upcoming', 'current', 'historical'],
  })
  list(
    @Session() { user }: UserSession,
    @Query(new ZodValidation(guideAssignmentQuery)) query: GuideAssignmentInput,
  ) {
    return this.trips.list(user.id, query);
  }

  @Post('assignments/:id/accept')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  accept(
    @Session() { user }: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.trips.accept(user.id, id);
  }

  @Get('assignments/:id/compensation')
  @Header('Cache-Control', 'no-store')
  compensation(
    @Session() { user }: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.trips.compensation(user.id, id);
  }

  @Get('trips/:id')
  @Header('Cache-Control', 'no-store')
  detail(
    @Session() { user }: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.trips.detail(user.id, id);
  }

  @Get('trips/:id/itinerary')
  @Header('Cache-Control', 'no-store')
  itinerary(
    @Session() { user }: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.trips.itinerary(user.id, id);
  }

  @Get('trips/:id/manifest')
  @Header('Cache-Control', 'no-store')
  manifest(
    @Session() { user }: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.trips.manifest(user.id, id);
  }
}
