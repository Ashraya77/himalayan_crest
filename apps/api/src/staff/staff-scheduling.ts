import { Prisma } from '../generated/prisma/client.js';
import { AssignmentStatus, StaffType } from '../generated/prisma/enums.js';

export const guideTypes: StaffType[] = [
  StaffType.GUIDE,
  StaffType.ASSISTANT_GUIDE,
];
export const activeAssignments: AssignmentStatus[] = [
  AssignmentStatus.ASSIGNED,
  AssignmentStatus.ACCEPTED,
];
export const schedulingWrite = {
  isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
};

const nepalCalendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kathmandu',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function nepalDate() {
  return nepalCalendar.format();
}

export function dateOverlap(startDate: Date, endDate: Date) {
  return { startDate: { lte: endDate }, endDate: { gte: startDate } };
}

export async function lockStaffRow(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT id FROM staff_members WHERE id = ${id} FOR UPDATE`;
}

export function guideProfileWhere(
  userId?: string,
): Prisma.StaffMemberWhereInput {
  return {
    userId,
    isActive: true,
    type: { in: guideTypes },
    user: { role: 'guide', isActive: true, banned: false },
  };
}
