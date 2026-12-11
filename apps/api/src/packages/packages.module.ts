import { Module } from '@nestjs/common';
import {
  PackagesController,
  PublicPackagesController,
} from './packages.controller.js';
import { PackagesService } from './packages.service.js';
import { PackageContentService } from './services/package-content.service.js';

@Module({
  controllers: [PackagesController, PublicPackagesController],
  providers: [PackagesService, PackageContentService],
})
export class PackagesModule {}
