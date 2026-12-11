import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module.js';
import { InquiriesModule } from '../inquiries/inquiries.module.js';
import { CustomersController } from './customers.controller.js';
import { CustomersService } from './customers.service.js';

@Module({
  imports: [BookingsModule, InquiriesModule],
  controllers: [CustomersController],
  providers: [CustomersService],
})
export class CustomersModule {}
