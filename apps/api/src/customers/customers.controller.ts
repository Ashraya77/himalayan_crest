import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { BookingsService } from '../bookings/bookings.service.js';
import {
  AdminReservationRoutes,
  ApiReservationPage,
} from '../common/reservation-http.js';
import {
  ApiZodBody,
  ZodValidation,
} from '../common/validation/zod-validation.js';
import { InquiriesService } from '../inquiries/inquiries.service.js';
import { CustomersService } from './customers.service.js';
import {
  createCustomerBody,
  customerHistoryQuery,
  customerListQuery,
  customerStatusBody,
  updateCustomerBody,
  type CreateCustomerInput,
  type CustomerHistoryInput,
  type CustomerListInput,
  type UpdateCustomerInput,
} from './dto/customer.dto.js';

@ApiTags('Admin customers')
@AdminReservationRoutes()
@Controller('admin/customers')
export class CustomersController {
  constructor(
    private readonly customers: CustomersService,
    private readonly inquiries: InquiriesService,
    private readonly bookings: BookingsService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a customer with a contact method' })
  @ApiZodBody(createCustomerBody)
  create(
    @Body(new ZodValidation(createCustomerBody)) input: CreateCustomerInput,
  ) {
    return this.customers.create(input);
  }

  @Get()
  @ApiOperation({ summary: 'List customers' })
  @ApiReservationPage()
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  list(@Query(new ZodValidation(customerListQuery)) query: CustomerListInput) {
    return this.customers.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Read a customer' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.customers.get(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a customer' })
  @ApiZodBody(updateCustomerBody)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(updateCustomerBody)) input: UpdateCustomerInput,
  ) {
    return this.customers.update(id, input);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Activate or deactivate a customer' })
  @ApiZodBody(customerStatusBody)
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(customerStatusBody)) input: { isActive: boolean },
  ) {
    return this.customers.update(id, input);
  }

  @Get(':id/inquiries')
  @ApiOperation({ summary: 'List inquiries associated with this customer' })
  @ApiReservationPage(false)
  async customerInquiries(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidation(customerHistoryQuery)) query: CustomerHistoryInput,
  ) {
    await this.customers.get(id);
    return this.inquiries.list(query, id);
  }

  @Get(':id/bookings')
  @ApiOperation({ summary: 'List reservations associated with this customer' })
  @ApiReservationPage(false)
  async customerBookings(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidation(customerHistoryQuery)) query: CustomerHistoryInput,
  ) {
    await this.customers.get(id);
    return this.bookings.list({ ...query, customerId: id });
  }
}
