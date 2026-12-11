import { auditResult } from '../../audit/business-audit.js';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import {
  Prisma,
  PrismaClient,
  type TripIncident,
} from '../../generated/prisma/client.js';
import {
  IncidentSeverity,
  IncidentStatus,
  TripStatus,
} from '../../generated/prisma/enums.js';
import {
  guideProfileWhere,
  schedulingWrite,
} from '../../staff/staff-scheduling.js';
import { lockTrip, requireTrip } from '../../trips/services/trip-state.js';
import type {
  IncidentInput,
  IncidentQuery,
  OperationsPage,
  UpdateInput,
} from '../dto/operations.dto.js';
import { acceptedGuide, operationalTrips } from './operation-access.js';

const ownUpdateFields = {
  id: true,
  tripId: true,
  staffAssignmentId: true,
  correctsUpdateId: true,
  dayNumber: true,
  location: true,
  title: true,
  message: true,
  status: true,
  createdAt: true,
} satisfies Prisma.TripUpdateSelect;

function incidentView(row: TripIncident, userId?: string) {
  const isCritical = row.severity === IncidentSeverity.CRITICAL;
  if (!userId) return { ...row, isCritical };
  const {
    id,
    tripId,
    staffAssignmentId,
    category,
    severity,
    title,
    description,
    location,
    occurredAt,
    status,
    resolvedAt,
  } = row;
  return {
    id,
    tripId,
    staffAssignmentId,
    category,
    severity,
    title,
    description,
    location,
    occurredAt,
    status,
    resolvedAt,
    isCritical,
  };
}

@Injectable()
export class TripReportsService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  submitUpdate(tripId: string, userId: string, input: UpdateInput) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, tripId);
      await acceptedGuide(tx, tripId, userId, {
        assignmentId: input.staffAssignmentId,
        lock: true,
      });
      if (trip.status !== TripStatus.IN_PROGRESS)
        throw new ConflictException(
          'Progress updates require a trip in progress.',
        );
      if (
        input.dayNumber !== undefined &&
        (!Array.isArray(trip.itinerarySnapshot) ||
          input.dayNumber > trip.itinerarySnapshot.length)
      )
        throw new BadRequestException(
          'Day number must fall within the itinerary.',
        );
      if (
        input.correctsUpdateId &&
        !(await tx.tripUpdate.findUnique({
          where: {
            id: input.correctsUpdateId,
            tripId,
            staffAssignmentId: input.staffAssignmentId,
          },
          select: { id: true },
        }))
      )
        throw new NotFoundException(
          'Original update not found for this assignment.',
        );
      return {
        update: await tx.tripUpdate.create({
          data: { ...input, tripId },
          select: ownUpdateFields,
        }),
      };
    }, schedulingWrite);
  }

  updates(tripId: string, { offset, limit }: OperationsPage, userId?: string) {
    return this.db.$transaction(
      async (tx) => {
        await requireTrip(tx, tripId);
        if (
          userId &&
          !(await tx.staffAssignment.findFirst({
            where: { tripId, staffMember: guideProfileWhere(userId) },
            select: { id: true },
          }))
        )
          throw new NotFoundException('Assigned trip not found.');
        const where: Prisma.TripUpdateWhereInput = {
          tripId,
          staffAssignment: userId
            ? { staffMember: guideProfileWhere(userId) }
            : undefined,
        };
        const updates = await tx.tripUpdate.findMany({
          where,
          skip: offset,
          take: limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          select: ownUpdateFields,
        });
        return {
          updates,
          total: await tx.tripUpdate.count({ where }),
          offset,
          limit,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  reportIncident(
    tripId: string,
    userId: string,
    input: IncidentInput,
    guide = false,
  ) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, tripId);
      if (guide) {
        if (!input.staffAssignmentId)
          throw new BadRequestException('Provide your assignment ID.');
        await acceptedGuide(tx, tripId, userId, {
          assignmentId: input.staffAssignmentId,
          lock: true,
        });
        if (!operationalTrips.includes(trip.status))
          throw new ConflictException(
            'Guide incident reporting requires a confirmed or in-progress trip.',
          );
      } else if (
        input.staffAssignmentId &&
        !(await tx.staffAssignment.findUnique({
          where: { id: input.staffAssignmentId, tripId },
          select: { id: true },
        }))
      )
        throw new NotFoundException('Trip assignment not found.');
      if (input.occurredAt > new Date())
        throw new BadRequestException('Incident time cannot be in the future.');
      const incident = await tx.tripIncident.create({
        data: { ...input, tripId, reportedById: userId },
      });
      return { incident: incidentView(incident, guide ? userId : undefined) };
    }, schedulingWrite);
  }

  incidents(
    { tripId, category, severity, status, offset, limit }: IncidentQuery,
    userId?: string,
  ) {
    const where: Prisma.TripIncidentWhereInput = {
      tripId,
      category,
      severity,
      status,
      ...this.reporterScope(userId),
    };
    return this.db.$transaction(
      async (tx) => {
        const rows = await tx.tripIncident.findMany({
          where,
          skip: offset,
          take: limit,
          orderBy: [{ occurredAt: 'desc' }, { id: 'asc' }],
        });
        return {
          incidents: rows.map((row) => incidentView(row, userId)),
          total: await tx.tripIncident.count({ where }),
          offset,
          limit,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async getIncident(id: string, userId?: string) {
    const row = await this.db.tripIncident.findFirst({
      where: { id, ...this.reporterScope(userId) },
    });
    if (!row) throw new NotFoundException('Incident not found.');
    return { incident: incidentView(row, userId) };
  }

  resolve(id: string, userId: string, resolutionNotes: string) {
    return this.db.$transaction(async (tx) => {
      const row = await tx.tripIncident.findUnique({ where: { id } });
      if (!row) throw new NotFoundException('Incident not found.');
      await lockTrip(tx, row.tripId);
      const result = await tx.tripIncident.updateMany({
        where: { id, status: IncidentStatus.OPEN },
        data: {
          status: IncidentStatus.RESOLVED,
          resolutionNotes,
          resolvedById: userId,
          resolvedAt: new Date(),
        },
      });
      if (!result.count)
        throw new ConflictException('Incident is already resolved.');
      return {
        incident: incidentView(
          await auditResult(
            tx,
            'INCIDENT_RESOLVED',
            'trip_incident',
            await tx.tripIncident.findUniqueOrThrow({ where: { id } }),
          ),
        ),
      };
    }, schedulingWrite);
  }

  async guideOverviewReports(
    tx: Prisma.TransactionClient,
    tripId: string,
    userId: string,
    active: boolean,
  ) {
    const updates = await tx.tripUpdate.findMany({
      where: {
        tripId,
        staffAssignment: { staffMember: guideProfileWhere(userId) },
      },
      take: 5,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      select: ownUpdateFields,
    });
    const recentProgress = active
      ? await tx.tripUpdate.findMany({
          where: { tripId },
          take: 5,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          select: { dayNumber: true, status: true, createdAt: true },
        })
      : [];
    const incidents = await tx.tripIncident.findMany({
      where: { tripId, ...this.reporterScope(userId) },
      take: 5,
      orderBy: [{ occurredAt: 'desc' }, { id: 'asc' }],
    });
    const safetyAlerts = active
      ? await tx.tripIncident.findMany({
          where: {
            tripId,
            reportedById: { not: userId },
            status: IncidentStatus.OPEN,
            severity: {
              in: [IncidentSeverity.CRITICAL, IncidentSeverity.HIGH],
            },
          },
          take: 10,
          orderBy: [
            { severity: 'desc' },
            { occurredAt: 'desc' },
            { id: 'asc' },
          ],
          select: {
            category: true,
            severity: true,
            occurredAt: true,
            status: true,
          },
        })
      : [];
    return {
      updates,
      recentProgress,
      incidents: incidents.map((row) => incidentView(row, userId)),
      safetyAlerts,
    };
  }

  private reporterScope(userId?: string): Prisma.TripIncidentWhereInput {
    return userId
      ? {
          reportedById: userId,
          staffAssignment: { staffMember: guideProfileWhere(userId) },
        }
      : {};
  }
}
