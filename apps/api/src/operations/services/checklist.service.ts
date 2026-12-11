import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AUTH_DATABASE } from '../../auth/providers/auth-database.provider.js';
import { dateOnly } from '../../common/validation/reservation.dto.js';
import {
  PrismaClient,
  type Prisma,
  type TripTask,
} from '../../generated/prisma/client.js';
import {
  TripTaskCategory,
  TripTaskStatus,
} from '../../generated/prisma/enums.js';
import {
  activeAssignments,
  lockStaffRow,
  schedulingWrite,
} from '../../staff/staff-scheduling.js';
import {
  lockTrip,
  requireBeforeDeparture,
  requireTrip,
} from '../../trips/services/trip-state.js';
import {
  defaultChecklist,
  derivedTaskKeys,
} from '../constants/default-checklist.js';
import type { TaskEdit, TaskInput } from '../dto/operations.dto.js';
import { acceptedGuide } from './operation-access.js';

function taskView(row: TripTask) {
  return {
    ...row,
    dueDate: row.dueDate ? dateOnly(row.dueDate) : null,
    managedByRecords: derivedTaskKeys.has(row.templateKey ?? ''),
  };
}

function guideTaskView(row: TripTask, assignmentId: string) {
  const assignedToYou = row.assignedStaffAssignmentId === assignmentId;
  return {
    id: row.id,
    title: row.title,
    description:
      assignedToYou && row.category !== TripTaskCategory.FINANCE
        ? row.description
        : null,
    category: row.category,
    status: row.status,
    isRequired: row.isRequired,
    assignedToYou,
    dueDate: row.dueDate ? dateOnly(row.dueDate) : null,
    managedByRecords: derivedTaskKeys.has(row.templateKey ?? ''),
  };
}

@Injectable()
export class ChecklistService {
  constructor(@Inject(AUTH_DATABASE) private readonly db: PrismaClient) {}

  initialize(tripId: string) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, tripId);
      requireBeforeDeparture(trip.status);
      const result = await tx.tripTask.createMany({
        data: defaultChecklist.map((task) => ({ ...task, tripId })),
        skipDuplicates: true,
      });
      return {
        created: result.count,
        tasks: await this.adminTasks(tx, tripId),
      };
    }, schedulingWrite);
  }

  async list(tripId: string) {
    await requireTrip(this.db, tripId);
    return { tasks: await this.adminTasks(this.db, tripId) };
  }

  async guideTasks(
    tx: Prisma.TransactionClient,
    tripId: string,
    assignmentId: string,
  ) {
    const tasks = await tx.tripTask.findMany({
      where: {
        tripId,
        OR: [
          { assignedStaffAssignmentId: assignmentId },
          {
            assignedStaffAssignmentId: null,
            category: { not: TripTaskCategory.FINANCE },
          },
        ],
      },
      orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
    });
    return tasks.map((row) => guideTaskView(row, assignmentId));
  }

  create(tripId: string, input: TaskInput) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, tripId);
      requireBeforeDeparture(trip.status);
      await this.checkAssignee(tx, tripId, input.assignedStaffAssignmentId);
      return {
        task: taskView(
          await tx.tripTask.create({ data: { ...input, tripId } }),
        ),
      };
    }, schedulingWrite);
  }

  edit(tripId: string, id: string, input: TaskEdit) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, tripId);
      requireBeforeDeparture(trip.status);
      const row = await this.requireTask(tx, tripId, id);
      if (row.status !== TripTaskStatus.PENDING)
        throw new ConflictException('Reopen the task before editing it.');
      await this.checkAssignee(tx, tripId, input.assignedStaffAssignmentId);
      return {
        task: taskView(
          await tx.tripTask.update({ where: { id }, data: input }),
        ),
      };
    }, schedulingWrite);
  }

  changeStatus(
    tripId: string,
    id: string,
    userId: string,
    action: 'complete' | 'exempt' | 'reopen',
    reason?: string,
    guide = false,
  ) {
    return this.db.$transaction(async (tx) => {
      const trip = await lockTrip(tx, tripId);
      const own = guide
        ? await acceptedGuide(tx, tripId, userId, { lock: true })
        : null;
      const row = await this.requireTask(tx, tripId, id);
      if (own && row.assignedStaffAssignmentId !== own.id)
        throw new NotFoundException('Assigned task not found.');
      requireBeforeDeparture(trip.status);
      const view = (task: TripTask) =>
        own ? guideTaskView(task, own.id) : taskView(task);
      if (action === 'complete') {
        if (derivedTaskKeys.has(row.templateKey ?? ''))
          throw new ConflictException(
            'This task follows the authoritative trip records.',
          );
        if (row.status === TripTaskStatus.COMPLETED) return { task: view(row) };
        if (row.status !== TripTaskStatus.PENDING)
          throw new ConflictException('Reopen the task before completing it.');
      }
      const data: Prisma.TripTaskUncheckedUpdateInput = {
        status:
          action === 'complete'
            ? TripTaskStatus.COMPLETED
            : action === 'exempt'
              ? TripTaskStatus.NOT_APPLICABLE
              : TripTaskStatus.PENDING,
        completedById: action === 'complete' ? userId : null,
        completedAt: action === 'complete' ? new Date() : null,
        notApplicableReason: action === 'exempt' ? reason : null,
      };
      return { task: view(await tx.tripTask.update({ where: { id }, data })) };
    }, schedulingWrite);
  }

  private async adminTasks(tx: Prisma.TransactionClient, tripId: string) {
    const rows = await tx.tripTask.findMany({
      where: { tripId },
      orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
    });
    return rows.map(taskView);
  }

  private async requireTask(
    tx: Prisma.TransactionClient,
    tripId: string,
    id: string,
  ) {
    const task = await tx.tripTask.findUnique({ where: { tripId, id } });
    if (!task) throw new NotFoundException('Trip task not found.');
    return task;
  }

  private async checkAssignee(
    tx: Prisma.TransactionClient,
    tripId: string,
    id?: string | null,
  ) {
    if (!id) return;
    const assignment = await tx.staffAssignment.findUnique({
      where: { id, tripId },
      select: { staffMemberId: true },
    });
    if (assignment) {
      await lockStaffRow(tx, assignment.staffMemberId);
      const eligible = await tx.staffAssignment.findFirst({
        where: {
          id,
          tripId,
          status: { in: activeAssignments },
          staffMember: { isActive: true },
        },
        select: { id: true },
      });
      if (eligible) return;
    }
    throw new ConflictException(
      'Select an active staff assignment from this trip.',
    );
  }
}
