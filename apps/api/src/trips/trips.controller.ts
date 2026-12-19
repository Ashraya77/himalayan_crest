import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  AdminReservationRoutes,
  ApiReservationPage,
} from '../common/reservation-http.js';
import {
  ApiZodBody,
  ZodValidation,
} from '../common/validation/zod-validation.js';
import {
  AssignmentRole,
  TripStatus,
  TripType,
} from '../generated/prisma/enums.js';
import {
  cancelTripBody,
  createAssignmentBody,
  createTripBody,
  eligibleStaffQuery,
  tripBookingBody,
  tripListQuery,
  updateAssignmentBody,
  updateTripBody,
  type CreateAssignmentInput,
  type CreateTripInput,
  type EligibleStaffInput,
  type TripListInput,
  type UpdateAssignmentInput,
  type UpdateTripInput,
} from './dto/trip.dto.js';
import { AssignmentsService } from './services/assignments.service.js';
import { TripsService } from './trips.service.js';

@ApiTags('Trips')
@AdminReservationRoutes()
@Controller('admin/trips')
export class TripsController {
  constructor(
    private readonly trips: TripsService,
    private readonly assignments: AssignmentsService,
  ) {}

  @Post()
  @ApiZodBody(createTripBody)
  create(@Body(new ZodValidation(createTripBody)) input: CreateTripInput) {
    return this.trips.create(input);
  }

  @Get()
  @ApiReservationPage()
  @ApiQuery({ name: 'period', required: false, enum: ['upcoming'] })
  @ApiQuery({ name: 'packageId', required: false, type: String })
  @ApiQuery({ name: 'staffMemberId', required: false, type: String })
  @ApiQuery({
    name: 'from',
    required: false,
    schema: { type: 'string', format: 'date' },
  })
  @ApiQuery({
    name: 'to',
    required: false,
    schema: { type: 'string', format: 'date' },
  })
  @ApiQuery({ name: 'type', required: false, enum: TripType })
  @ApiQuery({ name: 'status', required: false, enum: TripStatus })
  list(@Query(new ZodValidation(tripListQuery)) query: TripListInput) {
    return this.trips.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.trips.get(id);
  }

  @Patch(':id')
  @ApiZodBody(updateTripBody)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(updateTripBody)) input: UpdateTripInput,
  ) {
    return this.trips.update(id, input);
  }

  @Post(':id/bookings')
  @ApiZodBody(tripBookingBody)
  attach(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(tripBookingBody)) input: { bookingId: string },
  ) {
    return this.trips.attach(id, input.bookingId);
  }

  @Delete(':id/bookings/:bookingId')
  @HttpCode(204)
  detach(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ) {
    return this.trips.detach(id, bookingId);
  }

  @Get(':id/bookings')
  listBookings(@Param('id', ParseUUIDPipe) id: string) {
    return this.trips.listBookings(id);
  }

  @Get(':id/manifest')
  manifest(@Param('id', ParseUUIDPipe) id: string) {
    return this.trips.manifest(id);
  }

  @Get(':id/eligible-staff')
  @ApiReservationPage(false)
  @ApiQuery({ name: 'role', enum: AssignmentRole })
  @ApiQuery({
    name: 'startDate',
    required: false,
    schema: { type: 'string', format: 'date' },
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    schema: { type: 'string', format: 'date' },
  })
  eligible(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidation(eligibleStaffQuery)) query: EligibleStaffInput,
  ) {
    return this.assignments.eligible(id, query);
  }

  @Get(':id/assignments')
  listAssignments(@Param('id', ParseUUIDPipe) id: string) {
    return this.assignments.list(id);
  }

  @Post(':id/assignments')
  @ApiZodBody(createAssignmentBody)
  assign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(createAssignmentBody)) input: CreateAssignmentInput,
  ) {
    return this.assignments.assign(id, input);
  }

  @Patch(':id/assignments/:assignmentId')
  @ApiZodBody(updateAssignmentBody)
  updateAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @Body(new ZodValidation(updateAssignmentBody)) input: UpdateAssignmentInput,
  ) {
    return this.assignments.update(id, assignmentId, input);
  }

  @Post(':id/assignments/:assignmentId/cancel')
  @HttpCode(200)
  cancelAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
  ) {
    return this.assignments.cancel(id, assignmentId);
  }

  @Post(':id/confirm')
  @HttpCode(200)
  confirm(@Param('id', ParseUUIDPipe) id: string) {
    return this.trips.transition(id, 'confirm');
  }

  @Post(':id/start')
  @HttpCode(200)
  start(@Param('id', ParseUUIDPipe) id: string) {
    return this.trips.transition(id, 'start');
  }

  @Post(':id/complete')
  @HttpCode(200)
  complete(@Param('id', ParseUUIDPipe) id: string) {
    return this.trips.transition(id, 'complete');
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiZodBody(cancelTripBody)
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(cancelTripBody)) input: { reason: string },
  ) {
    return this.trips.transition(id, 'cancel', input.reason);
  }
}
