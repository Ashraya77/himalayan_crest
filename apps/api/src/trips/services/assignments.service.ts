import { auditResult } from '../../audit/business-audit.js';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import {
  checkDateRange,
  dateOnly,
} from '../../common/validation/reservation.dto.js';
import {
  Prisma,
  PrismaClient,
  type StaffMember,
  type Trip,
} from '../../generated/prisma/client.js';
import {
  AssignmentRole,
  AssignmentStatus,
  StaffType,
} from '../../generated/prisma/enums.js';
import {
  activeAssignments,
  dateOverlap,
  lockStaffRow,
  nepalDate,
  schedulingWrite,
} from '../../staff/staff-scheduling.js';
import type {
  CreateAssignmentInput,
  EligibleStaffInput,
  UpdateAssignmentInput,
} from '../dto/trip.dto.js';
import {
  calendarRange,
  lockTrip,
  requireBeforeDeparture,
  requireTrip,
} from './trip-state.js';

const staffTypes: Record<AssignmentRole, StaffType[]> = {
  LEAD_GUIDE: [StaffType.GUIDE],
  ASSISTANT_GUIDE: [StaffType.GUIDE, StaffType.ASSISTANT_GUIDE],
  PORTER: [StaffType.PORTER],
  OTHER: [StaffType.OTHER],
};

function needsLicense(role: AssignmentRole) {
  return (
    role === AssignmentRole.LEAD_GUIDE ||
    role === AssignmentRole.ASSISTANT_GUIDE
  );
}

function credentialIssue(
  staff: Pick<StaffMember, 'licenseNumber' | 'licenseExpiresAt'>,
  role: AssignmentRole,
  endDate: Date,
) {
  if (!needsLicense(role)) return null;
  if (!staff.licenseNumber || !staff.licenseExpiresAt)
    return 'Guide license number and expiry are required.';
  const expires = dateOnly(staff.licenseExpiresAt);
  if (expires < dateOnly(endDate) || expires < nepalDate()) {
    return 'Guide license must be valid today and through the assignment end date.';
  }
  return null;
}

function checkAssignmentDates(
  trip: Trip,
  role: AssignmentRole,
  startDate: Date,
  endDate: Date,
) {
  checkDateRange(startDate, endDate);
  if (startDate < trip.startDate || endDate > trip.endDate) {
    throw new BadRequestException(
      'Assignment dates must fall within the trip dates.',
    );
  }
  if (
    role === AssignmentRole.LEAD_GUIDE &&
    (startDate.valueOf() !== trip.startDate.valueOf() ||
      endDate.valueOf() !== trip.endDate.valueOf())
  ) {
    throw new BadRequestException('The lead guide must cover the full trip.');
  }
}

@Injectable()
export class AssignmentsService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  async list(tripId: string) {
    await requireTrip(this.db, tripId);
    const rows = await this.db.staffAssignment.findMany({
      where: { tripId },
      orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
      include: {
        staffMember: {
          select: {
            id: true,
            fullName: true,
            type: true,
            isActive: true,
            licenseNumber: true,
            licenseExpiresAt: true,
          },
        },
      },
    });
    return {
      assignments: rows.map(({ staffMember, ...assignment }) => ({
        ...calendarRange(assignment),
        staffMember: {
          id: staffMember.id,
          fullName: staffMember.fullName,
          type: staffMember.type,
          isActive: staffMember.isActive,
        },
        credentialIssue: activeAssignments.includes(assignment.status)
          ? credentialIssue(staffMember, assignment.role, assignment.endDate)
          : null,
      })),
    };
  }

  async eligible(tripId: string, query: EligibleStaffInput) {
    const trip = await requireTrip(this.db, tripId);
    requireBeforeDeparture(trip.status);
    const { role, offset, limit } = query;
    const startDate = query.startDate ?? trip.startDate;
    const endDate = query.endDate ?? trip.endDate;
    checkAssignmentDates(trip, role, startDate, endDate);
    if (role === AssignmentRole.LEAD_GUIDE) {
      const assignedLead = await this.db.staffAssignment.findFirst({
        where: { tripId, role, status: { in: activeAssignments } },
        select: { id: true },
      });
      if (assignedLead) return { staff: [], total: 0, offset, limit };
    }
    const where: Prisma.StaffMemberWhereInput = {
      isActive: true,
      type: { in: staffTypes[role] },
      availability: { none: dateOverlap(startDate, endDate) },
      assignments: {
        none: {
          status: { in: activeAssignments },
          OR: [{ tripId }, dateOverlap(startDate, endDate)],
        },
      },
    };
    if (needsLicense(role)) {
      where.licenseNumber = { notIn: [''] };
      const today = new Date(nepalDate() + 'T00:00:00.000Z');
      where.licenseExpiresAt = { gte: today > endDate ? today : endDate };
    }
    const [staff, total] = await this.db.$transaction([
      this.db.staffMember.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
        select: { id: true, fullName: true, type: true, dailyRate: true },
      }),
      this.db.staffMember.count({ where }),
    ]);
    return { staff, total, offset, limit };
  }

  assign(tripId: string, input: CreateAssignmentInput) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, tripId);
      requireBeforeDeparture(trip.status);
      const staff = await this.checkAssignment(tx, trip, input);
      const dailyRate = input.dailyRate ?? staff.dailyRate;
      if (dailyRate === null) {
        throw new BadRequestException(
          'Provide an agreed daily rate for this staff member.',
        );
      }
      return {
        assignment: calendarRange(
          await auditResult(
            tx,
            'ASSIGNMENT_CREATED',
            'staff_assignment',
            await tx.staffAssignment.create({
              data: { ...input, tripId, dailyRate },
            }),
          ),
        ),
      };
    }, schedulingWrite);
  }

  update(tripId: string, id: string, input: UpdateAssignmentInput) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, tripId);
      requireBeforeDeparture(trip.status);
      const assignment = await this.activeAssignment(tx, tripId, id);
      const termsChanged =
        (input.role !== undefined && input.role !== assignment.role) ||
        (input.startDate !== undefined &&
          input.startDate.valueOf() !== assignment.startDate.valueOf()) ||
        (input.endDate !== undefined &&
          input.endDate.valueOf() !== assignment.endDate.valueOf()) ||
        (input.dailyRate !== undefined &&
          !assignment.dailyRate.equals(input.dailyRate)) ||
        (input.payableDays !== undefined &&
          input.payableDays !== assignment.payableDays) ||
        (input.allowance !== undefined &&
          !assignment.allowance.equals(input.allowance));
      if (
        termsChanged &&
        ((await tx.staffPayment.count({ where: { staffAssignmentId: id } })) ||
          (await tx.expense.count({ where: { staffAssignmentId: id } })) ||
          (await tx.tripAdvance.count({ where: { staffAssignmentId: id } })))
      )
        throw new ConflictException(
          'Assignment terms are fixed once financial records exist.',
        );
      await this.checkAssignment(tx, trip, { ...assignment, ...input }, id);
      return {
        assignment: calendarRange(
          await auditResult(
            tx,
            'ASSIGNMENT_UPDATED',
            'staff_assignment',
            await tx.staffAssignment.update({
              where: { id },
              data: {
                ...input,
                status: termsChanged ? AssignmentStatus.ASSIGNED : undefined,
              },
            }),
          ),
        ),
      };
    }, schedulingWrite);
  }

  cancel(tripId: string, id: string) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, tripId);
      requireBeforeDeparture(trip.status);
      const assignment = await this.activeAssignment(tx, tripId, id);
      await lockStaffRow(tx, assignment.staffMemberId);
      return {
        assignment: calendarRange(
          await auditResult(
            tx,
            'ASSIGNMENT_CANCELLED',
            'staff_assignment',
            await tx.staffAssignment.update({
              where: { id },
              data: { status: AssignmentStatus.CANCELLED },
            }),
          ),
        ),
      };
    }, schedulingWrite);
  }

  private async activeAssignment(
    tx: Prisma.TransactionClient,
    tripId: string,
    id: string,
  ) {
    const assignment = await tx.staffAssignment.findUnique({
      where: { id, tripId },
    });
    if (!assignment) throw new NotFoundException('Assignment not found.');
    if (!activeAssignments.includes(assignment.status)) {
      throw new ConflictException('Only active assignments can be changed.');
    }
    return assignment;
  }

  async lockRoster(tx: Prisma.TransactionClient, tripId: string) {
    const roster = await this.activeRoster(tx, tripId);
    for (const memberId of new Set(roster.map((row) => row.staffMemberId))) {
      await lockStaffRow(tx, memberId);
    }
    return roster;
  }

  async verifyRoster(tx: Prisma.TransactionClient, trip: Trip) {
    const [issue] = await this.rosterIssues(tx, trip, true);
    if (issue) throw new ConflictException(issue.message);
  }

  async rosterIssues(tx: Prisma.TransactionClient, trip: Trip, lock: boolean) {
    const roster = lock
      ? await this.lockRoster(tx, trip.id)
      : await this.activeRoster(tx, trip.id);
    const issues: { staffAssignmentId: string | null; message: string }[] = [];
    if (!roster.some(({ role }) => role === AssignmentRole.LEAD_GUIDE)) {
      issues.push({
        staffAssignmentId: null,
        message: 'An eligible lead guide is required.',
      });
    }
    const staff = await tx.staffMember.findMany({
      where: { id: { in: roster.map((row) => row.staffMemberId) } },
      select: {
        id: true,
        type: true,
        isActive: true,
        licenseNumber: true,
        licenseExpiresAt: true,
        availability: {
          where: dateOverlap(trip.startDate, trip.endDate),
          select: { startDate: true, endDate: true },
        },
      },
    });
    const byId = new Map(staff.map((member) => [member.id, member]));
    for (const row of roster) {
      try {
        checkAssignmentDates(trip, row.role, row.startDate, row.endDate);
        const member = byId.get(row.staffMemberId);
        if (!member) throw new NotFoundException('Staff member not found.');
        this.checkStaff(member, row.role, row.endDate);
        if (
          member.availability.some(
            (period) =>
              period.startDate <= row.endDate &&
              period.endDate >= row.startDate,
          )
        )
          throw new ConflictException(
            'The assignment overlaps staff unavailability.',
          );
      } catch (error) {
        if (!(error instanceof HttpException)) throw error;
        issues.push({ staffAssignmentId: row.id, message: error.message });
      }
    }
    return issues;
  }

  private activeRoster(tx: Prisma.TransactionClient, tripId: string) {
    return tx.staffAssignment.findMany({
      where: { tripId, status: { in: activeAssignments } },
      orderBy: { staffMemberId: 'asc' },
    });
  }

  private async requireStaff(tx: Prisma.TransactionClient, id: string) {
    const staff = await tx.staffMember.findUnique({ where: { id } });
    if (!staff) throw new NotFoundException('Staff member not found.');
    return staff;
  }

  private checkStaff(
    staff: Pick<
      StaffMember,
      'type' | 'isActive' | 'licenseNumber' | 'licenseExpiresAt'
    >,
    role: AssignmentRole,
    endDate: Date,
  ) {
    if (!staff.isActive || !staffTypes[role].includes(staff.type)) {
      throw new ConflictException(
        'This assignment requires an active staff member with a compatible classification.',
      );
    }
    const issue = credentialIssue(staff, role, endDate);
    if (issue) throw new ConflictException(issue);
  }

  private async checkAssignment(
    tx: Prisma.TransactionClient,
    trip: Trip,
    input: Pick<
      CreateAssignmentInput,
      'staffMemberId' | 'role' | 'startDate' | 'endDate'
    >,
    excludeId?: string,
  ) {
    const { staffMemberId, role, startDate, endDate } = input;
    checkAssignmentDates(trip, role, startDate, endDate);
    await lockStaffRow(tx, staffMemberId);
    const staff = await this.requireStaff(tx, staffMemberId);
    this.checkStaff(staff, role, endDate);
    await this.checkAvailability(tx, staffMemberId, startDate, endDate);
    const overlap = dateOverlap(startDate, endDate);
    const conflict = await tx.staffAssignment.findFirst({
      where: {
        id: excludeId ? { not: excludeId } : undefined,
        status: { in: activeAssignments },
        OR: [
          { staffMemberId, ...overlap },
          { tripId: trip.id, staffMemberId },
          ...(role === AssignmentRole.LEAD_GUIDE
            ? [{ tripId: trip.id, role }]
            : []),
        ],
      },
      select: { id: true },
    });
    if (conflict)
      throw new ConflictException(
        'The assignment overlaps an active assignment, duplicates a staff member, or adds a second lead guide.',
      );
    return staff;
  }

  private async checkAvailability(
    tx: Prisma.TransactionClient,
    staffMemberId: string,
    startDate: Date,
    endDate: Date,
  ) {
    const unavailable = await tx.staffAvailability.findFirst({
      where: { staffMemberId, ...dateOverlap(startDate, endDate) },
      select: { id: true },
    });
    if (unavailable)
      throw new ConflictException(
        'The assignment overlaps staff unavailability.',
      );
  }
}
