import { Module } from '@nestjs/common';
import { TripsModule } from '../trips/trips.module.js';
import { GuideOperationsController } from './guide-operations.controller.js';
import { OperationsController } from './operations.controller.js';
import { OperationsService } from './operations.service.js';
import { ChecklistService } from './services/checklist.service.js';
import { PermitsService } from './services/permits.service.js';
import { TripReportsService } from './services/trip-reports.service.js';

@Module({
  imports: [TripsModule],
  controllers: [OperationsController, GuideOperationsController],
  providers: [
    OperationsService,
    ChecklistService,
    PermitsService,
    TripReportsService,
  ],
})
export class OperationsModule {}
