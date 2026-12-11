import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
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
import { ExpenseCategory, ExpenseStatus } from '../generated/prisma/enums.js';
import {
  advanceReturnBody,
  expenseBody,
  expenseQuery,
  issueAdvanceBody,
  pageQuery,
  reasonBody,
  receiptBody,
  refundBody,
  staffPaymentBody,
  type AdvanceInput,
  type AdvanceReturnInput,
  type ExpenseInput,
  type ExpenseListInput,
  type PageInput,
  type ReceiptInput,
  type RefundInput,
  type StaffPaymentInput,
} from './dto/finance.dto.js';
import { AdvancesService } from './services/advances.service.js';
import { ExpensesService } from './services/expenses.service.js';
import { FinanceSummariesService } from './services/finance-summaries.service.js';
import { PaymentsService } from './services/payments.service.js';
import { StaffPaymentsService } from './services/staff-payments.service.js';

type UserSession = ReturnType<typeof createAuth>['$Infer']['Session'];

@ApiTags('Finance')
@AdminReservationRoutes()
@Controller('admin/finance')
export class FinanceController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly expenses: ExpensesService,
    private readonly staffPayments: StaffPaymentsService,
    private readonly advances: AdvancesService,
    private readonly summaries: FinanceSummariesService,
  ) {}

  @Post('bookings/:id/receipts')
  @ApiZodBody(receiptBody)
  receipt(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(receiptBody)) input: ReceiptInput,
  ) {
    return this.payments.record(id, user.id, input);
  }

  @Post('bookings/:id/refunds')
  @ApiZodBody(refundBody)
  refund(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(refundBody)) input: RefundInput,
  ) {
    return this.payments.record(id, user.id, input);
  }

  @Post('bookings/:id/payments/:paymentId/void')
  @HttpCode(200)
  @ApiZodBody(reasonBody)
  voidPayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(reasonBody)) { reason }: { reason: string },
  ) {
    return this.payments.void(id, paymentId, user.id, reason);
  }

  @Get('bookings/:id/payments')
  @ApiReservationPage(false)
  listPayments(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidation(pageQuery)) page: PageInput,
  ) {
    return this.payments.list(id, page);
  }

  @Get('bookings/:id/summary')
  bookingSummary(@Param('id', ParseUUIDPipe) id: string) {
    return this.payments.summary(id);
  }

  @Post('expenses')
  @ApiZodBody(expenseBody)
  expense(
    @Session() { user }: UserSession,
    @Body(new ZodValidation(expenseBody)) input: ExpenseInput,
  ) {
    return this.expenses.create(user.id, input);
  }

  @Get('expenses')
  @ApiReservationPage(false)
  @ApiQuery({ name: 'tripId', required: false })
  @ApiQuery({ name: 'staffAssignmentId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ExpenseStatus })
  @ApiQuery({ name: 'category', required: false, enum: ExpenseCategory })
  @ApiQuery({ name: 'scope', required: false, enum: ['trip', 'general'] })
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
  listExpenses(
    @Query(new ZodValidation(expenseQuery)) query: ExpenseListInput,
  ) {
    return this.expenses.list(query);
  }

  @Get('expenses/:id')
  getExpense(@Param('id', ParseUUIDPipe) id: string) {
    return this.expenses.get(id);
  }

  @Post('expenses/:id/approve')
  @HttpCode(200)
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
  ) {
    return this.expenses.decide(id, user.id, 'approve');
  }

  @Post('expenses/:id/reject')
  @HttpCode(200)
  @ApiZodBody(reasonBody)
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(reasonBody)) { reason }: { reason: string },
  ) {
    return this.expenses.decide(id, user.id, 'reject', reason);
  }

  @Post('expenses/:id/void')
  @HttpCode(200)
  @ApiZodBody(reasonBody)
  voidExpense(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(reasonBody)) { reason }: { reason: string },
  ) {
    return this.expenses.decide(id, user.id, 'void', reason);
  }

  @Post('assignments/:id/payments')
  @ApiZodBody(staffPaymentBody)
  staffPayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(staffPaymentBody)) input: StaffPaymentInput,
  ) {
    return this.staffPayments.record(id, user.id, input);
  }

  @Post('assignments/:id/payments/:paymentId/void')
  @HttpCode(200)
  @ApiZodBody(reasonBody)
  voidStaffPayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(reasonBody)) { reason }: { reason: string },
  ) {
    return this.staffPayments.void(id, paymentId, user.id, reason);
  }

  @Get('assignments/:id/payments')
  @ApiReservationPage(false)
  listStaffPayments(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidation(pageQuery)) page: PageInput,
  ) {
    return this.staffPayments.list(id, page);
  }

  @Get('assignments/:id/compensation')
  compensation(@Param('id', ParseUUIDPipe) id: string) {
    return this.staffPayments.summary(id);
  }

  @Post('trips/:id/advances')
  @ApiZodBody(issueAdvanceBody)
  issueAdvance(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(issueAdvanceBody)) input: AdvanceInput,
  ) {
    return this.advances.issue(id, user.id, input);
  }

  @Get('trips/:id/advances')
  @ApiReservationPage(false)
  listAdvances(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidation(pageQuery)) page: PageInput,
  ) {
    return this.advances.list(page, { tripId: id });
  }

  @Get('advances/:id')
  getAdvance(@Param('id', ParseUUIDPipe) id: string) {
    return this.advances.get(id);
  }

  @Post('advances/:id/returns')
  @ApiZodBody(advanceReturnBody)
  cashReturn(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(advanceReturnBody)) input: AdvanceReturnInput,
  ) {
    return this.advances.recordReturn(id, user.id, input);
  }

  @Post('advances/:id/returns/:returnId/void')
  @HttpCode(200)
  @ApiZodBody(reasonBody)
  voidReturn(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('returnId', ParseUUIDPipe) returnId: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(reasonBody)) { reason }: { reason: string },
  ) {
    return this.advances.voidReturn(id, returnId, user.id, reason);
  }

  @Post('advances/:id/settle')
  @HttpCode(200)
  settle(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
  ) {
    return this.advances.settle(id, user.id);
  }

  @Post('advances/:id/void')
  @HttpCode(200)
  @ApiZodBody(reasonBody)
  voidAdvance(
    @Param('id', ParseUUIDPipe) id: string,
    @Session() { user }: UserSession,
    @Body(new ZodValidation(reasonBody)) { reason }: { reason: string },
  ) {
    return this.advances.void(id, user.id, reason);
  }

  @Get('trips/:id/summary')
  tripSummary(@Param('id', ParseUUIDPipe) id: string) {
    return this.summaries.trip(id);
  }

  @Get('summaries/outstanding-customers')
  @ApiReservationPage(false)
  outstandingCustomers(@Query(new ZodValidation(pageQuery)) page: PageInput) {
    return this.summaries.outstandingCustomers(page);
  }

  @Get('summaries/staff-obligations')
  @ApiReservationPage(false)
  staffObligations(@Query(new ZodValidation(pageQuery)) page: PageInput) {
    return this.summaries.staffObligations(page);
  }

  @Get('summaries/unsettled-advances')
  @ApiReservationPage(false)
  unsettledAdvances(@Query(new ZodValidation(pageQuery)) page: PageInput) {
    return this.advances.list(page, { open: true });
  }

  @Get('summaries/general-expenses')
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
  @ApiQuery({ name: 'category', required: false, enum: ExpenseCategory })
  generalExpenses(
    @Query(
      new ZodValidation(
        expenseQuery.pick({ from: true, to: true, category: true }),
      ),
    )
    query: Pick<ExpenseListInput, 'from' | 'to' | 'category'>,
  ) {
    return this.summaries.generalExpenses(query);
  }
}
