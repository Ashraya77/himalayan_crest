import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { TrustedOriginGuard } from '../auth/guards/trusted-origin.guard.js';
import { BookingsService } from '../bookings/bookings.service.js';
import {
  convertInquiryBody,
  type ConvertInquiryInput,
} from '../bookings/dto/booking.dto.js';
import {
  AdminReservationRoutes,
  ApiReservationPage,
} from '../common/reservation-http.js';
import {
  ApiZodBody,
  ZodValidation,
} from '../common/validation/zod-validation.js';
import { InquirySource, InquiryStatus } from '../generated/prisma/enums.js';
import {
  createInquiryBody,
  inquiryListQuery,
  inquiryStatusBody,
  publicInquiryBody,
  updateInquiryBody,
  type CreateInquiryInput,
  type InquiryListInput,
  type InquiryStatusInput,
  type PublicInquiryInput,
  type UpdateInquiryInput,
} from './dto/inquiry.dto.js';
import { PublicInquiryGuard } from './guards/public-inquiry.guard.js';
import { InquiriesService } from './inquiries.service.js';

@ApiTags('Public inquiries')
@Controller('inquiries')
export class PublicInquiriesController {
  constructor(private readonly inquiries: InquiriesService) {}

  @Post()
  @AllowAnonymous()
  @UseGuards(TrustedOriginGuard, PublicInquiryGuard)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Submit a website inquiry' })
  @ApiZodBody(publicInquiryBody)
  submit(
    @Body(new ZodValidation(publicInquiryBody)) input: PublicInquiryInput,
  ) {
    return this.inquiries.submit(input);
  }
}

@ApiTags('Admin inquiries')
@AdminReservationRoutes()
@Controller('admin/inquiries')
export class InquiriesController {
  constructor(
    private readonly inquiries: InquiriesService,
    private readonly bookings: BookingsService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Record an inquiry from any source' })
  @ApiZodBody(createInquiryBody)
  create(
    @Body(new ZodValidation(createInquiryBody)) input: CreateInquiryInput,
  ) {
    return this.inquiries.create(input);
  }

  @Get()
  @ApiOperation({ summary: 'List inquiries and follow-ups' })
  @ApiReservationPage()
  @ApiQuery({ name: 'source', required: false, enum: InquirySource })
  @ApiQuery({ name: 'status', required: false, enum: InquiryStatus })
  @ApiQuery({ name: 'packageId', required: false, type: String })
  @ApiQuery({
    name: 'queue',
    required: false,
    enum: ['open', 'overdue', 'scheduled'],
    description:
      'Open inquiries, past due follow-ups or follow-ups in the next seven days. Excludes status and followUpDate filters.',
  })
  @ApiQuery({ name: 'followUpDate', required: false, type: String })
  list(@Query(new ZodValidation(inquiryListQuery)) query: InquiryListInput) {
    return this.inquiries.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Read an inquiry' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.inquiries.get(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary:
      'Update inquiry details, status, customer link, quote or follow-up',
  })
  @ApiZodBody(updateInquiryBody)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(updateInquiryBody)) input: UpdateInquiryInput,
  ) {
    return this.inquiries.update(id, input);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Change the inquiry’s follow-up status' })
  @ApiZodBody(inquiryStatusBody)
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(inquiryStatusBody)) input: InquiryStatusInput,
  ) {
    return this.inquiries.setStatus(id, input.status);
  }

  @Post(':id/convert')
  @ApiOperation({ summary: 'Convert an open inquiry into a pending booking' })
  @ApiZodBody(convertInquiryBody)
  convert(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(convertInquiryBody)) input: ConvertInquiryInput,
  ) {
    return this.bookings.convertInquiry(id, input);
  }
}
