import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Roles, Session } from '@thallesp/nestjs-better-auth';
import type { createAuth } from '../../auth/config/better-auth.config.js';
import { TrustedOriginGuard } from '../../auth/guards/trusted-origin.guard.js';
import { ApiReservationPage } from '../../common/reservation-http.js';
import {
  ApiZodBody,
  ZodValidation,
} from '../../common/validation/zod-validation.js';
import { ExpenseStatus } from '../../generated/prisma/enums.js';
import {
  editExpenseBody,
  expenseBody,
  expenseQuery,
  pageQuery,
  type EditExpenseInput,
  type ExpenseInput,
  type ExpenseListInput,
  type PageInput,
} from '../dto/finance.dto.js';
import { AdvancesService } from '../services/advances.service.js';
import { ExpensesService } from '../services/expenses.service.js';
import { StaffPaymentsService } from '../services/staff-payments.service.js';

type UserSession = ReturnType<typeof createAuth>['$Infer']['Session'];
const ownExpenses = expenseQuery.pick({
  tripId: true,
  staffAssignmentId: true,
  status: true,
  limit: true,
  offset: true,
});

@ApiTags('Guide finance')
@ApiCookieAuth('session')
@Roles(['guide'])
@UseGuards(TrustedOriginGuard)
@Controller('guide/finance')
export class GuideFinanceController {
  constructor(
    private readonly expenses: ExpensesService,
    private readonly payments: StaffPaymentsService,
    private readonly advances: AdvancesService,
  ) {}

  @Post('expenses')
  @Header('Cache-Control', 'no-store')
  @ApiZodBody(expenseBody)
  create(
    @Session() { user }: UserSession,
    @Body(new ZodValidation(expenseBody)) input: ExpenseInput,
  ) {
    return this.expenses.create(user.id, input, true);
  }

  @Get('expenses')
  @Header('Cache-Control', 'no-store')
  @ApiReservationPage(false)
  @ApiQuery({ name: 'tripId', required: false })
  @ApiQuery({ name: 'staffAssignmentId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ExpenseStatus })
  list(
    @Session() { user }: UserSession,
    @Query(new ZodValidation(ownExpenses)) query: ExpenseListInput,
  ) {
    return this.expenses.list(query, user.id);
  }

  @Get('expenses/:id')
  @Header('Cache-Control', 'no-store')
  get(
    @Session() { user }: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.expenses.get(id, user.id);
  }

  @Patch('expenses/:id')
  @Header('Cache-Control', 'no-store')
  @ApiZodBody(editExpenseBody)
  update(
    @Session() { user }: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(editExpenseBody)) input: EditExpenseInput,
  ) {
    return this.expenses.updateOwn(id, user.id, input);
  }

  @Post('expenses/:id/withdraw')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  withdraw(
    @Session() { user }: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.expenses.decide(id, user.id, 'withdraw');
  }

  @Get('assignments/:id/payments')
  @Header('Cache-Control', 'no-store')
  @ApiReservationPage(false)
  listPayments(
    @Session() { user }: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidation(pageQuery)) page: PageInput,
  ) {
    return this.payments.list(id, page, user.id);
  }

  @Get('assignments/:id/compensation')
  @Header('Cache-Control', 'no-store')
  compensation(
    @Session() { user }: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.payments.summary(id, user.id);
  }

  @Get('advances')
  @Header('Cache-Control', 'no-store')
  @ApiReservationPage(false)
  listAdvances(
    @Session() { user }: UserSession,
    @Query(new ZodValidation(pageQuery)) page: PageInput,
  ) {
    return this.advances.list(page, { userId: user.id });
  }

  @Get('advances/:id')
  @Header('Cache-Control', 'no-store')
  getAdvance(
    @Session() { user }: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.advances.get(id, user.id);
  }
}
