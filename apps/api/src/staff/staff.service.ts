import { auditResult } from '../audit/business-audit.js';
import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthService } from '@thallesp/nestjs-better-auth';
import type { createAuth } from '../auth/config/better-auth.config.js';
import { managedAccountRole } from '../auth/config/auth.permissions.js';
import { AUTH_DATABASE } from '../auth/providers/auth-database.provider.js';
import {
  accountFields,
  provisionAccount,
  temporaryPassword,
} from '../auth/utils/account-provisioning.js';
import {
  lockAccount,
  readSessionState,
  revokeAccountAccess,
  type SessionIdentity,
} from '../auth/utils/session-policy.js';
import {
  Prisma,
  PrismaClient,
  type StaffAvailability,
  type StaffMember,
} from '../generated/prisma/client.js';
import type {
  AvailabilityInput,
  CreateStaffInput,
  GuideLoginInput,
  ListStaffInput,
  UpdateOwnStaffInput,
  UpdateStaffInput,
} from './dto/staff.dto.js';

import {
  activeAssignments,
  dateOverlap,
  guideTypes,
  lockStaffRow,
  nepalDate,
  schedulingWrite,
} from './staff-scheduling.js';

type StaffReference = { id: string } | { userId: string };

function dateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function staffProfile({ licenseExpiresAt, ...staff }: StaffMember) {
  const expiry = licenseExpiresAt ? dateOnly(licenseExpiresAt) : null;
  return {
    ...staff,
    licenseExpiresAt: expiry,
    licenseExpired:
      guideTypes.includes(staff.type) &&
      expiry !== null &&
      expiry < nepalDate(),
  };
}

function unavailablePeriod({
  startDate,
  endDate,
  ...period
}: StaffAvailability) {
  return {
    ...period,
    startDate: dateOnly(startDate),
    endDate: dateOnly(endDate),
  };
}

function calendarDate(value: string): Date {
  return new Date(value + 'T00:00:00.000Z');
}

function staffData<T extends CreateStaffInput | UpdateStaffInput>(data: T) {
  const { licenseExpiresAt, ...fields } = data;
  return {
    ...fields,
    licenseExpiresAt: licenseExpiresAt
      ? calendarDate(licenseExpiresAt)
      : licenseExpiresAt,
  };
}

@Injectable()
export class StaffService {
  constructor(
    @Inject(AUTH_DATABASE) private readonly db: PrismaClient,
    private readonly auth: AuthService<ReturnType<typeof createAuth>>,
  ) {}

  async create(input: CreateStaffInput) {
    const staff = await this.db.staffMember.create({ data: staffData(input) });
    return { staff: staffProfile(staff) };
  }

  async list({
    limit,
    offset,
    search,
    type,
    employmentType,
    isActive,
  }: ListStaffInput) {
    const where: Prisma.StaffMemberWhereInput = {
      type,
      employmentType,
      isActive,
    };
    if (search) {
      where.OR = [
        { fullName: { contains: search } },
        { phone: { contains: search } },
        { email: { contains: search } },
      ];
    }
    const [staff, total] = await this.db.$transaction([
      this.db.staffMember.findMany({
        where,
        orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
        skip: offset,
        take: limit,
      }),
      this.db.staffMember.count({ where }),
    ]);
    return { staff: staff.map(staffProfile), offset, limit, total };
  }

  async get(reference: StaffReference) {
    const staff = await this.requireStaff(this.db, reference);
    return { staff: this.profileFor(reference, staff) };
  }

  async update(id: string, input: UpdateStaffInput) {
    return this.db.$transaction(async (tx) => {
      const staff = await this.lockStaff(tx, { id });
      if (staff.userId && input.type && !guideTypes.includes(input.type)) {
        throw new ConflictException(
          'A staff profile with a guide login must keep a guide classification.',
        );
      }
      const updated = await tx.staffMember.update({
        where: { id },
        data: staffData(input),
      });
      return { staff: staffProfile(updated) };
    }, schedulingWrite);
  }

  async updateOwn(userId: string, input: UpdateOwnStaffInput) {
    return this.db.$transaction(async (tx) => {
      const reference = { userId };
      const staff = await this.lockStaff(tx, reference);
      const updated = await tx.staffMember.update({
        where: { id: staff.id },
        data: input,
      });
      return { staff: this.profileFor(reference, updated) };
    }, schedulingWrite);
  }

  async setStatus(id: string, isActive: boolean, actor: SessionIdentity) {
    return this.db.$transaction(async (tx) => {
      await this.lockAdministrator(tx, actor, 'update');
      const staff = await this.lockStaff(tx, { id });
      if (staff.isActive === isActive) return { staff: staffProfile(staff) };

      const updated = await auditResult(
        tx,
        isActive ? 'STAFF_ACTIVATED' : 'STAFF_DEACTIVATED',
        'staff',
        await tx.staffMember.update({
          where: { id },
          data: { isActive },
        }),
      );
      if (!isActive && staff.userId) {
        await lockAccount(tx, staff.userId);
        const account = await tx.user.updateMany({
          where: { id: staff.userId, role: 'guide' },
          data: { isActive: false },
        });
        if (account.count) {
          await revokeAccountAccess(tx, staff.userId);
          await tx.accountAudit.create({
            data: {
              action: 'ACCOUNT_DEACTIVATED',
              actorId: actor.userId,
              targetId: staff.userId,
              role: 'guide',
            },
          });
        }
      }
      return { staff: staffProfile(updated) };
    }, schedulingWrite);
  }

  async setGuideLogin(
    id: string,
    input: GuideLoginInput,
    actor: SessionIdentity,
  ) {
    const login =
      'email' in input
        ? await this.newGuideCredential(input.email, input.password)
        : { userId: input.userId };

    try {
      return await this.db.$transaction(async (tx) => {
        await this.lockAdministrator(tx, actor, 'create');
        const staff = await this.lockStaff(tx, { id });
        if (!staff.isActive || !guideTypes.includes(staff.type)) {
          throw new ConflictException(
            'An active guide or assistant guide profile is required.',
          );
        }
        if (staff.userId)
          throw new ConflictException(
            'This staff profile already has a login.',
          );

        if ('email' in login) {
          const account = await provisionAccount(
            tx,
            actor.userId,
            {
              email: login.email,
              fullName: staff.fullName,
              phone: staff.phone,
              role: 'guide',
            },
            login.passwordHash,
            { mustChangePassword: false },
          );
          await tx.staffMember.update({
            where: { id },
            data: { userId: account.id },
          });
          return {
            account,
            ...(login.temporaryPassword
              ? { temporaryPassword: login.temporaryPassword }
              : {}),
          };
        }

        await lockAccount(tx, login.userId);
        const account = await tx.user.findFirst({
          where: {
            id: login.userId,
            role: 'guide',
            isActive: true,
            banned: false,
          },
          select: accountFields,
        });
        if (!account)
          throw new NotFoundException('Active guide login not found.');
        await tx.user.update({
          where: { id: account.id },
          data: { mustChangePassword: false },
        });
        await tx.staffMember.update({
          where: { id },
          data: { userId: account.id },
        });
        await revokeAccountAccess(tx, account.id);
        await tx.accountAudit.create({
          data: {
            action: 'ACCOUNT_UPDATED',
            actorId: actor.userId,
            targetId: account.id,
            role: 'guide',
          },
        });
        return { account };
      }, schedulingWrite);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'The login email is in use or the account is already linked.',
        );
      }
      throw error;
    }
  }

  async listAvailability(reference: StaffReference) {
    const staff = await this.requireStaff(this.db, reference);
    const periods = await this.db.staffAvailability.findMany({
      where: { staffMemberId: staff.id },
      orderBy: [{ startDate: 'asc' }, { id: 'asc' }],
    });
    return { availability: periods.map(unavailablePeriod) };
  }

  async addAvailability(reference: StaffReference, input: AvailabilityInput) {
    const startDate = calendarDate(input.startDate);
    const endDate = calendarDate(input.endDate);
    return this.db.$transaction(async (tx) => {
      const staff = await this.lockStaff(tx, reference);
      // A row lock on the shared staff record serializes concurrent range checks.
      const overlap = await tx.staffAvailability.findFirst({
        where: {
          staffMemberId: staff.id,
          ...dateOverlap(startDate, endDate),
        },
        select: { id: true },
      });
      if (overlap)
        throw new ConflictException(
          'This period overlaps existing unavailability.',
        );
      const assignment = await tx.staffAssignment.findFirst({
        where: {
          staffMemberId: staff.id,
          status: { in: activeAssignments },
          ...dateOverlap(startDate, endDate),
        },
        select: { id: true },
      });
      if (assignment)
        throw new ConflictException(
          'This period overlaps an active trip assignment.',
        );
      const period = await tx.staffAvailability.create({
        data: {
          staffMemberId: staff.id,
          startDate,
          endDate,
          reason: input.reason,
        },
      });
      return { period: unavailablePeriod(period) };
    }, schedulingWrite);
  }

  async removeAvailability(reference: StaffReference, availabilityId: string) {
    return this.db.$transaction(async (tx) => {
      const staff = await this.lockStaff(tx, reference);
      const removed = await tx.staffAvailability.deleteMany({
        where: { id: availabilityId, staffMemberId: staff.id },
      });
      if (!removed.count)
        throw new NotFoundException('Unavailable period not found.');
    }, schedulingWrite);
  }

  private async requireStaff(
    db: Prisma.TransactionClient,
    reference: StaffReference,
  ) {
    if ('userId' in reference) {
      const staff = await db.staffMember.findFirst({
        where: {
          userId: reference.userId,
          isActive: true,
          type: { in: guideTypes },
          user: { role: 'guide', isActive: true, banned: false },
        },
      });
      if (!staff)
        throw new ForbiddenException(
          'An active guide staff profile is required.',
        );
      return staff;
    }
    const staff = await db.staffMember.findUnique({ where: reference });
    if (!staff) throw new NotFoundException('Staff member not found.');
    return staff;
  }

  private async lockStaff(
    tx: Prisma.TransactionClient,
    reference: StaffReference,
  ) {
    const id =
      'id' in reference
        ? reference.id
        : (await this.requireStaff(tx, reference)).id;
    await lockStaffRow(tx, id);
    return this.requireStaff(tx, reference);
  }

  private async lockAdministrator(
    tx: Prisma.TransactionClient,
    actor: SessionIdentity,
    action: 'create' | 'update',
  ) {
    await lockAccount(tx, actor.userId);
    const state = await readSessionState(tx, actor);
    if (!state?.ready || managedAccountRole(state.role, action) !== 'guide') {
      throw new ForbiddenException();
    }
    const { sessionConfig } = await this.auth.instance.$context;
    if (
      sessionConfig.freshAge &&
      Date.now() - state.createdAt.getTime() >= sessionConfig.freshAge * 1000
    ) {
      throw new ForbiddenException(
        'Sign in again before managing guide access.',
      );
    }
  }

  private async newGuideCredential(email: string, suppliedPassword?: string) {
    const password = suppliedPassword ?? temporaryPassword();
    const context = await this.auth.instance.$context;
    return {
      email,
      ...(suppliedPassword === undefined ? { temporaryPassword: password } : {}),
      passwordHash: await context.password.hash(password),
    };
  }

  private profileFor(reference: StaffReference, staff: StaffMember) {
    const profile = staffProfile(staff);
    if ('id' in reference) return profile;
    return {
      id: profile.id,
      fullName: profile.fullName,
      phone: profile.phone,
      email: profile.email,
      photoUrl: profile.photoUrl,
      type: profile.type,
      employmentType: profile.employmentType,
      licenseNumber: profile.licenseNumber,
      licenseExpiresAt: profile.licenseExpiresAt,
      licenseExpired: profile.licenseExpired,
      languages: profile.languages,
      expertise: profile.expertise,
      yearsOfExperience: profile.yearsOfExperience,
      dailyRate: profile.dailyRate,
      emergencyContactName: profile.emergencyContactName,
      emergencyContactPhone: profile.emergencyContactPhone,
      isActive: profile.isActive,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    };
  }
}
