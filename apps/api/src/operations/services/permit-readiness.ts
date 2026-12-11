import { dateOnly } from '../../common/validation/reservation.dto.js';
import type { Permit, Prisma, Trip } from '../../generated/prisma/client.js';
import { BookingStatus, PermitStatus } from '../../generated/prisma/enums.js';
import { nepalDate } from '../../staff/staff-scheduling.js';

export function permitIssue(
  permit: Pick<
    Permit,
    | 'status'
    | 'permitNumber'
    | 'issuingAuthority'
    | 'issuedAt'
    | 'validFrom'
    | 'validUntil'
  >,
  trip: Pick<Trip, 'startDate' | 'endDate'>,
) {
  const {
    status,
    permitNumber,
    issuingAuthority,
    issuedAt,
    validFrom,
    validUntil,
  } = permit;
  if (status === PermitStatus.NOT_REQUIRED) return null;
  if (
    status === PermitStatus.EXPIRED ||
    (status === PermitStatus.ISSUED &&
      validUntil &&
      dateOnly(validUntil) < nepalDate())
  )
    return 'EXPIRED';
  if (status !== PermitStatus.ISSUED) return 'NOT_ISSUED';
  if (
    !permitNumber ||
    !issuingAuthority ||
    !issuedAt ||
    !validFrom ||
    !validUntil
  )
    return 'INCOMPLETE_ISSUANCE';
  if (
    issuedAt > trip.startDate ||
    validFrom > trip.startDate ||
    validUntil < trip.endDate
  )
    return 'DOES_NOT_COVER_TRIP';
  return null;
}

// A cancelled reservation is outside the departure manifest. Keep its permits for history.
export const departurePermitScope: Prisma.PermitWhereInput = {
  OR: [
    { travelerId: null },
    {
      traveler: {
        booking: {
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
        },
      },
    },
  ],
};
