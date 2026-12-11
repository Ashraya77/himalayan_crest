import { Module } from '@nestjs/common';
import { AdminContentController } from './controllers/admin-content.controller.js';
import { PublicContentController } from './controllers/public-content.controller.js';
import { BlogService } from './services/blog.service.js';
import { BusinessProfileService } from './services/business-profile.service.js';
import { FaqsService } from './services/faqs.service.js';
import { TestimonialsService } from './services/testimonials.service.js';

@Module({
  controllers: [AdminContentController, PublicContentController],
  providers: [
    BlogService,
    BusinessProfileService,
    FaqsService,
    TestimonialsService,
  ],
})
export class ContentModule {}
