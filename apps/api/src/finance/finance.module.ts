import { Module } from '@nestjs/common';
import { GuideFinanceController } from './controllers/guide-finance.controller.js';
import { FinanceController } from './finance.controller.js';
import { AdvancesService } from './services/advances.service.js';
import { ExpensesService } from './services/expenses.service.js';
import { FinanceReportService } from './services/finance-report.service.js';
import { FinanceSummariesService } from './services/finance-summaries.service.js';
import { PaymentsService } from './services/payments.service.js';
import { StaffPaymentsService } from './services/staff-payments.service.js';

@Module({
  exports: [FinanceReportService, FinanceSummariesService],
  controllers: [FinanceController, GuideFinanceController],
  providers: [
    AdvancesService,
    ExpensesService,
    FinanceReportService,
    FinanceSummariesService,
    PaymentsService,
    StaffPaymentsService,
  ],
})
export class FinanceModule {}
