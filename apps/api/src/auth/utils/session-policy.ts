import type { Prisma } from '../../generated/prisma/client.js';

export type SessionIdentity = { id: string; userId: string };

export async function readSessionState(
  db: Prisma.TransactionClient,
  session: SessionIdentity,
) {
  const current = await db.session.findFirst({
    where: {
      id: session.id,
      userId: session.userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: {
      authenticationStartedAt: true,
      createdAt: true,
      secondFactorVerified: true,
      user: {
        select: {
          role: true,
          staffMember: { select: { isActive: true } },
          isActive: true,
          banned: true,
          sessionsValidAfter: true,
          twoFactorEnabled: true,
          twoFactor: { select: { verified: true } },
        },
      },
    },
  });
  if (!current) return null;
  const { user } = current;
  if (
    !user.isActive ||
    user.banned ||
    (user.role === 'guide' && user.staffMember?.isActive === false) ||
    current.authenticationStartedAt < user.sessionsValidAfter
  ) {
    return null;
  }
  const factorRequired = user.twoFactorEnabled;
  return {
    role: user.role,
    createdAt: current.createdAt,
    mustChangePassword: false,
    twoFactorEnrolled:
      user.twoFactorEnabled && user.twoFactor?.verified === true,
    ready:
      (!factorRequired ||
        (user.twoFactorEnabled &&
          user.twoFactor?.verified === true &&
          current.secondFactorVerified)),
  };
}

export async function lockAccount(
  db: Prisma.TransactionClient,
  userId: string,
) {
  await db.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
}

export async function revokeAccountAccess(
  db: Prisma.TransactionClient,
  userId: string,
) {
  const now = new Date();
  await db.user.update({
    where: { id: userId },
    data: { sessionsValidAfter: new Date(now.getTime() + 1) },
  });
  await db.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: now },
  });
  await db.verification.deleteMany({ where: { value: userId } });
}
