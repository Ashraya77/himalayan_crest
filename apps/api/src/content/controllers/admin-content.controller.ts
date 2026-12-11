import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  AdminReservationRoutes,
  ApiReservationPage,
} from '../../common/reservation-http.js';
import {
  ApiZodBody,
  ZodValidation,
} from '../../common/validation/zod-validation.js';
import {
  blogQuery,
  businessBody,
  createBlog,
  createFaq,
  createTestimonial,
  editBlog,
  editFaq,
  editTestimonial,
  faqsQuery,
  orderBody,
  publicationBody,
  testimonialsQuery,
} from '../dto/content.dto.js';
import { BlogService } from '../services/blog.service.js';
import { BusinessProfileService } from '../services/business-profile.service.js';
import { FaqsService } from '../services/faqs.service.js';
import { TestimonialsService } from '../services/testimonials.service.js';

const faqOrder = orderBody.extend({
  packageId: z.uuid().nullable().default(null),
});

@ApiTags('Content admin')
@AdminReservationRoutes()
@Controller('admin/content')
export class AdminContentController {
  constructor(
    private readonly blog: BlogService,
    private readonly testimonials: TestimonialsService,
    private readonly faqs: FaqsService,
    private readonly business: BusinessProfileService,
  ) {}

  @Post('blog')
  @ApiZodBody(createBlog)
  createPost(
    @Body(new ZodValidation(createBlog)) body: z.infer<typeof createBlog>,
  ) {
    return this.blog.create(body);
  }
  @Get('blog')
  @ApiReservationPage()
  listPosts(
    @Query(new ZodValidation(blogQuery)) query: z.infer<typeof blogQuery>,
  ) {
    return this.blog.list(query);
  }
  @Get('blog/:id')
  getPost(@Param('id', ParseUUIDPipe) id: string) {
    return this.blog.get(id);
  }
  @Patch('blog/:id')
  @ApiZodBody(editBlog)
  editPost(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(editBlog)) body: z.infer<typeof editBlog>,
  ) {
    return this.blog.update(id, body);
  }
  @Patch('blog/:id/status')
  @ApiZodBody(publicationBody)
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(publicationBody))
    body: z.infer<typeof publicationBody>,
  ) {
    return this.blog.setStatus(id, body.status);
  }

  @Post('testimonials')
  @ApiZodBody(createTestimonial)
  createReview(
    @Body(new ZodValidation(createTestimonial))
    body: z.infer<typeof createTestimonial>,
  ) {
    return this.testimonials.create(body);
  }
  @Get('testimonials')
  @ApiReservationPage()
  listReviews(
    @Query(new ZodValidation(testimonialsQuery))
    query: z.infer<typeof testimonialsQuery>,
  ) {
    return this.testimonials.list(query);
  }
  @Patch('testimonials/:id')
  @ApiZodBody(editTestimonial)
  editReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(editTestimonial))
    body: z.infer<typeof editTestimonial>,
  ) {
    return this.testimonials.update(id, body);
  }
  @Post('testimonials/reorder')
  @HttpCode(204)
  @ApiZodBody(orderBody)
  async reorderReviews(
    @Body(new ZodValidation(orderBody)) body: z.infer<typeof orderBody>,
  ) {
    await this.testimonials.reorder(body.ids);
  }

  @Post('faqs')
  @ApiZodBody(createFaq)
  createQuestion(
    @Body(new ZodValidation(createFaq)) body: z.infer<typeof createFaq>,
  ) {
    return this.faqs.create(body);
  }
  @Get('faqs')
  @ApiReservationPage()
  listQuestions(
    @Query(new ZodValidation(faqsQuery)) query: z.infer<typeof faqsQuery>,
  ) {
    return this.faqs.list(query);
  }
  @Patch('faqs/:id')
  @ApiZodBody(editFaq)
  editQuestion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidation(editFaq)) body: z.infer<typeof editFaq>,
  ) {
    return this.faqs.update(id, body);
  }
  @Post('faqs/reorder')
  @HttpCode(204)
  @ApiZodBody(faqOrder)
  async reorderQuestions(
    @Body(new ZodValidation(faqOrder)) body: z.infer<typeof faqOrder>,
  ) {
    await this.faqs.reorder(body.ids, body.packageId);
  }

  @Get('business-profile')
  getProfile() {
    return this.business.get();
  }
  @Put('business-profile')
  @ApiZodBody(businessBody)
  updateProfile(
    @Body(new ZodValidation(businessBody)) body: z.infer<typeof businessBody>,
  ) {
    return this.business.update(body);
  }
}
