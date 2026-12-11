import { Inject, Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import { PrismaClient } from '../../generated/prisma/client.js';
import type { businessBody } from '../dto/content.dto.js';

const fields = {
  name: true,
  description: true,
  email: true,
  phones: true,
  whatsapp: true,
  address: true,
  socialLinks: true,
  latitude: true,
  longitude: true,
  createdAt: true,
  updatedAt: true,
};

@Injectable()
export class BusinessProfileService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  async get() {
    return {
      profile: await this.db.businessProfile.findUnique({
        where: { id: 1 },
        select: fields,
      }),
    };
  }

  async update(input: z.infer<typeof businessBody>) {
    const {
      name,
      description = null,
      email = null,
      phones,
      whatsapp = null,
      address = null,
      socialLinks,
      latitude = null,
      longitude = null,
    } = input;
    const data = {
      name,
      description,
      email,
      phones,
      whatsapp,
      address,
      socialLinks,
      latitude,
      longitude,
    };
    return {
      profile: await this.db.businessProfile.upsert({
        where: { id: 1 },
        create: { id: 1, ...data },
        update: data,
        select: fields,
      }),
    };
  }
}
