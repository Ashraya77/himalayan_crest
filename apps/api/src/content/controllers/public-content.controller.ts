import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import type { z } from 'zod';
import { ApiReservationPage } from '../../common/reservation-http.js';
import { slugInput } from '../../common/validation/catalog.dto.js';
import { ZodValidation } from '../../common/validation/zod-validation.js';
import { page, testimonialsQuery } from '../dto/content.dto.js';
import { BlogService } from '../services/blog.service.js';
import { BusinessProfileService } from '../services/business-profile.service.js';
import { FaqsService } from '../services/faqs.service.js';
import { TestimonialsService } from '../services/testimonials.service.js';

@ApiTags('Public content')
@AllowAnonymous()
@Controller('content')
export class PublicContentController {
  constructor(
    private readonly blog: BlogService,
    private readonly testimonials: TestimonialsService,
    private readonly faqs: FaqsService,
    private readonly business: BusinessProfileService,
  ) {}

  @Get('blog')
  @ApiReservationPage()
  listPosts(@Query(new ZodValidation(page)) query: z.infer<typeof page>) {
    return this.blog.list(query, true);
  }
  @Get('blog/featured')
  @ApiReservationPage()
  featured(@Query(new ZodValidation(page)) query: z.infer<typeof page>) {
    return this.blog.list(query, true, true);
  }
  @Get('blog/:slug')
  article(@Param('slug', new ZodValidation(slugInput)) slug: string) {
    return this.blog.get(slug, true);
  }

  @Get('testimonials')
  @ApiReservationPage()
  listReviews(
    @Query(new ZodValidation(testimonialsQuery))
    query: z.infer<typeof testimonialsQuery>,
  ) {
    return this.testimonials.list(query, true);
  }
  @Get('faqs')
  @ApiReservationPage()
  general(@Query(new ZodValidation(page)) query: z.infer<typeof page>) {
    return this.faqs.list(query, true);
  }
  @Get('packages/:slug/faqs')
  @ApiReservationPage()
  packageQuestions(
    @Param('slug', new ZodValidation(slugInput)) slug: string,
    @Query(new ZodValidation(page)) query: z.infer<typeof page>,
  ) {
    return this.faqs.list(query, true, slug);
  }

  @Get('business-profile')
  getProfile() {
    return this.business.get();
  }
}
