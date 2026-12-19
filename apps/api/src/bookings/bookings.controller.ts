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
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  AdminReservationRoutes,
  ApiReservationPage,
} from '../common/reservation-http.js';
import {
  ApiZodBody,
  ZodValidation,
} from '../common/validation/zod-validation.js';
import { BookingStatus, InquirySource } from '../generated/prisma/enums.js';
import { BookingsService } from './bookings.service.js';
import {
  bookingListQuery,
  cancelBookingBody,
  confirmBookingBody,
  createBookingBody,
  createTravelerBody,
  updateBookingBody,
  updateTravelerBody,
  type BookingListInput,
  type CreateBookingInput,
  type CreateTravelerInput,
  type UpdateBookingInput,
  type UpdateTravelerInput,
} from './dto/booking.dto.js';

@ApiTags('Admin bookings')
@AdminReservationRoutes()
@Controller('admin/bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a direct pending booking' })
  @ApiZodBody(createBookingBody)
  create(
    @Body(new ZodValidation(createBookingBody)) input: CreateBookingInput,
  ) {
    return this.bookings.create(input);
  }

  @Get()
  @ApiOperation({ summary: 'List bookings' })
  @ApiReservationPage()
  @ApiQuery({ name: 'status', required: false, enum: BookingStatus })
  @ApiQuery({ name: 'source', required: false, enum: InquirySource })
  @ApiQuery({ name: 'packageId', required: false, type: String })
  @ApiQuery({ name: 'customerId', required: false, type: String })
  @ApiQuery({ name: 'startFrom', required: false, type: String })
  @ApiQuery({ name: 'startTo', required: false, type: String })
  list(@Query(new ZodValidation(bookingListQuery)) query: BookingListInput) {
    return this.bookings.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Read a booking' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.bookings.get(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update permitted booking fields' })
  @ApiZodBody(updateBookingBody)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(updateBookingBody)) input: UpdateBookingInput,
  ) {
    return this.bookings.update(id, input);
  }

  @Post(':id/confirm')
  @HttpCode(200)
  @ApiOperation({ summary: 'Confirm a pending booking' })
  @ApiZodBody(confirmBookingBody)
  confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(confirmBookingBody.optional()))
    input?: { expectedUpdatedAt?: string },
  ) {
    return this.bookings.confirm(id, input?.expectedUpdatedAt);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel a pending or confirmed booking' })
  @ApiZodBody(cancelBookingBody)
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(cancelBookingBody)) input: { reason: string },
  ) {
    return this.bookings.cancel(id, input.reason);
  }

  @Get(':id/travelers')
  @ApiOperation({ summary: 'List travelers on a booking' })
  listTravelers(@Param('id', ParseUUIDPipe) id: string) {
    return this.bookings.listTravelers(id);
  }

  @Post(':id/travelers')
  @ApiOperation({ summary: 'Add a traveler within the agreed group size' })
  @ApiZodBody(createTravelerBody)
  addTraveler(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(createTravelerBody)) input: CreateTravelerInput,
  ) {
    return this.bookings.addTraveler(id, input);
  }

  @Patch(':id/travelers/:travelerId')
  @ApiOperation({ summary: 'Update traveler details' })
  @ApiZodBody(updateTravelerBody)
  updateTraveler(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('travelerId', ParseUUIDPipe) travelerId: string,
    @Body(new ZodValidation(updateTravelerBody)) input: UpdateTravelerInput,
  ) {
    return this.bookings.updateTraveler(id, travelerId, input);
  }

  @Delete(':id/travelers/:travelerId')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Remove a traveler from a pending or confirmed booking',
  })
  removeTraveler(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('travelerId', ParseUUIDPipe) travelerId: string,
  ) {
    return this.bookings.removeTraveler(id, travelerId);
  }
}
