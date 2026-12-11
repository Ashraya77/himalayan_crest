import {
  applyDecorators,
  Controller,
  Get,
  Header,
  Module,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiProduces, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Roles, Session } from '@thallesp/nestjs-better-auth';
import type { z } from 'zod';
import type { createAuth } from '../auth/config/better-auth.config.js';
import {
  AdminReservationRoutes,
  ApiReservationPage,
} from '../common/reservation-http.js';
import { ZodValidation } from '../common/validation/zod-validation.js';
import { FinanceModule } from '../finance/finance.module.js';
import { TripsModule } from '../trips/trips.module.js';
import { AdminReportsService } from './admin-reports.service.js';
import { ExportsService, exportQuery, exportType } from './exports.service.js';
import { GuideDashboardService } from './guide-dashboard.service.js';
import { reportQuery, type ReportQuery } from './report-period.js';

function ApiPeriod() {
  return applyDecorators(
    ApiQuery({
      name: 'from',
      required: false,
      schema: { type: 'string', format: 'date' },
    }),
    ApiQuery({
      name: 'to',
      required: false,
      schema: { type: 'string', format: 'date' },
    }),
  );
}

@ApiTags('Business reporting')
@AdminReservationRoutes()
@Controller('admin')
export class ReportsController {
  constructor(
    private readonly reports: AdminReportsService,
    private readonly exports: ExportsService,
  ) {}
  @Get('dashboard')
  @ApiReservationPage(false)
  @ApiPeriod()
  dashboard(@Query(new ZodValidation(reportQuery)) query: ReportQuery) {
    return this.reports.dashboard(query);
  }
  @Get('reports/sales')
  @ApiPeriod()
  sales(@Query(new ZodValidation(reportQuery)) query: ReportQuery) {
    return this.reports.sales(query);
  }
  @Get('reports/financial')
  @ApiPeriod()
  financial(@Query(new ZodValidation(reportQuery)) query: ReportQuery) {
    return this.reports.financial(query);
  }
  @Get('reports/workforce')
  @ApiPeriod()
  @ApiReservationPage(false)
  workforce(@Query(new ZodValidation(reportQuery)) query: ReportQuery) {
    return this.reports.workforce(query);
  }
  @Get('reports/operations')
  @ApiPeriod()
  @ApiReservationPage(false)
  operations(@Query(new ZodValidation(reportQuery)) query: ReportQuery) {
    return this.reports.operations(query);
  }
  @Get('reports/trips/:id/profitability')
  profitability(@Param('id', ParseUUIDPipe) id: string) {
    return this.reports.profitability(id);
  }
  @Get('exports/:type')
  @ApiPeriod()
  @ApiProduces('text/csv')
  export(
    @Param('type', new ZodValidation(exportType))
    type: z.infer<typeof exportType>,
    @Query(new ZodValidation(exportQuery)) query: z.infer<typeof exportQuery>,
  ) {
    return this.exports.export(type, query);
  }
}

@ApiTags('Guide dashboard')
@ApiCookieAuth('session')
@Roles(['guide'])
@Controller('guide/dashboard')
export class GuideDashboardController {
  constructor(private readonly guide: GuideDashboardService) {}
  @Get()
  @Header('Cache-Control', 'no-store')
  dashboard(
    @Session() { user }: ReturnType<typeof createAuth>['$Infer']['Session'],
  ) {
    return this.guide.get(user.id);
  }
}

@Module({
  imports: [FinanceModule, TripsModule],
  controllers: [ReportsController, GuideDashboardController],
  providers: [AdminReportsService, ExportsService, GuideDashboardService],
})
export class ReportsModule {}
