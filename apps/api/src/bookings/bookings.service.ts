import { auditResult } from '../audit/business-audit.js';
import { randomBytes } from 'node:crypto';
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
  type Booking,
  type Traveler,
} from '../generated/prisma/client.js';
import {
  BookingStatus,
  InquiryStatus,
  PackageStatus,
  TripStatus,
} from '../generated/prisma/enums.js';
import type {
  BookingListInput,
  ConvertInquiryInput,
  CreateBookingInput,
  CreateTravelerInput,
  UpdateBookingInput,
  UpdateTravelerInput,
} from './dto/booking.dto.js';

const readCommitted = {
  isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
};
const openInquiryStatuses: InquiryStatus[] = [
  InquiryStatus.NEW,
  InquiryStatus.CONTACTED,
  InquiryStatus.NEGOTIATING,
];
const activeBookingStatuses: BookingStatus[] = [
  BookingStatus.PENDING,
  BookingStatus.CONFIRMED,
];

function bookingView(booking: Booking) {
  return {
    ...booking,
    startDate: dateOnly(booking.startDate),
    endDate: dateOnly(booking.endDate),
  };
}

function travelerView(traveler: Traveler) {
  return {
    ...traveler,
    dateOfBirth: traveler.dateOfBirth ? dateOnly(traveler.dateOfBirth) : null,
  };
}

function requireActiveBooking(booking: Booking) {
  if (!activeBookingStatuses.includes(booking.status)) {
    throw new ConflictException(
      'Cancelled and completed bookings are read-only.',
    );
  }
}

@Injectable()
export class BookingsService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  async create(input: CreateBookingInput) {
    checkDateRange(input.startDate, input.endDate);
    return this.withReference(async (tx, bookingReference) => ({
      booking: bookingView(
        await this.createReservation(tx, input, bookingReference),
      ),
    }));
  }

  async convertInquiry(inquiryId: string, input: ConvertInquiryInput) {
    checkDateRange(input.startDate, input.endDate);
    return this.withReference(async (tx, bookingReference) => {
      await tx.$queryRaw`SELECT id FROM inquiries WHERE id = ${inquiryId} FOR UPDATE`;
      const inquiry = await tx.inquiry.findUnique({ where: { id: inquiryId } });
      if (!inquiry) throw new NotFoundException('Inquiry not found.');
      if (!openInquiryStatuses.includes(inquiry.status)) {
        throw new ConflictException(
          'Only open, unconverted inquiries can be booked.',
        );
      }
      if (
        input.customerId &&
        inquiry.customerId &&
        input.customerId !== inquiry.customerId
      ) {
        throw new ConflictException(
          'Change the inquiry customer link before converting it with a different customer.',
        );
      }

      const {
        customerId: selectedCustomer,
        packageId: selectedPackage,
        ...details
      } = input;
      const packageId = selectedPackage ?? inquiry.packageId;
      if (!packageId)
        throw new BadRequestException('Select a package for this booking.');
      let customerId = selectedCustomer ?? inquiry.customerId;
      if (!customerId) {
        const contact = {
          fullName: inquiry.fullName,
          email: inquiry.email,
          phone: inquiry.phone,
        };
        requireContact(contact);
        customerId = (
          await tx.customer.create({ data: contact, select: { id: true } })
        ).id;
      }
      const result = await this.createReservation(
        tx,
        {
          ...details,
          customerId,
          packageId,
          source: inquiry.source,
        },
        bookingReference,
        inquiryId,
      );
      await tx.inquiry.update({
        where: { id: inquiryId },
        data: {
          customerId,
          status: InquiryStatus.CONVERTED,
          nextFollowUpAt: null,
        },
      });
      return { booking: bookingView(result) };
    }, inquiryId);
  }

  async list(query: BookingListInput) {
    const {
      offset,
      limit,
      search,
      source,
      status,
      customerId,
      packageId,
      startFrom,
      startTo,
    } = query;
    checkDateRange(startFrom, startTo);
    const where: Prisma.BookingWhereInput = {
      source,
      status,
      customerId,
      packageId,
    };
    if (startFrom || startTo)
      where.startDate = { gte: startFrom, lte: startTo };
    if (search) {
      where.OR = [
        { bookingReference: { contains: search } },
        { packageTitleSnapshot: { contains: search } },
        { customer: { fullName: { contains: search } } },
      ];
    }
    const [bookings, total] = await this.db.$transaction(
      [
        this.db.booking.findMany({
          where,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          skip: offset,
          take: limit,
        }),
        this.db.booking.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return { bookings: bookings.map(bookingView), total, offset, limit };
  }

  async get(id: string) {
    const booking = await this.db.booking.findUnique({ where: { id } });
    if (!booking) throw new NotFoundException('Booking not found.');
    return { booking: bookingView(booking) };
  }

  async update(id: string, data: UpdateBookingInput) {
    return this.edit(id, async (tx, booking) => {
      const changesAgreement =
        data.startDate !== undefined ||
        data.endDate !== undefined ||
        data.groupSize !== undefined ||
        data.totalAmount !== undefined ||
        data.currency !== undefined;
      if (booking.status === BookingStatus.CONFIRMED && changesAgreement) {
        throw new ConflictException(
          'Confirmed booking dates, group size and price are fixed.',
        );
      }
      if (
        (data.totalAmount !== undefined || data.currency !== undefined) &&
        (await tx.payment.count({ where: { bookingId: id } }))
      )
        throw new ConflictException(
          'Booking amount and currency are fixed once a transaction is recorded.',
        );
      checkDateRange(
        data.startDate ?? booking.startDate,
        data.endDate ?? booking.endDate,
      );
      if (data.groupSize !== undefined) {
        const count = await tx.traveler.count({ where: { bookingId: id } });
        if (data.groupSize < count)
          throw new ConflictException(
            'Group size cannot be lower than the traveler count.',
          );
      }
      return {
        booking: bookingView(await tx.booking.update({ where: { id }, data })),
      };
    });
  }

  async confirm(id: string, expectedUpdatedAt?: string) {
    return this.edit(id, async (tx, booking) => {
      if (booking.status === BookingStatus.CONFIRMED)
        return { booking: bookingView(booking) };
      if (
        expectedUpdatedAt &&
        booking.updatedAt.toISOString() !== expectedUpdatedAt
      )
        throw new ConflictException('Booking changed since it was opened.');
      return {
        booking: bookingView(
          await auditResult(
            tx,
            'BOOKING_CONFIRMED',
            'booking',
            await tx.booking.update({
              where: { id },
              data: {
                status: BookingStatus.CONFIRMED,
                confirmedAt: new Date(),
              },
            }),
          ),
        ),
      };
    });
  }

  async cancel(id: string, reason: string) {
    return this.edit(id, async (tx) => ({
      booking: bookingView(
        await auditResult(
          tx,
          'BOOKING_CANCELLED',
          'booking',
          await tx.booking.update({
            where: { id },
            data: {
              status: BookingStatus.CANCELLED,
              cancellationReason: reason,
              cancelledAt: new Date(),
            },
          }),
        ),
      ),
    }));
  }

  async listTravelers(bookingId: string) {
    const booking = await this.db.booking.findUnique({
      where: { id: bookingId },
      select: { travelers: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] } },
    });
    if (!booking) throw new NotFoundException('Booking not found.');
    return { travelers: booking.travelers.map(travelerView) };
  }

  async addTraveler(bookingId: string, data: CreateTravelerInput) {
    return this.edit(bookingId, async (tx, booking) => {
      const count = await tx.traveler.count({ where: { bookingId } });
      if (count >= booking.groupSize)
        throw new ConflictException(
          'The traveler limit for this booking has been reached.',
        );
      return {
        traveler: travelerView(
          await tx.traveler.create({ data: { ...data, bookingId } }),
        ),
      };
    });
  }

  async updateTraveler(
    bookingId: string,
    id: string,
    data: UpdateTravelerInput,
  ) {
    return this.edit(bookingId, async (tx) => {
      const traveler = await tx.traveler.findUnique({
        where: { id, bookingId },
        select: { id: true },
      });
      if (!traveler) throw new NotFoundException('Traveler not found.');
      return {
        traveler: travelerView(
          await tx.traveler.update({ where: { id, bookingId }, data }),
        ),
      };
    });
  }

  async removeTraveler(bookingId: string, id: string) {
    await this.edit(bookingId, async (tx) => {
      if (
        await tx.permit.count({
          where: { travelerId: id, traveler: { bookingId } },
        })
      )
        throw new ConflictException(
          'Unlink this traveler’s permits before removing the traveler.',
        );
      const removed = await tx.traveler.deleteMany({
        where: { id, bookingId },
      });
      if (!removed.count) throw new NotFoundException('Traveler not found.');
    });
  }

  private async createReservation(
    tx: Prisma.TransactionClient,
    data: CreateBookingInput,
    bookingReference: string,
    inquiryId?: string,
  ) {
    await tx.$queryRaw`SELECT id FROM customers WHERE id = ${data.customerId} FOR UPDATE`;
    const customer = await tx.customer.findUnique({
      where: { id: data.customerId },
      select: { isActive: true },
    });
    if (!customer) throw new NotFoundException('Customer not found.');
    if (!customer.isActive)
      throw new ConflictException('New bookings require an active customer.');

    // Match the catalog’s package-then-destination lock order.
    await tx.$queryRaw`SELECT id FROM trek_packages WHERE id = ${data.packageId} FOR UPDATE`;
    const selected = await tx.trekPackage.findUnique({
      where: { id: data.packageId },
      select: { title: true, status: true, destinationId: true },
    });
    if (!selected) throw new NotFoundException('Package not found.');
    if (selected.status === PackageStatus.ARCHIVED)
      throw new ConflictException(
        'Archived packages cannot accept new bookings.',
      );
    await tx.$queryRaw`SELECT id FROM destinations WHERE id = ${selected.destinationId} FOR UPDATE`;
    const destination = await tx.destination.findFirst({
      where: { id: selected.destinationId, isActive: true },
      select: { id: true },
    });
    if (!destination)
      throw new ConflictException('The package destination is inactive.');

    return tx.booking.create({
      data: {
        ...data,
        bookingReference,
        packageTitleSnapshot: selected.title,
        inquiryId,
      },
    });
  }

  private async withReference<T>(
    create: (tx: Prisma.TransactionClient, reference: string) => Promise<T>,
    inquiryId?: string,
  ) {
    // The unique index is authoritative. Retry only a reference collision, with a new suffix.
    for (let attempt = 0; attempt < 5; attempt++) {
      const reference =
        'HC-' +
        dateOnly(new Date()).replace(/-/g, '') +
        '-' +
        randomBytes(5).toString('hex').toUpperCase();
      try {
        return await this.db.$transaction(
          (tx) => create(tx, reference),
          readCommitted,
        );
      } catch (error) {
        if (
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== 'P2002'
        )
          throw error;
        if (
          inquiryId &&
          (await this.db.booking.findUnique({
            where: { inquiryId },
            select: { id: true },
          }))
        ) {
          throw new ConflictException('This inquiry already has a booking.');
        }
        if (
          !(await this.db.booking.findUnique({
            where: { bookingReference: reference },
            select: { id: true },
          }))
        )
          throw error;
      }
    }
    throw new ConflictException(
      'Could not allocate a booking reference. Try again.',
    );
  }

  private edit<T>(
    id: string,
    change: (tx: Prisma.TransactionClient, booking: Booking) => Promise<T>,
  ) {
    return this.db.$transaction(async (tx) => {
      // Serialize lifecycle changes, group size changes and traveler writes on one row.
      await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${id} FOR UPDATE`;
      const booking = await tx.booking.findUnique({ where: { id } });
      if (!booking) throw new NotFoundException('Booking not found.');
      requireActiveBooking(booking);
      if (booking.tripId) {
        const trip = await tx.trip.findUnique({
          where: { id: booking.tripId },
          select: { status: true },
        });
        if (trip?.status === TripStatus.IN_PROGRESS)
          throw new ConflictException(
            'Bookings and manifests are frozen during departure.',
          );
      }
      return change(tx, booking);
    }, readCommitted);
  }
}
