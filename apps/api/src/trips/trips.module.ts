import { Module } from '@nestjs/common';
import { GuideTripsController } from './guide-trips.controller.js';
import { AssignmentsService } from './services/assignments.service.js';
import { GuideTripsService } from './services/guide-trips.service.js';
import { TripsController } from './trips.controller.js';
import { TripsService } from './trips.service.js';

@Module({
  controllers: [TripsController, GuideTripsController],
  providers: [TripsService, AssignmentsService, GuideTripsService],
  exports: [TripsService, GuideTripsService],
})
export class TripsModule {}
