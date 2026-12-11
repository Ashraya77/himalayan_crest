import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module.js';
import { PublicInquiryGuard } from './guards/public-inquiry.guard.js';
import {
  InquiriesController,
  PublicInquiriesController,
} from './inquiries.controller.js';
import { InquiriesService } from './inquiries.service.js';

@Module({
  imports: [BookingsModule],
  controllers: [InquiriesController, PublicInquiriesController],
  providers: [InquiriesService, PublicInquiryGuard],
  exports: [InquiriesService],
})
export class InquiriesModule {}
