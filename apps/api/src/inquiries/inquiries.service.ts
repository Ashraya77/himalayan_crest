import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_DATABASE } from '../auth/providers/auth-database.provider.js';
import {
  checkDateRange,
  dateOnly,
  requireContact,
} from '../common/validation/reservation.dto.js';
import {
  Prisma,
  PrismaClient,
  type Inquiry,
} from '../generated/prisma/client.js';
import {
  InquirySource,
  InquiryStatus,
  PackageStatus,
} from '../generated/prisma/enums.js';
import type {
  CreateInquiryInput,
  InquiryListInput,
  InquiryStatusInput,
  PublicInquiryInput,
  UpdateInquiryInput,
} from './dto/inquiry.dto.js';

const transitions: Record<InquiryStatus, InquiryStatus[]> = {
  NEW: [
    InquiryStatus.CONTACTED,
    InquiryStatus.NEGOTIATING,
    InquiryStatus.CLOSED,
    InquiryStatus.LOST,
  ],
  CONTACTED: [
    InquiryStatus.NEGOTIATING,
    InquiryStatus.CLOSED,
    InquiryStatus.LOST,
  ],
  NEGOTIATING: [
    InquiryStatus.CONTACTED,
    InquiryStatus.CLOSED,
    InquiryStatus.LOST,
  ],
  CLOSED: [InquiryStatus.NEW],
  LOST: [InquiryStatus.NEW],
  CONVERTED: [],
};

function inquiryView(inquiry: Inquiry) {
  return {
    ...inquiry,
    preferredStartDate: inquiry.preferredStartDate
      ? dateOnly(inquiry.preferredStartDate)
      : null,
    preferredEndDate: inquiry.preferredEndDate
      ? dateOnly(inquiry.preferredEndDate)
      : null,
  };
}

function checkInquiry(data: {
  preferredStartDate?: Date | null;
  preferredEndDate?: Date | null;
  quotedAmount?: unknown;
  quotedCurrency?: string | null;
  email?: string | null;
  phone?: string | null;
}) {
  requireContact(data);
  checkDateRange(data.preferredStartDate, data.preferredEndDate);
  if ((data.quotedAmount == null) !== (data.quotedCurrency == null)) {
    throw new BadRequestException(
      'Provide both a quoted amount and currency, or clear both.',
    );
  }
}

@Injectable()
export class InquiriesService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  async submit(data: PublicInquiryInput) {
    checkInquiry(data);
    await this.db.$transaction(
      async (tx) => {
        if (data.packageId) {
          await tx.$queryRaw`SELECT id FROM trek_packages WHERE id = ${data.packageId} FOR UPDATE`;
          const target = await tx.trekPackage.findFirst({
            where: {
              id: data.packageId,
              status: PackageStatus.PUBLISHED,
              publishedAt: { not: null },
            },
            select: { destinationId: true },
          });
          if (!target) throw new NotFoundException('Package not found.');
          await tx.$queryRaw`SELECT id FROM destinations WHERE id = ${target.destinationId} FOR UPDATE`;
          const destination = await tx.destination.findFirst({
            where: { id: target.destinationId, isActive: true },
            select: { id: true },
          });
          if (!destination) throw new NotFoundException('Package not found.');
        }
        await tx.inquiry.create({
          data: { ...data, source: InquirySource.WEBSITE },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
    return { received: true };
  }

  async create(data: CreateInquiryInput) {
    checkInquiry(data);
    return this.db.$transaction(async (tx) => {
      await this.checkLinks(tx, data.customerId, data.packageId);
      return { inquiry: inquiryView(await tx.inquiry.create({ data })) };
    });
  }

  async list(query: InquiryListInput, customerId?: string) {
    const { offset, limit, search, source, status, packageId, followUpDate } =
      query;
    const where: Prisma.InquiryWhereInput = {
      source,
      status,
      packageId,
      customerId,
    };
    const scheduled = query.queue === 'scheduled';
    const overdue = query.queue === 'overdue';
    if (query.queue) {
      where.status = { in: ['NEW', 'CONTACTED', 'NEGOTIATING'] };
      const now = new Date();
      if (overdue) where.nextFollowUpAt = { lt: now };
      if (scheduled) {
        where.nextFollowUpAt = {
          gte: now,
          lt: new Date(now.getTime() + 7 * 86_400_000),
        };
      }
    }
    if (followUpDate) {
      const till = new Date(followUpDate);
      till.setUTCDate(till.getUTCDate() + 1);
      where.nextFollowUpAt = { gte: followUpDate, lt: till };
    }
    if (search) {
      where.OR = [
        { fullName: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
      ];
    }
    const [inquiries, total] = await this.db.$transaction(
      [
        this.db.inquiry.findMany({
          where,
          orderBy:
            scheduled || overdue
              ? [{ nextFollowUpAt: 'asc' }, { id: 'asc' }]
              : [{ createdAt: 'desc' }, { id: 'asc' }],
          skip: offset,
          take: limit,
        }),
        this.db.inquiry.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return { inquiries: inquiries.map(inquiryView), total, offset, limit };
  }

  async get(id: string) {
    const inquiry = await this.db.inquiry.findUnique({
      where: { id },
      include: {
        booking: { select: { id: true, bookingReference: true, status: true } },
      },
    });
    if (!inquiry) throw new NotFoundException('Inquiry not found.');
    return { inquiry: { ...inquiryView(inquiry), booking: inquiry.booking } };
  }

  async update(id: string, { expectedUpdatedAt, ...data }: UpdateInquiryInput) {
    return this.edit(id, async (tx, current) => {
      if (current.status === InquiryStatus.CONVERTED)
        throw new ConflictException('Converted inquiries are read-only.');
      if (
        expectedUpdatedAt &&
        current.updatedAt.toISOString() !== expectedUpdatedAt
      )
        throw new ConflictException('Inquiry changed since it was opened.');
      if (
        data.status &&
        data.status !== current.status &&
        !transitions[current.status].includes(data.status)
      ) {
        throw new ConflictException(
          'This inquiry status transition is not allowed.',
        );
      }
      if (
        data.status === InquiryStatus.CLOSED ||
        data.status === InquiryStatus.LOST
      )
        data.nextFollowUpAt = null;
      checkInquiry({ ...current, ...data });
      await this.checkLinks(tx, data.customerId, data.packageId);
      return {
        inquiry: inquiryView(await tx.inquiry.update({ where: { id }, data })),
      };
    });
  }

  async setStatus(id: string, status: InquiryStatusInput['status']) {
    return this.update(id, { status });
  }

  private edit<T>(
    id: string,
    change: (tx: Prisma.TransactionClient, current: Inquiry) => Promise<T>,
  ) {
    return this.db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM inquiries WHERE id = ${id} FOR UPDATE`;
        const current = await tx.inquiry.findUnique({ where: { id } });
        if (!current) throw new NotFoundException('Inquiry not found.');
        return change(tx, current);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  private async checkLinks(
    tx: Prisma.TransactionClient,
    customerId?: string | null,
    packageId?: string | null,
  ) {
    if (
      customerId &&
      !(await tx.customer.findUnique({
        where: { id: customerId },
        select: { id: true },
      }))
    ) {
      throw new NotFoundException('Customer not found.');
    }
    if (
      packageId &&
      !(await tx.trekPackage.findUnique({
        where: { id: packageId },
        select: { id: true },
      }))
    ) {
      throw new NotFoundException('Package not found.');
    }
  }
}
