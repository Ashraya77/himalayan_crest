import type { Prisma, Trip } from '../../generated/prisma/client.js';
import { TripTaskStatus } from '../../generated/prisma/enums.js';
import { departurePermitScope, permitIssue } from './permit-readiness.js';

export async function departureChecklist(
  tx: Prisma.TransactionClient,
  trip: Trip,
  checks: { travelers: boolean; staff: boolean; emergencyContacts: boolean },
) {
  const permits = await tx.permit.findMany({
    where: { tripId: trip.id, ...departurePermitScope },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
  const permitIssues = permits.flatMap((permit) => {
    const issue = permitIssue(permit, trip);
    return issue
      ? [
          {
            id: permit.id,
            name: permit.name,
            travelerId: permit.travelerId,
            issue,
          },
        ]
      : [];
  });
  const derived: Record<string, boolean> = {
    travelers: checks.travelers,
    staff: checks.staff,
    permits: permitIssues.length === 0,
    emergency_contacts: checks.emergencyContacts,
  };
  const tasks = await tx.tripTask.findMany({
    where: { tripId: trip.id },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      templateKey: true,
      title: true,
      isRequired: true,
      status: true,
    },
  });
  const evaluated = tasks.map(
    ({ id, title, templateKey, status, isRequired }) => {
      const ready = templateKey ? derived[templateKey] : undefined;
      const effectiveStatus =
        status !== TripTaskStatus.NOT_APPLICABLE && ready !== undefined
          ? ready
            ? TripTaskStatus.COMPLETED
            : TripTaskStatus.PENDING
          : status;
      return { id, title, isRequired, effectiveStatus };
    },
  );
  return {
    permitIssues,
    incompleteRequiredTasks: evaluated.filter(
      (task) =>
        task.isRequired && task.effectiveStatus === TripTaskStatus.PENDING,
    ),
    checklist: evaluated,
  };
}
