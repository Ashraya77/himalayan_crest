import { Module } from '@nestjs/common';
import {
  DestinationsController,
  PublicDestinationsController,
} from './destinations.controller.js';
import { DestinationsService } from './destinations.service.js';

@Module({
  controllers: [DestinationsController, PublicDestinationsController],
  providers: [DestinationsService],
})
export class DestinationsModule {}
