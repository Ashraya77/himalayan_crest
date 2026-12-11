import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { AssignmentStatus, TripStatus } from '../../generated/prisma/enums.js';
import {
  guideProfileWhere,
  lockStaffRow,
} from '../../staff/staff-scheduling.js';

export const operationalTrips: TripStatus[] = [
  TripStatus.CONFIRMED,
  TripStatus.IN_PROGRESS,
];

export async function acceptedGuide(
  tx: Prisma.TransactionClient,
  tripId: string,
  userId: string,
  options: { assignmentId?: string; lock?: boolean; completed?: boolean } = {},
) {
  const where: Prisma.StaffAssignmentWhereInput = {
    id: options.assignmentId,
    tripId,
    status: {
      in: options.completed
        ? [AssignmentStatus.ACCEPTED, AssignmentStatus.COMPLETED]
        : [AssignmentStatus.ACCEPTED],
    },
    staffMember: guideProfileWhere(userId),
    trip: { status: { not: TripStatus.CANCELLED } },
  };
  const assignment = await tx.staffAssignment.findFirst({
    where,
    select: { id: true, staffMemberId: true },
  });
  if (!assignment)
    throw new NotFoundException('Assigned trip or assignment not found.');
  if (options.lock) {
    await lockStaffRow(tx, assignment.staffMemberId);
    if (
      !(await tx.staffAssignment.findFirst({
        where: { ...where, id: assignment.id },
        select: { id: true },
      }))
    )
      throw new NotFoundException('Assigned trip or assignment not found.');
  }
  return assignment;
}
